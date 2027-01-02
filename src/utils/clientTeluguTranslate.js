import { canUseApiBackend } from '../services/employeeRtdbFallback';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

export const ADDRESS_TERM_REPLACEMENTS = [
  [/\bdoor\s*no\.?\b/gi, 'డోర్ నం.'],
  [/\bd\.?\s*no\.?\b/gi, 'డోర్ నం.'],
  [/\bhouse\s*no\.?\b/gi, 'ఇంటి నం.'],
  [/\bh\.?\s*no\.?\b/gi, 'ఇంటి నం.'],
  [/\bward\s*no\.?\b/gi, 'వార్డు నం.'],
  [/\bmain\s*road\b/gi, 'మెయిన్ రోడ్'],
  [/\bmain\s*center\b|\bmain\s*centre\b/gi, 'మెయిన్ సెంటర్'],
  [/\bbus\s*stand\b/gi, 'బస్ స్టాండ్'],
  [/\bbus\s*stop\b/gi, 'బస్ స్టాప్'],
  [/\bgram\s*panchayat\b|\bgrama\s*panchayat\b/gi, 'గ్రామ పంచాయతీ'],
  [/\bpanchayat\s*office\b/gi, 'పంచాయతీ కార్యాలయం'],
  [/\bpanchayat\b/gi, 'పంచాయతీ'],
  [/\bopposite\b|\bopp\.?\b/gi, 'ఎదురుగా'],
  [/\bnear\b|\bnr\.?\b/gi, 'దగ్గర'],
  [/\bbeside\b|\bnext\s+to\b/gi, 'ప్రక్కన'],
  [/\bbehind\b/gi, 'వెనుక'],
  [/\bin\s+front\s+of\b/gi, 'ముందు'],
  [/\bstreet\b|\bst\.?\b/gi, 'వీధి'],
  [/\bcolony\b/gi, 'కాలనీ'],
  [/\bcenter\b|\bcentre\b/gi, 'సెంటర్'],
  [/\bjunction\b|\bjn\.?\b/gi, 'కూడలి'],
  [/\bcircle\b/gi, 'సర్కిల్'],
  [/\bbazaar\b|\bbazar\b/gi, 'బజార్'],
  [/\bmarket\b/gi, 'మార్కెట్'],
  [/\btemple\b/gi, 'గుడి'],
  [/\bschool\b/gi, 'పాఠశాల'],
  [/\bcollege\b/gi, 'కళాశాల'],
  [/\bhospital\b/gi, 'ఆసుపత్రి'],
  [/\bvillage\b/gi, 'గ్రామం'],
  [/\bhabitation\b/gi, 'గ్రామం / పల్లె'],
  [/\bward\b/gi, 'వార్డు'],
  [/\bmandal\b|\bmdl\.?\b/gi, 'మండలం'],
  [/\bdistrict\b|\bdist\.?\b/gi, 'జిల్లా'],
  [/\broad\b|\brd\.?\b/gi, 'రోడ్'],
  [/\bpin\s*code\b|\bpincode\b/gi, 'పిన్ కోడ్'],
  [/\bshop\b|\bstore\b/gi, 'దుకాణం'],
];

const CLIENT_TRANSLATION_CACHE = new Map();

export function expandAddressAbbreviationsForTranslation(text = '') {
  return String(text || '')
    .replace(/\bD\.?\s*No\.?\b/gi, 'Door No')
    .replace(/\bH\.?\s*No\.?\b/gi, 'House No')
    .replace(/\bW\.?\s*No\.?\b/gi, 'Ward No')
    .replace(/\bSt\.?\b/gi, 'Street')
    .replace(/\bRd\.?\b/gi, 'Road')
    .replace(/\bOpp\.?\b/gi, 'Opposite')
    .replace(/\bNr\.?\b/gi, 'Near')
    .replace(/\bMdl\.?\b/gi, 'Mandal')
    .replace(/\bDist\.?\b/gi, 'District')
    .replace(/\s+/g, ' ')
    .trim();
}

function hasTeluguChars(text) {
  return /[\u0C00-\u0C7F]/.test(String(text || ''));
}

function hasLatinChars(text) {
  return /[A-Za-z]/.test(String(text || ''));
}

function applyAddressGlossaryToRemainingLatin(text = '') {
  let out = String(text || '');
  for (const [pattern, replacement] of ADDRESS_TERM_REPLACEMENTS) {
    out = out.replace(pattern, replacement);
  }
  return out.replace(/\s+/g, ' ').trim();
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 5000) {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
  try {
    return await fetch(url, {
      ...options,
      ...(controller ? { signal: controller.signal } : {}),
    });
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/**
 * Phonetic English -> Telugu script transliteration via Google Input Tools CORS API.
 * Ideal for personal names, father/husband names, shops, and street names.
 */
async function transliterateViaInputToolsClient(text) {
  const clean = String(text || '').trim();
  if (!clean) return '';

  const tokens = clean.split(/(\s+|[,./()-]+)/);
  const wordTokens = Array.from(
    new Set(tokens.filter((tok) => /^[A-Za-z]+(?:'[A-Za-z]+)?$/.test(tok)))
  );
  if (wordTokens.length === 0) return clean;

  const map = new Map();
  await Promise.all(
    wordTokens.map(async (word) => {
      try {
        const url = `https://inputtools.google.com/request?text=${encodeURIComponent(
          word
        )}&itc=te-t-i0-und&num=1&cp=0&cs=1&ie=utf-8&oe=utf-8`;
        const res = await fetchWithTimeout(url, { method: 'GET' }, 4500);
        if (!res.ok) return;
        const json = await res.json();
        if (json?.[0] === 'SUCCESS' && Array.isArray(json?.[1]?.[0]?.[1]) && json[1][0][1][0]) {
          map.set(word, json[1][0][1][0]);
        }
      } catch {
        // Ignore individual word failure
      }
    })
  );

  if (map.size === 0) return '';
  return tokens
    .map((tok) => (map.has(tok) ? map.get(tok) : tok))
    .join('')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Full-phrase English -> Telugu meaning translation via Google Translate GTX CORS API.
 * Ideal for addresses, purposes, announcements, and UI text.
 */
async function translateViaGoogleGtxClient(text) {
  const clean = String(text || '').trim();
  if (!clean) return '';
  try {
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=te&dt=t&q=${encodeURIComponent(
      clean
    )}`;
    const res = await fetchWithTimeout(url, { method: 'GET' }, 5000);
    if (!res.ok) return '';
    const json = await res.json();
    if (!Array.isArray(json?.[0])) return '';
    const joined = json[0]
      .map((seg) => (Array.isArray(seg) ? String(seg[0] || '') : ''))
      .join('')
      .trim();
    return joined;
  } catch {
    return '';
  }
}

export async function translateSingleClientTelugu(text, mode = 'general') {
  const clean = String(text || '').trim();
  if (!clean) return '';
  if (hasTeluguChars(clean) && !hasLatinChars(clean)) return clean;
  if (!hasLatinChars(clean)) return clean;

  const cacheKey = `${mode}::${clean}`;
  if (CLIENT_TRANSLATION_CACHE.has(cacheKey)) {
    return CLIENT_TRANSLATION_CACHE.get(cacheKey);
  }

  let result = '';

  if (mode === 'name') {
    // Names should be phonetically transliterated (e.g. "Ramesh" -> "రమేష్", not literal dictionary meanings)
    result = await transliterateViaInputToolsClient(clean);
    if (!result || !hasTeluguChars(result)) {
      result = await translateViaGoogleGtxClient(clean);
    }
  } else if (mode === 'address' || mode === 'location') {
    const expanded = expandAddressAbbreviationsForTranslation(clean);
    const gtx = await translateViaGoogleGtxClient(expanded);
    if (gtx && hasTeluguChars(gtx)) {
      result = hasLatinChars(gtx) ? applyAddressGlossaryToRemainingLatin(gtx) : gtx;
      // Normalize machine-literal translations into standard Telugu civic terms
      result = result
        .replace(/ఇంటి సంఖ్య/g, 'ఇంటి నం.')
        .replace(/డోర్ సంఖ్య/g, 'డోర్ నం.')
        .replace(/కేంద్రం/g, 'సెంటర్');
    } else {
      const preReplaced = applyAddressGlossaryToRemainingLatin(expanded);
      result = (await transliterateViaInputToolsClient(preReplaced)) || preReplaced;
    }
  } else {
    const gtx = await translateViaGoogleGtxClient(clean);
    if (gtx && hasTeluguChars(gtx)) {
      result = gtx;
    } else {
      result = await transliterateViaInputToolsClient(clean);
    }
  }

  const finalVal = (result && result.trim()) || clean;
  if (hasTeluguChars(finalVal)) {
    CLIENT_TRANSLATION_CACHE.set(cacheKey, finalVal);
  }
  return finalVal;
}

/**
 * Translates an array of English texts into Telugu.
 * Uses the Express `/api/public/translate` backend only when `canUseApiBackend()` is true
 * and valid JSON is returned; otherwise runs direct browser-side translation/transliteration
 * so deployed static Firebase Hosting works identically to local dev.
 */
export async function translateTextsResilient(texts = [], modes = {}) {
  const cleanList = Array.from(
    new Set(texts.map((t) => String(t || '').trim()).filter(Boolean))
  );
  if (cleanList.length === 0) return {};

  if (canUseApiBackend()) {
    try {
      const res = await fetchWithTimeout(
        `${API_BASE}/api/public/translate`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ texts: cleanList, targetLang: 'te', modes }),
        },
        4500
      );
      const ct = String(res.headers.get('content-type') || '').toLowerCase();
      if (res.ok && ct.includes('json')) {
        const data = await res.json();
        const map = data?.translations || {};
        if (Object.keys(map).length > 0) {
          return map;
        }
      }
    } catch {
      // Fall through seamlessly to browser-side translation
    }
  }

  const out = {};
  const chunkSize = 6;
  for (let i = 0; i < cleanList.length; i += chunkSize) {
    const chunk = cleanList.slice(i, i + chunkSize);
    await Promise.all(
      chunk.map(async (item) => {
        const mode = modes?.[item] || 'general';
        const translated = await translateSingleClientTelugu(item, mode);
        if (translated) {
          out[item] = translated;
        }
      })
    );
  }
  return out;
}
