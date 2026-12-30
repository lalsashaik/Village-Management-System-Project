const translateCache = new Map();

const ADDRESS_TERM_REPLACEMENTS = [
  [/\b(?:door\s*no\.?|d\.?\s*no\.?|h\.?\s*no\.?)\b/gi, 'ఇంటి నం.'],
  [/\b(?:plot\s*no\.?)\b/gi, 'ప్లాట్ నం.'],
  [/\b(?:flat\s*no\.?)\b/gi, 'ఫ్లాట్ నం.'],
  [/\b(?:s\/o|son of)\b/gi, 'తండ్రి:'],
  [/\b(?:w\/o|wife of)\b/gi, 'భర్త:'],
  [/\b(?:d\/o|daughter of)\b/gi, 'తండ్రి:'],
  [/\b(?:main\s*center|main\s*centre)\b/gi, 'ప్రధాన సెంటర్'],
  [/\b(?:main\s*road)\b/gi, 'ప్రధాన రహదారి'],
  [/\b(?:bus\s*stand|bus\s*stop)\b/gi, 'బస్ స్టాండ్'],
  [/\b(?:railway\s*station)\b/gi, 'రైల్వే స్టేషన్'],
  [/\b(?:high\s*school)\b/gi, 'ఉన్నత పాఠశాల'],
  [/\b(?:primary\s*school)\b/gi, 'ప్రాథమిక పాఠశాల'],
  [/\b(?:panchayat\s*office|gram\s*panchayat)\b/gi, 'గ్రామ పంచాయతీ కార్యాలయం'],
  [/\b(?:sachivalayam)\b/gi, 'సచివాలయం'],
  [/\b(?:near|nr\.?)\b/gi, 'దగ్గర'],
  [/\b(?:opposite|opp\.?)\b/gi, 'ఎదురుగా'],
  [/\b(?:beside)\b/gi, 'ప్రక్కన'],
  [/\b(?:behind)\b/gi, 'వెనుక'],
  [/\b(?:junction)\b/gi, 'జంక్షన్'],
  [/\b(?:circle)\b/gi, 'సర్కిల్'],
  [/\b(?:center|centre)\b/gi, 'సెంటర్'],
  [/\b(?:street|st\.?)\b/gi, 'వీధి'],
  [/\b(?:road|rd\.?)\b/gi, 'రోడ్డు'],
  [/\b(?:lane)\b/gi, 'సందు'],
  [/\b(?:ward)\b/gi, 'వార్డు'],
  [/\b(?:colony)\b/gi, 'కాలనీ'],
  [/\b(?:nagar)\b/gi, 'నగర్'],
  [/\b(?:temple)\b/gi, 'ఆలయం'],
  [/\b(?:school)\b/gi, 'పాఠశాల'],
  [/\b(?:college)\b/gi, 'కళాశాల'],
  [/\b(?:hospital)\b/gi, 'ఆసుపత్రి'],
  [/\b(?:market)\b/gi, 'మార్కెట్'],
  [/\b(?:bank)\b/gi, 'బ్యాంక్'],
  [/\b(?:village)\b/gi, 'గ్రామం'],
  [/\b(?:mandal)\b/gi, 'మండలం'],
  [/\b(?:district)\b/gi, 'జిల్లా'],
  [/\b(?:andhra\s*pradesh|a\.?\s*p\.?)\b/gi, 'ఆంధ్రప్రదేశ్'],
  [/\b(?:shop)\b/gi, 'దుకాణం'],
  [/\b(?:traders)\b/gi, 'ట్రేడర్స్'],
  [/\b(?:enterprises)\b/gi, 'ఎంటర్‌ప్రైజెస్'],
  [/\b(?:medicals)\b/gi, 'మెడికల్స్'],
  [/\b(?:electronics)\b/gi, 'ఎలక్ట్రానిక్స్'],
  [/\b(?:textiles)\b/gi, 'వస్త్రాలయం'],
  [/\b(?:hardware)\b/gi, 'హార్డ్‌వేర్'],
];

function applyTeluguGlossary(text) {
  let out = String(text || '');
  for (const [pattern, replacement] of ADDRESS_TERM_REPLACEMENTS) {
    out = out.replace(pattern, replacement);
  }
  return out.replace(/\s+/g, ' ').trim();
}

function expandAddressAbbreviationsForApi(text) {
  return String(text || '')
    .replace(/\b(?:D\.?\s*No\.?|H\.?\s*No\.?)\b/gi, 'House Number')
    .replace(/\bOpp\.?\b/gi, 'Opposite')
    .replace(/\bNr\.?\b/gi, 'Near')
    .replace(/\bRd\.?\b/gi, 'Road')
    .replace(/\bSt\.?\b/gi, 'Street')
    .trim();
}

async function transliterateViaInputTools(text) {
  const clean = String(text || '').trim();
  if (!clean || !/[a-zA-Z]/.test(clean)) return clean;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4500);
  try {
    const url = `https://inputtools.google.com/request?text=${encodeURIComponent(
      clean
    )}&itc=te-t-i0-und&num=1&cp=0&cs=1&ie=utf-8&oe=utf-8`;
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': 'Mozilla/5.0' },
    });
    if (!res.ok) return null;
    const json = await res.json();
    const candidate = json?.[1]?.[0]?.[1]?.[0];
    return typeof candidate === 'string' && candidate.trim() ? candidate.trim() : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

async function translateViaMyMemory(text, targetLang = 'te') {
  const clean = String(text || '').trim();
  if (!clean) return null;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4500);
  try {
    const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(
      clean
    )}&langpair=en|${encodeURIComponent(targetLang)}`;
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': 'Mozilla/5.0' },
    });
    if (!res.ok) return null;
    const json = await res.json();
    const translated = String(json?.responseData?.translatedText || '').trim();
    if (!translated || /MYMEMORY WARNING/i.test(translated)) return null;
    return translated;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

async function transliterateRemainingLatinRuns(str) {
  const matches = Array.from(String(str || '').matchAll(/[A-Za-z]+(?:\s+[A-Za-z]+)*/g));
  if (matches.length === 0) return str;
  let result = String(str || '');
  for (const m of matches.reverse()) {
    const phrase = m[0];
    const start = m.index;
    const end = start + phrase.length;
    const replacement = await transliterateViaInputTools(phrase);
    if (replacement) {
      result = `${result.slice(0, start)}${replacement}${result.slice(end)}`;
    }
  }
  return result;
}

export async function translateSingleText(text, targetLang = 'te', { mode = 'general' } = {}) {
  const clean = String(text || '').trim();
  if (!clean) return '';
  if (clean.length > 900) return clean;
  if (!/[a-zA-Z]/.test(clean) || /^[\u0C00-\u0C7F\s\d.,!?•\-:/()]+$/.test(clean)) {
    return clean;
  }

  const cacheKey = `${targetLang}::${mode}::${clean}`;
  if (translateCache.has(cacheKey)) {
    return translateCache.get(cacheKey);
  }

  let finalStr = '';

  if (targetLang === 'te' && mode === 'name') {
    // Names / Organizations: replace known business suffixes first, then phonetic Telugu Input Tools
    const suffixConverted = clean
      .replace(/\bTraders\b/gi, 'ట్రేడర్స్')
      .replace(/\bEnterprises\b/gi, 'ఎంటర్‌ప్రైజెస్')
      .replace(/\bMedicals\b/gi, 'మెడికల్స్')
      .replace(/\bElectronics\b/gi, 'ఎలక్ట్రానిక్స్')
      .replace(/\bTextiles\b/gi, 'టెక్స్‌టైల్స్')
      .replace(/\bShop\b/gi, 'దుకాణం');
    finalStr = (await transliterateRemainingLatinRuns(suffixConverted)) || clean;
  } else if (targetLang === 'te' && (mode === 'address' || mode === 'location')) {
    // Addresses / Locations: expand abbreviations, translate meaningfully via MyMemory,
    // refine with Telugu Address Glossary, then transliterate any leftover village/street names.
    const expanded = expandAddressAbbreviationsForApi(clean);
    const glossaryApplied = applyTeluguGlossary(expanded);

    // If glossary already converted semantic terms cleanly, try MyMemory for full natural phrasing too
    const mm = await translateViaMyMemory(expanded, 'te');
    let candidate = mm && /[\u0C00-\u0C7F]/.test(mm) ? mm : glossaryApplied;
    candidate = applyTeluguGlossary(candidate);
    finalStr = await transliterateRemainingLatinRuns(candidate);
  } else {
    // General UI / dynamic text translation: try MyMemory then Input Tools for residual English words
    const mm = await translateViaMyMemory(clean, targetLang);
    if (mm && /[\u0C00-\u0C7F]/.test(mm)) {
      finalStr = targetLang === 'te' ? await transliterateRemainingLatinRuns(mm) : mm;
    } else if (targetLang === 'te') {
      const gloss = applyTeluguGlossary(clean);
      finalStr = await transliterateRemainingLatinRuns(gloss);
    }
  }

  const out = String(finalStr || '').trim() || clean;
  if (translateCache.size > 3000) {
    const oldestKey = translateCache.keys().next().value;
    if (oldestKey) translateCache.delete(oldestKey);
  }
  translateCache.set(cacheKey, out);
  return out;
}

export async function translateFieldsToTelugu(fields = {}) {
  const entries = Object.entries(fields).filter(([, v]) => {
    const raw = typeof v === 'object' && v !== null ? v.text : v;
    return String(raw || '').trim().length > 0;
  });
  const out = {};
  await Promise.all(
    entries.map(async ([k, v]) => {
      const rawText = typeof v === 'object' && v !== null ? v.text : v;
      const mode = (typeof v === 'object' && v !== null ? v.mode : null) || 'general';
      out[k] = await translateSingleText(String(rawText).trim(), 'te', { mode });
    })
  );
  return out;
}
