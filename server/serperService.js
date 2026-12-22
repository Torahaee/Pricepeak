// Serper Google Shopping API integration with MySQL cache (gl: "in", hl: "en")
// Never invents, hardcodes, or copies prices across platforms.

const SERPER_ENDPOINT = 'https://google.serper.dev/shopping';
const DEFAULT_CACHE_TTL_HOURS = 24;
const DEFAULT_TIMEOUT_MS = 8000;
const CACHE_VERSION = 'v2';

const ACCESSORY_KEYWORDS = [
  'back cover', 'phone cover', 'mobile cover', 'case cover', 'cover for', 'case for',
  'flip cover', 'silicone case', 'bumper case', 'hard case', 'soft case',
  'screen guard', 'tempered glass', 'screen protector', 'camera lens', 'lens protector',
  'skin', 'decal', 'wrap', 'pouch', 'sleeve', 'holder', 'stand', 'mount',
  'charger', 'adapter', 'charging cable', 'usb cable', 'data cable', 'power bank',
  'replacement ear', 'ear pad', 'earpad', 'ear cushion', 'headband', 'strap', 'watch band',
  'replacement band', 'remote', 'box only', 'empty box', 'dummy',
];

const VARIANT_WORDS = ['ultra', 'pro', 'plus', 'max', 'mini', 'fe', 'lite', 'se', 'neo', 'air'];

export function normalizeCacheKey(rawQuery) {
  const base = String(rawQuery || '')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ')
    .slice(0, 240);
  return base ? `${CACHE_VERSION}:${base}` : '';
}

export function parseInrPrice(rawPrice) {
  if (typeof rawPrice === 'number') {
    return Number.isFinite(rawPrice) && rawPrice > 0 ? rawPrice : null;
  }
  const str = String(rawPrice || '');
  const match = str.replace(/,/g, '').match(/(\d+(?:\.\d{1,2})?)/);
  if (!match) return null;
  const num = Number(match[1]);
  return Number.isFinite(num) && num > 0 ? num : null;
}

export function detectPlatform(item) {
  const source = String(item?.source || '').toLowerCase();
  const link = String(item?.link || '').toLowerCase();

  // Exclude Shopsy (Flipkart's separate budget marketplace)
  if (source.includes('shopsy') || link.includes('shopsy')) {
    return null;
  }

  if (source.includes('amazon') || link.includes('amazon.in') || link.includes('amazon.')) {
    return 'Amazon';
  }
  if (source.includes('flipkart') || link.includes('flipkart.com') || link.includes('flipkart.')) {
    return 'Flipkart';
  }
  return null;
}

export function isAccessoryTitle(title, query) {
  const t = String(title || '').toLowerCase();
  const q = String(query || '').toLowerCase();

  for (const kw of ACCESSORY_KEYWORDS) {
    // Allow if the user explicitly searched for this accessory
    if (q.includes(kw)) continue;
    if (t.includes(kw)) return true;
  }
  return false;
}

function extractCoreTokens(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\b(new|latest|with|for|and|the|black|white|blue|green|red|silver|gold|grey|gray|onyx|amber|yellow|violet|cream|cobalt|pink|purple|titanium|graphite|starlight|midnight|mah|gb|tb|rom|ram|5g|4g|lte|smartphone|mobile|phone|wireless|bluetooth|india|smartbuy)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .filter((w) => w.length >= 2);
}

/**
 * Checks whether a candidate title matches the user's searched model & variant
 * (e.g. rejects "Samsung Galaxy S24 FE" or "S24 Ultra" when user asked for "Samsung Galaxy S24").
 */
export function matchesQueryModelAndVariant(title, query) {
  const titleLower = String(title || '').toLowerCase();
  const queryLower = String(query || '').toLowerCase();

  if (isAccessoryTitle(titleLower, queryLower)) {
    return false;
  }

  const queryTokens = extractCoreTokens(queryLower);
  const titleTokens = extractCoreTokens(titleLower);
  if (queryTokens.length === 0) return true;

  // Every core query token must appear in the title
  const allPresent = queryTokens.every((qt) =>
    titleTokens.some((tt) => tt === qt || tt.includes(qt) || qt.includes(tt))
  );
  if (!allPresent) return false;

  // Reject mismatched variant words (e.g. "ultra"/"fe"/"pro"/"plus") that were NOT in the query
  for (const v of VARIANT_WORDS) {
    const qHas = queryLower.split(/[^a-z0-9]+/).includes(v);
    const tHas = titleLower.split(/[^a-z0-9]+/).includes(v);
    if (tHas && !qHas) return false;
  }

  return true;
}

function normalizeTitleKey(title) {
  const tLower = String(title || '').toLowerCase();
  const tokens = extractCoreTokens(tLower).slice(0, 5);
  const variants = VARIANT_WORDS.filter((v) => tLower.split(/[^a-z0-9]+/).includes(v));
  return [...tokens, ...variants].join(' ');
}

function formatLiveGroup(group, index) {
  const amazonPrice = group.amazon ? group.amazon.price : null;
  const flipkartPrice = group.flipkart ? group.flipkart.price : null;
  const prices = [amazonPrice, flipkartPrice].filter((v) => v !== null);
  const bestPrice = prices.length > 0 ? Math.min(...prices) : null;
  const maxPrice = prices.length > 0 ? Math.max(...prices) : null;
  const savings = prices.length === 2 ? Math.round((maxPrice - bestPrice) * 100) / 100 : 0;

  let cheaperPlatform = null;
  if (amazonPrice !== null && flipkartPrice !== null) {
    cheaperPlatform = amazonPrice < flipkartPrice ? 'Amazon' : flipkartPrice < amazonPrice ? 'Flipkart' : 'Tie';
  } else if (amazonPrice !== null) {
    cheaperPlatform = 'Amazon';
  } else if (flipkartPrice !== null) {
    cheaperPlatform = 'Flipkart';
  }

  const savingsPercent = maxPrice && maxPrice > 0 && savings > 0 ? Math.round((savings / maxPrice) * 1000) / 10 : 0;
  const displayTitle = group.amazon?.title || group.flipkart?.title || 'Product';
  const brandGuess = displayTitle.split(' ')[0] || 'Live';

  return {
    product_id: -(index + 1),
    product_name: displayTitle,
    brand: brandGuess,
    image_url: group.amazon?.imageUrl || group.flipkart?.imageUrl || null,
    description: 'Live shopping result fetched from Google Shopping (India) via Serper.',
    category_id: 0,
    category_name: 'Live Result',
    amazon_price: amazonPrice,
    amazon_url: group.amazon?.link || null,
    flipkart_price: flipkartPrice,
    flipkart_url: group.flipkart?.link || null,
    best_price: bestPrice,
    max_price: maxPrice,
    cheaper_platform: cheaperPlatform,
    savings,
    savings_percent: savingsPercent,
    price_label: 'live price',
    source: 'serper_live',
  };
}

export async function ensureSearchCacheTable(dbPromise) {
  await dbPromise.query(`
    CREATE TABLE IF NOT EXISTS SearchCache (
      cache_key VARCHAR(255) PRIMARY KEY,
      query_text VARCHAR(255) NOT NULL,
      results_json LONGTEXT NOT NULL,
      source VARCHAR(50) NOT NULL DEFAULT 'serper_live',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      expires_at DATETIME NOT NULL
    )
  `);
}

export async function getCachedSearch(dbPromise, query) {
  const key = normalizeCacheKey(query);
  if (!key) return null;

  const [rows] = await dbPromise.query(
    `SELECT results_json, source, created_at
     FROM SearchCache
     WHERE cache_key = ? AND expires_at > NOW()
     LIMIT 1`,
    [key]
  );

  if (!rows || rows.length === 0) return null;
  try {
    const parsed = JSON.parse(rows[0].results_json);
    if (!Array.isArray(parsed)) return null;
    return {
      results: parsed,
      source: rows[0].source,
      cached_at: rows[0].created_at,
    };
  } catch {
    return null;
  }
}

export async function saveCachedSearch(dbPromise, query, results, ttlHours = DEFAULT_CACHE_TTL_HOURS) {
  const key = normalizeCacheKey(query);
  if (!key || !Array.isArray(results) || results.length === 0) return;

  await dbPromise.query(
    `INSERT INTO SearchCache (cache_key, query_text, results_json, source, created_at, expires_at)
     VALUES (?, ?, ?, 'serper_live', NOW(), DATE_ADD(NOW(), INTERVAL ? HOUR))
     ON DUPLICATE KEY UPDATE
       query_text = VALUES(query_text),
       results_json = VALUES(results_json),
       source = VALUES(source),
       created_at = NOW(),
       expires_at = DATE_ADD(NOW(), INTERVAL ? HOUR)`,
    [key, String(query).trim().slice(0, 250), JSON.stringify(results), ttlHours, ttlHours]
  );
}

async function callSerperShopping(query, apiKey, timeoutMs = DEFAULT_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(SERPER_ENDPOINT, {
      method: 'POST',
      headers: {
        'X-API-KEY': apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        q: String(query).trim(),
        gl: 'in',
        hl: 'en',
        num: 40,
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      console.warn(`Serper HTTP ${response.status}:`, errText.slice(0, 200));
      return { ok: false, reason: `http_${response.status}`, items: [] };
    }

    const data = await response.json();
    const shopping = Array.isArray(data?.shopping) ? data.shopping : [];
    return { ok: true, reason: 'ok', items: shopping };
  } catch (err) {
    const reason = err?.name === 'AbortError' ? 'timeout' : 'network_error';
    console.warn(`Serper fetch failed (${reason}):`, err?.message || err);
    return { ok: false, reason, items: [] };
  } finally {
    clearTimeout(timer);
  }
}

function extractCandidates(shoppingItems, userQuery, { platformOnly = null, strictVariant = false } = {}) {
  const out = [];
  for (const item of shoppingItems) {
    const platform = detectPlatform(item);
    if (!platform) continue;
    if (platformOnly && platform !== platformOnly) continue;

    const title = String(item?.title || '').trim();
    if (!title) continue;
    if (isAccessoryTitle(title, userQuery)) continue;
    if (strictVariant && !matchesQueryModelAndVariant(title, userQuery)) continue;

    const price = parseInrPrice(item.price);
    if (price === null) continue;

    out.push({
      platform,
      title,
      price,
      link: item.link || null,
      imageUrl: item.imageUrl || null,
    });
  }
  return out;
}

/**
 * Fetches live Amazon & Flipkart prices from Serper Shopping API (India: gl="in", hl="en").
 * If the general query has no Flipkart listing, runs a second Flipkart-specific query
 * and filters strictly for matching model/variant (never accessories).
 * Never invents, hardcodes, or copies prices across platforms.
 */
export async function fetchLivePricesFromSerper(query, { timeoutMs = DEFAULT_TIMEOUT_MS } = {}) {
  const apiKey = String(process.env.SERPER_API_KEY || '').trim();
  if (!apiKey) {
    return { ok: false, reason: 'missing_api_key', results: [] };
  }

  const cleanQuery = String(query).trim();
  const primary = await callSerperShopping(cleanQuery, apiKey, timeoutMs);
  if (!primary.ok) {
    return { ok: false, reason: primary.reason, results: [] };
  }

  let candidates = extractCandidates(primary.items, cleanQuery, { strictVariant: false });

  // Second query specifically targeting Flipkart if none found in general search
  const hasFlipkart = candidates.some((c) => c.platform === 'Flipkart');
  if (!hasFlipkart && !cleanQuery.toLowerCase().includes('flipkart')) {
    const fkResp = await callSerperShopping(`${cleanQuery} flipkart`, apiKey, timeoutMs);
    if (fkResp.ok && fkResp.items.length > 0) {
      const fkCandidates = extractCandidates(fkResp.items, cleanQuery, {
        platformOnly: 'Flipkart',
        strictVariant: true,
      });
      if (fkCandidates.length > 0) {
        candidates = [...candidates, ...fkCandidates];
      }
    }
  }

  if (candidates.length === 0) {
    return { ok: true, reason: 'no_amazon_flipkart_hits', results: [] };
  }

  // Group matching products across Amazon & Flipkart by normalized model + variant key
  const groups = new Map();
  for (const c of candidates) {
    const groupKey = normalizeTitleKey(c.title) || c.title.toLowerCase();
    if (!groups.has(groupKey)) {
      groups.set(groupKey, { amazon: null, flipkart: null });
    }
    const g = groups.get(groupKey);
    if (c.platform === 'Amazon') {
      if (!g.amazon || c.price < g.amazon.price) g.amazon = c;
    } else if (c.platform === 'Flipkart') {
      if (!g.flipkart || c.price < g.flipkart.price) g.flipkart = c;
    }
  }

  const formatted = Array.from(groups.values())
    .map((g, idx) => formatLiveGroup(g, idx))
    .sort((a, b) => {
      // Put two-platform side-by-side comparisons first, then lowest price
      const aBoth = a.amazon_price !== null && a.flipkart_price !== null ? 1 : 0;
      const bBoth = b.amazon_price !== null && b.flipkart_price !== null ? 1 : 0;
      if (aBoth !== bBoth) return bBoth - aBoth;
      return (a.best_price ?? 0) - (b.best_price ?? 0);
    });

  return { ok: true, reason: 'ok', results: formatted };
}
