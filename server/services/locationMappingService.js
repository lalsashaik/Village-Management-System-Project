import { getFirebaseAdmin } from '../config/firebaseAdmin.js';

function assertSuperAdmin(employee) {
  if (employee?.role !== 'super_admin') {
    const err = new Error('Location & Constituency Mapping is strictly restricted to Super Admin.');
    err.statusCode = 403;
    throw err;
  }
}

function cleanNodeKey(val) {
  return String(val || '')
    .trim()
    .replace(/[.#$/[\]]/g, ' ')
    .replace(/\s+/g, ' ');
}

function cleanText(val) {
  return String(val || '').replace(/[<>]/g, '').trim();
}

function requireDb() {
  const { db, configured, error } = getFirebaseAdmin();
  if (!configured || !db) {
    const err = new Error(`Firebase Admin SDK unavailable: ${error}`);
    err.statusCode = 503;
    throw err;
  }
  return db;
}

/**
 * Reads complete Andhra Pradesh geography tree (`geography_metadata`) and constituency mappings
 * (`geography-constituency-map`) from Firebase RTDB.
 */
export async function getLocationMappingMaster(employee) {
  assertSuperAdmin(employee);
  const db = requireDb();

  const [geoSnap, constSnap] = await Promise.all([
    db.ref('geography_metadata').get(),
    db.ref('geography-constituency-map').get(),
  ]);

  const districts = [];
  if (geoSnap.exists()) {
    const root = geoSnap.val() || {};
    Object.entries(root).forEach(([distKey, distObj]) => {
      if (distKey === 'names' || distKey === 'placeholder-none' || !distObj || typeof distObj !== 'object') return;
      const mandals = [];
      Object.entries(distObj).forEach(([mndKey, mndObj]) => {
        if (mndKey === 'names' || mndKey === 'placeholder-none' || !mndObj || typeof mndObj !== 'object') return;
        const villages = [];
        Object.entries(mndObj).forEach(([vKey, vObj]) => {
          if (vKey === 'names' || vKey === 'placeholder-none' || !vObj || typeof vObj !== 'object') return;
          villages.push({
            villageId: vKey,
            villageNameEn: vObj?.names?.en || vKey,
            villageNameTe: vObj?.names?.te || '',
          });
        });
        mandals.push({
          mandalId: mndKey,
          mandalNameEn: mndObj?.names?.en || mndKey,
          mandalNameTe: mndObj?.names?.te || '',
          villages: villages.sort((a, b) => a.villageNameEn.localeCompare(b.villageNameEn)),
        });
      });
      districts.push({
        districtId: distKey,
        districtNameEn: distObj?.names?.en || distKey,
        districtNameTe: distObj?.names?.te || '',
        mandals: mandals.sort((a, b) => a.mandalNameEn.localeCompare(b.mandalNameEn)),
      });
    });
  }

  const constRoot = constSnap.exists() ? constSnap.val() || {} : {};
  const assembly = Object.entries(constRoot['assembly-constituencies'] || {}).map(([id, val]) => ({
    id,
    type: 'assembly',
    number: val?.assemblyNumber || '',
    nameEn: val?.names?.en || id,
    nameTe: val?.names?.te || '',
    associatedDistricts: Array.isArray(val?.associatedDistricts) ? val.associatedDistricts : [],
    associatedMandals: Array.isArray(val?.associatedMandals) ? val.associatedMandals : [],
    associatedVillages: Array.isArray(val?.associatedVillages) ? val.associatedVillages : [],
    timestamp: val?.timestamp || null,
  }));

  const parliamentary = Object.entries(constRoot['parliamentary-constituencies'] || {}).map(
    ([id, val]) => ({
      id,
      type: 'parliamentary',
      number: val?.parliamentaryNumber || '',
      nameEn: val?.names?.en || id,
      nameTe: val?.names?.te || '',
      associatedDistricts: Array.isArray(val?.associatedDistricts) ? val.associatedDistricts : [],
      associatedMandals: Array.isArray(val?.associatedMandals) ? val.associatedMandals : [],
      associatedVillages: Array.isArray(val?.associatedVillages) ? val.associatedVillages : [],
      timestamp: val?.timestamp || null,
    })
  );

  return {
    districts: districts.sort((a, b) => a.districtNameEn.localeCompare(b.districtNameEn)),
    constituencies: {
      assembly: assembly.sort((a, b) => Number(a.number || 0) - Number(b.number || 0)),
      parliamentary: parliamentary.sort((a, b) => Number(a.number || 0) - Number(b.number || 0)),
    },
  };
}

export async function saveGeographyNode(employee, { level, districtId, mandalId, villageId, nameEn, nameTe = '' }) {
  assertSuperAdmin(employee);
  const db = requireDb();

  const en = cleanNodeKey(nameEn);
  const te = cleanText(nameTe);
  if (!en) {
    const err = new Error('English name is required.');
    err.statusCode = 400;
    throw err;
  }

  if (level === 'district') {
    const key = cleanNodeKey(districtId || en);
    await db.ref(`geography_metadata/${key}/names`).set({ en, te });
    return { level, key, names: { en, te } };
  }

  if (level === 'mandal') {
    const dKey = cleanNodeKey(districtId);
    if (!dKey) throw new Error('Parent District is required.');
    const mKey = cleanNodeKey(mandalId || en);
    await db.ref(`geography_metadata/${dKey}/${mKey}/names`).set({ en, te });
    return { level, districtId: dKey, key: mKey, names: { en, te } };
  }

  if (level === 'village') {
    const dKey = cleanNodeKey(districtId);
    const mKey = cleanNodeKey(mandalId);
    if (!dKey || !mKey) throw new Error('Parent District and Mandal are required.');
    const vKey = cleanNodeKey(villageId || en);
    await db.ref(`geography_metadata/${dKey}/${mKey}/${vKey}`).update({
      _placeholder_node_: true,
      names: { en, te },
    });
    return { level, districtId: dKey, mandalId: mKey, key: vKey, names: { en, te } };
  }

  const err = new Error(`Unsupported geography level "${level}".`);
  err.statusCode = 400;
  throw err;
}

export async function deleteGeographyNode(employee, { level, districtId, mandalId, villageId }) {
  assertSuperAdmin(employee);
  const db = requireDb();

  if (level === 'village' && districtId && mandalId && villageId) {
    await db.ref(`geography_metadata/${districtId}/${mandalId}/${villageId}`).remove();
    return { deleted: true, level, villageId };
  }
  if (level === 'mandal' && districtId && mandalId) {
    await db.ref(`geography_metadata/${districtId}/${mandalId}`).remove();
    return { deleted: true, level, mandalId };
  }
  if (level === 'district' && districtId) {
    await db.ref(`geography_metadata/${districtId}`).remove();
    return { deleted: true, level, districtId };
  }
  const err = new Error('Invalid delete target.');
  err.statusCode = 400;
  throw err;
}

export async function saveConstituencyMapping(employee, body = {}) {
  assertSuperAdmin(employee);
  const db = requireDb();

  const type = body.type === 'parliamentary' ? 'parliamentary' : 'assembly';
  const nodeName = type === 'parliamentary' ? 'parliamentary-constituencies' : 'assembly-constituencies';
  const num = Number(body.number);
  const en = cleanText(body.nameEn);
  const te = cleanText(body.nameTe);
  if (!en || Number.isNaN(num) || num <= 0) {
    const err = new Error('Constituency Number and English Name are required.');
    err.statusCode = 400;
    throw err;
  }

  const padded = String(num).padStart(2, '0');
  const slugName = cleanNodeKey(en).replace(/\s+/g, '-');
  const key = cleanNodeKey(body.id) || `${padded}-${slugName}`;

  const payload = {
    ...(type === 'parliamentary' ? { parliamentaryNumber: num } : { assemblyNumber: num }),
    names: { en, te },
    associatedDistricts: Array.isArray(body.associatedDistricts) ? body.associatedDistricts.filter(Boolean) : [],
    associatedMandals: Array.isArray(body.associatedMandals) ? body.associatedMandals : [],
    associatedVillages: Array.isArray(body.associatedVillages) ? body.associatedVillages : [],
    timestamp: new Date().toISOString(),
  };

  await db.ref(`geography-constituency-map/${nodeName}/${key}`).set(payload);
  return { id: key, type, ...payload };
}

export async function deleteConstituencyMapping(employee, { type, id }) {
  assertSuperAdmin(employee);
  const db = requireDb();
  const nodeName = type === 'parliamentary' ? 'parliamentary-constituencies' : 'assembly-constituencies';
  if (!id) throw new Error('Constituency ID is required.');
  await db.ref(`geography-constituency-map/${nodeName}/${id}`).remove();
  return { deleted: true, type, id };
}
