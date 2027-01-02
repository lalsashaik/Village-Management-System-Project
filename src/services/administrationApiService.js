import { get, ref } from 'firebase/database';
import { auth, database } from '../config/firebase';
import { fetchApiJsonOrNull } from '../utils/apiResponse';
import { resolvePublicMediaUrl } from '../utils/mediaUrl';
import {
  computeTenureDuration,
  formatNameWithSalutation,
  resolveDesignationPriority,
  sortHistoryChronologically,
} from '../utils/adminPriority';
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
  const display = formatNameWithSalutation(fullName, raw.prefix, raw.salutation);
  const cleanPhone = String(raw.mobileNumber || raw.phoneNumber || raw.phone || '').trim();
  const cleanEmail = String(raw.emailId || raw.email || '').trim();
  const resolvedRoleKey = raw.roleKey || defaults.roleKey || '';
  const resolvedTitle = String(
    raw.designationTitle || raw.designation || raw.role || defaults.designationTitle || 'Official'
  ).trim();
  const resolvedWard = raw.assignedWard || '';

  return {
    recordId: raw.recordId || defaults.recordId || '',
    category: defaults.category || raw.category || '',
    roleKey: resolvedRoleKey,
    fullName: display,
    designationTitle: resolvedTitle,
    constituency: raw.constituency || defaults.constituency || '',
    department: raw.department || defaults.department || '',
    assignedWard: resolvedWard,
    assignedVillageId: raw.assignedVillageId || '',
    assignedVillageName: raw.assignedVillageName || '',
    assignedMandalId: raw.assignedMandalId || raw.mandalId || '',
    assignedMandalName: raw.assignedMandalName || '',
    sourceMptcRecordId: raw.sourceMptcRecordId || '',
    sourceZptcRecordId: raw.sourceZptcRecordId || '',
    termStarted: raw.termStarted || raw.joiningDate || '',
    termEnded: raw.termEnded || (raw.status === 'Active' ? 'Active / Incumbent' : ''),
    gender: raw.gender || '',
    educationQualification: raw.educationQualification || raw.qualification || '',
    mobileNumber: /^update/i.test(cleanPhone) ? '' : cleanPhone,
    emailId: /example\.com|email@gmail/i.test(cleanEmail) ? '' : cleanEmail,
    photoUrl: resolvePublicMediaUrl(raw.photoUrl || raw.photoUrlCustom || null, raw.driveFileId),
    orderRank: resolveDesignationPriority({
      category: defaults.category || raw.category || '',
      level: raw.level || '',
      roleKey: resolvedRoleKey,
      designationTitle: resolvedTitle,
      assignedWard: resolvedWard,
      orderNumber: raw.orderNumber,
      orderRank: raw.orderRank ?? defaults.orderRank,
    }),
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
    duration:
      raw.duration ||
      computeTenureDuration(raw.termStarted || '', cleanEnded, Boolean(raw.isCurrent) || /present|incumbent|active/i.test(cleanEnded)) ||
      '',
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
  Object.entries(chiefRoles).forEach(([key, entry]) => {
    if (['chief_minister', 'deputy_chief_minister', 'minister_pr_rd'].includes(key)) return;
    pushH(entry?.details || entry, {
      recordId: key,
      roleKey: key,
      constituency: 'Government of Andhra Pradesh',
      orderRank: 4,
    });
  });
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
  const vilTokSet = new Set(vCands.map(normToken).filter(Boolean));
  const mandalAdministration = Object.entries(mandalRaw || {})
    .filter(([, item]) => {
      const isMptc =
        item?.roleKey === 'mptc' || /\bmptc\b|mandal\s*parishad\s*territorial/i.test(item?.designationTitle || '');
      if (isMptc && vilTokSet.size > 0) {
        const targetV = String(item?.assignedVillageId || item?.targetVillageId || '').trim();
        const targetList = Array.isArray(item?.assignedVillages) ? item.assignedVillages : [];
        const linked = [targetV, ...targetList].map(normToken).filter(Boolean);
        if (linked.length > 0 && !linked.some((t) => vilTokSet.has(t))) return false;
      }
      return true;
    })
    .map(([id, item]) => {
      const isMptc =
        item?.roleKey === 'mptc' || /\bmptc\b|mandal\s*parishad\s*territorial/i.test(item?.designationTitle || '');
      const isZptc =
        item?.roleKey === 'zptc' || id === 'mnd_zptc' || /\bzptc\b|zilla\s*parishad\s*territorial/i.test(item?.designationTitle || '');
      const mptcVillageLabel = String(item?.assignedVillageName || item?.assignedVillageId || panchayatId || '').trim();
      const zptcMandalLabel = String(item?.assignedMandalName || item?.assignedMandalId || mandalId || '').trim();
      const computedConstituency = isMptc
        ? mptcVillageLabel
          ? `MPTC ${mptcVillageLabel}`
          : `MPTC ${mandalId}`
        : isZptc
          ? `ZPTC ${zptcMandalLabel}`
          : `${mandalId} Mandal`;
      return sanitizeCard(
        isMptc || isZptc ? { ...item, constituency: computedConstituency } : item,
        {
          recordId: id,
          category: 'mandal',
          constituency: computedConstituency,
        }
      );
    })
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
        constituency: `${panchayatId} Gram Panchayat`,
        orderRank: idx + 1,
      });
      if (c) wardMembers.push(c);
    });
  governingBody.sort((a, b) => a.orderRank - b.orderRank);
  wardMembers.sort((a, b) => a.orderRank - b.orderRank);

  const panchayatStaff = [];
  Object.values(pStaffNode || {}).forEach((group) => {
    if (!group || typeof group !== 'object') return;
    Object.entries(group).forEach(([id, item]) => {
      if (item?.status && String(item.status).toLowerCase() !== 'active') return;
      const c = sanitizeCard(item, { recordId: id, category: 'panchayat_staff', designationTitle: item?.designation || 'Panchayat Staff' });
      if (c) panchayatStaff.push(c);
    });
  });
  panchayatStaff.sort((a, b) => a.orderRank - b.orderRank);

  const sachivalayamStaff = [];
  Object.entries(sStaffNode || {}).forEach(([id, item]) => {
    if (item?.status && String(item.status).toLowerCase() !== 'active') return;
    const c = sanitizeCard(item, { recordId: id, category: 'sachivalayam_staff', designationTitle: item?.role || item?.designation || 'Secretariat Staff' });
    if (c) sachivalayamStaff.push(c);
  });
  sachivalayamStaff.sort((a, b) => a.orderRank - b.orderRank);

  const chiefMinistersList = cmHistSnap?.exists()
    ? sortHistoryChronologically(
        Object.entries(cmHistSnap.val() || {})
          .map(([k, v], i) => sanitizeHist({ recordId: k, ...v }, i))
          .filter(Boolean)
      )
    : [];

  const panchayatRajMinistersList = prHistSnap?.exists()
    ? sortHistoryChronologically(
        Object.entries(prHistSnap.val() || {})
          .map(([k, v], i) => sanitizeHist({ recordId: k, ...v }, i))
          .filter(Boolean)
      )
    : [];

  const rawSarpHist = sarpHistRaw || localNode?.sarpanchHistory || {};
  const sarpanchEntries = Object.entries(rawSarpHist)
    .map(([k, v], i) => sanitizeHist({ recordId: k, ...v }, i))
    .filter(Boolean);

  const liveSarpanch = localNode?.sarpanch?.details;
  if (liveSarpanch?.fullName) {
    const liveDisplay = formatNameWithSalutation(liveSarpanch.fullName, liveSarpanch.prefix, liveSarpanch.salutation);
    const alreadyListed = sarpanchEntries.some(
      (r) => normToken(r.fullName) === normToken(liveDisplay) || normToken(r.fullName) === normToken(liveSarpanch.fullName)
    );
    if (!alreadyListed) {
      sarpanchEntries.push(
        sanitizeHist(
          {
            recordId: 'sarpanch_incumbent_live',
            serialNo: sarpanchEntries.length + 1,
            era: 'Present Gram Panchayat Administration',
            fullName: liveDisplay,
            designationTitle: liveSarpanch.designationTitle || 'Sarpanch',
            termStarted: liveSarpanch.termStarted || '',
            termEnded: liveSarpanch.termEnded || 'Present',
            remarks: 'Current Sarpanch',
            isCurrent: true,
          },
          sarpanchEntries.length
        )
      );
    }
  }
  const villageSarpanchsList = sortHistoryChronologically(sarpanchEntries);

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
    const pName = apiData.location?.panchayatName || panchayatId || '';
    const mName = apiData.location?.mandalName || mandalId || '';
    const fixCardList = (arr, defaultConst = '') =>
      Array.isArray(arr)
        ? arr
            .map((c) => {
              if (!c) return c;
              const isWard =
                c.roleKey === 'ward_member' || /ward\s*member/i.test(c.designationTitle || '');
              const isMptc =
                c.roleKey === 'mptc' || /\bmptc\b|mandal\s*parishad\s*territorial/i.test(c.designationTitle || '');
              const isZptc =
                c.roleKey === 'zptc' || c.recordId === 'mnd_zptc' || /\bzptc\b|zilla\s*parishad\s*territorial/i.test(c.designationTitle || '');
              const constVal =
                isWard && pName
                  ? `${pName} Gram Panchayat`
                  : isMptc
                    ? `MPTC ${c.assignedVillageName || c.assignedVillageId || pName || mName}`
                    : isZptc
                      ? `ZPTC ${c.assignedMandalName || c.assignedMandalId || mName}`
                      : c.constituency || defaultConst;
              return {
                ...c,
                fullName: formatNameWithSalutation(c.fullName, c.prefix, c.salutation),
                constituency: constVal,
                photoUrl: resolvePublicMediaUrl(c.photoUrl, c.driveFileId),
                orderRank: resolveDesignationPriority(c),
              };
            })
            .sort((a, b) => a.orderRank - b.orderRank)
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
      chiefMinistersList: apiData.chiefMinistersList
        ? sortHistoryChronologically(apiData.chiefMinistersList)
        : apiData.chiefMinistersList,
      panchayatRajMinistersList: apiData.panchayatRajMinistersList
        ? sortHistoryChronologically(apiData.panchayatRajMinistersList)
        : apiData.panchayatRajMinistersList,
      villageSarpanchsList: apiData.villageSarpanchsList
        ? sortHistoryChronologically(apiData.villageSarpanchsList)
        : apiData.villageSarpanchsList,
      panchayatAdministration: apiData.panchayatAdministration
        ? {
            ...apiData.panchayatAdministration,
            governingBody: fixCardList(apiData.panchayatAdministration.governingBody),
            wardMembers: fixCardList(
              apiData.panchayatAdministration.wardMembers,
              pName ? `${pName} Gram Panchayat` : ''
            ),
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
      const list = data.records || [];
      return String(params.level || '').startsWith('history_')
        ? sortHistoryChronologically(list)
        : list;
    },
    () => fetchAdministrationRecordsRtdb(params)
  );
}

export async function saveAdministrationRecord(formData) {
  return runWithRtdbFallback(
    async () => {
      try {
        const data = await requestAdminApi('/administration/records', {
          method: 'POST',
          body: formData,
        });
        return data.record;
      } catch (err) {
        const msg = String(err?.message || '');
        if (/only allows Sarpanch, Upa-Sarpanch/i.test(msg)) {
          return saveAdministrationRecordRtdb(formData);
        }
        throw err;
      }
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
