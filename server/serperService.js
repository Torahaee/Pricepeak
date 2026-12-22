// Serper Google Shopping API integration with MySQL cache (gl: "in", hl: "en")
// - Parses Indian price formats ("₹1,29,999", "Rs. 65,499.00", etc.); invalid/missing/<=0 -> null
// - Parallel store-specific fallback queries when Amazon or Flipkart is missing
// - In-flight request deduplication & AbortController timeout
// - Never caches 0 prices or failed requests; shorter TTL for incomplete results

const SERPER_ENDPOINT = 'https://google.serper.dev/shopping';
const FULL_CACHE_TTL_HOURS = 24;
const INCOMPLETE_CACHE_TTL_HOURS = 1;
const DEFAULT_TIMEOUT_MS = 7000;
const CACHE_VERSION = 'v3';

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
const STORAGE_REGEX = /\b(32|64|128|256|512)\s*gb\b|\b(1|2)\s*tb\b/i;

// In-flight deduplication map: cacheKey -> Promise<{ ok, reason, results }>
const inFlightRequests = new Map();

export function normalizeCacheKey(rawQuery) {
  const base = String(rawQuery || '')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ')
    .slice(0, 240);
  return base ? `${CACHE_VERSION}:${base}` : '';
}

/**
 * Parses Indian and standard price strings such as "₹1,29,999", "Rs. 65,499.00", "INR 999".
 * Missing, unreadable, negative, or zero values ALWAYS return null (never 0).
 */
export function parseInrPrice(rawPrice) {
  if (rawPrice === null || rawPrice === undefined || rawPrice === '') return null;
  if (typeof rawPrice === 'number') {
    return Number.isFinite(rawPrice) && rawPrice > 0 ? Math.round(rawPrice * 100) / 100 : null;
  }

  const str = String(rawPrice).trim();
  if (!str) return null;

  // Prefer currency-prefixed match when present, otherwise match Indian/international grouped numbers
  const match =
    str.match(/(?:₹|rs\.?|inr)\s*([\d,]+(?:\.\d{1,2})?)/i) ||
    str.match(/\b(\d{1,3}(?:,\d{2,3})+(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?)\b/);

  if (!match) return null;
  const cleaned = match[1].replace(/,/g, '');
  const num = Number(cleaned);
  return Number.isFinite(num) && num > 0 ? Math.round(num * 100) / 100 : null;
}

export function sanitizeValidPrice(value) {
  if (value === null || value === undefined || value === '') return null;
  const num = Number(value);
  return Number.isFinite(num) && num > 0 ? Math.round(num * 100) / 100 : null;
}

export function detectPlatform(item) {
  const source = String(item?.source || '').toLowerCase();
  const link = String(item?.link || '').toLowerCase();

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
    if (q.includes(kw)) continue;
    if (t.includes(kw)) return true;
  }
  return false;
}

function extractStorageToken(text) {
  const m = String(text || '').toLowerCase().match(STORAGE_REGEX);
  return m ? m[0].replace(/\s+/g, '') : null;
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
 * Matches brand, model, storage, and variant strictly, and rejects accessories.
 */
export function matchesQueryModelAndVariant(title, query) {
  const titleLower = String(title || '').toLowerCase();
  const queryLower = String(query || '').toLowerCase();

  if (isAccessoryTitle(titleLower, queryLower)) return false;

  const queryTokens = extractCoreTokens(queryLower);
  const titleTokens = extractCoreTokens(titleLower);
  if (queryTokens.length === 0) return true;

  const allPresent = queryTokens.every((qt) =>
    titleTokens.some((tt) => tt === qt || tt.includes(qt) || qt.includes(tt))
  );
  if (!allPresent) return false;

  // Reject mismatched variant words (e.g. "ultra"/"fe"/"pro"/"plus")
  const qWords = queryLower.split(/[^a-z0-9]+/);
  const tWords = titleLower.split(/[^a-z0-9]+/);
  for (const v of VARIANT_WORDS) {
    if (tWords.includes(v) && !qWords.includes(v)) return false;
  }

  // If the query specifies storage (e.g. 128gb / 256gb), require matching storage when present in title
  const qStorage = extractStorageToken(queryLower);
  const tStorage = extractStorageToken(titleLower);
  if (qStorage && tStorage && qStorage !== tStorage) return false;

  return true;
}

function normalizeTitleKey(title) {
  const tLower = String(title || '').toLowerCase();
  const tokens = extractCoreTokens(tLower).slice(0, 5);
  const variants = VARIANT_WORDS.filter((v) => tLower.split(/[^a-z0-9]+/).includes(v));
  const storage = extractStorageToken(tLower);
  return [...tokens, ...variants, ...(storage ? [storage] : [])].join(' ');
}

function formatLiveGroup(group, index) {
  const amazonPrice = sanitizeValidPrice(group.amazon?.price);
  const flipkartPrice = sanitizeValidPrice(group.flipkart?.price);
  const validPrices = [amazonPrice, flipkartPrice].filter((v) => v !== null);
  const hasBoth = validPrices.length === 2;

  const bestPrice = validPrices.length > 0 ? Math.min(...validPrices) : null;
  const maxPrice = validPrices.length > 0 ? Math.max(...validPrices) : null;
  const savings = hasBoth ? Math.round((maxPrice - bestPrice) * 100) / 100 : 0;

  let cheaperPlatform = null;
  if (hasBoth) {
    cheaperPlatform = amazonPrice < flipkartPrice ? 'Amazon' : flipkartPrice < amazonPrice ? 'Flipkart' : 'Tie';
  }

  const savingsPercent = hasBoth && maxPrice > 0 && savings > 0 ? Math.round((savings / maxPrice) * 1000) / 10 : 0;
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
    amazon_url: amazonPrice !== null ? group.amazon?.link || null : null,
    flipkart_price: flipkartPrice,
    flipkart_url: flipkartPrice !== null ? group.flipkart?.link || null : null,
    best_price: bestPrice,
    max_price: maxPrice,
    cheaper_platform: cheaperPlatform,
    savings,
    savings_percent: savingsPercent,
    price_label: 'live price',
    source: 'serper_live',
  };
}

function hasAnyZeroOrInvalidPrice(results) {
  return results.some((r) => {
    const amzBad = r.amazon_price !== null && r.amazon_price !== undefined && sanitizeValidPrice(r.amazon_price) === null;
    const fkBad = r.flipkart_price !== null && r.flipkart_price !== undefined && sanitizeValidPrice(r.flipkart_price) === null;
    const neither = sanitizeValidPrice(r.amazon_price) === null && sanitizeValidPrice(r.flipkart_price) === null;
    return amzBad || fkBad || neither;
  });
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
    if (!Array.isArray(parsed) || parsed.length === 0) return null;
    // Ignore any cached rows that contain 0 or invalid prices
    if (hasAnyZeroOrInvalidPrice(parsed)) return null;
    return {
      results: parsed,
      source: rows[0].source,
      cached_at: rows[0].created_at,
    };
  } catch {
    return null;
  }
}

export async function saveCachedSearch(dbPromise, query, results) {
  const key = normalizeCacheKey(query);
  if (!key || !Array.isArray(results) || results.length === 0) return;

  // Never cache 0 or invalid prices
  if (hasAnyZeroOrInvalidPrice(results)) return;

  // Complete results (at least one product with both stores) get 24h; incomplete get 1h
  const hasCompletePair = results.some(
    (r) => sanitizeValidPrice(r.amazon_price) !== null && sanitizeValidPrice(r.flipkart_price) !== null
  );
  const ttlHours = hasCompletePair ? FULL_CACHE_TTL_HOURS : INCOMPLETE_CACHE_TTL_HOURS;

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
    return { ok: true, reason: 'ok', items: Array.isArray(data?.shopping) ? data.shopping : [] };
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

async function runLiveSerperSearch(cleanQuery, apiKey, timeoutMs) {
  const primary = await callSerperShopping(cleanQuery, apiKey, timeoutMs);
  if (!primary.ok) {
    return { ok: false, reason: primary.reason, results: [] };
  }

  let candidates = extractCandidates(primary.items, cleanQuery, { strictVariant: false });

  const hasAmazon = candidates.some((c) => c.platform === 'Amazon');
  const hasFlipkart = candidates.some((c) => c.platform === 'Flipkart');
  const queryLower = cleanQuery.toLowerCase();

  // Run missing store-specific fallback queries IN PARALLEL (never duplicate!)
  const fallbackTasks = [];
  if (!hasAmazon && !queryLower.includes('amazon')) {
    fallbackTasks.push(
      callSerperShopping(`${cleanQuery} amazon`, apiKey, timeoutMs).then((resp) => ({
        platform: 'Amazon',
        resp,
      }))
    );
  }
  if (!hasFlipkart && !queryLower.includes('flipkart')) {
    fallbackTasks.push(
      callSerperShopping(`${cleanQuery} flipkart`, apiKey, timeoutMs).then((resp) => ({
        platform: 'Flipkart',
        resp,
      }))
    );
  }

  if (fallbackTasks.length > 0) {
    const settled = await Promise.allSettled(fallbackTasks);
    for (const outcome of settled) {
      if (outcome.status !== 'fulfilled') continue;
      const { platform, resp } = outcome.value;
      if (resp.ok && resp.items.length > 0) {
        const extra = extractCandidates(resp.items, cleanQuery, {
          platformOnly: platform,
          strictVariant: true,
        });
        if (extra.length > 0) {
          candidates = [...candidates, ...extra];
        }
      }
    }
  }

  if (candidates.length === 0) {
    return { ok: true, reason: 'no_amazon_flipkart_hits', results: [] };
  }

  // Group matching products across Amazon & Flipkart by normalized brand/model/variant/storage key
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
    .filter((item) => item.amazon_price !== null || item.flipkart_price !== null)
    .sort((a, b) => {
      const aBoth = a.amazon_price !== null && a.flipkart_price !== null ? 1 : 0;
      const bBoth = b.amazon_price !== null && b.flipkart_price !== null ? 1 : 0;
      if (aBoth !== bBoth) return bBoth - aBoth;
      return (a.best_price ?? Infinity) - (b.best_price ?? Infinity);
    });

  return { ok: true, reason: 'ok', results: formatted };
}

/**
 * Fetches live Amazon & Flipkart prices from Serper Shopping API (India: gl="in", hl="en").
 * Deduplicates simultaneous identical requests so we never fire duplicate Serper calls.
 */
export async function fetchLivePricesFromSerper(query, { timeoutMs = DEFAULT_TIMEOUT_MS } = {}) {
  const apiKey = String(process.env.SERPER_API_KEY || '').trim();
  if (!apiKey) {
    return { ok: false, reason: 'missing_api_key', results: [] };
  }

  const cleanQuery = String(query).trim();
  const dedupeKey = normalizeCacheKey(cleanQuery);
  if (inFlightRequests.has(dedupeKey)) {
    return inFlightRequests.get(dedupeKey);
  }

  const promise = runLiveSerperSearch(cleanQuery, apiKey, timeoutMs).finally(() => {
    inFlightRequests.delete(dedupeKey);
  });
  inFlightRequests.set(dedupeKey, promise);
  return promise;
}
