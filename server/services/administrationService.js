import crypto from 'node:crypto';
import { getFirebaseAdmin } from '../config/firebaseAdmin.js';
import { authorizeEmployeeTarget } from '../config/roles.js';
import { serverConfig } from '../config/env.js';
import { validateUploadedFile } from './validationService.js';
import { resolveFirebaseLocationHierarchy } from './rtdbLocationResolver.js';
import {
  deleteFileFromDrive,
  ensureHierarchyFolders,
  extractDriveFolderId,
  uploadFileToDrive,
} from './googleDriveService.js';

function buildPublicMediaUrl(driveFileId) {
  const prefix = serverConfig.publicApiBaseUrl || '';
  return `${prefix}/api/drive/public/media/${encodeURIComponent(driveFileId)}`;
}

function toDashKey(val) {
  return String(val || '').trim().replace(/[.#$\s[\]]+/g, '-');
}

function normalizeToken(val) {
  return String(val || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

async function resolveLocalAdminDistrictKey(db, districtId, districtName = '') {
  const candidates = Array.from(
    new Set([toDashKey(districtId), districtId, toDashKey(districtName), districtName].filter(Boolean))
  );
  for (const cand of candidates) {
    const snap = await db.ref(`local-admin-data/${cand}`).get().catch(() => null);
    if (snap?.exists()) return cand;
  }
  return toDashKey(districtName || districtId);
}

/**
 * Resolves verified official District, Mandal, and Village/Panchayat names cleanly for
 * public administration lookups without failing if optional hierarchy params are omitted.
 */
async function resolvePublicLocationMetadata(db, { districtId, mandalId, panchayatId }) {
  const result = {
    districtId: districtId || '',
    districtName: districtId || '',
    mandalId: mandalId || '',
    mandalName: mandalId || '',
    panchayatId: panchayatId || '',
    panchayatName: panchayatId || '',
  };

  if (districtId) {
    try {
      const [normDist, legDist] = await Promise.all([
        db.ref(`locations/districts/${districtId}`).get(),
        db.ref(`geography_metadata/${districtId}/names/en`).get(),
      ]);
      if (normDist.exists() && normDist.val()?.districtName) {
        result.districtName = normDist.val().districtName;
      } else if (legDist.exists() && legDist.val()) {
        result.districtName = legDist.val();
      }
    } catch {
      // Keep raw ID
    }
  }

  if (mandalId) {
    try {
      const [normMnd, legMnd] = await Promise.all([
        db.ref(`locations/mandals/${mandalId}`).get(),
        districtId ? db.ref(`geography_metadata/${districtId}/${mandalId}/names/en`).get() : null,
      ]);
      if (normMnd?.exists() && normMnd.val()?.mandalName) {
        result.mandalName = normMnd.val().mandalName;
      } else if (legMnd?.exists() && legMnd.val()) {
        result.mandalName = legMnd.val();
      }
    } catch {
      // Keep raw ID
    }
  }

  if (panchayatId) {
    try {
      const [normPanch, legPanch] = await Promise.all([
        db.ref(`locations/panchayats/${panchayatId}`).get(),
        districtId && mandalId
          ? db.ref(`geography_metadata/${districtId}/${mandalId}/${panchayatId}/names/en`).get()
          : null,
      ]);
      if (normPanch?.exists() && normPanch.val()?.panchayatName) {
        result.panchayatName = normPanch.val().panchayatName;
      } else if (legPanch?.exists() && legPanch.val()) {
        result.panchayatName = legPanch.val();
      }
    } catch {
      // Keep raw ID
    }
  }

  return result;
}

/**
 * Uploads an official administration portrait directly to Google Drive (`visibility: 'public'`),
 * without writing any intermediate `driveFiles` or `fileAuditLogs` records into Firebase RTDB.
 */
async function uploadOfficialPhotoToDrive({
  file,
  scopeLevel,
  districtId,
  mandalId,
  villageId,
  constituencyId,
  existingFolderId,
  driveBackupFolder,
  title,
}) {
  if (!file) return null;

  const validation = validateUploadedFile(file, 'Images');
  if (!validation.valid) {
    const err = new Error(validation.error);
    err.statusCode = 400;
    throw err;
  }

  const preferredFolderId =
    extractDriveFolderId(existingFolderId) || extractDriveFolderId(driveBackupFolder);

  const locationInfo = await resolveFirebaseLocationHierarchy({
    scopeLevel,
    districtId,
    mandalId,
    villageId,
    constituencyId,
    existingFolderId: preferredFolderId || null,
  });

  let driveCtx;
  try {
    driveCtx = await ensureHierarchyFolders(locationInfo, 'Administration');
  } catch (err) {
    if (preferredFolderId) {
      driveCtx = await ensureHierarchyFolders(
        { ...locationInfo, existingFolderId: null },
        'Administration'
      );
    } else if (level === 'panchayat_staff' || level === 'sachivalayam_staff') {
    const loc = await resolveFirebaseLocationHierarchy({
      scopeLevel: 'village',
      districtId,
      mandalId,
      villageId,
    });
    const dashDist = await resolveLocalAdminDistrictKey(db, loc.districtId, loc.districtName);
    resolvedId = resolvedId || `${level === 'panchayat_staff' ? 'ps' : 'ss'}_${Date.now()}_${crypto.randomUUID().slice(0, 6)}`;
    if (level === 'panchayat_staff') {
      targetPath = `panchayat-staff/${dashDist}/${loc.mandalId}/${loc.villageId}/general/${resolvedId}`;
      const existingRoot = await db.ref(`panchayat-staff/${dashDist}/${loc.mandalId}/${loc.villageId}`).get();
      if (existingRoot.exists()) {
        for (const [grpKey, grpVal] of Object.entries(existingRoot.val() || {})) {
          if (grpVal && typeof grpVal === 'object' && grpVal[resolvedId]) {
            targetPath = `panchayat-staff/${dashDist}/${loc.mandalId}/${loc.villageId}/${grpKey}/${resolvedId}`;
            existingData = grpVal[resolvedId];
            break;
          }
        }
      }
    } else {
      targetPath = `sachivalayam-staff/${dashDist}/${loc.mandalId}/${loc.villageId}/${resolvedId}`;
      const prev = await db.ref(targetPath).get();
      if (prev.exists()) existingData = prev.val() || {};
    }
  } else {
      throw err;
    }
  }

  const uploaded = await uploadFileToDrive({
    drive: driveCtx.drive,
    folderId: driveCtx.categoryFolderId,
    fileName: validation.cleanFileName,
    mimeType: validation.mimeType,
    buffer: file.buffer,
    description: `${scopeLevel} administration photo for ${title}`,
    appProperties: {
      visibility: 'public',
      module: 'administration',
      scopeLevel: String(scopeLevel || 'village'),
    },
  });

  return {
    driveFileId: uploaded.id,
    folderPath: driveCtx.folderPath,
    photoUrl: buildPublicMediaUrl(uploaded.id),
  };
}

function resolveBackendDesignationPriority({
  category = '',
  level = '',
  roleKey = '',
  designationTitle = '',
  assignedWard = '',
  orderNumber = null,
  orderRank = null,
} = {}) {
  const rk = String(roleKey || '').trim().toLowerCase();
  const title = String(designationTitle || '').trim().toLowerCase();
  const scope = String(category || level || '').trim().toLowerCase();

  if (rk === 'chief_minister' || (/\bchief minister\b/i.test(title) && !/deputy/i.test(title))) return 1;
  if (rk === 'deputy_chief_minister' || /deputy\s*chief\s*minister/i.test(title)) return 2;
  if (rk === 'minister_pr_rd' || /minister.*panchayat/i.test(title)) return 3;
  if (rk === 'principal_secretary_pr_rd' || /special\s*chief\s*secretary|principal\s*secretary/i.test(title)) return 4;
  if (rk === 'commissioner_pr_rd' || /\bcommissioner\b/i.test(title)) return 5;
  if (rk === 'member_of_parliament' || /\bmember of parliament\b|\(mp\)/i.test(title)) return 10;
  if (rk === 'member_of_legislative_assembly' || /\blegislative assembly\b|\(mla\)/i.test(title)) return 20;

  if (rk === 'district_collector' || (/collector/i.test(title) && !/joint/i.test(title))) return 1;
  if (rk === 'zp_chairman' || /zilla\s*parishad\s*chair(man|person)|\bzp\s*chair(man|person)/i.test(title)) return 2;
  if (rk === 'joint_collector' || /joint\s*collector/i.test(title)) return 3;
  if (rk === 'ceo_zp' || /\bceo\b|chief executive officer/i.test(title)) return 4;
  if (rk === 'district_panchayat_officer' || /\bdpo\b|district\s*panchayat\s*officer/i.test(title)) return 5;
  if (scope === 'district' && (rk === 'zptc' || /\bzptc\b/i.test(title))) return 10;

  if (scope === 'mandal') {
    if (rk === 'mpp' || /mandal\s*parishad\s*president|\bmpp\b/i.test(title)) return 1;
    if (rk === 'zptc' || /\bzptc\b|zilla\s*parishad\s*territorial/i.test(title)) return 2;
    if (rk === 'mptc' || /\bmptc\b|mandal\s*parishad\s*territorial/i.test(title)) return 3;
    if (rk === 'mpdo' || /\bmpdo\b|mandal\s*parishad\s*development/i.test(title)) return 4;
    if (rk === 'tahsildar' || /tahsildar|\bmro\b/i.test(title)) return 5;
    if (rk === 'eord' || /extension\s*officer|\beord\b/i.test(title)) return 6;
  }

  if (rk === 'sarpanch' || (/sarpanch/i.test(title) && !/upa|vice|secretary/i.test(title))) return 1;
  if (rk === 'upa_sarpanch' || /upa[-\s]*sarpanch|vice[-\s]*sarpanch/i.test(title)) return 2;
  if (rk === 'secretary' || (/panchayat\s*secretary|secretary/i.test(title) && scope !== 'sachivalayam_staff')) return 3;
  if (rk === 'ward_member' || /ward\s*member/i.test(title)) {
    const wNum = parseInt(String(assignedWard || '').replace(/\D/g, ''), 10);
    return 100 + (Number.isFinite(wNum) ? wNum : 99);
  }

  if (scope === 'panchayat_staff') {
    if (/accountant|gumastha|bill\s*collector|junior\s*assistant/i.test(title)) return 1;
    if (/data\s*entry|computer\s*operator/i.test(title)) return 2;
    if (/rws|water|pump/i.test(title)) return 3;
    if (/lineman|electrician|watchman/i.test(title)) return 4;
    if (/green\s*ambassador|sanitation|sweeper/i.test(title)) return 5;
  }

  if (scope === 'sachivalayam_staff') {
    if (/panchayat\s*secretary/i.test(title)) return 1;
    if (/digital\s*assistant|data\s*processing|\bedpa\b/i.test(title)) return 2;
    if (/\bvro\b|village\s*revenue/i.test(title)) return 3;
    if (/surveyor/i.test(title)) return 4;
    if (/engineering\s*assistant/i.test(title)) return 5;
    if (/energy\s*assistant|lineman/i.test(title)) return 6;
    if (/agriculture/i.test(title)) return 7;
    if (/horticulture/i.test(title)) return 8;
    if (/veterinary|animal|fisheries/i.test(title)) return 9;
    if (/\banm\b|health\s*worker/i.test(title)) return 10;
    if (/welfare/i.test(title)) return 11;
    if (/mahila\s*police|women\s*&\s*child/i.test(title)) return 12;
  }

  if (orderNumber !== undefined && orderNumber !== null && orderNumber !== '') return 50 + Number(orderNumber);
  if (orderRank !== undefined && orderRank !== null && orderRank !== '') return 50 + Number(orderRank);
  return 999;
}

function sanitizeOfficialCard(item, defaults = {}) {
  if (!item || typeof item !== 'object') return null;
  const fullName = String(item.fullName || '').trim();
  const designationTitle = String(
    item.designationTitle || item.designation || item.role || defaults.designationTitle || ''
  ).trim();
  if (!fullName && !designationTitle) return null;

  const cleanEmail =
    item.emailId && item.emailId !== 'N/A' && item.emailId !== 'email@gmail.com'
      ? String(item.emailId).trim()
      : '';
  const cleanPhone =
    item.mobileNumber && item.mobileNumber !== 'N/A' ? String(item.mobileNumber).trim() : '';

  const sal = String(item.prefix || item.salutation || '').trim();
  const fullNameWithSalutation =
    sal && !fullName.toLowerCase().startsWith(`${sal.toLowerCase()} `) && fullName.toLowerCase() !== sal.toLowerCase()
      ? `${sal} ${fullName}`.trim()
      : fullName;

  const resolvedRoleKey = item.roleKey || defaults.roleKey || '';
  const resolvedWard = item.assignedWard || '';

  return {
    recordId: item.recordId || defaults.recordId || '',
    category: defaults.category || item.category || '',
    roleKey: resolvedRoleKey,
    fullName: fullNameWithSalutation || 'Official',
    designationTitle: designationTitle || 'Public Official',
    constituency: item.constituency || defaults.constituency || '',
    department: item.department || defaults.department || '',
    assignedWard: resolvedWard,
    assignedVillageId: item.assignedVillageId || '',
    assignedVillageName: item.assignedVillageName || '',
    assignedMandalId: item.assignedMandalId || item.mandalId || '',
    assignedMandalName: item.assignedMandalName || '',
    sourceMptcRecordId: item.sourceMptcRecordId || '',
    sourceZptcRecordId: item.sourceZptcRecordId || '',
    additionalPortfolios:
      item.additionalPortfolios && item.additionalPortfolios !== 'None Assigned'
        ? item.additionalPortfolios
        : '',
    termStarted: item.termStarted || item.joiningDate || '',
    termEnded: item.termEnded || (item.status === 'Active' ? 'Active / Incumbent' : ''),
    gender: item.gender || '',
    educationQualification: item.educationQualification || item.qualification || '',
    mobileNumber: cleanPhone,
    emailId: cleanEmail,
    photoUrl: item.photoUrl || item.photoUrlCustom || null,
    orderRank: resolveBackendDesignationPriority({
      category: defaults.category || item.category || '',
      level: item.level || '',
      roleKey: resolvedRoleKey,
      designationTitle: designationTitle || defaults.designationTitle || '',
      assignedWard: resolvedWard,
      orderNumber: item.orderNumber,
      orderRank: item.orderRank ?? defaults.orderRank,
    }),
  };
}

function parseHistoryStartMs(val = '') {
  const s = String(val || '').trim();
  if (!s) return Number.MAX_SAFE_INTEGER;
  if (/^\d{4}$/.test(s)) return Date.UTC(Number(s), 0, 1);
  if (/^\d{4}-\d{1,2}$/.test(s)) {
    const [y, m] = s.split('-').map(Number);
    return Date.UTC(y, Math.max(0, m - 1), 1);
  }
  if (/^\d{4}-\d{1,2}-\d{1,2}$/.test(s)) {
    const [y, m, d] = s.split('-').map(Number);
    return Date.UTC(y, Math.max(0, m - 1), d);
  }
  const parsed = Date.parse(s);
  if (Number.isFinite(parsed)) return parsed;
  const yr = s.match(/\b(19\d{2}|20\d{2})\b/);
  return yr ? Date.UTC(Number(yr[1]), 0, 1) : Number.MAX_SAFE_INTEGER;
}

function computeHistoryDuration(termStarted = '', termEnded = '', isCurrent = false) {
  const s = String(termStarted || '').trim();
  const e = String(termEnded || '').trim();
  if (!s) return '';
  if (isCurrent || /present|incumbent|active|continuing/i.test(e)) {
    return /^\d{4}/.test(s) ? `Since ${s.slice(0, 4)}` : `Since ${s}`;
  }
  if (!e) return '';
  if (/^\d{4}$/.test(s) && /^\d{4}$/.test(e)) {
    const diff = Number(e) - Number(s);
    if (diff > 0) return diff === 1 ? '1 year' : `${diff} years`;
    if (diff === 0) return 'Within 1 year';
  }
  const msStart = parseHistoryStartMs(s);
  const msEnd = parseHistoryStartMs(e);
  if (msStart < Number.MAX_SAFE_INTEGER && msEnd < Number.MAX_SAFE_INTEGER && msEnd >= msStart) {
    const days = Math.round((msEnd - msStart) / 86400000);
    if (days >= 365) {
      const yrs = Math.floor(days / 365);
      const rem = days % 365;
      const yPart = yrs === 1 ? '1 year' : `${yrs} years`;
      return rem > 0 ? `${yPart}, ${rem} days` : yPart;
    }
    return days === 1 ? '1 day' : `${days} days`;
  }
  return '';
}

async function resequenceHistoryNode(db, basePath) {
  const snap = await db.ref(basePath).get().catch(() => null);
  if (!snap?.exists() || !snap.val()) return [];
  const sorted = Object.entries(snap.val())
    .map(([k, v]) => ({ ...(v || {}), recordId: v?.recordId || k, _key: k }))
    .sort((a, b) => {
      const sa = parseHistoryStartMs(a.termStarted);
      const sb = parseHistoryStartMs(b.termStarted);
      if (sa !== sb) return sa - sb;
      const ea = parseHistoryStartMs(a.termEnded);
      const eb = parseHistoryStartMs(b.termEnded);
      if (ea !== eb) return ea - eb;
      return String(a._key).localeCompare(String(b._key));
    });

  const updates = {};
  sorted.forEach((item, idx) => {
    const nextSerial = idx + 1;
    if (Number(item.serialNo) !== nextSerial) {
      updates[`${item._key}/serialNo`] = nextSerial;
    }
    item.serialNo = nextSerial;
  });
  if (Object.keys(updates).length > 0) {
    await db.ref(basePath).update(updates).catch(() => null);
  }
  return sorted;
}

function sanitizeHistoryEntry(item, idx = 0) {
  if (!item || typeof item !== 'object') return null;
  // Intentionally omits `photoUrl`, `photoUrlCustom`, `driveFileId` — lists do not render photos
  const rawEra = String(item.era || '').trim();
  const cleanEra = rawEra
    .replace('Andhra Pradesh (Post-Bifurcation 2014–Present)', 'Andhra Pradesh (Post-Bifurcation)')
    .replace('Andhra Pradesh (2014–Present)', 'Andhra Pradesh (Post-Bifurcation)');
  const rawEnded = String(item.termEnded || '').trim();
  const cleanEnded = rawEnded === 'Present / Incumbent' ? 'Present' : rawEnded;
  return {
    recordId: item.recordId || `hist_${idx + 1}`,
    serialNo: item.serialNo !== undefined && item.serialNo !== '' ? Number(item.serialNo) : idx + 1,
    era: cleanEra,
    fullName: String(item.fullName || '').trim(),
    designationTitle: item.designationTitle || '',
    party: item.party || '',
    termStarted: item.termStarted || '',
    termEnded: cleanEnded,
    duration: item.duration || '',
    remarks: item.remarks || '',
    isCurrent:
      Boolean(item.isCurrent) ||
      /present|incumbent|active/i.test(cleanEnded),
  };
}

/**
 * Resolves Assembly (MLA) and Parliamentary (MP) constituency IDs matching a District/Mandal/Village.
 */
export function findMatchingConstituencies(geoMap = {}, loc = {}) {
  const distTokens = new Set([normalizeToken(loc.districtId), normalizeToken(loc.districtName)].filter(Boolean));
  const mndTokens = new Set([normalizeToken(loc.mandalId), normalizeToken(loc.mandalName)].filter(Boolean));
  const vilTokens = new Set([normalizeToken(loc.panchayatId), normalizeToken(loc.panchayatName)].filter(Boolean));

  const matchNode = (node) => {
    if (!node || typeof node !== 'object') return false;
    const assocVillages = Array.isArray(node.associatedVillages) ? node.associatedVillages : [];
    if (
      vilTokens.size > 0 &&
      assocVillages.some(
        (v) =>
          vilTokens.has(normalizeToken(v?.villageName)) &&
          (mndTokens.size === 0 || mndTokens.has(normalizeToken(v?.parentMandal)))
      )
    ) {
      return true;
    }

    const assocMandals = Array.isArray(node.associatedMandals) ? node.associatedMandals : [];
    if (
      mndTokens.size > 0 &&
      assocMandals.some(
        (m) =>
          mndTokens.has(normalizeToken(m?.mandalName)) &&
          (distTokens.size === 0 || distTokens.has(normalizeToken(m?.parentDistrict)))
      )
    ) {
      return true;
    }

    // Fallback: district-level match when mandal is omitted
    if (mndTokens.size === 0 && distTokens.size > 0) {
      const assocDists = Array.isArray(node.associatedDistricts) ? node.associatedDistricts : [];
      if (assocDists.some((d) => distTokens.has(normalizeToken(d)))) return true;
    }
    return false;
  };

  const assemblyMatches = [];
  for (const [id, node] of Object.entries(geoMap['assembly-constituencies'] || {})) {
    if (matchNode(node)) {
      assemblyMatches.push({ constituencyId: id, name: node?.names?.en || id, nameTe: node?.names?.te || '' });
    }
  }

  const parliamentaryMatches = [];
  for (const [id, node] of Object.entries(geoMap['parliamentary-constituencies'] || {})) {
    if (matchNode(node)) {
      parliamentaryMatches.push({ constituencyId: id, name: node?.names?.en || id, nameTe: node?.names?.te || '' });
    }
  }

  return { assemblyMatches, parliamentaryMatches };
}

/**
 * Public Sanitized Administration Directory API
 * Returns all 7 sub-sections requested for Public Portal:
 *  1. Higher Administration (Current State Executive + MP + MLA, WITH photos)
 *  2. District Level Administration (Current District officials, WITH photos)
 *  3. Mandal Level Administration (Current Mandal officials, WITH photos)
 *  4. Panchayat Administration (Current Governing Body, Ward Members, Panchayat Staff, Sachivalayam Staff, WITH photos)
 *  5. List of Chief Ministers (Chronological AP list, NO photos)
 *  6. List of Panchayat Raj Ministers (Chronological AP list, NO photos)
 *  7. List of Village Sarpanchs (Chronological Village list, NO photos)
 */
export async function getPublicAdministrationDirectory({ districtId = '', mandalId = '', panchayatId = '' }) {
  const { db, configured, error } = getFirebaseAdmin();
  if (!configured || !db) throw new Error(`Firebase Admin SDK unavailable: ${error}`);

  const loc = await resolvePublicLocationMetadata(db, { districtId, mandalId, panchayatId });

  const distCandidates = Array.from(
    new Set([loc.districtId, loc.districtName, toDashKey(loc.districtId), toDashKey(loc.districtName)].filter(Boolean))
  );
  const mndCandidates = Array.from(
    new Set([loc.mandalId, loc.mandalName, toDashKey(loc.mandalId), toDashKey(loc.mandalName)].filter(Boolean))
  );
  const vilCandidates = Array.from(
    new Set([loc.panchayatId, loc.panchayatName, toDashKey(loc.panchayatId), toDashKey(loc.panchayatName)].filter(Boolean))
  );

  // Fetch State + Constituency + Historical Baseline nodes in parallel
  const [chiefRolesSnap, higherAdminSnap, geoMapSnap, cmHistSnap, prMinHistSnap] = await Promise.all([
    db.ref('admin-data/cheif-roles').get().catch(() => null),
    db.ref('higher-admin-data').get().catch(() => null),
    db.ref('geography-constituency-map').get().catch(() => null),
    db.ref('admin-data/history/chief-ministers').get().catch(() => null),
    db.ref('admin-data/history/panchayat-raj-ministers').get().catch(() => null),
  ]);

  /* 1. HIGHER ADMINISTRATION (With Photos) */
  const chiefRolesVal = chiefRolesSnap?.exists() ? chiefRolesSnap.val() : {};
  const higherAdminVal = higherAdminSnap?.exists() ? higherAdminSnap.val() : {};
  const geoMapVal = geoMapSnap?.exists() ? geoMapSnap.val() : {};

  const higherOfficials = [];
  const seenHigherKeys = new Set();
  const pushHigher = (rawItem, defaults) => {
    const clean = sanitizeOfficialCard(rawItem, defaults);
    if (!clean) return;
    const dedupKey = `${defaults.recordId}:${clean.fullName.toLowerCase()}`;
    if (seenHigherKeys.has(dedupKey)) return;
    seenHigherKeys.add(dedupKey);
    higherOfficials.push(clean);
  };

  if (chiefRolesVal.chief_minister) {
    pushHigher(chiefRolesVal.chief_minister?.details || chiefRolesVal.chief_minister, {
      recordId: 'chief_minister',
      roleKey: 'chief_minister',
      designationTitle: 'Chief Minister of Andhra Pradesh',
      constituency: 'Government of Andhra Pradesh',
      orderRank: 1,
    });
  }
  if (chiefRolesVal.deputy_chief_minister) {
    pushHigher(chiefRolesVal.deputy_chief_minister?.details || chiefRolesVal.deputy_chief_minister, {
      recordId: 'deputy_chief_minister',
      roleKey: 'deputy_chief_minister',
      designationTitle: 'Deputy Chief Minister of Andhra Pradesh',
      constituency: 'Government of Andhra Pradesh',
      orderRank: 2,
    });
  }
  if (chiefRolesVal.minister_pr_rd) {
    pushHigher(chiefRolesVal.minister_pr_rd?.details || chiefRolesVal.minister_pr_rd, {
      recordId: 'minister_pr_rd',
      roleKey: 'minister_pr_rd',
      designationTitle: 'Minister of Panchayat Raj & Rural Development',
      constituency: 'Government of Andhra Pradesh',
      orderRank: 3,
    });
  }

  // Extra state-level officials added by Super Admin
  Object.entries(chiefRolesVal).forEach(([key, entry]) => {
    if (['chief_minister', 'deputy_chief_minister', 'minister_pr_rd'].includes(key)) return;
    pushHigher(entry?.details || entry, {
      recordId: key,
      constituency: 'Government of Andhra Pradesh',
      orderRank: 4,
    });
  });

  // Match MP & MLA for the selected location
  const { assemblyMatches, parliamentaryMatches } = findMatchingConstituencies(geoMapVal, loc);

  parliamentaryMatches.forEach((pc, idx) => {
    const mpEntry = higherAdminVal?.mp?.[pc.constituencyId];
    if (mpEntry) {
      pushHigher(mpEntry.details || mpEntry, {
        recordId: `mp:${pc.constituencyId}`,
        roleKey: 'member_of_parliament',
        designationTitle: 'Member of Parliament (MP)',
        constituency: `${pc.name} Parliamentary Constituency`,
        orderRank: 10 + idx,
      });
    }
  });

  assemblyMatches.forEach((ac, idx) => {
    const mlaEntry = higherAdminVal?.mla?.[ac.constituencyId];
    if (mlaEntry) {
      pushHigher(mlaEntry.details || mlaEntry, {
        recordId: `mla:${ac.constituencyId}`,
        roleKey: 'member_of_legislative_assembly',
        designationTitle: 'Member of Legislative Assembly (MLA)',
        constituency: `${ac.name} Assembly Constituency`,
        orderRank: 20 + idx,
      });
    }
  });

  higherOfficials.sort((a, b) => a.orderRank - b.orderRank);

  /* 2. DISTRICT LEVEL ADMINISTRATION (With Photos) */
  const districtOfficials = [];
  for (const dKey of distCandidates) {
    const snap = await db.ref(`vms/administration/district/${dKey}`).get().catch(() => null);
    if (snap?.exists()) {
      Object.entries(snap.val() || {}).forEach(([id, item]) => {
        const clean = sanitizeOfficialCard(item, {
          recordId: id,
          category: 'district',
          constituency: `${loc.districtName || dKey} District`,
        });
        if (clean) districtOfficials.push(clean);
      });
      if (districtOfficials.length > 0) break;
    }
  }
  districtOfficials.sort((a, b) => a.orderRank - b.orderRank);

  /* 3. MANDAL LEVEL ADMINISTRATION (MPP, ZPTC [1 per Mandal], MPTC [Village-matched], MPDO, Tahsildar, EORD) */
  const mandalOfficials = [];
  const vilTokSet = new Set(vilCandidates.map(normalizeToken).filter(Boolean));
  if (distCandidates.length > 0 && mndCandidates.length > 0) {
    outerMandal: for (const dKey of distCandidates) {
      for (const mKey of mndCandidates) {
        const snap = await db.ref(`vms/administration/mandal/${dKey}/${mKey}`).get().catch(() => null);
        if (snap?.exists()) {
          Object.entries(snap.val() || {}).forEach(([id, item]) => {
            const isMptc =
              item?.roleKey === 'mptc' || /\bmptc\b|mandal\s*parishad\s*territorial/i.test(item?.designationTitle || '');
            const isZptc =
              item?.roleKey === 'zptc' || id === 'mnd_zptc' || /\bzptc\b|zilla\s*parishad\s*territorial/i.test(item?.designationTitle || '');
            if (isMptc && vilTokSet.size > 0) {
              const targetV = String(item?.assignedVillageId || item?.targetVillageId || '').trim();
              const targetList = Array.isArray(item?.assignedVillages) ? item.assignedVillages : [];
              const linked = [targetV, ...targetList].map(normalizeToken).filter(Boolean);
              if (linked.length > 0 && !linked.some((t) => vilTokSet.has(t))) {
                return;
              }
            }
            const mptcVillageLabel = String(item?.assignedVillageName || item?.assignedVillageId || loc.panchayatName || '').trim();
            const zptcMandalLabel = String(item?.assignedMandalName || item?.assignedMandalId || loc.mandalName || mKey || '').trim();
            const computedConstituency = isMptc
              ? mptcVillageLabel
                ? `MPTC ${mptcVillageLabel}`
                : `MPTC ${loc.mandalName || mKey}`
              : isZptc
                ? `ZPTC ${zptcMandalLabel}`
                : `${loc.mandalName || mKey} Mandal`;
            const clean = sanitizeOfficialCard(
              isMptc || isZptc ? { ...item, constituency: computedConstituency } : item,
              {
                recordId: id,
                category: 'mandal',
                constituency: computedConstituency,
              }
            );
            if (clean) mandalOfficials.push(clean);
          });
          if (mandalOfficials.length > 0) break outerMandal;
        }
      }
    }
  }
  mandalOfficials.sort((a, b) => a.orderRank - b.orderRank);

  /* 4. PANCHAYAT ADMINISTRATION (Governing Body, Ward Members, Panchayat Staff, Sachivalayam Staff — With Photos) */
  const governingBody = [];
  const wardMembers = [];
  const panchayatStaff = [];
  const sachivalayamStaff = [];

  let localAdminNode = null;
  let panchayatStaffNode = null;
  let sachivalayamStaffNode = null;

  if (distCandidates.length > 0 && mndCandidates.length > 0 && vilCandidates.length > 0) {
    outerLocal: for (const dKey of distCandidates) {
      for (const mKey of mndCandidates) {
        for (const vKey of vilCandidates) {
          const [locSnap, pStaffSnap, sStaffSnap] = await Promise.all([
            !localAdminNode ? db.ref(`local-admin-data/${dKey}/${mKey}/${vKey}`).get().catch(() => null) : null,
            !panchayatStaffNode ? db.ref(`panchayat-staff/${dKey}/${mKey}/${vKey}`).get().catch(() => null) : null,
            !sachivalayamStaffNode ? db.ref(`sachivalayam-staff/${dKey}/${mKey}/${vKey}`).get().catch(() => null) : null,
          ]);
          if (locSnap?.exists()) localAdminNode = locSnap.val();
          if (pStaffSnap?.exists()) panchayatStaffNode = pStaffSnap.val();
          if (sStaffSnap?.exists()) sachivalayamStaffNode = sStaffSnap.val();
          if (localAdminNode && panchayatStaffNode && sachivalayamStaffNode) break outerLocal;
        }
      }
    }

    // Governing body from local-admin-data
    if (localAdminNode) {
      if (localAdminNode.sarpanch?.details) {
        const card = sanitizeOfficialCard(localAdminNode.sarpanch.details, {
          recordId: 'sarpanch',
          roleKey: 'sarpanch',
          designationTitle: 'Sarpanch',
          constituency: `${loc.panchayatName} Gram Panchayat`,
          orderRank: 1,
        });
        if (card) governingBody.push(card);
      }
      if (localAdminNode.upa_sarpanch?.details) {
        const card = sanitizeOfficialCard(localAdminNode.upa_sarpanch.details, {
          recordId: 'upa_sarpanch',
          roleKey: 'upa_sarpanch',
          designationTitle: 'Upa-Sarpanch',
          constituency: `${loc.panchayatName} Gram Panchayat`,
          orderRank: 2,
        });
        if (card) governingBody.push(card);
      }
      if (localAdminNode.secretary?.details) {
        const card = sanitizeOfficialCard(localAdminNode.secretary.details, {
          recordId: 'secretary',
          roleKey: 'secretary',
          designationTitle: 'Panchayat Secretary',
          constituency: `${loc.panchayatName} Gram Panchayat`,
          orderRank: 3,
        });
        if (card) governingBody.push(card);
      }
      if (localAdminNode.wards && typeof localAdminNode.wards === 'object') {
        Object.entries(localAdminNode.wards)
          .sort(([a], [b]) => a.localeCompare(b))
          .forEach(([wKey, wVal], idx) => {
            const d = wVal?.['direct-details'] || wVal?.details || wVal;
            const card = sanitizeOfficialCard(d, {
              recordId: `wards/${wKey}`,
              roleKey: 'ward_member',
              designationTitle: 'Ward Member',
              constituency: `${loc.panchayatName} Gram Panchayat`,
              orderRank: idx + 1,
            });
            if (card) wardMembers.push(card);
          });
      }
    }
    governingBody.sort((a, b) => a.orderRank - b.orderRank);
    wardMembers.sort((a, b) => a.orderRank - b.orderRank);

    // Custom village officials under `vms/administration/village`
    for (const vKey of vilCandidates) {
      const snap = await db.ref(`vms/administration/village/${vKey}`).get().catch(() => null);
      if (snap?.exists()) {
        Object.entries(snap.val() || {}).forEach(([id, item]) => {
          const card = sanitizeOfficialCard(item, {
            recordId: id,
            category: 'village',
            constituency: `${loc.panchayatName || vKey} Gram Panchayat`,
            orderRank: 10,
          });
          if (card) governingBody.push(card);
        });
        break;
      }
    }

    // Panchayat Staff (strip sensitive Aadhaar/UID fields)
    if (panchayatStaffNode && typeof panchayatStaffNode === 'object') {
      Object.entries(panchayatStaffNode).forEach(([_groupKey, groupVal]) => {
        if (!groupVal || typeof groupVal !== 'object') return;
        Object.entries(groupVal).forEach(([empId, empVal]) => {
          if (empVal?.status && String(empVal.status).toLowerCase() !== 'active') return;
          const card = sanitizeOfficialCard(empVal, {
            recordId: empId,
            category: 'panchayat_staff',
            designationTitle: empVal?.designation || 'Panchayat Staff',
          });
          if (card) panchayatStaff.push(card);
        });
      });
      panchayatStaff.sort((a, b) => a.orderRank - b.orderRank);
    }

    // Sachivalayam / Village Secretariat Staff (strip encrypted Aadhaar mapping fields)
    if (sachivalayamStaffNode && typeof sachivalayamStaffNode === 'object') {
      Object.entries(sachivalayamStaffNode).forEach(([empId, empVal]) => {
        if (!empVal || typeof empVal !== 'object') return;
        if (empVal?.status && String(empVal.status).toLowerCase() !== 'active') return;
        const card = sanitizeOfficialCard(empVal, {
          recordId: empId,
          category: 'sachivalayam_staff',
          designationTitle: empVal?.role || empVal?.designation || 'Secretariat Functionary',
        });
        if (card) sachivalayamStaff.push(card);
      });
      sachivalayamStaff.sort((a, b) => a.orderRank - b.orderRank);
    }
  }

  /* 5. LIST OF CHIEF MINISTERS (Chronological, NO Photos) */
  let chiefMinistersList = [];
  if (cmHistSnap?.exists() && cmHistSnap.val()) {
    chiefMinistersList = Object.entries(cmHistSnap.val())
      .map(([k, v], i) => sanitizeHistoryEntry({ recordId: k, ...v }, i))
      .filter(Boolean)
      .sort((a, b) => a.serialNo - b.serialNo);
  }
  // Keep incumbent row aligned with live CM name if modified in higher admin
  const liveCm = chiefRolesVal.chief_minister?.details || chiefRolesVal.chief_minister;
  if (liveCm?.fullName && chiefMinistersList.length > 0) {
    const hasLive = chiefMinistersList.some(
      (r) => r.isCurrent && normalizeToken(r.fullName).includes(normalizeToken(liveCm.fullName).replace(/^sri|^dr/, ''))
    );
    if (!hasLive) {
      chiefMinistersList = chiefMinistersList.map((r) => ({ ...r, isCurrent: false }));
      chiefMinistersList.push(
        sanitizeHistoryEntry(
          {
            recordId: 'cm_incumbent_live',
            serialNo: chiefMinistersList.length + 1,
            era: 'Andhra Pradesh (Post-Bifurcation)',
            fullName: liveCm.fullName,
            party: liveCm.party || 'Government of Andhra Pradesh',
            termStarted: liveCm.termStarted || '',
            termEnded: liveCm.termEnded || 'Present',
            isCurrent: true,
          },
          chiefMinistersList.length
        )
      );
    }
  }

  /* 6. LIST OF PANCHAYAT RAJ MINISTERS (Chronological, NO Photos) */
  let panchayatRajMinistersList = [];
  if (prMinHistSnap?.exists() && prMinHistSnap.val()) {
    panchayatRajMinistersList = Object.entries(prMinHistSnap.val())
      .map(([k, v], i) => sanitizeHistoryEntry({ recordId: k, ...v }, i))
      .filter(Boolean)
      .sort((a, b) => a.serialNo - b.serialNo);
  }
  const livePrMin = chiefRolesVal.minister_pr_rd?.details || chiefRolesVal.minister_pr_rd;
  if (livePrMin?.fullName && panchayatRajMinistersList.length > 0) {
    const hasLivePr = panchayatRajMinistersList.some(
      (r) => r.isCurrent && normalizeToken(r.fullName).includes(normalizeToken(livePrMin.fullName).replace(/^sri|^dr|^smt/, ''))
    );
    if (!hasLivePr) {
      panchayatRajMinistersList = panchayatRajMinistersList.map((r) => ({ ...r, isCurrent: false }));
      panchayatRajMinistersList.push(
        sanitizeHistoryEntry(
          {
            recordId: 'prm_incumbent_live',
            serialNo: panchayatRajMinistersList.length + 1,
            era: 'Andhra Pradesh (Post-Bifurcation)',
            fullName: livePrMin.fullName,
            designationTitle: livePrMin.designationTitle || 'Minister for Panchayat Raj & Rural Development',
            termStarted: livePrMin.termStarted || '',
            termEnded: livePrMin.termEnded || 'Present',
            isCurrent: true,
          },
          panchayatRajMinistersList.length
        )
      );
    }
  }

  /* 7. LIST OF VILLAGE SARPANCHS (Specific to selected Village, NO Photos) */
  let villageSarpanchsList = [];
  if (vilCandidates.length > 0) {
    for (const vKey of vilCandidates) {
      const sarpHistSnap = await db
        .ref(`vms/administration/sarpanchHistory/${vKey}`)
        .get()
        .catch(() => null);
      if (sarpHistSnap?.exists()) {
        villageSarpanchsList = Object.entries(sarpHistSnap.val() || {})
          .map(([k, v], i) => sanitizeHistoryEntry({ recordId: k, ...v }, i))
          .filter(Boolean)
          .sort((a, b) => a.serialNo - b.serialNo);
        break;
      }
    }

    // Legacy local-admin-data sarpanchHistory fallback if present
    if (villageSarpanchsList.length === 0 && localAdminNode?.sarpanchHistory) {
      villageSarpanchsList = Object.entries(localAdminNode.sarpanchHistory || {})
        .map(([k, v], i) => sanitizeHistoryEntry({ recordId: k, ...v }, i))
        .filter(Boolean)
        .sort((a, b) => a.serialNo - b.serialNo);
    }

    // Ensure current Sarpanch from `local-admin-data/.../sarpanch/details` is reflected cleanly (without photo)
    const liveSarpanch = localAdminNode?.sarpanch?.details;
    if (liveSarpanch?.fullName) {
      const alreadyListed = villageSarpanchsList.some(
        (row) =>
          normalizeToken(row.fullName) === normalizeToken(liveSarpanch.fullName) ||
          (row.isCurrent && row.recordId === 'sarpanch_incumbent_live')
      );
      if (!alreadyListed) {
        villageSarpanchsList.push(
          sanitizeHistoryEntry(
            {
              recordId: 'sarpanch_incumbent_live',
              serialNo: villageSarpanchsList.length + 1,
              era: 'Present Gram Panchayat Administration',
              fullName: liveSarpanch.fullName,
              designationTitle: liveSarpanch.designationTitle || 'Sarpanch',
              termStarted: liveSarpanch.termStarted || '',
              termEnded: liveSarpanch.termEnded || 'Active / Incumbent',
              remarks: 'Current Sarpanch',
              isCurrent: true,
            },
            villageSarpanchsList.length
          )
        );
      }
    }
  }

  return {
    location: loc,
    higherAdministration: {
      officials: higherOfficials,
      constituencies: {
        assembly: assemblyMatches,
        parliamentary: parliamentaryMatches,
      },
    },
    districtAdministration: districtOfficials,
    mandalAdministration: mandalOfficials,
    panchayatAdministration: {
      governingBody,
      wardMembers,
      panchayatStaff,
      sachivalayamStaff,
    },
    chiefMinistersList,
    panchayatRajMinistersList,
    villageSarpanchsList,
  };
}

/**
 * Lists constituency metadata mapped in `geography-constituency-map`
 */
export async function listConstituenciesFromRtdb() {
  const { db, configured, error } = getFirebaseAdmin();
  if (!configured || !db) throw new Error(`Firebase Admin SDK unavailable: ${error}`);

  const snap = await db.ref('geography-constituency-map').get();
  if (!snap.exists()) return { assembly: [], parliamentary: [] };
  const val = snap.val();

  const mapList = (raw, type) =>
    Object.entries(raw || {}).map(([id, item]) => ({
      constituencyId: id,
      type,
      name: item?.names?.en || id,
      nameTe: item?.names?.te || '',
      associatedDistricts: item?.associatedDistricts || [],
      associatedMandals: item?.associatedMandals || [],
      associatedVillages: item?.associatedVillages || [],
    }));

  return {
    assembly: mapList(val['assembly-constituencies'], 'assembly'),
    parliamentary: mapList(val['parliamentary-constituencies'], 'parliamentary'),
  };
}

/**
 * Lists administration & historical list records for a given scope level (filtered by caller RBAC).
 */
export async function listAdministrationRecords(
  { level = 'state', districtId, mandalId, villageId, constituencyId },
  employee
) {
  const { db, configured, error } = getFirebaseAdmin();
  if (!configured || !db) throw new Error(`Firebase Admin SDK unavailable: ${error}`);

  const rbacScope =
    level === 'history_cm' || level === 'history_pr_ministers'
      ? 'state'
      : level === 'history_sarpanchs'
      ? 'village'
      : level;

  const check = authorizeEmployeeTarget(employee, {
    scopeLevel: rbacScope,
    districtId,
    mandalId,
    villageId,
  });
  if (!check.allowed) {
    const err = new Error(check.reason);
    err.statusCode = 403;
    throw err;
  }

  if (level === 'history_cm') {
    const snap = await db.ref('admin-data/history/chief-ministers').get();
    if (!snap.exists() || !snap.val()) return [];
    return Object.entries(snap.val())
      .map(([k, v], i) => ({ ...sanitizeHistoryEntry({ recordId: k, ...v }, i), level: 'history_cm' }))
      .sort((a, b) => a.serialNo - b.serialNo);
  }

  if (level === 'history_pr_ministers') {
    const snap = await db.ref('admin-data/history/panchayat-raj-ministers').get();
    if (!snap.exists() || !snap.val()) return [];
    return Object.entries(snap.val())
      .map(([k, v], i) => ({
        ...sanitizeHistoryEntry({ recordId: k, ...v }, i),
        level: 'history_pr_ministers',
      }))
      .sort((a, b) => a.serialNo - b.serialNo);
  }

  if (level === 'history_sarpanchs') {
    if (!villageId) return [];
    const snap = await db.ref(`vms/administration/sarpanchHistory/${villageId}`).get();
    if (!snap.exists() || !snap.val()) return [];
    return Object.entries(snap.val())
      .map(([k, v], i) => ({
        ...sanitizeHistoryEntry({ recordId: k, ...v }, i),
        level: 'history_sarpanchs',
      }))
      .sort((a, b) => a.serialNo - b.serialNo);
  }

  if (level === 'state') {
    const snap = await db.ref('admin-data/cheif-roles').get();
    const val = snap.exists() ? snap.val() : {};
    return Object.entries(val).map(([key, item]) => ({
      recordId: key,
      level: 'state',
      ...(item?.details || item),
    }));
  }

  if (level === 'constituency') {
    const snap = await db.ref('higher-admin-data').get();
    const val = snap.exists() ? snap.val() : {};
    const items = [];
    for (const [chamber, group] of Object.entries(val)) {
      if (!['mla', 'mp'].includes(chamber) || !group) continue;
      for (const [cId, entry] of Object.entries(group)) {
        if (constituencyId && cId !== constituencyId) continue;
        const details = entry?.details || entry;
        items.push({
          recordId: `${chamber}:${cId}`,
          chamber,
          constituencyId: cId,
          level: 'constituency',
          ...details,
        });
      }
    }
    return items;
  }

  if (level === 'district') {
    if (!districtId) return [];
    const [distSnap, mandalAllSnap] = await Promise.all([
      db.ref(`vms/administration/district/${districtId}`).get().catch(() => null),
      db.ref(`vms/administration/mandal/${districtId}`).get().catch(() => null),
    ]);
    const list = [];
    if (distSnap?.exists()) {
      Object.entries(distSnap.val() || {}).forEach(([id, item]) => {
        list.push({ recordId: id, level: 'district', ...item });
      });
    }
    if (mandalAllSnap?.exists()) {
      Object.entries(mandalAllSnap.val() || {}).forEach(([mKey, mObj]) => {
        if (!mObj || typeof mObj !== 'object') return;
        Object.entries(mObj).forEach(([recId, item]) => {
          if (!item || typeof item !== 'object') return;
          const isZptc =
            item.roleKey === 'zptc' ||
            recId === 'mnd_zptc' ||
            recId === 'zptc' ||
            /\bzptc\b|zilla\s*parishad\s*territorial/i.test(item.designationTitle || '');
          if (isZptc) {
            list.push({
              ...item,
              recordId: recId,
              level: 'mandal',
              roleKey: 'zptc',
              mandalId: item.mandalId || mKey,
              assignedMandalId: item.assignedMandalId || mKey,
              assignedMandalName: item.assignedMandalName || mKey,
            });
          }
        });
      });
    }
    return list;
  }

  if (level === 'mandal') {
    if (!districtId || !mandalId) return [];
    const snap = await db.ref(`vms/administration/mandal/${districtId}/${mandalId}`).get();
    if (!snap.exists()) return [];
    return Object.entries(snap.val()).map(([id, item]) => ({
      recordId: id,
      level: 'mandal',
      ...item,
    }));
  }

  if (level === 'panchayat_staff') {
    if (!districtId || !mandalId || !villageId) return [];
    const dashDist = await resolveLocalAdminDistrictKey(db, districtId);
    const snap = await db.ref(`panchayat-staff/${dashDist}/${mandalId}/${villageId}`).get();
    if (!snap.exists()) return [];
    const rows = [];
    Object.entries(snap.val() || {}).forEach(([groupKey, groupVal]) => {
      if (!groupVal || typeof groupVal !== 'object') return;
      Object.entries(groupVal).forEach(([id, item]) => {
        rows.push({
          recordId: id,
          staffGroup: groupKey,
          level: 'panchayat_staff',
          designationTitle: item?.designation || item?.designationTitle || 'Panchayat Staff',
          ...item,
        });
      });
    });
    return rows;
  }

  if (level === 'sachivalayam_staff') {
    if (!districtId || !mandalId || !villageId) return [];
    const dashDist = await resolveLocalAdminDistrictKey(db, districtId);
    const snap = await db.ref(`sachivalayam-staff/${dashDist}/${mandalId}/${villageId}`).get();
    if (!snap.exists()) return [];
    return Object.entries(snap.val() || {}).map(([id, item]) => ({
      recordId: id,
      level: 'sachivalayam_staff',
      designationTitle: item?.role || item?.designation || item?.designationTitle || 'Secretariat Staff',
      ...item,
    }));
  }

  if (!districtId || !mandalId || !villageId) return [];
  const items = [];
  const dashDist = await resolveLocalAdminDistrictKey(db, districtId);
  const [legacySnap, normSnap] = await Promise.all([
    db.ref(`local-admin-data/${dashDist}/${mandalId}/${villageId}`).get(),
    db.ref(`vms/administration/village/${villageId}`).get(),
  ]);

  if (legacySnap.exists()) {
    const raw = legacySnap.val();
    if (raw.sarpanch?.details) {
      items.push({ recordId: 'sarpanch', source: 'local-admin-data', level: 'village', ...raw.sarpanch.details });
    }
    if (raw.upa_sarpanch?.details) {
      items.push({ recordId: 'upa_sarpanch', source: 'local-admin-data', level: 'village', ...raw.upa_sarpanch.details });
    }
    if (raw.secretary?.details) {
      items.push({ recordId: 'secretary', source: 'local-admin-data', level: 'village', ...raw.secretary.details });
    }
    if (raw.mptc?.details) {
      items.push({ recordId: 'mptc', source: 'local-admin-data', level: 'village', ...raw.mptc.details });
    }
    if (raw.zptc?.details) {
      items.push({ recordId: 'zptc', source: 'local-admin-data', level: 'village', ...raw.zptc.details });
    }
    if (raw.wards) {
      Object.entries(raw.wards).forEach(([wKey, wVal]) => {
        const d = wVal?.['direct-details'] || wVal?.details || wVal;
        if (d) {
          items.push({ recordId: `wards/${wKey}`, source: 'local-admin-data', level: 'village', ...d });
        }
      });
    }
  }

  if (normSnap.exists()) {
    Object.entries(normSnap.val()).forEach(([id, item]) => {
      items.push({ recordId: id, source: 'vms', level: 'village', ...item });
    });
  }

  return items;
}

/**
 * Creates or updates Current Administration (with optional Drive photo) OR Historical Lists (no photos).
 */
export async function saveAdministrationRecord({ body, photoFile, employee }) {
  const { db, configured, error } = getFirebaseAdmin();
  if (!configured || !db) throw new Error(`Firebase Admin SDK unavailable: ${error}`);

  const level = String(body.level || body.scopeLevel || '').toLowerCase();
  const validLevels = [
    'state',
    'district',
    'constituency',
    'mandal',
    'village',
    'panchayat_staff',
    'sachivalayam_staff',
    'history_cm',
    'history_pr_ministers',
    'history_sarpanchs',
  ];
  if (!validLevels.includes(level)) {
    const err = new Error(`Invalid administration level "${level}".`);
    err.statusCode = 400;
    throw err;
  }

  const isHistory = level.startsWith('history_');
  const rbacScope =
    level === 'history_cm' || level === 'history_pr_ministers'
      ? 'state'
      : level === 'history_sarpanchs' || level === 'panchayat_staff' || level === 'sachivalayam_staff'
      ? 'village'
      : level;

  const {
    recordId,
    roleKey = '',
    chamber = 'mla',
    districtId,
    mandalId,
    villageId,
    constituencyId,
    fullName,
    designationTitle,
    prefix = '',
    gender = '',
    casteCategory = '',
    educationQualification = '',
    qualification = '',
    additionalPortfolios = 'None Assigned',
    termStarted = '',
    termEnded = 'Active / Incumbent',
    mobileNumber = '',
    emailId = '',
    assignedWard = '',
    existingFolderId = '',
    removePhoto = '',
    serialNo = '',
    era = '',
    party = '',
    duration = '',
    remarks = '',
    isCurrent = '',
  } = body;

  const cleanName = String(fullName || '').trim();
  const cleanTitle = String(
    designationTitle ||
      (level === 'history_cm'
        ? 'Chief Minister of Andhra Pradesh'
        : level === 'history_pr_ministers'
        ? 'Minister for Panchayat Raj & Rural Development'
        : level === 'history_sarpanchs'
        ? 'Village Sarpanch'
        : '')
  ).trim();

  if (!cleanName || !cleanTitle) {
    const err = new Error('Full Name and Designation Title are required.');
    err.statusCode = 400;
    throw err;
  }

  const authCheck = authorizeEmployeeTarget(employee, {
    scopeLevel: rbacScope,
    districtId,
    mandalId,
    villageId,
    category: isHistory ? 'Other' : 'Images',
  });
  if (!authCheck.allowed) {
    const err = new Error(authCheck.reason);
    err.statusCode = 403;
    throw err;
  }

  const now = new Date().toISOString();

  /* Handle Historical Lists (No Photos, direct RTDB history tables with auto-computed chronological S.No) */
  if (isHistory) {
    let basePath = '';
    if (level === 'history_cm') {
      basePath = 'admin-data/history/chief-ministers';
    } else if (level === 'history_pr_ministers') {
      basePath = 'admin-data/history/panchayat-raj-ministers';
    } else {
      const loc = await resolveFirebaseLocationHierarchy({
        scopeLevel: 'village',
        districtId,
        mandalId,
        villageId,
      });
      basePath = `vms/administration/sarpanchHistory/${loc.villageId}`;
    }

    const resolvedId =
      String(recordId || '').trim() || `hist_${Date.now()}_${crypto.randomUUID().slice(0, 6)}`;
    const existingSnap = await db.ref(`${basePath}/${resolvedId}`).get();
    const prev = existingSnap.exists() ? existingSnap.val() : {};

    const cleanStarted = String(termStarted || prev.termStarted || '').trim();
    const nextIsCurrent =
      String(isCurrent).toLowerCase() === 'true' ||
      isCurrent === true ||
      /present|incumbent|active/i.test(String(termEnded || ''));
    const cleanEnded = nextIsCurrent
      ? 'Present'
      : String(termEnded !== undefined && termEnded !== '' ? termEnded : prev.termEnded || '').trim();
    const resolvedDuration =
      String(duration || '').trim() ||
      computeHistoryDuration(cleanStarted, cleanEnded, nextIsCurrent) ||
      prev.duration ||
      '';

    const entry = {
      ...prev,
      recordId: resolvedId,
      serialNo: prev.serialNo || 999,
      era: era !== undefined ? era : prev.era || '',
      fullName: cleanName,
      designationTitle: cleanTitle,
      party: party !== undefined ? party : prev.party || '',
      termStarted: cleanStarted,
      termEnded: cleanEnded,
      duration: resolvedDuration,
      remarks: remarks !== undefined ? remarks : prev.remarks || '',
      isCurrent: nextIsCurrent,
      updatedByName: employee.displayName || employee.email,
      updatedByEmployeeId: employee.employeeId || null,
      updatedAt: now,
    };

    await db.ref(`${basePath}/${resolvedId}`).set(entry);
    const sequenced = await resequenceHistoryNode(db, basePath);
    const updatedItem = sequenced.find((x) => x.recordId === resolvedId || x._key === resolvedId) || entry;
    return { ...sanitizeHistoryEntry(updatedItem), level };
  }

  /* Current Administration Levels (Supports Drive photo without driveFiles / fileAuditLogs RTDB writes) */
  const auditEntry = {
    actionTimestamp: now,
    operatorEmail: employee.email,
    operatorName: employee.displayName || employee.email,
    operatorEmployeeId: employee.employeeId || null,
  };

  let targetPath = '';
  let resolvedId = String(recordId || '').trim();
  let existingData = {};

  let resolvedRoleKey = String(roleKey || '').trim().toLowerCase();
  let resolvedWardStr = String(assignedWard || '').trim();
  let canonicalTitle = cleanTitle;
  let oldWardPathToDelete = null;

  if (level === 'state') {
    if (!['chief_minister', 'deputy_chief_minister', 'minister_pr_rd'].includes(resolvedId)) {
      resolvedId = resolvedId || `state_official_${Date.now()}`;
    }
    targetPath = `admin-data/cheif-roles/${resolvedId}`;
    const prev = await db.ref(targetPath).get();
    if (prev.exists()) existingData = prev.val() || {};
  } else if (level === 'constituency') {
    const cleanChamber = chamber === 'mp' || String(resolvedId).startsWith('mp:') ? 'mp' : 'mla';
    const cId = constituencyId || String(resolvedId).replace(/^(mla|mp):/, '');
    if (!cId) throw new Error('Constituency ID is required.');
    targetPath = `higher-admin-data/${cleanChamber}/${cId}/details`;
    resolvedId = `${cleanChamber}:${cId}`;
    const prev = await db.ref(targetPath).get();
    if (prev.exists()) existingData = prev.val() || {};
  } else if (level === 'district') {
    const loc = await resolveFirebaseLocationHierarchy({ scopeLevel: 'district', districtId });
    const distRoleKey = String(roleKey || '').trim().toLowerCase();
    if (distRoleKey === 'zp_chairman') {
      resolvedId = 'dist_zp_chairman';
    } else if (
      ['district_collector', 'joint_collector', 'ceo_zp', 'district_panchayat_officer'].includes(distRoleKey) &&
      !resolvedId
    ) {
      resolvedId =
        distRoleKey === 'district_collector'
          ? 'dist_collector'
          : distRoleKey === 'district_panchayat_officer'
            ? 'dist_dpo'
            : `dist_${distRoleKey}`;
    } else {
      resolvedId = resolvedId || `dist_${Date.now()}_${crypto.randomUUID().slice(0, 6)}`;
    }
    targetPath = `vms/administration/district/${loc.districtId}/${resolvedId}`;
    const prev = await db.ref(targetPath).get();
    if (prev.exists()) existingData = prev.val() || {};
  } else if (level === 'mandal') {
    const loc = await resolveFirebaseLocationHierarchy({
      scopeLevel: 'mandal',
      districtId,
      mandalId,
    });
    const mandalRoleKey = String(roleKey || '').trim().toLowerCase();
    if (mandalRoleKey === 'zptc') {
      if (resolvedId && resolvedId !== 'mnd_zptc') {
        const legacyPath = `vms/administration/mandal/${loc.districtId}/${loc.mandalId}/${resolvedId}`;
        const legacySnap = await db.ref(legacyPath).get().catch(() => null);
        if (legacySnap?.exists()) {
          existingData = { ...(legacySnap.val() || {}), ...existingData };
          oldWardPathToDelete = legacyPath;
        }
      }
      resolvedId = 'mnd_zptc';
    } else if (mandalRoleKey === 'mpp') {
      resolvedId = 'mnd_mpp';
    } else if (['mpdo', 'tahsildar', 'eord'].includes(mandalRoleKey) && !resolvedId) {
      resolvedId = `mnd_${mandalRoleKey}`;
    } else {
      resolvedId = resolvedId || `mnd_${Date.now()}_${crypto.randomUUID().slice(0, 6)}`;
    }
    targetPath = `vms/administration/mandal/${loc.districtId}/${loc.mandalId}/${resolvedId}`;
    const prev = await db.ref(targetPath).get();
    if (prev.exists()) existingData = { ...existingData, ...(prev.val() || {}) };
    if (mandalRoleKey === 'zptc') {
      if (!body.assignedMandalId) body.assignedMandalId = loc.mandalId;
      if (!body.assignedMandalName) body.assignedMandalName = loc.mandalName || loc.mandalId;
    }
  } else if (level === 'panchayat_staff' || level === 'sachivalayam_staff') {
    const loc = await resolveFirebaseLocationHierarchy({
      scopeLevel: 'village',
      districtId,
      mandalId,
      villageId,
    });
    const dashDist = await resolveLocalAdminDistrictKey(db, loc.districtId, loc.districtName);
    resolvedId = resolvedId || `${level === 'panchayat_staff' ? 'ps' : 'ss'}_${Date.now()}_${crypto.randomUUID().slice(0, 6)}`;
    if (level === 'panchayat_staff') {
      targetPath = `panchayat-staff/${dashDist}/${loc.mandalId}/${loc.villageId}/general/${resolvedId}`;
      const existingRoot = await db.ref(`panchayat-staff/${dashDist}/${loc.mandalId}/${loc.villageId}`).get();
      if (existingRoot.exists()) {
        for (const [grpKey, grpVal] of Object.entries(existingRoot.val() || {})) {
          if (grpVal && typeof grpVal === 'object' && grpVal[resolvedId]) {
            targetPath = `panchayat-staff/${dashDist}/${loc.mandalId}/${loc.villageId}/${grpKey}/${resolvedId}`;
            existingData = grpVal[resolvedId];
            break;
          }
        }
      }
    } else {
      targetPath = `sachivalayam-staff/${dashDist}/${loc.mandalId}/${loc.villageId}/${resolvedId}`;
      const prev = await db.ref(targetPath).get();
      if (prev.exists()) existingData = prev.val() || {};
    }
  } else {
    const loc = await resolveFirebaseLocationHierarchy({
      scopeLevel: 'village',
      districtId,
      mandalId,
      villageId,
    });
    const dashDist = await resolveLocalAdminDistrictKey(db, loc.districtId, loc.districtName);
    const localBase = `local-admin-data/${dashDist}/${loc.mandalId}/${loc.villageId}`;

    // Derive & enforce Village Gram Panchayat roles: Sarpanch, Upa-Sarpanch, Panchayat Secretary, Ward Member
    if (!resolvedRoleKey) {
      if (resolvedId === 'sarpanch' || (/sarpanch/i.test(cleanTitle) && !/upa|vice|secretary/i.test(cleanTitle))) {
        resolvedRoleKey = 'sarpanch';
      } else if (resolvedId === 'upa_sarpanch' || /upa|vice/i.test(cleanTitle)) {
        resolvedRoleKey = 'upa_sarpanch';
      } else if (resolvedId === 'secretary' || /secretary/i.test(cleanTitle)) {
        resolvedRoleKey = 'secretary';
      } else if (resolvedId.startsWith('wards/') || /ward/i.test(cleanTitle)) {
        resolvedRoleKey = 'ward_member';
      }
    }

    if (!['sarpanch', 'upa_sarpanch', 'secretary', 'ward_member'].includes(resolvedRoleKey)) {
      const err = new Error(
        'Village Administration allows Sarpanch, Upa-Sarpanch, Panchayat Secretary, or Ward Member positions. MPTC & ZPTC belong in Mandal Administration.'
      );
      err.statusCode = 400;
      throw err;
    }

    const normWard = (w) => {
      const clean = String(w || '').trim();
      if (!clean) return '';
      const stripped = clean.replace(/^0+/, '');
      return stripped || '0';
    };

    const wardsSnap = await db.ref(`${localBase}/wards`).get().catch(() => null);
    const wardsMap = wardsSnap?.exists() && wardsSnap.val() ? wardsSnap.val() : {};

    if (resolvedRoleKey === 'sarpanch') {
      canonicalTitle = 'Sarpanch';
      resolvedId = 'sarpanch';
      resolvedWardStr = '';
      targetPath = `${localBase}/sarpanch/details`;
    } else if (resolvedRoleKey === 'secretary') {
      canonicalTitle = cleanTitle || 'Panchayat Secretary';
      resolvedId = 'secretary';
      resolvedWardStr = '';
      targetPath = `${localBase}/secretary/details`;
    } else if (resolvedRoleKey === 'ward_member') {
      canonicalTitle = 'Ward Member';
      if (!resolvedWardStr) {
        const err = new Error('Ward Number is required when designation is Ward Member.');
        err.statusCode = 400;
        throw err;
      }

      const incomingNorm = normWard(resolvedWardStr);
      const oldWardKey = resolvedId.startsWith('wards/') ? resolvedId.replace(/^wards\//, '') : null;

      for (const [wKey, wVal] of Object.entries(wardsMap)) {
        if (oldWardKey && wKey === oldWardKey) continue;
        const d = wVal?.['direct-details'] || wVal?.details || wVal;
        const existingNorm = normWard(d?.assignedWard || wKey.replace(/_ward$/i, ''));
        if (existingNorm && existingNorm === incomingNorm) {
          const err = new Error(
            `Ward ${resolvedWardStr} is already assigned to ${d?.fullName || 'another member'}. Duplicate ward numbers are not allowed.`
          );
          err.statusCode = 400;
          throw err;
        }
      }

      const wardKey = `${incomingNorm.padStart(2, '0')}_ward`;
      if (oldWardKey && oldWardKey !== wardKey) {
        oldWardPathToDelete = `${localBase}/wards/${oldWardKey}`;
      }
      resolvedId = `wards/${wardKey}`;
      resolvedWardStr = incomingNorm;
      targetPath = `${localBase}/wards/${wardKey}/direct-details`;
    } else {
      // upa_sarpanch: can ONLY be assigned from existing Ward Members
      canonicalTitle = 'Upa-Sarpanch';
      const wardEntries = Object.entries(wardsMap);
      if (wardEntries.length === 0) {
        const err = new Error(
          'Please add all Ward Members first before assigning an Upa-Sarpanch.'
        );
        err.statusCode = 400;
        throw err;
      }

      const incomingNorm = normWard(resolvedWardStr);
      const matchedEntry = wardEntries.find(([wKey, wVal]) => {
        const d = wVal?.['direct-details'] || wVal?.details || wVal;
        const existingNorm = normWard(d?.assignedWard || wKey.replace(/_ward$/i, ''));
        return incomingNorm && existingNorm === incomingNorm;
      });

      if (!matchedEntry) {
        const err = new Error(
          'Upa-Sarpanch must be selected from an existing Ward Member.'
        );
        err.statusCode = 400;
        throw err;
      }

      resolvedId = 'upa_sarpanch';
      resolvedWardStr = incomingNorm;
      targetPath = `${localBase}/upa_sarpanch/details`;
    }

    const prev = await db.ref(targetPath).get();
    if (prev.exists()) existingData = prev.val() || {};
  }

  const shouldRemovePhoto =
    !photoFile && (String(removePhoto).toLowerCase() === 'true' || removePhoto === true);

  let uploadedMedia = null;
  if (photoFile) {
    uploadedMedia = await uploadOfficialPhotoToDrive({
      file: photoFile,
      scopeLevel: level,
      districtId,
      mandalId,
      villageId,
      constituencyId: constituencyId || existingData.constituencyFolderId,
      existingFolderId: employee?.role === 'super_admin' ? existingFolderId : '',
      driveBackupFolder: employee?.role === 'super_admin' ? existingData.driveBackupFolder : '',
      title: `${cleanName} - ${canonicalTitle}`,
    });
  } else if (shouldRemovePhoto && existingData.driveFileId) {
    await deleteFileFromDrive(existingData.driveFileId).catch(() => null);
  }

  const nextRecord = {
    ...existingData,
    recordId: resolvedId,
    roleKey: resolvedRoleKey || existingData.roleKey || '',
    level,
    prefix: prefix || existingData.prefix || '',
    fullName: cleanName,
    designationTitle: canonicalTitle,
    designation: canonicalTitle,
    role: level === 'sachivalayam_staff' ? canonicalTitle : existingData.role || '',
    status: existingData.status || 'Active',
    gender: gender || existingData.gender || '',
    casteCategory: casteCategory || existingData.casteCategory || existingData.castCategory || '',
    educationQualification:
      educationQualification ||
      qualification ||
      existingData.educationQualification ||
      existingData.qualification ||
      '',
    additionalPortfolios: additionalPortfolios || existingData.additionalPortfolios || 'None Assigned',
    termStarted: termStarted || existingData.termStarted || '',
    termEnded: termEnded || existingData.termEnded || 'Active / Incumbent',
    mobileNumber: mobileNumber || existingData.mobileNumber || '',
    emailId: emailId || existingData.emailId || '',
    assignedWard: resolvedWardStr || (resolvedRoleKey === 'sarpanch' ? '' : existingData.assignedWard || ''),
    assignedVillageId:
      body.assignedVillageId !== undefined
        ? String(body.assignedVillageId || '').trim()
        : existingData.assignedVillageId || '',
    assignedVillageName:
      body.assignedVillageName !== undefined
        ? String(body.assignedVillageName || '').trim()
        : existingData.assignedVillageName || '',
    assignedMandalId:
      body.assignedMandalId !== undefined
        ? String(body.assignedMandalId || '').trim()
        : existingData.assignedMandalId || '',
    assignedMandalName:
      body.assignedMandalName !== undefined
        ? String(body.assignedMandalName || '').trim()
        : existingData.assignedMandalName || '',
    sourceMptcRecordId:
      body.sourceMptcRecordId !== undefined
        ? String(body.sourceMptcRecordId || '').trim()
        : existingData.sourceMptcRecordId || '',
    sourceZptcRecordId:
      body.sourceZptcRecordId !== undefined
        ? String(body.sourceZptcRecordId || '').trim()
        : existingData.sourceZptcRecordId || '',
    constituency:
      body.constituency !== undefined
        ? String(body.constituency || '').trim()
        : existingData.constituency || '',
    photoUrl: shouldRemovePhoto
      ? null
      : uploadedMedia?.photoUrl ||
        (body.photoUrl && body.photoUrl !== 'null' ? String(body.photoUrl).trim() : null) ||
        existingData.photoUrl ||
        null,
    driveFileId: shouldRemovePhoto
      ? null
      : uploadedMedia?.driveFileId || existingData.driveFileId || null,
    folderPath: shouldRemovePhoto ? null : uploadedMedia?.folderPath || existingData.folderPath || null,
    securityAuditLog: auditEntry,
    updatedByName: employee.displayName || employee.email,
    updatedByEmployeeId: employee.employeeId || null,
    updatedAt: now,
  };

  await db.ref(targetPath).set(nextRecord);
  if (oldWardPathToDelete) {
    await db.ref(oldWardPathToDelete).remove().catch(() => null);
  }
  return nextRecord;
}

export async function deleteAdministrationRecord({
  level,
  recordId,
  districtId,
  mandalId,
  villageId,
  employee,
}) {
  const { db, configured, error } = getFirebaseAdmin();
  if (!configured || !db) throw new Error(`Firebase Admin SDK unavailable: ${error}`);

  const rbacScope =
    level === 'history_cm' || level === 'history_pr_ministers'
      ? 'state'
      : level === 'history_sarpanchs' || level === 'panchayat_staff' || level === 'sachivalayam_staff'
      ? 'village'
      : level;

  const check = authorizeEmployeeTarget(employee, {
    scopeLevel: rbacScope,
    districtId,
    mandalId,
    villageId,
  });
  if (!check.allowed || !check.roleDef.canDeleteAny) {
    const err = new Error(check.reason || 'Delete not authorized.');
    err.statusCode = 403;
    throw err;
  }

  if (level === 'state' && ['chief_minister', 'deputy_chief_minister', 'minister_pr_rd'].includes(recordId)) {
    const err = new Error('Core constitutional positions (CM / Deputy CM) can be edited but not deleted.');
    err.statusCode = 400;
    throw err;
  }

  let targetPath = '';
  if (level === 'history_cm') {
    targetPath = `admin-data/history/chief-ministers/${recordId}`;
  } else if (level === 'history_pr_ministers') {
    targetPath = `admin-data/history/panchayat-raj-ministers/${recordId}`;
  } else if (level === 'history_sarpanchs') {
    targetPath = `vms/administration/sarpanchHistory/${villageId}/${recordId}`;
  } else if (level === 'panchayat_staff') {
    const dashDist = await resolveLocalAdminDistrictKey(db, districtId);
    const rootSnap = await db.ref(`panchayat-staff/${dashDist}/${mandalId}/${villageId}`).get();
    if (rootSnap.exists()) {
      for (const [grpKey, grpVal] of Object.entries(rootSnap.val() || {})) {
        if (grpVal && typeof grpVal === 'object' && grpVal[recordId]) {
          targetPath = `panchayat-staff/${dashDist}/${mandalId}/${villageId}/${grpKey}/${recordId}`;
          break;
        }
      }
    }
    if (!targetPath) targetPath = `panchayat-staff/${dashDist}/${mandalId}/${villageId}/general/${recordId}`;
  } else if (level === 'sachivalayam_staff') {
    const dashDist = await resolveLocalAdminDistrictKey(db, districtId);
    targetPath = `sachivalayam-staff/${dashDist}/${mandalId}/${villageId}/${recordId}`;
  } else if (level === 'district') {
    targetPath = `vms/administration/district/${districtId}/${recordId}`;
  } else if (level === 'mandal') {
    targetPath = `vms/administration/mandal/${districtId}/${mandalId}/${recordId}`;
  } else if (level === 'village') {
    const dashDist = await resolveLocalAdminDistrictKey(db, districtId);
    if (recordId.startsWith('wards/') || ['sarpanch', 'upa_sarpanch', 'secretary', 'mptc', 'zptc'].includes(recordId)) {
      targetPath = `local-admin-data/${dashDist}/${mandalId}/${villageId}/${recordId}`;
    } else {
      targetPath = `vms/administration/village/${villageId}/${recordId}`;
    }
  } else if (level === 'constituency') {
    const [chamber, cId] = String(recordId).split(':');
    targetPath = `higher-admin-data/${chamber}/${cId}`;
  } else if (level === 'state') {
    targetPath = `admin-data/cheif-roles/${recordId}`;
  }

  const snap = await db.ref(targetPath).get();
  if (!snap.exists()) {
    const err = new Error('Administration record not found.');
    err.statusCode = 404;
    throw err;
  }

  await db.ref(targetPath).remove();
  if (level === 'history_cm') {
    await resequenceHistoryNode(db, 'admin-data/history/chief-ministers');
  } else if (level === 'history_pr_ministers') {
    await resequenceHistoryNode(db, 'admin-data/history/panchayat-raj-ministers');
  } else if (level === 'history_sarpanchs') {
    await resequenceHistoryNode(db, `vms/administration/sarpanchHistory/${villageId}`);
  }
  return { deleted: true, recordId };
}
