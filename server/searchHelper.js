// Pure URL slug extraction and forgiving search helpers (never scrapes external sites)

const STOP_WORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'for', 'with', 'in', 'on', 'at', 'to', 'of', 'by',
  'from', 'new', 'latest', 'model', 'edition', 'series', 'online', 'buy', 'price',
  'india', 'amazon', 'flipkart', 'ref', 'dp', 'gp', 'product', 'p', 's', 'k',
  'black', 'white', 'blue', 'green', 'red', 'gold', 'silver', 'pink', 'grey', 'gray',
  'purple', 'yellow', 'titanium', 'midnight', 'starlight', 'space', 'natural',
  'unlocked', 'warranty', 'official', 'original', 'best', 'sale', 'offer',
]);

const CATEGORY_SYNONYMS = {
  Phones: ['phone', 'phones', 'mobile', 'mobiles', 'smartphone', 'smartphones', 'iphone', 'galaxy', 'oneplus', 'pixel', 'redmi', 'realme'],
  Laptops: ['laptop', 'laptops', 'macbook', 'notebook', 'notebooks', 'ultrabook', 'pc', 'computer', 'gaming'],
  Headphones: ['headphone', 'headphones', 'earphone', 'earphones', 'earbud', 'earbuds', 'airpod', 'airpods', 'headset', 'audio', 'tws', 'anc'],
  Watches: ['watch', 'watches', 'smartwatch', 'smartwatches', 'fitness', 'tracker', 'band', 'wearable', 'wearables'],
  TVs: ['tv', 'tvs', 'television', 'televisions', 'oled', 'qled', 'uhd', 'bravia', 'smarttv'],
  'Home Appliances': ['appliance', 'appliances', 'home', 'vacuum', 'airfryer', 'fryer', 'ac', 'fridge', 'refrigerator', 'washer', 'washing', 'purifier', 'microwave', 'cooker'],
  Fashion: ['fashion', 'shoe', 'shoes', 'sneaker', 'sneakers', 'jeans', 'shirt', 'wallet', 'sunglass', 'sunglasses', 'backpack', 'bag', 'clothing', 'wear'],
};

export function isProductUrl(raw) {
  const s = String(raw || '').trim();
  if (!/^https?:\/\//i.test(s) && !/^(www\.)?(amazon|amzn|flipkart|fkrt)\./i.test(s)) {
    return false;
  }
  try {
    const u = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`);
    return /(amazon|amzn|flipkart|fkrt)/i.test(u.hostname);
  } catch {
    return false;
  }
}

export function extractQueryFromUrl(rawUrl) {
  const input = String(rawUrl || '').trim();
  try {
    const u = new URL(/^https?:\/\//i.test(input) ? input : `https://${input}`);
    const segments = u.pathname.split('/').filter(Boolean);

    // Check query param (?q=... or ?k=...) first for search URLs
    const qParam = u.searchParams.get('k') || u.searchParams.get('q');
    if (segments.length <= 1 && qParam) {
      return cleanText(decodeURIComponent(qParam.replace(/\+/g, ' ')));
    }

    // Amazon: /<slug>/dp/<ASIN>  |  Flipkart: /<slug>/p/<itemId>
    let slug = '';
    const dpIdx = segments.findIndex((seg) => seg.toLowerCase() === 'dp' || seg.toLowerCase() === 'gp' || seg.toLowerCase() === 'p');
    if (dpIdx > 0) {
      slug = segments[dpIdx - 1];
    } else if (segments.length > 0) {
      // Pick the longest descriptive segment
      slug = segments.reduce((best, cur) => (cur.length > best.length ? cur : best), '');
    }

    const decoded = decodeURIComponent(slug)
      .replace(/[-_+]/g, ' ')
      .replace(/\bB0[A-Z0-9]{8}\b/gi, ' ')
      .replace(/\bitm[a-z0-9]+\b/gi, ' ');

    return cleanText(decoded);
  } catch {
    return '';
  }
}

export function cleanText(str) {
  return String(str || '')
    .replace(/['"`]/g, '')
    .replace(/[^a-zA-Z0-9\s.+&-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function tokenize(str, { dropStopWords = true } = {}) {
  const cleaned = cleanText(str).toLowerCase();
  if (!cleaned) return [];
  const rawTokens = cleaned.split(/\s+/).filter(Boolean);
  const filtered = dropStopWords ? rawTokens.filter((t) => !STOP_WORDS.has(t) && t.length > 1) : rawTokens;
  // Deduplicate while preserving order
  const seen = new Set();
  const out = [];
  for (const t of filtered) {
    if (!seen.has(t)) {
      seen.add(t);
      out.push(t);
    }
  }
  return out;
}

export function levenshtein(a, b) {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const dp = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = 0; i <= a.length; i++) dp[i][0] = i;
  for (let j = 0; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[a.length][b.length];
}

function tokenMatchesField(token, fieldWords) {
  for (const word of fieldWords) {
    if (word === token) return true;
    if (token.length >= 3 && word.includes(token)) return true;
    if (word.length >= 3 && token.includes(word)) return true;
  }
  return false;
}

function tokenFuzzyMatchesField(token, fieldWords) {
  const maxDist = token.length <= 4 ? 1 : token.length <= 7 ? 2 : 3;
  for (const word of fieldWords) {
    if (word.length < 3) continue;
    if (word.includes(token) || (token.length >= 4 && word.startsWith(token.slice(0, 3)))) {
      return 0.85;
    }
    const dist = levenshtein(token, word);
    if (dist <= maxDist) {
      return 1 - dist / Math.max(token.length, word.length);
    }
  }
  return 0;
}

export function findCategoryFromTokens(tokens) {
  for (const token of tokens) {
    for (const [category, words] of Object.entries(CATEGORY_SYNONYMS)) {
      if (words.some((w) => w === token || (token.length >= 4 && w.startsWith(token)))) {
        return category;
      }
    }
  }
  // Fuzzy check on category names/synonyms
  for (const token of tokens) {
    if (token.length < 4) continue;
    for (const [category, words] of Object.entries(CATEGORY_SYNONYMS)) {
      for (const w of words) {
        if (w.length >= 4 && levenshtein(token, w) <= 1) {
          return category;
        }
      }
    }
  }
  return null;
}

/**
 * Forgiving in-memory ranking over products already loaded from parameterized MySQL queries.
 * Order of match strategies:
 *   1. All tokens match (AND) across product_name, brand, category_name
 *   2. Subset/scored token match (useful for noisy Amazon/Flipkart URL slugs)
 *   3. Typo-tolerant fuzzy match
 *   4. Category synonym fallback
 *   5. Empty + 6 suggested products ("Not in demo catalog")
 */
export function smartSearchProducts(allProducts, rawInput) {
  const input = String(rawInput || '').trim();
  const isUrl = isProductUrl(input);
  const extracted = isUrl ? extractQueryFromUrl(input) : cleanText(input);
  const tokens = tokenize(extracted, { dropStopWords: isUrl });
  const effectiveTokens = tokens.length > 0 ? tokens : tokenize(extracted, { dropStopWords: false });

  if (effectiveTokens.length === 0) {
    return {
      results: [],
      match_type: 'none',
      is_url: isUrl,
      extracted_query: extracted,
      not_in_catalog: true,
      suggestions: pickSuggestions(allProducts, 6),
    };
  }

  // Precompute searchable tokens per product
  const indexed = allProducts.map((p) => {
    const haystack = `${p.product_name} ${p.brand} ${p.category_name}`.toLowerCase();
    const fieldWords = haystack.split(/[^a-z0-9]+/).filter(Boolean);
    return { product: p, haystack, fieldWords };
  });

  // 1. Exact ALL-word match (case-insensitive, substring-friendly)
  const exactAll = indexed.filter(({ haystack }) =>
    effectiveTokens.every((t) => haystack.includes(t))
  );
  if (exactAll.length > 0) {
    // Also check if query is a phrase match for sorting priority
    const phrase = extracted.toLowerCase();
    exactAll.sort((a, b) => {
      const aPhrase = a.product.product_name.toLowerCase().includes(phrase) ? 1 : 0;
      const bPhrase = b.product.product_name.toLowerCase().includes(phrase) ? 1 : 0;
      if (aPhrase !== bPhrase) return bPhrase - aPhrase;
      return (a.product.best_price ?? 0) - (b.product.best_price ?? 0);
    });
    return {
      results: exactAll.map((x) => x.product),
      match_type: isUrl ? 'url_exact' : 'exact',
      is_url: isUrl,
      extracted_query: extracted,
      not_in_catalog: false,
      suggestions: [],
    };
  }

  // 2. For multi-word queries / URL slugs: check if >= 2 key tokens match (or >= 50% of tokens for URLs)
  if (effectiveTokens.length >= 2) {
    const minNeeded = isUrl ? Math.min(2, effectiveTokens.length) : effectiveTokens.length;
    const partialScored = indexed
      .map((item) => {
        let hits = 0;
        let nameHits = 0;
        const nameLower = item.product.product_name.toLowerCase();
        for (const t of effectiveTokens) {
          if (item.haystack.includes(t)) {
            hits++;
            if (nameLower.includes(t)) nameHits++;
          }
        }
        return { product: item.product, hits, nameHits };
      })
      .filter((x) => x.hits >= minNeeded)
      .sort((a, b) => b.hits - a.hits || b.nameHits - a.nameHits);

    if (partialScored.length > 0) {
      return {
        results: partialScored.map((x) => x.product),
        match_type: isUrl ? 'url_partial' : 'partial',
        is_url: isUrl,
        extracted_query: extracted,
        not_in_catalog: false,
        suggestions: [],
      };
    }
  }

  // 3. Typo-tolerant fuzzy match across all tokens
  const fuzzyScored = indexed
    .map((item) => {
      let totalScore = 0;
      let matchedCount = 0;
      for (const t of effectiveTokens) {
        if (tokenMatchesField(t, item.fieldWords)) {
          totalScore += 1;
          matchedCount++;
        } else {
          const score = tokenFuzzyMatchesField(t, item.fieldWords);
          if (score > 0.55) {
            totalScore += score;
            matchedCount++;
          }
        }
      }
      const coverage = matchedCount / effectiveTokens.length;
      return { product: item.product, totalScore, matchedCount, coverage };
    })
    .filter((x) => (effectiveTokens.length === 1 ? x.matchedCount === 1 : x.coverage >= 0.6))
    .sort((a, b) => b.totalScore - a.totalScore);

  if (fuzzyScored.length > 0) {
    return {
      results: fuzzyScored.map((x) => x.product),
      match_type: 'fuzzy',
      is_url: isUrl,
      extracted_query: extracted,
      not_in_catalog: false,
      suggestions: [],
    };
  }

  // 4. Category synonym fallback
  const matchedCategory = findCategoryFromTokens(effectiveTokens);
  if (matchedCategory) {
    const catResults = allProducts.filter(
      (p) => p.category_name.toLowerCase() === matchedCategory.toLowerCase()
    );
    if (catResults.length > 0) {
      return {
        results: catResults,
        match_type: 'category_fallback',
        fallback_category: matchedCategory,
        is_url: isUrl,
        extracted_query: extracted,
        not_in_catalog: false,
        suggestions: [],
      };
    }
  }

  // 5. Nothing matched -> "Not in demo catalog" + 6 suggested products
  return {
    results: [],
    match_type: 'none',
    is_url: isUrl,
    extracted_query: extracted,
    not_in_catalog: true,
    suggestions: pickSuggestions(allProducts, 6),
  };
}

function pickSuggestions(allProducts, count = 6) {
  // Prefer highest savings products across different categories for variety
  const sorted = [...allProducts].sort((a, b) => (b.savings || 0) - (a.savings || 0));
  const picked = [];
  const usedCategories = new Set();

  for (const p of sorted) {
    if (picked.length >= count) break;
    if (!usedCategories.has(p.category_name)) {
      picked.push(p);
      usedCategories.add(p.category_name);
    }
  }
  for (const p of sorted) {
    if (picked.length >= count) break;
    if (!picked.some((x) => x.product_id === p.product_id)) {
      picked.push(p);
    }
  }
  return picked;
}
