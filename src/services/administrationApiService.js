import { get, ref } from 'firebase/database';
import { auth, database } from '../config/firebase';
import { fetchApiJsonOrNull } from '../utils/apiResponse';
import { resolvePublicMediaUrl } from '../utils/mediaUrl';
import {
  deleteAdministrationRecordRtdb,
  fetchAdministrationRecordsRtdb,
  fetchConstituenciesListRtdb,
  runWithRtdbFallback,
  saveAdministrationRecordRtdb,
} from './employeeRtdbFallback';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

function normToken(val) {
  return String(val || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function dashKey(val) {
  return String(val || '').trim().replace(/[.#$\s[\]]/g, '-');
}

function sanitizeCard(raw, defaults = {}) {
  if (!raw || typeof raw !== 'object') return null;
  const fullName = String(raw.fullName || raw.name || '').trim();
  if (!fullName) return null;
  const sal = String(raw.salutation || '').trim();
  const display =
    sal && !fullName.toLowerCase().startsWith(sal.toLowerCase()) ? `${sal} ${fullName}` : fullName;
  const cleanPhone = String(raw.mobileNumber || raw.phoneNumber || raw.phone || '').trim();
  const cleanEmail = String(raw.emailId || raw.email || '').trim();

  return {
    recordId: raw.recordId || defaults.recordId || '',
    category: defaults.category || raw.category || '',
    roleKey: raw.roleKey || defaults.roleKey || '',
    fullName: display,
    designationTitle: String(
      raw.designationTitle || raw.designation || raw.role || defaults.designationTitle || 'Official'
    ).trim(),
    constituency: raw.constituency || defaults.constituency || '',
    department: raw.department || defaults.department || '',
    assignedWard: raw.assignedWard || '',
    termStarted: raw.termStarted || raw.joiningDate || '',
    termEnded: raw.termEnded || (raw.status === 'Active' ? 'Active / Incumbent' : ''),
    gender: raw.gender || '',
    educationQualification: raw.educationQualification || raw.qualification || '',
    mobileNumber: /^update/i.test(cleanPhone) ? '' : cleanPhone,
    emailId: /example\.com|email@gmail/i.test(cleanEmail) ? '' : cleanEmail,
    photoUrl: resolvePublicMediaUrl(raw.photoUrl || raw.photoUrlCustom || null, raw.driveFileId),
    orderRank:
      raw.orderNumber !== undefined
        ? Number(raw.orderNumber)
        : raw.orderRank !== undefined
        ? Number(raw.orderRank)
        : defaults.orderRank ?? 999,
  };
}

function sanitizeHist(raw, idx = 0) {
  if (!raw || typeof raw !== 'object') return null;
  const rawEra = String(raw.era || '').trim();
  const cleanEra = rawEra
    .replace('Andhra Pradesh (Post-Bifurcation 2014–Present)', 'Andhra Pradesh (Post-Bifurcation)')
    .replace('Andhra Pradesh (2014–Present)', 'Andhra Pradesh (Post-Bifurcation)');
  const rawEnded = String(raw.termEnded || '').trim();
  const cleanEnded = rawEnded === 'Present / Incumbent' ? 'Present' : rawEnded;
  return {
    recordId: raw.recordId || `hist_${idx + 1}`,
    serialNo: raw.serialNo !== undefined && raw.serialNo !== '' ? Number(raw.serialNo) : idx + 1,
    era: cleanEra,
    fullName: String(raw.fullName || '').trim(),
    designationTitle: raw.designationTitle || '',
    party: raw.party || '',
    termStarted: raw.termStarted || '',
    termEnded: cleanEnded,
    duration: raw.duration || '',
    remarks: raw.remarks || '',
    isCurrent:
      Boolean(raw.isCurrent) || /present|incumbent|active/i.test(cleanEnded),
  };
}

function matchConstituencies(geoMap = {}, { districtId, mandalId, panchayatId }) {
  const distTok = normToken(districtId);
  const mndTok = normToken(mandalId);
  const vilTok = normToken(panchayatId);
  const isMatch = (node) => {
    if (!node || typeof node !== 'object') return false;
    const av = Array.isArray(node.associatedVillages) ? node.associatedVillages : [];
    if (
      vilTok &&
      av.some(
        (v) =>
          normToken(v?.villageName) === vilTok &&
          (!mndTok || normToken(v?.parentMandal) === mndTok)
      )
    ) {
      return true;
    }
    const am = Array.isArray(node.associatedMandals) ? node.associatedMandals : [];
    if (
      mndTok &&
      am.some(
        (m) =>
          normToken(m?.mandalName) === mndTok &&
          (!distTok || normToken(m?.parentDistrict) === distTok)
      )
    ) {
      return true;
    }
    return false;
  };
  const assembly = Object.entries(geoMap['assembly-constituencies'] || {})
    .filter(([, n]) => isMatch(n))
    .map(([id, n]) => ({ constituencyId: id, name: n?.names?.en || id, nameTe: n?.names?.te || '' }));
  const parliamentary = Object.entries(geoMap['parliamentary-constituencies'] || {})
    .filter(([, n]) => isMatch(n))
    .map(([id, n]) => ({ constituencyId: id, name: n?.names?.en || id, nameTe: n?.names?.te || '' }));
  return { assembly, parliamentary };
}

async function fetchFirstSnap(paths = []) {
  for (const p of paths) {
    if (!p) continue;
    try {
      const s = await get(ref(database, p));
      if (s.exists()) return s.val();
    } catch {
      // Skip restricted/missing path
    }
  }
  return null;
}

async function fetchPublicAdministrationFromRtdb({ districtId = '', mandalId = '', panchayatId = '' }) {
  const dCands = Array.from(new Set([districtId, dashKey(districtId)].filter(Boolean)));
  const mCands = Array.from(new Set([mandalId, dashKey(mandalId)].filter(Boolean)));
  const vCands = Array.from(new Set([panchayatId, dashKey(panchayatId)].filter(Boolean)));

  const [chiefRolesSnap, higherSnap, geoMapSnap, cmHistSnap, prHistSnap] = await Promise.all([
    get(ref(database, 'admin-data/cheif-roles')).catch(() => null),
    get(ref(database, 'higher-admin-data')).catch(() => null),
    get(ref(database, 'geography-constituency-map')).catch(() => null),
    get(ref(database, 'admin-data/history/chief-ministers')).catch(() => null),
    get(ref(database, 'admin-data/history/panchayat-raj-ministers')).catch(() => null),
  ]);

  const chiefRoles = chiefRolesSnap?.exists() ? chiefRolesSnap.val() : {};
  const higherVal = higherSnap?.exists() ? higherSnap.val() : {};
  const geoMap = geoMapSnap?.exists() ? geoMapSnap.val() : {};
  const constituencies = matchConstituencies(geoMap, { districtId, mandalId, panchayatId });

  const higherOfficials = [];
  const pushH = (raw, def) => {
    const c = sanitizeCard(raw, def);
    if (c) higherOfficials.push(c);
  };
  if (chiefRoles.chief_minister) {
    pushH(chiefRoles.chief_minister?.details || chiefRoles.chief_minister, {
      recordId: 'chief_minister',
      roleKey: 'chief_minister',
      designationTitle: 'Chief Minister of Andhra Pradesh',
      constituency: 'Government of Andhra Pradesh',
      orderRank: 1,
    });
  }
  if (chiefRoles.deputy_chief_minister) {
    pushH(chiefRoles.deputy_chief_minister?.details || chiefRoles.deputy_chief_minister, {
      recordId: 'deputy_chief_minister',
      roleKey: 'deputy_chief_minister',
      designationTitle: 'Deputy Chief Minister of Andhra Pradesh',
      constituency: 'Government of Andhra Pradesh',
      orderRank: 2,
    });
  }
  if (chiefRoles.minister_pr_rd) {
    pushH(chiefRoles.minister_pr_rd?.details || chiefRoles.minister_pr_rd, {
      recordId: 'minister_pr_rd',
      roleKey: 'minister_pr_rd',
      designationTitle: 'Minister of Panchayat Raj & Rural Development',
      constituency: 'Government of Andhra Pradesh',
      orderRank: 3,
    });
  }
  constituencies.parliamentary.forEach((pc, idx) => {
    const e = higherVal?.mp?.[pc.constituencyId];
    if (e) {
      pushH(e.details || e, {
        recordId: `mp:${pc.constituencyId}`,
        roleKey: 'member_of_parliament',
        designationTitle: 'Member of Parliament (MP)',
        constituency: `${pc.name} Parliamentary Constituency`,
        orderRank: 10 + idx,
      });
    }
  });
  constituencies.assembly.forEach((ac, idx) => {
    const e = higherVal?.mla?.[ac.constituencyId];
    if (e) {
      pushH(e.details || e, {
        recordId: `mla:${ac.constituencyId}`,
        roleKey: 'member_of_legislative_assembly',
        designationTitle: 'Member of Legislative Assembly (MLA)',
        constituency: `${ac.name} Assembly Constituency`,
        orderRank: 20 + idx,
      });
    }
  });
  higherOfficials.sort((a, b) => a.orderRank - b.orderRank);

  const distRaw = await fetchFirstSnap(dCands.map((d) => `vms/administration/district/${d}`));
  const districtAdministration = Object.entries(distRaw || {})
    .map(([id, item]) => sanitizeCard(item, { recordId: id, category: 'district', constituency: `${districtId} District` }))
    .filter(Boolean)
    .sort((a, b) => a.orderRank - b.orderRank);

  const mandalRaw = await fetchFirstSnap(
    dCands.flatMap((d) => mCands.map((m) => `vms/administration/mandal/${d}/${m}`))
  );
  const mandalAdministration = Object.entries(mandalRaw || {})
    .map(([id, item]) => sanitizeCard(item, { recordId: id, category: 'mandal', constituency: `${mandalId} Mandal` }))
    .filter(Boolean)
    .sort((a, b) => a.orderRank - b.orderRank);

  const comboPaths = (prefix) =>
    dCands.flatMap((d) => mCands.flatMap((m) => vCands.map((v) => `${prefix}/${d}/${m}/${v}`)));

  const [localNode, pStaffNode, sStaffNode, villageCustomRaw, sarpHistRaw] = await Promise.all([
    fetchFirstSnap(comboPaths('local-admin-data')),
    fetchFirstSnap(comboPaths('panchayat-staff')),
    fetchFirstSnap(comboPaths('sachivalayam-staff')),
    fetchFirstSnap(vCands.map((v) => `vms/administration/village/${v}`)),
    fetchFirstSnap(vCands.map((v) => `vms/administration/sarpanchHistory/${v}`)),
  ]);

  const governingBody = [];
  const wardMembers = [];
  if (localNode?.sarpanch?.details) {
    const c = sanitizeCard(localNode.sarpanch.details, {
      recordId: 'sarpanch',
      roleKey: 'sarpanch',
      designationTitle: 'Sarpanch',
      constituency: `${panchayatId} Gram Panchayat`,
      orderRank: 1,
    });
    if (c) governingBody.push(c);
  }
  if (localNode?.upa_sarpanch?.details) {
    const c = sanitizeCard(localNode.upa_sarpanch.details, {
      recordId: 'upa_sarpanch',
      roleKey: 'upa_sarpanch',
      designationTitle: 'Upa-Sarpanch',
      constituency: `${panchayatId} Gram Panchayat`,
      orderRank: 2,
    });
    if (c) governingBody.push(c);
  }
  if (localNode?.secretary?.details) {
    const c = sanitizeCard(localNode.secretary.details, {
      recordId: 'secretary',
      roleKey: 'secretary',
      designationTitle: 'Panchayat Secretary',
      constituency: `${panchayatId} Gram Panchayat`,
      orderRank: 3,
    });
    if (c) governingBody.push(c);
  }
  Object.entries(villageCustomRaw || {}).forEach(([id, item]) => {
    const c = sanitizeCard(item, {
      recordId: id,
      category: 'village',
      constituency: `${panchayatId} Gram Panchayat`,
      orderRank: 10,
    });
    if (c) governingBody.push(c);
  });
  Object.entries(localNode?.wards || {})
    .sort(([a], [b]) => a.localeCompare(b))
    .forEach(([wKey, wVal], idx) => {
      const d = wVal?.['direct-details'] || wVal?.details || wVal;
      const c = sanitizeCard(d, {
        recordId: `wards/${wKey}`,
        roleKey: 'ward_member',
        designationTitle: 'Ward Member',
        constituency: `Ward ${d?.assignedWard || wKey.replace(/_ward$/i, '')}`,
        orderRank: idx + 1,
      });
      if (c) wardMembers.push(c);
    });

  const panchayatStaff = [];
  Object.values(pStaffNode || {}).forEach((group) => {
    if (!group || typeof group !== 'object') return;
    Object.entries(group).forEach(([id, item]) => {
      if (item?.status && String(item.status).toLowerCase() !== 'active') return;
      const c = sanitizeCard(item, { recordId: id, category: 'panchayat_staff', designationTitle: item?.designation || 'Panchayat Staff' });
      if (c) panchayatStaff.push(c);
    });
  });

  const sachivalayamStaff = [];
  Object.entries(sStaffNode || {}).forEach(([id, item]) => {
    if (item?.status && String(item.status).toLowerCase() !== 'active') return;
    const c = sanitizeCard(item, { recordId: id, category: 'sachivalayam_staff', designationTitle: item?.role || item?.designation || 'Secretariat Staff' });
    if (c) sachivalayamStaff.push(c);
  });

  const chiefMinistersList = cmHistSnap?.exists()
    ? Object.entries(cmHistSnap.val() || {})
        .map(([k, v], i) => sanitizeHist({ recordId: k, ...v }, i))
        .filter(Boolean)
        .sort((a, b) => a.serialNo - b.serialNo)
    : [];

  const panchayatRajMinistersList = prHistSnap?.exists()
    ? Object.entries(prHistSnap.val() || {})
        .map(([k, v], i) => sanitizeHist({ recordId: k, ...v }, i))
        .filter(Boolean)
        .sort((a, b) => a.serialNo - b.serialNo)
    : [];

  const rawSarpHist = sarpHistRaw || localNode?.sarpanchHistory || {};
  const villageSarpanchsList = Object.entries(rawSarpHist)
    .map(([k, v], i) => sanitizeHist({ recordId: k, ...v }, i))
    .filter(Boolean)
    .sort((a, b) => a.serialNo - b.serialNo);

  const liveSarpanch = localNode?.sarpanch?.details;
  if (liveSarpanch?.fullName) {
    const alreadyListed = villageSarpanchsList.some(
      (r) => normToken(r.fullName) === normToken(liveSarpanch.fullName)
    );
    if (!alreadyListed) {
      villageSarpanchsList.push(
        sanitizeHist(
          {
            recordId: 'sarpanch_incumbent_live',
            serialNo: villageSarpanchsList.length + 1,
            era: 'Present Gram Panchayat Administration',
            fullName: liveSarpanch.fullName,
            designationTitle: liveSarpanch.designationTitle || 'Sarpanch',
            termStarted: liveSarpanch.termStarted || '',
            termEnded: liveSarpanch.termEnded || 'Present',
            remarks: 'Current Sarpanch',
            isCurrent: true,
          },
          villageSarpanchsList.length
        )
      );
    }
  }

  return {
    location: { districtId, mandalId, panchayatId, districtName: districtId, mandalName: mandalId, panchayatName: panchayatId },
    higherAdministration: { officials: higherOfficials, constituencies },
    districtAdministration,
    mandalAdministration,
    panchayatAdministration: { governingBody, wardMembers, panchayatStaff, sachivalayamStaff },
    chiefMinistersList,
    panchayatRajMinistersList,
    villageSarpanchsList,
  };
}

export async function fetchPublicAdministrationDirectory({
  districtId = '',
  mandalId = '',
  panchayatId = '',
} = {}) {
  const qs = new URLSearchParams();
  if (districtId) qs.set('districtId', districtId);
  if (mandalId) qs.set('mandalId', mandalId);
  if (panchayatId) qs.set('panchayatId', panchayatId);

  const apiData = await fetchApiJsonOrNull(`${API_BASE}/api/public/administration?${qs.toString()}`);
  if (apiData) {
    const fixCardList = (arr) =>
      Array.isArray(arr)
        ? arr.map((c) => (c ? { ...c, photoUrl: resolvePublicMediaUrl(c.photoUrl, c.driveFileId) } : c))
        : [];
    return {
      ...apiData,
      higherAdministration: apiData.higherAdministration
        ? {
            ...apiData.higherAdministration,
            officials: fixCardList(apiData.higherAdministration.officials),
          }
        : undefined,
      districtAdministration: fixCardList(apiData.districtAdministration),
      mandalAdministration: fixCardList(apiData.mandalAdministration),
      panchayatAdministration: apiData.panchayatAdministration
        ? {
            ...apiData.panchayatAdministration,
            governingBody: fixCardList(apiData.panchayatAdministration.governingBody),
            wardMembers: fixCardList(apiData.panchayatAdministration.wardMembers),
            panchayatStaff: fixCardList(apiData.panchayatAdministration.panchayatStaff),
            sachivalayamStaff: fixCardList(apiData.panchayatAdministration.sachivalayamStaff),
          }
        : undefined,
    };
  }

  return fetchPublicAdministrationFromRtdb({ districtId, mandalId, panchayatId });
}

async function requestAdminApi(path, options = {}) {
  const user = auth.currentUser;
  if (!user) throw new Error('Employee authentication required.');
  const token = await user.getIdToken();

  let res;
  try {
    res = await fetch(`${API_BASE}/api${path}`, {
      ...options,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(options.body && !(options.body instanceof FormData)
          ? { 'Content-Type': 'application/json' }
          : {}),
        ...(options.headers || {}),
      },
    });
  } catch (netErr) {
    const err = new Error(netErr?.message || 'API server unreachable.');
    err.isNetworkError = true;
    throw err;
  }
  const ct = String(res.headers.get('content-type') || '').toLowerCase();
  if (!ct.includes('application/json')) {
    const err = new Error('Backend API server is not reachable on this host.');
    err.isNetworkError = true;
    throw err;
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (HTTP ${res.status}).`);
  }
  return data;
}

export async function fetchConstituenciesList() {
  return runWithRtdbFallback(
    () => requestAdminApi('/administration/constituencies'),
    () => fetchConstituenciesListRtdb()
  );
}

export async function fetchAdministrationRecords(params = {}) {
  return runWithRtdbFallback(
    async () => {
      const qs = new URLSearchParams();
      Object.entries(params).forEach(([k, v]) => {
        if (v) qs.set(k, v);
      });
      const data = await requestAdminApi(`/administration/records?${qs.toString()}`);
      return data.records || [];
    },
    () => fetchAdministrationRecordsRtdb(params)
  );
}

export async function saveAdministrationRecord(formData) {
  return runWithRtdbFallback(
    async () => {
      const data = await requestAdminApi('/administration/records', {
        method: 'POST',
        body: formData,
      });
      return data.record;
    },
    () => saveAdministrationRecordRtdb(formData)
  );
}

export async function deleteAdministrationRecord(level, recordId, params = {}) {
  return runWithRtdbFallback(
    () => {
      const qs = new URLSearchParams();
      Object.entries(params).forEach(([k, v]) => {
        if (v) qs.set(k, v);
      });
      return requestAdminApi(
        `/administration/records/${encodeURIComponent(level)}/${encodeURIComponent(
          recordId
        )}?${qs.toString()}`,
        { method: 'DELETE' }
      );
    },
    () => deleteAdministrationRecordRtdb(level, recordId, params)
  );
}
