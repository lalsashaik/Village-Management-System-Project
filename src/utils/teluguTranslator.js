const STORAGE_CACHE_KEY = 'vms_ap_te_auto_cache_v1';
const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

/**
 * Built-in static English -> Telugu dictionary for instant zero-latency UI translation
 * and verified domain terms even before network translation completes.
 */
export const TELUGU_UI_DICTIONARY = {
  // Header & Navigation
  'Home': 'హోమ్',
  'Services': 'సేవలు',
  'Schemes': 'పథకాలు',
  'Grievances': 'ఫిర్యాదులు',
  'Announcements': 'ప్రకటనలు',
  'News & Events': 'వార్తలు & కార్యక్రమాలు',
  'Administration': 'పరిపాలన',
  'Staff Profiles': 'సిబ్బంది వివరాలు',
  'Administration & Governance Directory': 'పరిపాలన మరియు పాలనా వివరాలు',
  'Village Level Administration': 'గ్రామ స్థాయి పరిపాలన',
  'Sachivalayam Staff': 'సచివాలయ సిబ్బంది',
  'Back to Administration Cards': 'పరిపాలన కార్డులకు తిరిగి వెళ్ళండి',
  'Back to Staff Categories': 'సిబ్బంది విభాగాలకు తిరిగి వెళ్ళండి',
  'All Sections': 'అన్ని విభాగాలు',
  'Current Administration': 'ప్రస్తుత పరిపాలన',
  'Historical Tenure Lists': 'గత మరియు ప్రస్తుత పదవీకాల జాబితాలు',
  'Higher Administration': 'ఉన్నత పరిపాలన',
  'District Level Administration': 'జిల్లా స్థాయి పరిపాలన',
  'Mandal Level Administration': 'మండల స్థాయి పరిపాలన',
  'Panchayat Administration': 'పంచాయతీ పరిపాలన',
  'List of Chief Ministers': 'ముఖ్యమంత్రుల జాబితా',
  'List of Chief Ministers of Andhra Pradesh': 'ఆంధ్రప్రదేశ్ ముఖ్యమంత్రుల జాబితా',
  'List of Panchayat Raj Ministers': 'పంచాయతీ రాజ్ మంత్రుల జాబితా',
  'List of Village Sarpanchs': 'గ్రామ సర్పంచుల జాబితా',
  'Gram Panchayat Governing Body': 'గ్రామ పంచాయతీ పాలకవర్గం',
  'Ward Members Committee': 'వార్డు సభ్యుల కమిటీ',
  'Panchayat Staff': 'పంచాయతీ సిబ్బంది',
  'Village Secretariat (Sachivalayam) Staff': 'గ్రామ సచివాలయ సిబ్బంది',
  'Present / Incumbent': 'ప్రస్తుత పదవిలో ఉన్నవారు',
  'Former': 'మాజీ',
  'Tenure Period': 'పదవీకాలం',
  'Duration': 'వ్యవధి',
  'Status': 'స్థితి',
  'About Panchayat': 'పంచాయతీ గురించి',
  'About': 'వివరాలు',
  'About Mana Ooru Portal': 'మన ఊరు పోర్టల్ గురించి',
  'About Web Team': 'వెబ్ టీమ్ గురించి',
  'Downloads': 'డౌన్‌లోడ్లు',
  'Administrative Details': 'పరిపాలనా వివరాలు',
  'Back to Home': 'హోమ్‌కు తిరిగి వెళ్ళండి',
  'Back to Village Portal': 'గ్రామ పోర్టల్‌కు తిరిగి వెళ్ళండి',
  'Facilities': 'సదుపాయాలు',
  'Gallery': 'గ్యాలరీ',
  'Contact': 'సంప్రదించండి',
  'Change Location': 'గ్రామం మార్చండి',
  'Government of Andhra Pradesh': 'ఆంధ్రప్రదేశ్ ప్రభుత్వం',
  'Chief Minister': 'ముఖ్యమంత్రి',
  'Deputy Chief Minister': 'ఉప ముఖ్యమంత్రి',

  // Hero / Carousel / Village Overview Card
  'Welcome': 'స్వాగతం',
  'Welcome to': 'స్వాగతం',
  'Village Overview': 'గ్రామ సమాచారం',
  'Panchayat Overview': 'పంచాయతీ సమాచారం',
  'District': 'జిల్లా',
  'Mandal': 'మండలం',
  'Village': 'గ్రామం',
  'Gram Panchayat': 'గ్రామ పంచాయతీ',
  'Secretariat Code': 'సచివాలయం కోడ్',
  'Postal Code': 'పోస్టల్ కోడ్',
  'Postal / PIN Code': 'పిన్ కోడ్',
  'PIN Code': 'పిన్ కోడ్',
  'Revenue Division': 'రెవెన్యూ డివిజన్',
  'Panchayat Type': 'పంచాయతీ రకం',
  'Office Address': 'కార్యాలయ చిరునామా',
  'Explore Services': 'సేవలు చూడండి',
  'Latest Notices': 'తాజా ప్రకటనలు',
  'View Notifications': 'ప్రకటనలు చూడండి',
  'Explore Information': 'సమాచారం చూడండి',
  'Live Updates': 'తాజా సమాచారం',
  'Live': 'లైవ్',
  'Photo Highlights': 'ఫోటో హైలైట్స్',
  'Photo Gallery': 'ఫోటో గ్యాలరీ',
  'View All Gallery': 'అన్ని ఫోటోలు చూడండి',
  'View All': 'అన్నీ చూడండి',
  'Key Highlights & Reminders': 'ముఖ్యమైన విశేషాలు & గుర్తుంచుకోవాల్సినవి',
  'Contact Number': 'సంప్రదింపు నంబర్',
  'Official Mail ID': 'అధికారిక మెయిల్ ఐడి',
  'Office & Contact': 'కార్యాలయం & సంప్రదింపు',
  'View in Maps': 'మ్యాప్స్‌లో చూడండి',
  'Fit Image': 'సరిపోల్చు (Fit)',
  'Fill Frame': 'విస్తరించు (Expand)',
  'Auto Fit': 'స్వీయ సర్దుబాటు (Auto)',
  'Pause Slideshow': 'స్లైడ్‌షో ఆపు',
  'Play Slideshow': 'స్లైడ్‌షో ప్రారంభించు',
  'No Published Photos Yet': 'ఇంకా ఫోటోలు ప్రచురించబడలేదు',

  // Notifications & Quick Access
  'Public Notices': 'ప్రజా ప్రకటనలు',
  'Latest Notifications & Updates': 'తాజా ప్రకటనలు & సమాచారం',
  'All': 'అన్నీ',
  'General': 'సాధారణ',
  'Panchayat': 'పంచాయతీ',
  'Village Development': 'గ్రామాభివృద్ధి',
  'Education': 'విద్య',
  'Schools & Education': 'పాఠశాలలు & విద్య',
  'Schools': 'పాఠశాలలు',
  'Libraries': 'గ్రంథాలయాలు',
  'Other Education Facilities': 'ఇతర విద్యా సౌకర్యాలు',
  'Anganwadi': 'అంగన్‌వాడీ',
  'Back to Facilities': 'సౌకర్యాలకు తిరిగి వెళ్ళండి',
  'Water Resources': 'నీటి వనరులు',
  'Horticulture': 'ఉద్యానవన',
  'Animal Husbandry': 'పశుసంవర్ధక',
  'Health & Sanitation': 'ఆరోగ్యం & పారిశుద్ధ్యం',
  'Infrastructure': 'మౌలిక సదుపాయాలు',
  'Other Basic & Important Facilities': 'ఇతర ప్రాథమిక & ముఖ్యమైన సౌకర్యాలు',
  'View Full Details': 'పూర్తి వివరాలు చూడండి',
  'Agriculture': 'వ్యవసాయం',
  'Horticulture': 'ఉద్యానవన',
  'Animal Husbandry': 'పశుసంవర్ధక',
  'Welfare': 'సంక్షేమం',
  'Emergency': 'అత్యవసరం',
  'Government Scheme': 'ప్రభుత్వ పథకం',
  'Tender': 'టెండర్',
  'View Details': 'వివరాలు చూడండి',
  'No Published Notifications Yet': 'ఇంకా ప్రకటనలు ప్రచురించబడలేదు',
  'Load More Updates': 'మరిన్ని ప్రకటనలు చూడండి',
  'Explore Your Panchayat': 'మీ పంచాయతీ సేవలు',
  'Quick Access Services': 'త్వరిత సేవలు',
  'Public Directory': 'ప్రజా సంప్రదింపులు',
  'Important Contacts': 'ముఖ్యమైన ఫోన్ నంబర్లు',
  'Associated Revenue Villages': 'సంబంధిత రెవెన్యూ గ్రామాలు',
  'Assembly Constituency': 'అసెంబ్లీ నియోజకవర్గం',
  'Parliamentary Constituency': 'పార్లమెంటరీ నియోజకవర్గం',
  'Loading Panchayat Portal...': 'గ్రామ పంచాయతీ పోర్టల్ లోడ్ అవుతోంది...',
  'Panchayat Office Location': 'పంచాయతీ కార్యాలయ స్థానం',
  'Discover local information, public facilities, community updates and essential services.':
    'స్థానిక సమాచారం, ప్రజా సదుపాయాలు, గ్రామ ప్రకటనలు మరియు అవసరమైన సేవలను ఒకే చోట తెలుసుకోండి.',
  'Discover village facilities, community updates, government schemes, and essential citizen services in one place.':
    'గ్రామ సదుపాయాలు, ప్రకటనలు, ప్రభుత్వ పథకాలు మరియు ప్రజా సేవలను ఒకే చోట తెలుసుకోండి.',
};

const memoryCache = new Map();
const listeners = new Set();
const pendingQueue = new Set();
let flushTimer = null;

function hydrateFromStorage() {
  if (typeof window === 'undefined') return;
  try {
    const raw = window.localStorage.getItem(STORAGE_CACHE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      Object.entries(parsed).forEach(([k, v]) => {
        if (typeof v === 'string' && v.trim()) {
          memoryCache.set(k, v);
        }
      });
    }
  } catch {
    // ignore storage errors
  }
}

hydrateFromStorage();

function persistToStorage() {
  if (typeof window === 'undefined') return;
  try {
    const obj = {};
    const entries = Array.from(memoryCache.entries()).slice(-500);
    entries.forEach(([k, v]) => {
      obj[k] = v;
    });
    window.localStorage.setItem(STORAGE_CACHE_KEY, JSON.stringify(obj));
  } catch {
    // ignore storage quota errors
  }
}

function notifyListeners() {
  listeners.forEach((cb) => {
    try {
      cb();
    } catch {
      // ignore listener errors
    }
  });
}

export function subscribeAutoTranslations(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * Checks if a string contains Telugu Unicode characters.
 */
export function containsTeluguScript(text) {
  return /[\u0C00-\u0C7F]/.test(String(text || ''));
}

async function flushPendingTranslations() {
  flushTimer = null;
  if (pendingQueue.size === 0) return;

  const batch = Array.from(pendingQueue).slice(0, 45);
  batch.forEach((item) => pendingQueue.delete(item));

  try {
    const res = await fetch(`${API_BASE}/api/public/translate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ texts: batch, targetLang: 'te' }),
    });
    if (res.ok) {
      const data = await res.json();
      const map = data?.translations || {};
      let changed = false;
      Object.entries(map).forEach(([orig, translated]) => {
        if (translated && typeof translated === 'string') {
          memoryCache.set(orig, translated);
          changed = true;
        }
      });
      if (changed) {
        persistToStorage();
        notifyListeners();
      }
    }
  } catch {
    // Keep English fallback gracefully when backend is unreachable
  }

  if (pendingQueue.size > 0) {
    flushTimer = setTimeout(flushPendingTranslations, 120);
  }
}

export function enqueueAutoTranslate(text) {
  const clean = String(text || '').trim();
  if (!clean || clean.length > 900) return;
  if (containsTeluguScript(clean) && !/[a-zA-Z]/.test(clean)) return;
  if (!/[a-zA-Z]/.test(clean)) return;
  if (TELUGU_UI_DICTIONARY[clean] || memoryCache.has(clean)) return;

  pendingQueue.add(clean);
  if (!flushTimer) {
    flushTimer = setTimeout(flushPendingTranslations, 50);
  }
}

/**
 * Resolves a string synchronously for the given language:
 * 1. If `language !== 'te'`, return `englishText`.
 * 2. If verified database Telugu `dbTeluguText` exists, ALWAYS return it first.
 * 3. Else check instant static dictionary + memory/localStorage auto-translation cache.
 * 4. If unseen and `queueIfMissing === true`, enqueue background auto-translation from backend.
 */
export function resolveLocalizedText(
  englishText,
  dbTeluguText = null,
  language = 'en',
  queueIfMissing = true
) {
  const en = String(englishText || '').trim();
  const dbTe = String(dbTeluguText || '').trim();

  if (language !== 'te') {
    return en || dbTe;
  }

  if (dbTe) {
    return dbTe;
  }

  if (!en) return '';

  if (TELUGU_UI_DICTIONARY[en]) {
    return TELUGU_UI_DICTIONARY[en];
  }

  const cached = memoryCache.get(en);
  if (cached) {
    return cached;
  }

  if (queueIfMissing) {
    enqueueAutoTranslate(en);
  }

  return en;
}
