import { getFirebaseAdmin } from '../config/firebaseAdmin.js';

/**
 * Resolves verified State, District, Constituency, Mandal, Village/Panchayat, and optional Part names
 * from Firebase RTDB (`locations/`, `mappings/`, `geography_metadata`, `geography-constituency-map`).
 */
export async function resolveFirebaseLocationHierarchy({
  scopeLevel: rawScope = 'village',
  districtId,
  mandalId,
  villageId,
  constituencyId,
  partId,
  partName: providedPartName,
  existingFolderId = null,
}) {
  const { db, configured, error } = getFirebaseAdmin();
  if (!configured || !db) {
    throw new Error(`Firebase Admin SDK unavailable: ${error}`);
  }

  const normalizedScope = String(rawScope || 'village').toLowerCase();
  const scopeLevel = normalizedScope === 'panchayat' ? 'village' : normalizedScope;

  // State / Higher Administration scope (Super Admin statewide announcements, CM/Deputy CM media)
  if (scopeLevel === 'state' || scopeLevel === 'higher_admin') {
    return {
      scopeLevel: 'state',
      scopeKey: 'andhra_pradesh',
      districtId: null,
      districtName: 'Andhra Pradesh',
      mandalId: null,
      mandalName: null,
      villageId: null,
      villageName: 'Andhra Pradesh (Statewide)',
      panchayatId: 'andhra_pradesh',
      constituencyId: null,
      constituencyName: null,
      partId: 'general',
      partName: 'General',
      existingFolderId: existingFolderId || null,
    };
  }

  // Constituency scope (Assembly / Parliamentary constituency)
  if (scopeLevel === 'constituency') {
    if (!constituencyId) {
      throw new Error('constituencyId is required for Constituency-level records.');
    }
    const [asmSnap, parlSnap, normSnap] = await Promise.all([
      db.ref(`geography-constituency-map/assembly-constituencies/${constituencyId}`).get(),
      db.ref(`geography-constituency-map/parliamentary-constituencies/${constituencyId}`).get(),
      db.ref(`locations/constituencies/${constituencyId}`).get(),
    ]);
    const cVal = asmSnap.exists()
      ? asmSnap.val()
      : parlSnap.exists()
      ? parlSnap.val()
      : normSnap.exists()
      ? normSnap.val()
      : null;

    if (!cVal) {
      throw new Error(`Constituency "${constituencyId}" could not be verified in Firebase.`);
    }

    const assocDistrict =
      districtId ||
      (Array.isArray(cVal.associatedDistricts) ? cVal.associatedDistricts[0] : null) ||
      (Array.isArray(cVal.districtIds) ? cVal.districtIds[0] : null) ||
      null;
    const cName = cVal?.names?.en || cVal?.constituencyName || constituencyId;

    return {
      scopeLevel: 'constituency',
      scopeKey: constituencyId,
      districtId: assocDistrict,
      districtName: assocDistrict || 'Andhra Pradesh',
      mandalId: null,
      mandalName: null,
      villageId: null,
      villageName: cName,
      panchayatId: constituencyId,
      constituencyId,
      constituencyName: cName,
      partId: 'general',
      partName: 'General',
      existingFolderId: existingFolderId || null,
    };
  }

  if (!districtId) {
    throw new Error('districtId is required.');
  }

  // Resolve District Name (English + Telugu from locations or geography_metadata)
  let districtName = null;
  let districtNameTe = null;
  const distSnap = await db.ref(`locations/districts/${districtId}`).get();
  if (distSnap.exists() && distSnap.val()?.status === 'active') {
    const dv = distSnap.val();
    districtName = dv.districtName;
    districtNameTe = dv.districtNameTe || dv.names?.te || null;
  }
  const legacyDistNamesSnap = await db.ref(`geography_metadata/${districtId}/names`).get();
  if (legacyDistNamesSnap.exists()) {
    const ln = legacyDistNamesSnap.val() || {};
    if (!districtName && ln.en) districtName = ln.en;
    if (!districtNameTe && ln.te) districtNameTe = ln.te;
  } else if (!districtName) {
    const legacyCheck = await db.ref(`geography_metadata/${districtId}`).get();
    if (legacyCheck.exists()) districtName = districtId;
  }

  if (!districtName) {
    throw new Error(`District "${districtId}" could not be verified in Firebase.`);
  }

  if (scopeLevel === 'district') {
    return {
      scopeLevel: 'district',
      scopeKey: districtId,
      districtId,
      districtName,
      districtNameTe,
      mandalId: null,
      mandalName: null,
      mandalNameTe: null,
      villageId: null,
      villageName: `${districtName} District`,
      villageNameTe: null,
      panchayatId: districtId,
      constituencyId: null,
      constituencyName: null,
      partId: 'general',
      partName: 'General',
      existingFolderId: existingFolderId || null,
    };
  }

  if (!mandalId) {
    throw new Error('mandalId is required for Mandal and Village levels.');
  }

  // Resolve Mandal Name (English + Telugu)
  let mandalName = null;
  let mandalNameTe = null;
  const mandalSnap = await db.ref(`locations/mandals/${mandalId}`).get();
  if (
    mandalSnap.exists() &&
    mandalSnap.val()?.status === 'active' &&
    mandalSnap.val()?.districtId === districtId
  ) {
    const mv = mandalSnap.val();
    mandalName = mv.mandalName;
    mandalNameTe = mv.mandalNameTe || mv.names?.te || null;
  }
  const legacyMandalSnap = await db.ref(`geography_metadata/${districtId}/${mandalId}`).get();
  if (legacyMandalSnap.exists()) {
    const lm = legacyMandalSnap.val() || {};
    if (!mandalName) mandalName = lm.names?.en || mandalId;
    if (!mandalNameTe && lm.names?.te) mandalNameTe = lm.names.te;
  }

  if (!mandalName) {
    throw new Error(`Mandal "${mandalId}" under "${districtId}" could not be verified in Firebase.`);
  }

  if (scopeLevel === 'mandal') {
    return {
      scopeLevel: 'mandal',
      scopeKey: `${districtId}__${mandalId}`,
      districtId,
      districtName,
      districtNameTe,
      mandalId,
      mandalName,
      mandalNameTe,
      villageId: null,
      villageName: `${mandalName} Mandal`,
      villageNameTe: null,
      panchayatId: mandalId,
      constituencyId: null,
      constituencyName: null,
      partId: 'general',
      partName: 'General',
      existingFolderId: existingFolderId || null,
    };
  }

  // Village / Panchayat level requires District -> Mandal -> Village
  if (!villageId) {
    throw new Error('villageId is required for Village-level records.');
  }

  let villageName = null;
  let villageNameTe = null;
  let panchayatId = villageId;

  const [villageSnap, panchayatSnap, mappedVillageSnap, mappedPanchayatSnap, legacyVillageSnap, vmsProfileSnap] =
    await Promise.all([
      db.ref(`locations/villages/${villageId}`).get(),
      db.ref(`locations/panchayats/${villageId}`).get(),
      db.ref(`mappings/mandalVillages/${mandalId}/${villageId}`).get(),
      db.ref(`mappings/mandalPanchayats/${mandalId}/${villageId}`).get(),
      db.ref(`geography_metadata/${districtId}/${mandalId}/${villageId}`).get(),
      db.ref(`vms/panchayatProfiles/${villageId}`).get().catch(() => null),
    ]);

  if (villageSnap.exists()) {
    const v = villageSnap.val();
    if (v.mandalId === mandalId && v.districtId === districtId) {
      villageName = v.villageName;
      villageNameTe = v.villageNameTe || v.names?.te || null;
      panchayatId = v.gramPanchayatId || villageId;
    }
  } else if (mappedVillageSnap.exists()) {
    const mv = mappedVillageSnap.val();
    villageName = mv.villageName;
    villageNameTe = mv.villageNameTe || mv.names?.te || null;
    panchayatId = mv.gramPanchayatId || villageId;
  } else if (panchayatSnap.exists()) {
    const p = panchayatSnap.val();
    if (p.mandalId === mandalId && p.districtId === districtId) {
      villageName = p.panchayatName;
      villageNameTe = p.panchayatNameTe || p.names?.te || null;
      panchayatId = p.panchayatId || villageId;
    }
  } else if (mappedPanchayatSnap.exists()) {
    const mp = mappedPanchayatSnap.val();
    villageName = mp.panchayatName;
    villageNameTe = mp.panchayatNameTe || mp.names?.te || null;
    panchayatId = mp.panchayatId || villageId;
  }

  if (legacyVillageSnap.exists()) {
    const lv = legacyVillageSnap.val() || {};
    if (!villageName) {
      villageName = lv.names?.en || villageId;
      panchayatId = villageId;
    }
    if (!villageNameTe && lv.names?.te) {
      villageNameTe = lv.names.te;
    }
  }

  if (vmsProfileSnap?.exists()) {
    const vp = vmsProfileSnap.val() || {};
    if (vp.nameTe && String(vp.nameTe).trim()) {
      villageNameTe = String(vp.nameTe).trim();
    }
  }

  if (!villageName) {
    throw new Error(
      `Location hierarchy (${districtId} -> ${mandalId} -> ${villageId}) could not be verified in Firebase.`
    );
  }

  const normalizedPartId =
    partId && !['all', 'common', 'general', 'none'].includes(String(partId).toLowerCase())
      ? String(partId).trim()
      : 'general';

  let resolvedPartName = 'General';
  if (normalizedPartId !== 'general') {
    const partSnap = await db.ref(`locations/parts/${villageId}/${normalizedPartId}`).get();
    if (partSnap.exists()) {
      resolvedPartName = partSnap.val()?.partName || normalizedPartId;
    } else if (providedPartName && String(providedPartName).trim()) {
      resolvedPartName = String(providedPartName).trim();
    } else {
      resolvedPartName = normalizedPartId;
    }
  }

  return {
    scopeLevel: 'village',
    scopeKey: villageId,
    districtId,
    districtName,
    districtNameTe,
    mandalId,
    mandalName,
    mandalNameTe,
    villageId,
    villageName,
    villageNameTe,
    panchayatId,
    constituencyId: null,
    constituencyName: null,
    partId: normalizedPartId,
    partName: resolvedPartName,
    existingFolderId: existingFolderId || null,
  };
}
