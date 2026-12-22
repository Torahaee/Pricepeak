import 'dotenv/config';
import express from 'express';
import mysql from 'mysql2';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { smartSearchProducts, isProductUrl, extractQueryFromUrl } from './server/searchHelper.js';
import {
  ensureSearchCacheTable,
  getCachedSearch,
  saveCachedSearch,
  fetchLivePricesFromSerper,
} from './server/serperService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const distPath = path.join(__dirname, 'dist');
const indexHtmlPath = path.join(distPath, 'index.html');

const app = express();

const PORT = Number(process.env.PORT) || 5000;
const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:5173';
const JWT_SECRET = process.env.JWT_SECRET;

if (!JWT_SECRET) {
  console.warn('WARNING: JWT_SECRET is not set in environment variables.');
}

const allowedOrigins = FRONTEND_URL.split(',').map((o) => o.trim()).filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin) || allowedOrigins.includes('*')) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
  })
);
app.use(express.json());

function buildDbConfig() {
  const connectionUrl = process.env.MYSQL_URL || process.env.DATABASE_URL;
  if (connectionUrl) {
    const parsed = new URL(connectionUrl);
    return {
      host: parsed.hostname,
      port: Number(parsed.port) || 3306,
      user: decodeURIComponent(parsed.username || 'root'),
      password: decodeURIComponent(parsed.password || ''),
      database: (parsed.pathname || '/railway').replace(/^\//, '') || 'railway',
    };
  }

  return {
    host: process.env.MYSQLHOST || process.env.DB_HOST || 'localhost',
    port: Number(process.env.MYSQLPORT || process.env.DB_PORT) || 3306,
    user: process.env.MYSQLUSER || process.env.DB_USER || 'root',
    password: process.env.MYSQLPASSWORD ?? process.env.DB_PASSWORD,
    database: process.env.MYSQLDATABASE || process.env.DB_NAME || 'pricepeak',
  };
}

const dbConfig = buildDbConfig();
const db = mysql.createPool({
  ...dbConfig,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  connectTimeout: 10000,
  enableKeepAlive: true,
  keepAliveInitialDelay: 0,
});

db.on('error', (err) => {
  console.error('DB error:', err.code, err.message);
});

db.getConnection((err, connection) => {
  if (err) {
    console.error('MySQL connection failed:', err.code, err.message);
    return;
  }
  console.log('MySQL connected successfully to', dbConfig.host);
  connection.release();
});

const dbPromise = db.promise();

ensureSearchCacheTable(dbPromise)
  .then(() => console.log('SearchCache table ready'))
  .catch((err) => console.warn('Could not verify SearchCache table:', err.message));

function authenticateToken(req, res, next) {
  const authHeader = req.headers.authorization;
  const token = authHeader && authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;

  if (!token) {
    return res.status(401).json({ error: 'Authentication token required' });
  }
  if (!JWT_SECRET) {
    return res.status(500).json({ error: 'Server JWT_SECRET is not configured' });
  }

  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

// Helper: query products with side-by-side Amazon & Flipkart sample prices
const PRODUCT_SELECT_SQL = `
  SELECT
    p.product_id,
    p.product_name,
    p.brand,
    p.image_url,
    p.description,
    c.category_id,
    c.category_name,
    MAX(CASE WHEN pl.platform_name = 'Amazon' THEN l.price END) AS amazon_price,
    MAX(CASE WHEN pl.platform_name = 'Amazon' THEN l.product_url END) AS amazon_url,
    MAX(CASE WHEN pl.platform_name = 'Flipkart' THEN l.price END) AS flipkart_price,
    MAX(CASE WHEN pl.platform_name = 'Flipkart' THEN l.product_url END) AS flipkart_url,
    MIN(l.price) AS best_price,
    MAX(l.price) AS max_price,
    (MAX(l.price) - MIN(l.price)) AS savings
  FROM Products p
  JOIN Categories c ON p.category_id = c.category_id
  LEFT JOIN Listings l ON p.product_id = l.product_id
  LEFT JOIN Platforms pl ON l.platform_id = pl.platform_id
`;

function toPositivePrice(value) {
  if (value === null || value === undefined || value === '') return null;
  const num = Number(value);
  return Number.isFinite(num) && num > 0 ? Math.round(num * 100) / 100 : null;
}

function formatProductRow(row) {
  const amazonPrice = toPositivePrice(row.amazon_price);
  const flipkartPrice = toPositivePrice(row.flipkart_price);
  const validPrices = [amazonPrice, flipkartPrice].filter((v) => v !== null);
  const hasBoth = validPrices.length === 2;

  const bestPrice = validPrices.length > 0 ? Math.min(...validPrices) : null;
  const maxPrice = validPrices.length > 0 ? Math.max(...validPrices) : null;
  const savings = hasBoth ? Math.round((maxPrice - bestPrice) * 100) / 100 : 0;

  let cheaperPlatform = null;
  if (hasBoth) {
    if (amazonPrice < flipkartPrice) cheaperPlatform = 'Amazon';
    else if (flipkartPrice < amazonPrice) cheaperPlatform = 'Flipkart';
    else cheaperPlatform = 'Tie';
  }

  const savingsPercent = hasBoth && maxPrice > 0 && savings > 0 ? Math.round((savings / maxPrice) * 1000) / 10 : 0;

  return {
    product_id: row.product_id,
    product_name: row.product_name,
    brand: row.brand,
    image_url: row.image_url || null,
    description: row.description,
    category_id: row.category_id,
    category_name: row.category_name,
    amazon_price: amazonPrice,
    amazon_url: amazonPrice !== null ? row.amazon_url || null : null,
    flipkart_price: flipkartPrice,
    flipkart_url: flipkartPrice !== null ? row.flipkart_url || null : null,
    best_price: bestPrice,
    max_price: maxPrice,
    cheaper_platform: cheaperPlatform,
    savings,
    savings_percent: savingsPercent,
    price_label: 'sample prices',
  };
}

async function queryProducts({ q, category, minPrice, maxPrice, sort, productId, wishlistUserId } = {}) {
  const conditions = [];
  const params = [];

  if (q && String(q).trim()) {
    const like = `%${String(q).trim()}%`;
    conditions.push('(LOWER(p.product_name) LIKE LOWER(?) OR LOWER(p.brand) LIKE LOWER(?) OR LOWER(c.category_name) LIKE LOWER(?))');
    params.push(like, like, like);
  }

  if (category && String(category).trim() && String(category).trim().toLowerCase() !== 'all') {
    conditions.push('LOWER(c.category_name) = LOWER(?)');
    params.push(String(category).trim());
  }

  if (productId !== undefined) {
    conditions.push('p.product_id = ?');
    params.push(Number(productId));
  }

  const wishlistJoin = wishlistUserId
    ? 'JOIN Wishlist w ON w.product_id = p.product_id AND w.user_id = ?'
    : '';
  if (wishlistUserId) {
    params.unshift(Number(wishlistUserId));
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const havingConditions = [];
  const havingParams = [];

  if (minPrice !== undefined && minPrice !== '' && Number.isFinite(Number(minPrice))) {
    havingConditions.push('MIN(l.price) >= ?');
    havingParams.push(Number(minPrice));
  }

  if (maxPrice !== undefined && maxPrice !== '' && Number.isFinite(Number(maxPrice))) {
    havingConditions.push('MIN(l.price) <= ?');
    havingParams.push(Number(maxPrice));
  }

  const havingClause = havingConditions.length > 0 ? `HAVING ${havingConditions.join(' AND ')}` : '';

  let orderBy = 'ORDER BY MIN(l.price) ASC';
  if (sort === 'highest') orderBy = 'ORDER BY MIN(l.price) DESC';
  else if (sort === 'savings') orderBy = 'ORDER BY (MAX(l.price) - MIN(l.price)) DESC, MIN(l.price) ASC';
  else if (sort === 'name') orderBy = 'ORDER BY p.product_name ASC';

  const sql = `
    ${PRODUCT_SELECT_SQL}
    ${wishlistJoin}
    ${whereClause}
    GROUP BY p.product_id, p.product_name, p.brand, p.image_url, p.description, c.category_id, c.category_name
    ${havingClause}
    ${orderBy}
  `;

  const [rows] = await dbPromise.query(sql, [...params, ...havingParams]);
  return rows.map(formatProductRow);
}

// Health check
app.get('/api/health', async (req, res) => {
  try {
    await dbPromise.query('SELECT 1');
    res.json({ status: 'ok', message: 'Backend running', database: 'connected' });
  } catch (err) {
    res.status(500).json({ status: 'error', message: 'Database unavailable', error: err.message });
  }
});

// Real database statistics (only values that can be calculated from MySQL)
app.get('/api/stats', async (req, res) => {
  try {
    const [[counts]] = await dbPromise.query(`
      SELECT
        (SELECT COUNT(*) FROM Products) AS total_products,
        (SELECT COUNT(*) FROM Categories) AS total_categories,
        (SELECT COUNT(*) FROM Platforms) AS total_platforms,
        (SELECT COUNT(*) FROM Listings) AS total_listings
    `);

    const allProducts = await queryProducts();
    let totalPotentialSavings = 0;
    let amazonCheaperCount = 0;
    let flipkartCheaperCount = 0;
    let biggestSaving = 0;

    for (const p of allProducts) {
      totalPotentialSavings += p.savings;
      if (p.savings > biggestSaving) biggestSaving = p.savings;
      if (p.cheaper_platform === 'Amazon') amazonCheaperCount++;
      else if (p.cheaper_platform === 'Flipkart') flipkartCheaperCount++;
    }

    res.json({
      total_products: Number(counts.total_products),
      total_categories: Number(counts.total_categories),
      total_platforms: Number(counts.total_platforms),
      total_listings: Number(counts.total_listings),
      total_potential_savings: Math.round(totalPotentialSavings * 100) / 100,
      biggest_saving: Math.round(biggestSaving * 100) / 100,
      amazon_cheaper_count: amazonCheaperCount,
      flipkart_cheaper_count: flipkartCheaperCount,
      price_label: 'sample prices',
    });
  } catch (err) {
    console.error('Stats error:', err.message);
    res.status(500).json({ error: 'Failed to load statistics' });
  }
});

// Categories with product counts
app.get('/api/categories', async (req, res) => {
  try {
    const [rows] = await dbPromise.query(`
      SELECT
        c.category_id,
        c.category_name,
        COUNT(p.product_id) AS product_count
      FROM Categories c
      LEFT JOIN Products p ON p.category_id = c.category_id
      GROUP BY c.category_id, c.category_name
      ORDER BY c.category_name ASC
    `);
    res.json(rows.map((r) => ({ ...r, product_count: Number(r.product_count) })));
  } catch (err) {
    console.error('Categories error:', err.message);
    res.status(500).json({ error: 'Failed to load categories' });
  }
});

function applyPriceAndSortFilters(items, { minPrice, maxPrice, sort } = {}) {
  let out = [...items];
  if (minPrice !== undefined && minPrice !== '' && Number.isFinite(Number(minPrice))) {
    const min = Number(minPrice);
    out = out.filter((p) => p.best_price !== null && p.best_price >= min);
  }
  if (maxPrice !== undefined && maxPrice !== '' && Number.isFinite(Number(maxPrice))) {
    const max = Number(maxPrice);
    out = out.filter((p) => p.best_price !== null && p.best_price <= max);
  }
  if (sort === 'highest') out.sort((a, b) => (b.best_price ?? 0) - (a.best_price ?? 0));
  else if (sort === 'savings') out.sort((a, b) => (b.savings ?? 0) - (a.savings ?? 0) || (a.best_price ?? 0) - (b.best_price ?? 0));
  else if (sort === 'name') out.sort((a, b) => String(a.product_name).localeCompare(String(b.product_name)));
  else out.sort((a, b) => (a.best_price ?? 0) - (b.best_price ?? 0));
  return out;
}

// Search handler: MySQL cache first -> live Serper Shopping API (India) -> graceful MySQL catalog fallback
async function handleSearch(req, res) {
  const startedAt = Date.now();
  const { q, category, minPrice, maxPrice, sort, refresh } = req.query;
  if (!q || !String(q).trim()) {
    return res.status(400).json({ error: 'Missing query param: q' });
  }

  const rawQuery = String(q).trim();
  const isUrl = isProductUrl(rawQuery);
  const effectiveQuery = isUrl ? extractQueryFromUrl(rawQuery) : rawQuery;
  const forceRefresh = refresh === '1' || refresh === 'true';
  const hasCategoryFilter = category && String(category).trim() && String(category).trim().toLowerCase() !== 'all';

  try {
    // 1. Check MySQL cache first (unless explicitly bypassed or narrowed by category filter)
    if (!forceRefresh && !hasCategoryFilter && effectiveQuery) {
      try {
        const cached = await getCachedSearch(dbPromise, effectiveQuery);
        if (cached && cached.results.length > 0) {
          const filtered = applyPriceAndSortFilters(cached.results, { minPrice, maxPrice, sort });
          return res.json({
            query: rawQuery,
            results: filtered,
            count: filtered.length,
            match_type: isUrl ? 'url_live_cached' : 'live_cached',
            source: 'mysql_cache',
            cache: 'hit',
            cached_at: cached.cached_at,
            is_url: isUrl,
            extracted_query: effectiveQuery,
            not_in_catalog: false,
            suggestions: [],
            elapsed_ms: Date.now() - startedAt,
          });
        }
      } catch (cacheErr) {
        console.warn('Cache read failed, continuing:', cacheErr.message);
      }
    }

    // 2. Cache miss -> query Serper Shopping API (India) for live Amazon & Flipkart prices
    let fallbackReason = null;
    if (!hasCategoryFilter && effectiveQuery) {
      const live = await fetchLivePricesFromSerper(effectiveQuery);
      if (live.ok && live.results.length > 0) {
        try {
          await saveCachedSearch(dbPromise, effectiveQuery, live.results);
        } catch (saveErr) {
          console.warn('Cache save failed:', saveErr.message);
        }
        const filtered = applyPriceAndSortFilters(live.results, { minPrice, maxPrice, sort });
        return res.json({
          query: rawQuery,
          results: filtered,
          count: filtered.length,
          match_type: isUrl ? 'url_live' : 'live',
          source: 'serper_live',
          cache: 'miss',
          is_url: isUrl,
          extracted_query: effectiveQuery,
          not_in_catalog: false,
          suggestions: [],
          elapsed_ms: Date.now() - startedAt,
        });
      }
      fallbackReason = live.reason;
    }

    // 3. Graceful fallback to seeded MySQL catalog (never crashes or returns 500)
    const catalog = await queryProducts({ category, minPrice, maxPrice, sort });
    const searchOutcome = smartSearchProducts(catalog, rawQuery);

    if (searchOutcome.not_in_catalog && searchOutcome.suggestions.length === 0) {
      const fullCatalog = await queryProducts({ sort: 'savings' });
      searchOutcome.suggestions = fullCatalog.slice(0, 6);
    }

    return res.json({
      query: rawQuery,
      results: searchOutcome.results,
      count: searchOutcome.results.length,
      match_type: searchOutcome.match_type,
      fallback_category: searchOutcome.fallback_category || null,
      source: 'mysql_catalog_fallback',
      cache: 'miss',
      fallback_reason: fallbackReason,
      is_url: searchOutcome.is_url,
      extracted_query: searchOutcome.extracted_query,
      not_in_catalog: searchOutcome.not_in_catalog,
      suggestions: searchOutcome.suggestions,
      elapsed_ms: Date.now() - startedAt,
    });
  } catch (err) {
    console.error('Search error (returning graceful empty fallback):', err.message);
    return res.json({
      query: rawQuery,
      results: [],
      count: 0,
      match_type: 'error_fallback',
      source: 'fallback',
      cache: 'miss',
      fallback_reason: 'internal_error',
      is_url: isUrl,
      extracted_query: effectiveQuery,
      not_in_catalog: true,
      suggestions: [],
      elapsed_ms: Date.now() - startedAt,
    });
  }
}

app.get('/api/search', handleSearch);
app.get('/search', handleSearch);

// Autocomplete search suggestions
app.get('/api/suggest', async (req, res) => {
  try {
    const q = String(req.query.q || '').trim();
    if (q.length < 1) {
      return res.json([]);
    }

    const catalog = await queryProducts({ sort: 'lowest' });
    const outcome = smartSearchProducts(catalog, q);
    const items = outcome.results.slice(0, 8).map((p) => ({
      product_id: p.product_id,
      product_name: p.product_name,
      brand: p.brand,
      category_name: p.category_name,
      best_price: p.best_price,
      cheaper_platform: p.cheaper_platform,
    }));
    res.json(items);
  } catch (err) {
    console.error('Suggest error:', err.message);
    res.status(500).json({ error: 'Failed to load suggestions' });
  }
});

// Browse / filter / sort all products
app.get('/api/products', async (req, res) => {
  try {
    const { q, category, minPrice, maxPrice, sort } = req.query;
    const products = await queryProducts({ q, category, minPrice, maxPrice, sort });
    res.json(products);
  } catch (err) {
    console.error('Products error:', err.message);
    res.status(500).json({ error: 'Failed to load products' });
  }
});

// Single product detail
app.get('/api/products/:id', async (req, res) => {
  try {
    const productId = Number(req.params.id);
    if (!Number.isInteger(productId) || productId <= 0) {
      return res.status(400).json({ error: 'Invalid product ID' });
    }
    const products = await queryProducts({ productId });
    if (products.length === 0) {
      return res.status(404).json({ error: 'Product not found' });
    }
    res.json(products[0]);
  } catch (err) {
    console.error('Product detail error:', err.message);
    res.status(500).json({ error: 'Failed to load product' });
  }
});

// Auth: Register
app.post('/api/auth/register', async (req, res) => {
  try {
    const { name, email, password } = req.body || {};
    const cleanName = typeof name === 'string' ? name.trim() : '';
    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';

    if (!cleanName || !cleanEmail || !password) {
      return res.status(400).json({ error: 'Name, email, and password are required' });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters' });
    }
    if (!JWT_SECRET) {
      return res.status(500).json({ error: 'Server JWT_SECRET is not configured' });
    }

    const [existing] = await dbPromise.query('SELECT user_id FROM Users WHERE email = ?', [cleanEmail]);
    if (existing.length > 0) {
      return res.status(409).json({ error: 'An account with this email already exists' });
    }

    const passwordHash = await bcrypt.hash(String(password), 10);
    const [result] = await dbPromise.query(
      'INSERT INTO Users (name, email, password_hash) VALUES (?, ?, ?)',
      [cleanName, cleanEmail, passwordHash]
    );

    const user = { id: result.insertId, name: cleanName, email: cleanEmail };
    const token = jwt.sign(user, JWT_SECRET, { expiresIn: '7d' });

    res.status(201).json({ token, user });
  } catch (err) {
    console.error('Register error:', err.message);
    res.status(500).json({ error: 'Registration failed' });
  }
});

// Auth: Login
app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body || {};
    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';

    if (!cleanEmail || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }
    if (!JWT_SECRET) {
      return res.status(500).json({ error: 'Server JWT_SECRET is not configured' });
    }

    const [rows] = await dbPromise.query(
      'SELECT user_id, name, email, password_hash FROM Users WHERE email = ?',
      [cleanEmail]
    );
    if (rows.length === 0) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const record = rows[0];
    const isMatch = await bcrypt.compare(String(password), record.password_hash);
    if (!isMatch) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const user = { id: record.user_id, name: record.name, email: record.email };
    const token = jwt.sign(user, JWT_SECRET, { expiresIn: '7d' });

    res.json({ token, user });
  } catch (err) {
    console.error('Login error:', err.message);
    res.status(500).json({ error: 'Login failed' });
  }
});

// Auth: Current user
app.get('/api/auth/me', authenticateToken, (req, res) => {
  res.json({ user: { id: req.user.id, name: req.user.name, email: req.user.email } });
});

// Per-user Wishlist (protected)
app.get('/api/wishlist', authenticateToken, async (req, res) => {
  try {
    const items = await queryProducts({ wishlistUserId: req.user.id });
    res.json(items);
  } catch (err) {
    console.error('Wishlist GET error:', err.message);
    res.status(500).json({ error: 'Failed to load wishlist' });
  }
});

app.post('/api/wishlist', authenticateToken, async (req, res) => {
  try {
    const productId = Number(req.body?.product_id);
    if (!Number.isInteger(productId) || productId <= 0) {
      return res.status(400).json({ error: 'Valid product_id is required' });
    }

    const [productExists] = await dbPromise.query('SELECT product_id FROM Products WHERE product_id = ?', [productId]);
    if (productExists.length === 0) {
      return res.status(404).json({ error: 'Product not found' });
    }

    await dbPromise.query(
      'INSERT IGNORE INTO Wishlist (user_id, product_id) VALUES (?, ?)',
      [req.user.id, productId]
    );

    const items = await queryProducts({ wishlistUserId: req.user.id });
    res.status(201).json({ message: 'Added to wishlist', wishlist: items });
  } catch (err) {
    console.error('Wishlist POST error:', err.message);
    res.status(500).json({ error: 'Failed to add to wishlist' });
  }
});

app.delete('/api/wishlist/:productId', authenticateToken, async (req, res) => {
  try {
    const productId = Number(req.params.productId);
    if (!Number.isInteger(productId) || productId <= 0) {
      return res.status(400).json({ error: 'Valid productId is required' });
    }

    await dbPromise.query(
      'DELETE FROM Wishlist WHERE user_id = ? AND product_id = ?',
      [req.user.id, productId]
    );

    const items = await queryProducts({ wishlistUserId: req.user.id });
    res.json({ message: 'Removed from wishlist', wishlist: items });
  } catch (err) {
    console.error('Wishlist DELETE error:', err.message);
    res.status(500).json({ error: 'Failed to remove from wishlist' });
  }
});

// Unknown API route -> 404 JSON
app.use('/api', (req, res) => {
  res.status(404).json({ error: `API route not found: ${req.method} ${req.originalUrl}` });
});

// Serve built Vite frontend (dist) and Express 5 SPA catch-all
if (fs.existsSync(distPath)) {
  app.use(express.static(distPath));
}

app.get(/^(?!\/api(?:\/|$)).*/, (req, res) => {
  if (fs.existsSync(indexHtmlPath)) {
    return res.sendFile(indexHtmlPath);
  }
  return res.json({ status: 'ok', message: 'Backend running (frontend dist not built yet)' });
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
