import {
  ref,
  get,
  query,
  orderByChild,
  equalTo,
  onValue,
} from 'firebase/database';
import { database, firebaseProjectInfo } from '../config/firebase';

const CACHE_TTL_MS = 5 * 60 * 1000;
const cache = new Map();

function getCached(key) {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.ts > CACHE_TTL_MS) {
    cache.delete(key);
    return null;
  }
  return entry.value;
}

function setCached(key, value) {
  cache.set(key, { value, ts: Date.now() });
  return value;
}

export function clearLocationCache() {
  cache.clear();
}

export function getFirebaseRuntimeInfo() {
  return firebaseProjectInfo;
}

/**
 * Legacy adapter for the existing `geography_metadata` node on `vms-ap` RTDB.
 * Used automatically only if normalized `locations/` paths are not yet published/readable.
 */
async function fetchLegacyGeographyMetadata() {
  const cached = getCached('legacy:geography_metadata');
  if (cached) return cached;

  const snap = await get(ref(database, 'geography_metadata'));
  if (!snap.exists()) return null;
  return setCached('legacy:geography_metadata', snap.val());
}

/**
 * Returns fixed state metadata from Firebase `locations/states/andhra_pradesh`
 * with clean Andhra Pradesh constant metadata fallback.
 */
export async function getStateInfo() {
  const cached = getCached('state:ap');
  if (cached) return cached;

  try {
    const snap = await get(ref(database, 'locations/states/andhra_pradesh'));
    if (snap.exists()) {
      return setCached('state:ap', snap.val());
    }
  } catch {
    // Fallback to fixed state identity if state node rules are pending
  }

  return setCached('state:ap', {
    stateId: 'andhra_pradesh',
    stateCode: '28',
    name: 'Andhra Pradesh',
    nameTe: 'ఆంధ్రప్రదేశ్',
    code: 'AP',
    country: 'India',
    status: 'active',
  });
}

/**
 * Fetches active districts dynamically from Firebase RTDB using indexed status query.
 * Falls back transparently to existing `geography_metadata` on `vms-ap` if normalized
 * `locations/districts` has not yet been deployed/published.
 */
export async function getDistricts() {
  const cached = getCached('districts:active');
  if (cached) return cached;

  let normalizedError = null;
  try {
    const districtsQuery = query(
      ref(database, 'locations/districts'),
      orderByChild('status'),
      equalTo('active')
    );
    const snap = await get(districtsQuery);

    if (snap.exists()) {
      const data = snap.val();
      const list = Object.values(data)
        .filter((d) => d && d.status === 'active')
        .sort((a, b) => (a.districtName || '').localeCompare(b.districtName || ''));
      if (list.length > 0) {
        return setCached('districts:active', {
          items: list,
          sourceMode: 'normalized-rtdb',
        });
      }
    }
  } catch (err) {
    normalizedError = err;
  }

  // Query live `geography_metadata` node on `vms-ap` when `locations/districts` is empty or pending
  const legacy = await fetchLegacyGeographyMetadata().catch(() => null);
  if (legacy) {
    const items = Object.keys(legacy)
      .filter((k) => k !== 'names' && k !== 'placeholder-none')
      .map((key) => ({
        districtId: key,
        districtCode: null,
        districtName: legacy[key]?.names?.en || key,
        districtNameTe: legacy[key]?.names?.te || null,
        stateId: 'andhra_pradesh',
        status: 'active',
        source: 'vms-ap RTDB (geography_metadata)',
      }))
      .sort((a, b) => a.districtName.localeCompare(b.districtName));

    return setCached('districts:active', {
      items,
      sourceMode: 'legacy-geography-metadata',
      warning: null,
    });
  }

  if (normalizedError) {
    throw normalizedError;
  }

  return { items: [], sourceMode: 'normalized-rtdb' };
}

/**
 * Fetches active mandals mapped to a specific district via `mappings/districtMandals/{districtId}`.
 * Avoids downloading all mandals across the state.
 */
export async function getMandalsByDistrict(districtId) {
  if (!districtId) return { items: [], sourceMode: 'normalized-rtdb' };

  const cacheKey = `mandals:${districtId}`;
  const cached = getCached(cacheKey);
  if (cached) return cached;

  try {
    const snap = await get(ref(database, `mappings/districtMandals/${districtId}`));
    if (snap.exists()) {
      const raw = snap.val();
      const items = Object.values(raw)
        .filter((m) => m && m.status === 'active')
        .sort((a, b) => (a.mandalName || '').localeCompare(b.mandalName || ''));
      return setCached(cacheKey, { items, sourceMode: 'normalized-rtdb' });
    }
  } catch {
    // Fallback to legacy `geography_metadata`
  }

  const legacy = await fetchLegacyGeographyMetadata().catch(() => null);
  if (legacy && legacy[districtId]) {
    const distNode = legacy[districtId];
    const items = Object.keys(distNode)
      .filter((k) => k !== 'names' && k !== 'placeholder-none')
      .map((key) => ({
        mandalId: key,
        mandalCode: null,
        mandalName: distNode[key]?.names?.en || key,
        mandalNameTe: distNode[key]?.names?.te || null,
        districtId,
        status: 'active',
        source: 'vms-ap RTDB (geography_metadata)',
      }))
      .sort((a, b) => a.mandalName.localeCompare(b.mandalName));

    return setCached(cacheKey, {
      items,
      sourceMode: 'legacy-geography-metadata',
    });
  }

  return setCached(cacheKey, { items: [], sourceMode: 'normalized-rtdb' });
}

/**
 * Fetches active Gram Panchayats mapped to a specific mandal via `mappings/mandalPanchayats/{mandalId}`.
 */
export async function getPanchayatsByMandal(districtId, mandalId) {
  if (!districtId || !mandalId) return { items: [], sourceMode: 'normalized-rtdb' };

  const cacheKey = `panchayats:${districtId}:${mandalId}`;
  const cached = getCached(cacheKey);
  if (cached) return cached;

  try {
    const snap = await get(ref(database, `mappings/mandalPanchayats/${mandalId}`));
    if (snap.exists()) {
      const raw = snap.val();
      const items = Object.values(raw)
        .filter((p) => p && p.status === 'active')
        .sort((a, b) =>
          (a.panchayatName || '').localeCompare(b.panchayatName || '')
        );
      return setCached(cacheKey, { items, sourceMode: 'normalized-rtdb' });
    }
  } catch {
    // Fallback to legacy `geography_metadata`
  }

  const legacy = await fetchLegacyGeographyMetadata().catch(() => null);
  const resolvedDist =
    legacy && legacy[districtId]?.[mandalId]
      ? districtId
      : legacy && legacy[mandalId]?.[districtId]
      ? mandalId
      : districtId;
  const resolvedMandal =
    resolvedDist === mandalId && legacy?.[mandalId]?.[districtId] ? districtId : mandalId;

  if (legacy && legacy[resolvedDist] && legacy[resolvedDist][resolvedMandal]) {
    const mandalNode = legacy[resolvedDist][resolvedMandal];
    const items = Object.keys(mandalNode)
      .filter((k) => k !== 'names' && k !== 'placeholder-none')
      .map((key) => ({
        panchayatId: key,
        panchayatCode: null,
        panchayatName: mandalNode[key]?.names?.en || key,
        panchayatNameTe: mandalNode[key]?.names?.te || null,
        districtId: resolvedDist,
        mandalId: resolvedMandal,
        status: 'active',
        source: 'vms-ap RTDB (geography_metadata)',
      }))
      .sort((a, b) => a.panchayatName.localeCompare(b.panchayatName));

    return setCached(cacheKey, {
      items,
      sourceMode: 'legacy-geography-metadata',
    });
  }

  return setCached(cacheKey, { items: [], sourceMode: 'normalized-rtdb' });
}

/**
 * Fetches active villages mapped to a specific mandal via `mappings/mandalVillages/{mandalId}`.
 */
export async function getVillagesByMandal(mandalId) {
  if (!mandalId) return [];

  const cacheKey = `mandalVillages:${mandalId}`;
  const cached = getCached(cacheKey);
  if (cached) return cached;

  try {
    const snap = await get(ref(database, `mappings/mandalVillages/${mandalId}`));
    if (snap.exists()) {
      const items = Object.values(snap.val())
        .filter((v) => v && v.status === 'active')
        .sort((a, b) => (a.villageName || '').localeCompare(b.villageName || ''));
      return setCached(cacheKey, items);
    }
  } catch {
    return [];
  }

  return [];
}

export async function getPartsByVillage(villageId) {
  if (!villageId) return [];
  const cacheKey = `villageParts:${villageId}`;
  const cached = getCached(cacheKey);
  if (cached) return cached;

  try {
    const snap = await get(ref(database, `locations/parts/${villageId}`));
    if (snap.exists()) {
      const items = Object.entries(snap.val())
        .map(([key, val]) => ({
          partId: val?.partId || key,
          partName: val?.partName || key,
          status: val?.status || 'active',
        }))
        .filter((p) => p.status === 'active')
        .sort((a, b) => a.partName.localeCompare(b.partName));
      return setCached(cacheKey, items);
    }
  } catch {
    return [];
  }

  return [];
}

/**
 * Validates that a District -> Mandal -> Panchayat hierarchy exists and is active in Firebase RTDB.
 */
export async function validateLocationHierarchy(districtId, mandalId, panchayatId) {
  if (!districtId || !mandalId || !panchayatId) {
    return {
      isValid: false,
      error: 'Please select District, Mandal, and Panchayat.',
    };
  }

  try {
    const [districtsRes, mandalsRes, panchayatsRes] = await Promise.all([
      getDistricts(),
      getMandalsByDistrict(districtId),
      getPanchayatsByMandal(districtId, mandalId),
    ]);

    const district = districtsRes.items.find((d) => d.districtId === districtId);
    if (!district || district.status !== 'active') {
      return {
        isValid: false,
        error: 'Selected district is unavailable or inactive.',
      };
    }

    const mandal = mandalsRes.items.find((m) => m.mandalId === mandalId);
    if (!mandal || mandal.status !== 'active') {
      return {
        isValid: false,
        error: 'Selected mandal does not belong to the selected district.',
      };
    }

    const panchayat = panchayatsRes.items.find((p) => p.panchayatId === panchayatId);
    if (!panchayat || panchayat.status !== 'active') {
      return {
        isValid: false,
        error: 'Selected panchayat does not belong to the selected mandal.',
      };
    }

    return {
      isValid: true,
      error: null,
      district,
      mandal,
      panchayat,
      sourceMode: panchayatsRes.sourceMode,
    };
  } catch (err) {
    return {
      isValid: false,
      error: err?.message || 'Unable to verify location with Firebase Realtime Database.',
    };
  }
}

/**
 * Loads detailed context for the Location Landing Page:
 * District, Mandal, Panchayat, mapped Revenue Villages (`panchayatVillages`),
 * Revenue Division, and Assembly/Parliamentary Constituency mappings.
 */
export async function getLocationLandingDetails(districtId, mandalId, panchayatId) {
  const check = await validateLocationHierarchy(districtId, mandalId, panchayatId);
  if (!check.isValid) {
    return check;
  }

  const state = await getStateInfo();

  if (check.sourceMode === 'legacy-geography-metadata') {
    let assemblyConstituencies = [];
    let parliamentaryConstituencies = [];
    try {
      const geoMapSnap = await get(ref(database, 'geography-constituency-map')).catch(() => null);
      if (geoMapSnap?.exists()) {
        const geoMap = geoMapSnap.val() || {};
        const normTok = (v) => String(v || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '');
        const distToks = new Set([normTok(districtId), normTok(check.district?.districtName)].filter(Boolean));
        const mndToks = new Set([normTok(mandalId), normTok(check.mandal?.mandalName)].filter(Boolean));
        const vilToks = new Set([normTok(panchayatId), normTok(check.panchayat?.panchayatName)].filter(Boolean));

        const matchesGeoNode = (node) => {
          if (!node || typeof node !== 'object') return false;
          const vills = Array.isArray(node.associatedVillages) ? node.associatedVillages : [];
          if (vills.some((v) => vilToks.has(normTok(v?.villageName)) && (!mndToks.size || mndToks.has(normTok(v?.parentMandal))))) {
            return true;
          }
          const mnds = Array.isArray(node.associatedMandals) ? node.associatedMandals : [];
          if (mnds.some((m) => mndToks.has(normTok(m?.mandalName)) && (!distToks.size || distToks.has(normTok(m?.parentDistrict))))) {
            return true;
          }
          return false;
        };

        assemblyConstituencies = Object.entries(geoMap['assembly-constituencies'] || {})
          .filter(([, n]) => matchesGeoNode(n))
          .map(([id, n]) => ({
            constituencyId: id,
            constituencyName: n?.names?.en || id,
            constituencyNameTe: n?.names?.te || '',
          }));

        parliamentaryConstituencies = Object.entries(geoMap['parliamentary-constituencies'] || {})
          .filter(([, n]) => matchesGeoNode(n))
          .map(([id, n]) => ({
            constituencyId: id,
            constituencyName: n?.names?.en || id,
            constituencyNameTe: n?.names?.te || '',
          }));
      }
    } catch {
      // Ignore optional constituency read failure
    }

    return {
      isValid: true,
      state,
      district: check.district,
      mandal: check.mandal,
      panchayat: check.panchayat,
      revenueDivision: null,
      mappedVillages: [],
      assemblyConstituencies,
      parliamentaryConstituencies,
      sourceMode: 'legacy-geography-metadata',
    };
  }

  // Fetch full entity records and relational mappings in parallel
  const [
    districtSnap,
    mandalSnap,
    panchayatSnap,
    panchayatVillagesSnap,
    panchayatAcSnap,
    mandalAcSnap,
    panchayatPcSnap,
    mandalPcSnap,
  ] = await Promise.all([
    get(ref(database, `locations/districts/${districtId}`)).catch(() => null),
    get(ref(database, `locations/mandals/${mandalId}`)).catch(() => null),
    get(ref(database, `locations/panchayats/${panchayatId}`)).catch(() => null),
    get(ref(database, `mappings/panchayatVillages/${panchayatId}`)).catch(() => null),
    get(ref(database, `mappings/panchayatAssemblyConstituencies/${panchayatId}`)).catch(() => null),
    get(ref(database, `mappings/mandalAssemblyConstituencies/${mandalId}`)).catch(() => null),
    get(ref(database, `mappings/panchayatParliamentaryConstituencies/${panchayatId}`)).catch(() => null),
    get(ref(database, `mappings/mandalParliamentaryConstituencies/${mandalId}`)).catch(() => null),
  ]);

  const fullDistrict = districtSnap?.exists() ? districtSnap.val() : check.district;
  const fullMandal = mandalSnap?.exists() ? mandalSnap.val() : check.mandal;
  const fullPanchayat = panchayatSnap?.exists() ? panchayatSnap.val() : check.panchayat;

  let revenueDivision = null;
  if (fullMandal?.revenueDivisionId) {
    const divSnap = await get(
      ref(database, `locations/revenueDivisions/${fullMandal.revenueDivisionId}`)
    ).catch(() => null);
    if (divSnap?.exists()) {
      revenueDivision = divSnap.val();
    }
  }

  const mappedVillages = panchayatVillagesSnap?.exists()
    ? Object.values(panchayatVillagesSnap.val()).filter((v) => v && v.status === 'active')
    : [];

  const assemblyConstituencies = panchayatAcSnap?.exists()
    ? Object.values(panchayatAcSnap.val())
    : mandalAcSnap?.exists()
    ? Object.values(mandalAcSnap.val())
    : [];

  const parliamentaryConstituencies = panchayatPcSnap?.exists()
    ? Object.values(panchayatPcSnap.val())
    : mandalPcSnap?.exists()
    ? Object.values(mandalPcSnap.val())
    : [];

  return {
    isValid: true,
    state,
    district: fullDistrict,
    mandal: fullMandal,
    panchayat: fullPanchayat,
    revenueDivision,
    mappedVillages,
    assemblyConstituencies,
    parliamentaryConstituencies,
    sourceMode: 'normalized-rtdb',
  };
}

/**
 * Optional real-time listener for active districts that returns an unsubscribe function.
 */
export function subscribeToActiveDistricts(onData, onError) {
  const districtsQuery = query(
    ref(database, 'locations/districts'),
    orderByChild('status'),
    equalTo('active')
  );
  return onValue(
    districtsQuery,
    (snap) => {
      if (!snap.exists()) {
        onData([]);
        return;
      }
      const list = Object.values(snap.val())
        .filter((d) => d && d.status === 'active')
        .sort((a, b) => (a.districtName || '').localeCompare(b.districtName || ''));
      onData(list);
    },
    onError
  );
}

/**
 * Returns verified Telugu name when Telugu is selected and verified data exists;
 * otherwise falls back to English.
 */
export function getLocalizedLocationName(englishName, teluguName, language = 'en') {
  if (language === 'te' && teluguName && teluguName.trim()) {
    return teluguName;
  }
  return englishName || '';
}
