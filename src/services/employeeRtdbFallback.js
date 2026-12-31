import { get, ref, remove, set, update } from 'firebase/database';
import { auth, database } from '../config/firebase';
import { authorizeEmployeeTarget, getRoleDefinition } from '../../server/config/roles';
import { resolvePublicMediaUrl } from '../utils/mediaUrl';

const MODULE_RTDB_PATHS = {
  citizen_services: 'publicServices',
  government_schemes: 'governmentSchemes',
  grievances_info: 'grievanceInformation',
  panchayat_info: 'vms/panchayatProfiles',
  infrastructure: 'vms/modules/infrastructure',
  education: 'vms/modules/education',
  water_resources: 'vms/modules/water_resources',
  horticulture: 'vms/modules/horticulture',
  transportation: 'vms/modules/transportation',
  banking: 'vms/modules/banking',
  other_facilities: 'vms/modules/other_facilities',
  health: 'vms/modules/health',
  agriculture: 'vms/modules/agriculture',
  animal_husbandry: 'vms/modules/animal_husbandry',
  welfare: 'vms/modules/welfare',
};

export function canUseApiBackend() {
  const envBase = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');
  if (envBase) return true;
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname;
  return host === 'localhost' || host === '127.0.0.1';
}

export async function runWithRtdbFallback(apiCall, rtdbCall) {
  if (!canUseApiBackend()) {
    return rtdbCall();
  }
  try {
    return await apiCall();
  } catch (err) {
    const msg = String(err?.message || '').toLowerCase();
    const isOffline =
      err?.isNetworkError ||
      err?.name === 'TypeError' ||
      msg.includes('unexpected token') ||
      msg.includes('not valid json') ||
      msg.includes('not reachable') ||
      msg.includes('failed to fetch') ||
      msg.includes('networkerror');
    if (isOffline) {
      return rtdbCall();
    }
    throw err;
  }
}

function makeId(prefix = 'REC') {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
}

function toLegacySlug(str) {
  return String(str || '').trim().replace(/[.#$\s[\]]/g, '-');
}

function normVal(val) {
  return String(val || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function hasFormDataFiles(fd) {
  if (!(fd instanceof FormData)) return false;
  for (const [, v] of fd.entries()) {
    if (typeof File !== 'undefined' && v instanceof File && v.size > 0) return true;
  }
  return false;
}

function formDataToPlainObject(fd) {
  const obj = {};
  if (!(fd instanceof FormData)) return obj;
  for (const [k, v] of fd.entries()) {
    if (typeof File !== 'undefined' && v instanceof File) continue;
    obj[k] = v;
  }
  return obj;
}

async function readNode(path) {
  try {
    const snap = await get(ref(database, path));
    return snap.exists() ? snap.val() : null;
  } catch {
    return null;
  }
}

export async function getActiveEmployeeSession() {
  const user = auth.currentUser;
  if (!user) throw new Error('Employee authentication required.');
  const raw = await readNode(`employees/${user.uid}`);
  if (!raw || typeof raw !== 'object') {
    throw new Error('Unable to load active employee record.');
  }
  const roleDef = getRoleDefinition(raw.role);
  return {
    ...raw,
    uid: raw.uid || user.uid,
    email: raw.email || user.email,
    roleDef,
    roleLabel: raw.roleLabel || roleDef?.label || raw.role,
  };
}

function inEmployeeScope(employee, item = {}) {
  if (!item || typeof item !== 'object') return false;
  return authorizeEmployeeTarget(employee, {
    scopeLevel:
      item.scopeLevel ||
      (item.villageId || item.panchayatId
        ? 'village'
        : employee?.roleDef?.scopeLevel || 'village'),
    districtId: item.districtId || null,
    mandalId: item.mandalId || null,
    villageId: item.villageId || item.panchayatId || null,
    department: item.department || item.relatedDepartment || null,
  }).allowed;
}

function normalizeRecordMedia(item) {
  if (!item || typeof item !== 'object') return item;
  const next = { ...item };
  if (next.imageUrl || next.driveFileId || next.fileId) {
    next.imageUrl = resolvePublicMediaUrl(next.imageUrl, next.driveFileId || next.fileId) || next.imageUrl;
  }
  if (next.photoUrl || next.driveFileId) {
    next.photoUrl = resolvePublicMediaUrl(next.photoUrl, next.driveFileId) || next.photoUrl;
  }
  if (Array.isArray(next.photos)) {
    next.photos = next.photos.map((p) => {
      if (!p || typeof p !== 'object') return p;
      return {
        ...p,
        imageUrl: resolvePublicMediaUrl(p.imageUrl || p.photoUrl, p.driveFileId || p.fileId) || p.imageUrl,
      };
    });
  }
  return next;
}

/* ==================== DRIVE INDEX & AUDIT RTDB FALLBACK ==================== */

export async function fetchDriveStatusRtdb() {
  await getActiveEmployeeSession();
  const [meta, filesMap] = await Promise.all([
    readNode('vms/driveConnectionMeta'),
    readNode('driveFiles'),
  ]);
  const totalSynced = filesMap && typeof filesMap === 'object' ? Object.keys(filesMap).length : 0;
  return {
    authMode: meta?.authMode || 'oauth2',
    oauthConfigured: false,
    serviceAccountConfigured: false,
    rootFolderIdConfigured: Boolean(meta?.rootFolder?.id || meta?.rootFolderIdConfigured),
    rootFolderName: meta?.rootFolder?.name || meta?.rootFolderName || 'VMS-AP',
    connected: Boolean(meta?.connected),
    connectedAccount: meta?.connectedAccount || null,
    rootFolder: meta?.rootFolder || null,
    rtdbSyncMode: true,
    liveBackendReachable: false,
    totalSyncedFiles: totalSynced,
    error: meta?.connected
      ? null
      : 'Drive index is synced via Firebase RTDB. Deploy the Node API backend (render.yaml) or run locally (`npm run dev`) to upload new files or run OAuth.',
  };
}

export async function fetchKnownDriveFoldersRtdb() {
  const emp = await getActiveEmployeeSession();
  const foldersRaw = (await readNode('driveFolders')) || {};
  return Object.entries(foldersRaw)
    .map(([id, f]) => ({ folderId: id, ...(f || {}) }))
    .filter((f) => !f.districtId || inEmployeeScope(emp, f))
    .sort((a, b) => String(a.fullPath || a.name || '').localeCompare(String(b.fullPath || b.name || '')));
}

export async function fetchDriveFilesRtdb(filters = {}) {
  const emp = await getActiveEmployeeSession();
  const raw = (await readNode('driveFiles')) || {};
  const list = Object.entries(raw)
    .map(([id, f]) => normalizeRecordMedia({ fileId: f?.fileId || id, ...(f || {}) }))
    .filter((f) => inEmployeeScope(emp, f))
    .filter((f) => {
      if (filters.status && filters.status !== 'All' && f.status !== filters.status) return false;
      if (filters.category && filters.category !== 'All' && f.category !== filters.category) return false;
      if (filters.districtId && filters.districtId !== 'All' && f.districtId !== filters.districtId) return false;
      if (filters.mandalId && filters.mandalId !== 'All' && f.mandalId !== filters.mandalId) return false;
      if (filters.villageId && filters.villageId !== 'All' && f.villageId !== filters.villageId) return false;
      if (filters.search) {
        const q = normVal(filters.search);
        const hay = normVal(`${f.title} ${f.fileName} ${f.description} ${f.department}`);
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => Date.parse(b.uploadedAt || b.updatedAt || 0) - Date.parse(a.uploadedAt || a.updatedAt || 0));
  return list;
}

export async function fetchAuditLogsRtdb(filters = {}) {
  const emp = await getActiveEmployeeSession();
  const raw = (await readNode('fileAuditLogs')) || {};
  const limit = Number(filters.limit || 100);
  return Object.entries(raw)
    .map(([id, l]) => ({ logId: id, ...(l || {}) }))
    .filter((l) => !l.districtId || inEmployeeScope(emp, l))
    .filter((l) => !filters.fileId || l.fileId === filters.fileId)
    .sort((a, b) => Date.parse(b.timestamp || 0) - Date.parse(a.timestamp || 0))
    .slice(0, limit);
}

export async function transitionDriveFileRtdb({ fileId, action, visibility = 'public', remarks = '' }) {
  const emp = await getActiveEmployeeSession();
  const cur = await readNode(`driveFiles/${fileId}`);
  if (!cur) throw new Error('Drive file record not found in RTDB.');
  const statusMap = {
    submit: 'submitted',
    verify: 'verified',
    approve: 'approved',
    publish: 'published',
    reject: 'rejected',
  };
  const nextStatus = statusMap[String(action || '').toLowerCase()] || cur.status || 'published';
  const patch = {
    status: nextStatus,
    publicationStatus: nextStatus === 'published' ? 'published' : cur.publicationStatus || nextStatus,
    visibility: nextStatus === 'published' ? visibility : cur.visibility || visibility,
    remarks: remarks || cur.remarks || '',
    updatedAt: new Date().toISOString(),
    updatedBy: emp.uid,
  };
  await update(ref(database, `driveFiles/${fileId}`), patch);
  return normalizeRecordMedia({ ...cur, ...patch, fileId });
}

export async function deleteDriveFileMetadataRtdb(fileId) {
  await getActiveEmployeeSession();
  await remove(ref(database, `driveFiles/${fileId}`));
  return { deleted: true, fileId };
}

/* ==================== DASHBOARD, VERIFICATION, ANALYTICS, REPORTS ==================== */

export async function fetchRoleDashboardSummaryRtdb() {
  const emp = await getActiveEmployeeSession();
  const [
    districtsMap,
    mandalsMap,
    panchayatsMap,
    villagesMap,
    employeesMap,
    driveFilesMap,
    notifMap,
    newsMap,
    certAppsMap,
    adAppsMap,
    srMap,
  ] = await Promise.all([
    readNode('locations/districts'),
    readNode('locations/mandals'),
    readNode('locations/panchayats'),
    readNode('locations/villages'),
    readNode('employees'),
    readNode('driveFiles'),
    readNode('vms/notifications'),
    readNode('vms/newsEvents'),
    readNode('certificateManagement/applications'),
    readNode('advertisementPermissions/applications'),
    readNode('certificateManagement/serviceRequests'),
  ]);

  const roleDef = emp.roleDef;
  const distCount = districtsMap ? Object.keys(districtsMap).length : 0;
  const mndList = Object.values(mandalsMap || {}).filter(
    (m) => roleDef?.scopeLevel !== 'district' || m?.districtId === emp.districtId
  );
  const vilSource = Object.values(panchayatsMap || villagesMap || {}).filter((v) => {
    if (!v) return false;
    if (roleDef?.scopeLevel === 'district') return v.districtId === emp.districtId;
    if (roleDef?.scopeLevel === 'mandal') return v.mandalId === emp.mandalId;
    return true;
  });

  const empList = Object.values(employeesMap || {}).filter((e) => inEmployeeScope(emp, e));
  const empStats = {
    total: empList.length,
    active: empList.filter((e) => String(e?.status || 'active').toLowerCase() === 'active').length,
    inactive: empList.filter((e) => String(e?.status || '').toLowerCase() === 'inactive').length,
    relieved: empList.filter((e) => String(e?.officeStatus || '').toLowerCase() === 'relieved').length,
  };

  const wf = {
    total: 0,
    draft: 0,
    submitted: 0,
    verified: 0,
    approved: 0,
    returned: 0,
    rejected: 0,
    published: 0,
  };

  const pendingTasks = [];
  const collectWf = (mapObj, kindLabel) => {
    if (!mapObj || typeof mapObj !== 'object') return;
    Object.entries(mapObj).forEach(([id, item]) => {
      if (!inEmployeeScope(emp, item)) return;
      wf.total += 1;
      const st = String(item.publicationStatus || item.status || 'published').toLowerCase();
      if (wf[st] !== undefined) wf[st] += 1;
      if (['draft', 'submitted', 'returned', 'verified'].includes(st)) {
        pendingTasks.push({
          id: `${kindLabel}_${id}`,
          kind: kindLabel,
          title: item.title || item.fileName || id,
          description: item.category || item.villageId || item.districtId || 'Workflow review',
          status: st,
          updatedAt: item.updatedAt || item.createdAt || '',
        });
      }
    });
  };

  collectWf(driveFilesMap, 'Drive File');
  collectWf(notifMap, 'Announcement');
  collectWf(newsMap, 'Event / News');

  Object.entries(certAppsMap || {}).forEach(([id, app]) => {
    if (!inEmployeeScope(emp, app)) return;
    const st = String(app?.applicationStatus || '').toLowerCase();
    if (['pending_verifier', 'under_verification', 'verified_pending_secretary'].includes(st)) {
      pendingTasks.push({
        id: `cert_${id}`,
        kind: 'Certificate',
        title: `${app.referenceNumber || id} — ${app.certificateName || app.certificateType || 'Certificate'}`,
        description: app.applicantName || app.villageId || '',
        status: st,
        updatedAt: app.updatedAt || app.createdAt || '',
      });
    }
  });

  Object.entries(adAppsMap || {}).forEach(([id, ad]) => {
    if (!inEmployeeScope(emp, ad)) return;
    const st = String(ad?.applicationStatus || ad?.status || '').toLowerCase();
    if (['pending_verifier', 'verified_pending_secretary'].includes(st)) {
      pendingTasks.push({
        id: `ad_${id}`,
        kind: 'Banner Permission',
        title: `${ad.referenceNumber || id} — ${ad.applicantName || ad.organizationName || 'Advertisement'}`,
        description: ad.bannerLocation || ad.panchayatName || '',
        status: st,
        updatedAt: ad.updatedAt || ad.createdAt || '',
      });
    }
  });

  Object.entries(srMap || {}).forEach(([id, sr]) => {
    if (!inEmployeeScope(emp, sr)) return;
    const st = String(sr?.status || 'open').toLowerCase();
    if (!['resolved', 'closed', 'rejected'].includes(st)) {
      pendingTasks.push({
        id: `sr_${id}`,
        kind: 'Public Grievance',
        title: sr.subject || sr.serviceRequestNumber || id,
        description: sr.citizenName || sr.panchayatName || '',
        status: st,
        updatedAt: sr.updatedAt || sr.createdAt || '',
      });
    }
  });

  pendingTasks.sort((a, b) => Date.parse(b.updatedAt || 0) - Date.parse(a.updatedAt || 0));

  return {
    geography: { districts: distCount, mandals: mndList.length, villages: vilSource.length },
    employees: empStats,
    workflow: wf,
    pendingTasks: pendingTasks.slice(0, 20),
  };
}

export async function fetchVerificationQueueRtdb({ status = 'All', kind = 'All' } = {}) {
  const emp = await getActiveEmployeeSession();
  const [certMap, adMap, srMap] = await Promise.all([
    readNode('certificateManagement/applications'),
    readNode('advertisementPermissions/applications'),
    readNode('certificateManagement/serviceRequests'),
  ]);

  const items = [];
  if (kind === 'All' || kind === 'certificate') {
    Object.entries(certMap || {}).forEach(([id, c]) => {
      if (!inEmployeeScope(emp, c)) return;
      const st = String(c.applicationStatus || 'pending_verifier');
      if (['certificate_issued', 'rejected'].includes(st) && status === 'All') return;
      items.push({
        queueId: `cert_${id}`,
        id: c.referenceNumber || id,
        applicationId: id,
        sourceType: 'certificate',
        status: st,
        title: c.certificateName || c.certificateType || 'Certificate Application',
        applicantName: c.applicantName || '',
        mobileNumber: c.mobileNumber || '',
        locationLabel: `${c.panchayatId || c.villageId || ''} (${c.mandalId || ''})`,
        createdAt: c.createdAt || c.submittedAt || '',
        updatedAt: c.updatedAt || c.createdAt || '',
      });
    });
  }

  if (kind === 'All' || kind === 'advertisement') {
    Object.entries(adMap || {}).forEach(([id, a]) => {
      if (!inEmployeeScope(emp, a)) return;
      const st = String(a.applicationStatus || a.status || 'pending_verifier');
      if (['permission_issued', 'rejected'].includes(st) && status === 'All') return;
      items.push({
        queueId: `ad_${id}`,
        id: a.referenceNumber || id,
        applicationId: id,
        sourceType: 'advertisement',
        status: st,
        title: `Banner Permission (${a.bannerLocation || a.panchayatName || ''})`,
        applicantName: a.applicantName || a.organizationName || '',
        mobileNumber: a.mobileNumber || '',
        locationLabel: `${a.panchayatId || a.villageId || ''}`,
        createdAt: a.createdAt || '',
        updatedAt: a.updatedAt || a.createdAt || '',
      });
    });
  }

  if (kind === 'All' || kind === 'complaint') {
    Object.entries(srMap || {}).forEach(([id, s]) => {
      if (!inEmployeeScope(emp, s)) return;
      const st = String(s.status || 'open').toLowerCase();
      if (['resolved', 'closed', 'rejected'].includes(st) && status === 'All') return;
      items.push({
        queueId: `sr_${id}`,
        id: s.serviceRequestNumber || id,
        complaintId: id,
        districtKey: s.districtId || '',
        mandalKey: s.mandalId || '',
        panchayatKey: s.panchayatId || s.villageId || '',
        sourceType: 'complaint',
        status: st,
        title: s.subject || s.category || 'Citizen Grievance',
        applicantName: s.citizenName || s.name || '',
        mobileNumber: s.mobileNumber || s.phone || '',
        description: s.description || s.details || '',
        locationLabel: `${s.panchayatId || s.villageId || ''}`,
        createdAt: s.createdAt || '',
        updatedAt: s.updatedAt || s.createdAt || '',
      });
    });
  }

  return items.sort((a, b) => Date.parse(b.updatedAt || b.createdAt || 0) - Date.parse(a.updatedAt || a.createdAt || 0));
}

export async function transitionComplaintRecordRtdb({ complaintId, action, remarks = '' }) {
  const emp = await getActiveEmployeeSession();
  const cur = await readNode(`certificateManagement/serviceRequests/${complaintId}`);
  if (!cur) throw new Error('Complaint record not found.');
  const patch = {
    status: action,
    remarks: remarks || cur.remarks || '',
    updatedBy: emp.uid,
    updatedAt: new Date().toISOString(),
  };
  await update(ref(database, `certificateManagement/serviceRequests/${complaintId}`), patch);
  return { ...cur, ...patch, complaintId };
}

export async function fetchAnalyticsOverviewRtdb(filters = {}) {
  const emp = await getActiveEmployeeSession();
  const [empMap, filesMap, notifMap, newsMap, facEdu, facInf, facHea, facWat, facAgr] =
    await Promise.all([
      readNode('employees'),
      readNode('driveFiles'),
      readNode('vms/notifications'),
      readNode('vms/newsEvents'),
      readNode('vms/modules/education'),
      readNode('vms/modules/infrastructure'),
      readNode('vms/modules/health'),
      readNode('vms/modules/water_resources'),
      readNode('vms/modules/agriculture'),
    ]);

  const matchFilter = (item) => {
    if (!inEmployeeScope(emp, item)) return false;
    if (filters.districtId && filters.districtId !== 'All' && item.districtId !== filters.districtId) return false;
    if (filters.mandalId && filters.mandalId !== 'All' && item.mandalId !== filters.mandalId) return false;
    if (filters.villageId && filters.villageId !== 'All' && (item.villageId || item.panchayatId) !== filters.villageId) return false;
    return true;
  };

  const allRecords = [];
  const pushMap = (m, cat) => {
    Object.values(m || {}).forEach((item) => {
      if (matchFilter(item)) allRecords.push({ ...item, _cat: cat });
    });
  };
  pushMap(filesMap, 'Drive Files');
  pushMap(notifMap, 'Announcements');
  pushMap(newsMap, 'Events & News');
  pushMap(facEdu, 'Education');
  pushMap(facInf, 'Infrastructure');
  pushMap(facHea, 'Health');
  pushMap(facWat, 'Water');
  pushMap(facAgr, 'Agriculture');

  const empList = Object.values(empMap || {}).filter(matchFilter);
  const pubCount = allRecords.filter((r) => String(r.publicationStatus || r.status || '').toLowerCase() === 'published').length;
  const pendCount = allRecords.filter((r) => ['draft', 'submitted', 'verified'].includes(String(r.status || '').toLowerCase())).length;

  const byCategoryMap = new Map();
  allRecords.forEach((r) => {
    const k = r._cat;
    const prev = byCategoryMap.get(k) || { label: k, count: 0, publishedCount: 0 };
    prev.count += 1;
    if (String(r.publicationStatus || r.status || '').toLowerCase() === 'published') prev.publishedCount += 1;
    byCategoryMap.set(k, prev);
  });

  const byStatusMap = new Map();
  allRecords.forEach((r) => {
    const st = String(r.status || 'published').toLowerCase();
    byStatusMap.set(st, (byStatusMap.get(st) || 0) + 1);
  });

  return {
    summary: {
      totalRecords: allRecords.length,
      publishedRecords: pubCount,
      pendingVerification: pendCount,
      totalEmployees: empList.length,
    },
    byCategory: Array.from(byCategoryMap.values()),
    byStatus: Array.from(byStatusMap.entries()).map(([label, count]) => ({ label, count })),
    byDistrict: [],
    byDepartment: [],
  };
}

export async function fetchScopedReportRtdb(reportType = 'activity', filters = {}) {
  const emp = await getActiveEmployeeSession();
  const [notifMap, newsMap, empMap] = await Promise.all([
    readNode('vms/notifications'),
    readNode('vms/newsEvents'),
    readNode('employees'),
  ]);

  let columns = ['Title / Name', 'Category', 'Location', 'Status', 'Updated'];
  let rows = [];

  if (reportType === 'employees') {
    columns = ['Employee ID', 'Name', 'Role', 'Location', 'Status'];
    rows = Object.values(empMap || {})
      .filter((e) => inEmployeeScope(emp, e))
      .map((e) => [
        e.employeeId || '',
        e.displayName || e.email || '',
        e.roleLabel || e.role || '',
        e.villageId || e.mandalId || e.districtId || 'State',
        e.status || 'active',
      ]);
  } else {
    const items = [
      ...Object.values(notifMap || {}).map((x) => ({ ...x, _k: 'Announcement' })),
      ...Object.values(newsMap || {}).map((x) => ({ ...x, _k: 'Event' })),
    ].filter((x) => inEmployeeScope(emp, x));
    rows = items.map((x) => [
      x.title || '',
      x.category || x._k,
      x.panchayatId || x.villageId || x.mandalId || x.districtId || 'State',
      x.publicationStatus || x.status || 'published',
      x.updatedAt || x.publishedAt || x.createdAt || '',
    ]);
  }

  return {
    title: `Mana Ooru ${String(reportType).toUpperCase()} Report`,
    generatedAt: new Date().toISOString(),
    selectedLocation: filters.villageId !== 'All' ? filters.villageId : filters.mandalId !== 'All' ? filters.mandalId : filters.districtId || 'All Authorized',
    selectedDepartment: filters.department || 'All',
    columns,
    rows,
  };
}

/* ==================== CENTRAL MODULES & FACILITIES ==================== */

export async function fetchCentralModuleRecordsRtdb(moduleKey, search = '') {
  const emp = await getActiveEmployeeSession();
  const rtdbPath = MODULE_RTDB_PATHS[moduleKey] || `vms/modules/${moduleKey}`;
  const raw = (await readNode(rtdbPath)) || {};
  const q = normVal(search);

  return Object.entries(raw)
    .map(([id, item]) => normalizeRecordMedia({ recordId: item?.recordId || id, ...(item || {}) }))
    .filter((item) => inEmployeeScope(emp, item))
    .filter((item) => {
      if (!q) return true;
      return normVal(`${item.title} ${item.serviceName} ${item.schemeName} ${item.description} ${item.category}`).includes(q);
    })
    .sort((a, b) => Date.parse(b.updatedAt || b.createdAt || 0) - Date.parse(a.updatedAt || a.createdAt || 0));
}

export async function saveCentralModuleRecordRtdb(moduleKey, payload) {
  const emp = await getActiveEmployeeSession();
  const rtdbPath = MODULE_RTDB_PATHS[moduleKey] || `vms/modules/${moduleKey}`;
  const id = payload.recordId || makeId(moduleKey.slice(0, 4).toUpperCase());
  const nowIso = new Date().toISOString();
  const record = {
    ...payload,
    recordId: id,
    scopeLevel: payload.scopeLevel || emp.roleDef?.scopeLevel || 'village',
    districtId: payload.districtId || emp.districtId || '',
    mandalId: payload.mandalId || emp.mandalId || '',
    villageId: payload.villageId || payload.panchayatId || emp.villageId || emp.panchayatId || '',
    panchayatId: payload.panchayatId || payload.villageId || emp.panchayatId || emp.villageId || '',
    status: payload.publishDirectly === false ? 'draft' : payload.status || 'published',
    visibility: payload.publishDirectly === false ? 'internal' : 'public',
    updatedBy: emp.uid,
    updatedAt: nowIso,
    createdAt: payload.createdAt || nowIso,
  };
  await set(ref(database, `${rtdbPath}/${id}`), record);
  return normalizeRecordMedia(record);
}

export async function deleteCentralModuleRecordRtdb(moduleKey, recordId) {
  await getActiveEmployeeSession();
  const rtdbPath = MODULE_RTDB_PATHS[moduleKey] || `vms/modules/${moduleKey}`;
  await remove(ref(database, `${rtdbPath}/${recordId}`));
  return { deleted: true, recordId };
}

export async function fetchEmployeeFacilitiesRtdb({ categoryKey = 'education', search = '' } = {}) {
  return fetchCentralModuleRecordsRtdb(categoryKey, search);
}

export async function saveEmployeeFacilityRtdb(formData) {
  const emp = await getActiveEmployeeSession();
  if (hasFormDataFiles(formData)) {
    throw new Error(
      'Uploading new photos to Google Drive requires the Express Drive backend (run locally or deploy render.yaml and set VITE_API_BASE_URL). You can still edit details or remove photos now.'
    );
  }
  const fields = formData instanceof FormData ? formDataToPlainObject(formData) : formData || {};
  const categoryKey = fields.categoryKey || 'education';
  const rtdbPath = MODULE_RTDB_PATHS[categoryKey] || `vms/modules/${categoryKey}`;
  const recordId = fields.recordId || makeId('FAC');
  const existing = (await readNode(`${rtdbPath}/${recordId}`)) || {};
  let existingPhotos = existing.photos || [];
  if (typeof fields.existingPhotos === 'string') {
    try {
      existingPhotos = JSON.parse(fields.existingPhotos);
    } catch {
      // Keep existing
    }
  }
  let amenities = fields.amenities;
  if (typeof amenities === 'string') {
    amenities = amenities.split(',').map((s) => s.trim()).filter(Boolean);
  }

  const nowIso = new Date().toISOString();
  const record = {
    ...existing,
    ...fields,
    recordId,
    categoryKey,
    amenities: Array.isArray(amenities) ? amenities : existing.amenities || [],
    photos: existingPhotos,
    isWithinVillage: fields.isWithinVillage === 'false' || fields.isWithinVillage === false ? false : true,
    scopeLevel: fields.scopeLevel || emp.roleDef?.scopeLevel || 'village',
    districtId: fields.districtId || emp.districtId || '',
    mandalId: fields.mandalId || emp.mandalId || '',
    villageId: fields.villageId || emp.villageId || emp.panchayatId || '',
    panchayatId: fields.panchayatId || fields.villageId || emp.panchayatId || emp.villageId || '',
    status: fields.publishDirectly === 'false' || fields.publishDirectly === false ? 'draft' : 'published',
    visibility: fields.publishDirectly === 'false' || fields.publishDirectly === false ? 'internal' : 'public',
    updatedBy: emp.uid,
    updatedAt: nowIso,
    createdAt: existing.createdAt || nowIso,
  };
  await set(ref(database, `${rtdbPath}/${recordId}`), record);
  return normalizeRecordMedia(record);
}

export async function deleteEmployeeFacilityRtdb(categoryKey, recordId) {
  return deleteCentralModuleRecordRtdb(categoryKey, recordId);
}

/* ==================== EDITORIAL (ANNOUNCEMENTS / EVENTS) ==================== */

function editorialPath(moduleType) {
  return moduleType === 'events' || moduleType === 'news' || moduleType === 'news_events'
    ? 'vms/newsEvents'
    : 'vms/notifications';
}

export async function fetchEmployeeEditorialRecordsRtdb(moduleType, filters = {}) {
  const emp = await getActiveEmployeeSession();
  const raw = (await readNode(editorialPath(moduleType))) || {};
  return Object.entries(raw)
    .map(([id, item]) => normalizeRecordMedia({ recordId: item?.recordId || id, ...(item || {}) }))
    .filter((item) => inEmployeeScope(emp, item))
    .filter((item) => {
      const st = String(item.publicationStatus || item.status || 'published').toLowerCase();
      if (filters.status && filters.status !== 'All' && st !== String(filters.status).toLowerCase()) return false;
      if (filters.category && filters.category !== 'All' && item.category !== filters.category) return false;
      if (filters.search) {
        const q = normVal(filters.search);
        if (!normVal(`${item.title} ${item.titleTe} ${item.description} ${item.category}`).includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => Date.parse(b.publishedAt || b.createdAt || 0) - Date.parse(a.publishedAt || a.createdAt || 0));
}

export async function saveEmployeeEditorialRtdb(moduleType, recordId, formData, isCreate = false) {
  const emp = await getActiveEmployeeSession();
  if (hasFormDataFiles(formData)) {
    throw new Error(
      'Uploading PDF/image attachments to Google Drive requires the Express Drive backend (run locally or deploy render.yaml and set VITE_API_BASE_URL). You can publish text/link announcements directly now.'
    );
  }
  const fields = formData instanceof FormData ? formDataToPlainObject(formData) : formData || {};
  const resolvedModule = moduleType || fields.moduleType || 'announcements';
  const basePath = editorialPath(resolvedModule);
  const id = recordId || makeId(resolvedModule === 'events' ? 'EVT' : 'ANN');
  const existing = isCreate ? {} : (await readNode(`${basePath}/${id}`)) || {};
  const nowIso = new Date().toISOString();
  const isPub = fields.publishDirectly === 'false' || fields.publishDirectly === false ? false : true;

  const record = {
    ...existing,
    ...fields,
    recordId: id,
    notificationId: id,
    scopeLevel: fields.scopeLevel || emp.roleDef?.scopeLevel || 'village',
    districtId: fields.districtId || emp.districtId || '',
    mandalId: fields.mandalId || emp.mandalId || '',
    villageId: fields.villageId || emp.villageId || emp.panchayatId || '',
    panchayatId: fields.panchayatId || fields.villageId || emp.panchayatId || emp.villageId || '',
    status: isPub ? 'published' : existing.status || 'draft',
    publicationStatus: isPub ? 'published' : existing.publicationStatus || 'draft',
    visibility: isPub ? 'public' : 'internal',
    publishedAt: fields.publishedAt || existing.publishedAt || nowIso,
    updatedBy: emp.uid,
    updatedAt: nowIso,
    createdAt: existing.createdAt || nowIso,
  };
  await set(ref(database, `${basePath}/${id}`), record);
  return normalizeRecordMedia(record);
}

export async function transitionEditorialRecordRtdb(moduleType, recordId, action, remarks = '') {
  const emp = await getActiveEmployeeSession();
  const basePath = editorialPath(moduleType);
  const cur = await readNode(`${basePath}/${recordId}`);
  if (!cur) throw new Error('Editorial record not found.');
  const map = { submit: 'submitted', verify: 'verified', approve: 'approved', publish: 'published', reject: 'rejected', archive: 'archived' };
  const nextStatus = map[action] || cur.status || 'published';
  const patch = {
    status: nextStatus,
    publicationStatus: nextStatus,
    visibility: nextStatus === 'published' ? 'public' : cur.visibility || 'internal',
    remarks: remarks || cur.remarks || '',
    updatedBy: emp.uid,
    updatedAt: new Date().toISOString(),
  };
  await update(ref(database, `${basePath}/${recordId}`), patch);
  return { ...cur, ...patch, recordId };
}

export async function deleteEmployeeEditorialRtdb(moduleType, recordId) {
  await getActiveEmployeeSession();
  await remove(ref(database, `${editorialPath(moduleType)}/${recordId}`));
  return { deleted: true, recordId };
}

/* ==================== ADMINISTRATION & STAFF ==================== */

export async function fetchConstituenciesListRtdb() {
  const geoMap = (await readNode('geography-constituency-map')) || {};
  const mapList = (node = {}) =>
    Object.entries(node).map(([id, v]) => ({
      constituencyId: id,
      name: v?.names?.en || id,
      nameTe: v?.names?.te || '',
      number: v?.constituencyNumber || '',
    }));
  return {
    assembly: mapList(geoMap['assembly-constituencies']),
    parliamentary: mapList(geoMap['parliamentary-constituencies']),
  };
}

export async function fetchAdministrationRecordsRtdb(params = {}) {
  const emp = await getActiveEmployeeSession();
  const level = String(params.level || 'village');
  const dKey = params.districtId || emp.districtId || '';
  const mKey = params.mandalId || emp.mandalId || '';
  const vKey = params.villageId || emp.villageId || emp.panchayatId || '';

  if (level === 'higher') {
    const [chief, higher] = await Promise.all([readNode('admin-data/cheif-roles'), readNode('higher-admin-data')]);
    const list = [];
    Object.entries(chief || {}).forEach(([k, v]) => {
      const d = v?.details || v;
      if (d) list.push(normalizeRecordMedia({ recordId: k, level: 'higher', roleKey: k, ...d }));
    });
    Object.entries(higher?.mp || {}).forEach(([k, v]) => {
      const d = v?.details || v;
      if (d) list.push(normalizeRecordMedia({ recordId: `mp:${k}`, level: 'higher', roleKey: 'member_of_parliament', constituencyId: k, ...d }));
    });
    Object.entries(higher?.mla || {}).forEach(([k, v]) => {
      const d = v?.details || v;
      if (d) list.push(normalizeRecordMedia({ recordId: `mla:${k}`, level: 'higher', roleKey: 'member_of_legislative_assembly', constituencyId: k, ...d }));
    });
    return list;
  }

  if (level === 'district') {
    const raw = (await readNode(`vms/administration/district/${toLegacySlug(dKey)}`)) || (await readNode(`vms/administration/district/${dKey}`)) || {};
    return Object.entries(raw).map(([id, item]) => normalizeRecordMedia({ recordId: id, level: 'district', ...item }));
  }

  if (level === 'mandal') {
    const raw = (await readNode(`vms/administration/mandal/${toLegacySlug(dKey)}/${mKey}`)) || (await readNode(`vms/administration/mandal/${dKey}/${mKey}`)) || {};
    return Object.entries(raw).map(([id, item]) => normalizeRecordMedia({ recordId: id, level: 'mandal', ...item }));
  }

  if (
    ['sarpanch_history', 'history_sarpanchs', 'cm_history', 'history_cm', 'pr_minister_history', 'history_pr'].includes(level)
  ) {
    const path =
      level === 'cm_history' || level === 'history_cm'
        ? 'admin-data/history/chief-ministers'
        : level === 'pr_minister_history' || level === 'history_pr'
          ? 'admin-data/history/panchayat-raj-ministers'
          : `vms/administration/sarpanchHistory/${vKey}`;
    const raw = (await readNode(path)) || {};
    return Object.entries(raw).map(([id, item]) => ({ recordId: id, level, ...item }));
  }

  const [localNode, vCustom, pStaff, sStaff] = await Promise.all([
    readNode(`local-admin-data/${toLegacySlug(dKey)}/${mKey}/${vKey}`),
    readNode(`vms/administration/village/${vKey}`),
    readNode(`panchayat-staff/${toLegacySlug(dKey)}/${mKey}/${vKey}`),
    readNode(`sachivalayam-staff/${toLegacySlug(dKey)}/${mKey}/${vKey}`),
  ]);

  const rows = [];
  if (localNode?.sarpanch?.details) rows.push(normalizeRecordMedia({ recordId: 'sarpanch', roleKey: 'sarpanch', level: 'village', ...localNode.sarpanch.details }));
  if (localNode?.upa_sarpanch?.details) rows.push(normalizeRecordMedia({ recordId: 'upa_sarpanch', roleKey: 'upa_sarpanch', level: 'village', ...localNode.upa_sarpanch.details }));
  if (localNode?.secretary?.details) rows.push(normalizeRecordMedia({ recordId: 'secretary', roleKey: 'secretary', level: 'village', ...localNode.secretary.details }));
  Object.entries(localNode?.wards || {}).forEach(([wKey, wVal]) => {
    const d = wVal?.['direct-details'] || wVal?.details || wVal;
    if (d) rows.push(normalizeRecordMedia({ recordId: `wards/${wKey}`, roleKey: 'ward_member', level: 'village', ...d }));
  });
  Object.entries(vCustom || {}).forEach(([id, item]) => rows.push(normalizeRecordMedia({ recordId: id, level: 'village', ...item })));
  Object.values(pStaff || {}).forEach((grp) => {
    if (!grp || typeof grp !== 'object') return;
    Object.entries(grp).forEach(([id, item]) => rows.push(normalizeRecordMedia({ recordId: id, level: 'panchayat_staff', ...item })));
  });
  Object.entries(sStaff || {}).forEach(([id, item]) => rows.push(normalizeRecordMedia({ recordId: id, level: 'sachivalayam_staff', ...item })));
  return rows;
}

export async function saveAdministrationRecordRtdb(formData) {
  await getActiveEmployeeSession();
  if (hasFormDataFiles(formData)) {
    throw new Error(
      'Uploading official profile photos to Google Drive requires the Express Drive backend (run locally or deploy render.yaml and set VITE_API_BASE_URL). You can edit profile text details directly now.'
    );
  }
  const fields = formData instanceof FormData ? formDataToPlainObject(formData) : formData || {};
  const level = fields.level || 'village';
  const id = fields.recordId || makeId('ADM');
  const dSlug = toLegacySlug(fields.districtId);
  const mId = fields.mandalId;
  const vId = fields.villageId;

  if (level === 'district') {
    await set(ref(database, `vms/administration/district/${dSlug}/${id}`), { ...fields, recordId: id, updatedAt: new Date().toISOString() });
    return fields;
  }
  if (level === 'mandal') {
    await set(ref(database, `vms/administration/mandal/${dSlug}/${mId}/${id}`), { ...fields, recordId: id, updatedAt: new Date().toISOString() });
    return fields;
  }
  if (level === 'village' && ['sarpanch', 'upa_sarpanch', 'secretary'].includes(fields.roleKey)) {
    await update(ref(database, `local-admin-data/${dSlug}/${mId}/${vId}/${fields.roleKey}/details`), { ...fields, updatedAt: new Date().toISOString() });
    return fields;
  }
  if (level === 'sarpanch_history' || level === 'history_sarpanchs') {
    await set(ref(database, `vms/administration/sarpanchHistory/${vId}/${id}`), { ...fields, recordId: id, updatedAt: new Date().toISOString() });
    return fields;
  }
  const target =
    level === 'cm_history' || level === 'history_cm'
      ? `admin-data/history/chief-ministers/${id}`
      : level === 'pr_minister_history' || level === 'history_pr'
        ? `admin-data/history/panchayat-raj-ministers/${id}`
        : `vms/administration/village/${vId}/${id}`;
  await set(ref(database, target), { ...fields, recordId: id, updatedAt: new Date().toISOString() });
  return fields;
}

export async function deleteAdministrationRecordRtdb(level, recordId, params = {}) {
  await getActiveEmployeeSession();
  const dSlug = toLegacySlug(params.districtId);
  const mId = params.mandalId;
  const vId = params.villageId;
  let targetPath = `vms/administration/village/${vId}/${recordId}`;
  if (level === 'district') targetPath = `vms/administration/district/${dSlug}/${recordId}`;
  else if (level === 'mandal') targetPath = `vms/administration/mandal/${dSlug}/${mId}/${recordId}`;
  else if (level === 'sarpanch_history' || level === 'history_sarpanchs') targetPath = `vms/administration/sarpanchHistory/${vId}/${recordId}`;
  else if (level === 'cm_history' || level === 'history_cm') targetPath = `admin-data/history/chief-ministers/${recordId}`;
  else if (level === 'pr_minister_history' || level === 'history_pr') targetPath = `admin-data/history/panchayat-raj-ministers/${recordId}`;
  else if (String(recordId).startsWith('wards/')) targetPath = `local-admin-data/${dSlug}/${mId}/${vId}/${recordId}`;
  await remove(ref(database, targetPath));
  return { removed: true, recordId };
}

/* ==================== WEB MANAGEMENT & ABOUT PANCHAYAT ==================== */

function getWmScopePath(scopeParams = {}, emp) {
  const sc = String(scopeParams.scopeLevel || emp.roleDef?.scopeLevel || 'village').toLowerCase();
  const dId = scopeParams.districtId || emp.districtId || '';
  const mId = scopeParams.mandalId || emp.mandalId || '';
  const vId = scopeParams.villageId || scopeParams.panchayatId || emp.villageId || emp.panchayatId || '';
  if (sc === 'state' || sc === 'higher_admin') return { sc: 'state', path: 'vms/webManagement/state', dId, mId, vId };
  if (sc === 'district') return { sc: 'district', path: `vms/webManagement/districts/${dId}`, dId, mId, vId };
  if (sc === 'mandal') return { sc: 'mandal', path: `vms/webManagement/mandals/${dId}__${mId}`, dId, mId, vId };
  return { sc: 'village', path: `vms/webManagement/villages/${vId}`, dId, mId, vId };
}

export async function fetchWebManagementStateRtdb(scopeParams = {}) {
  const emp = await getActiveEmployeeSession();
  const { path, dId, mId, vId } = getWmScopePath(scopeParams, emp);
  const [wmNode, legacyGalNode] = await Promise.all([
    readNode(path),
    vId ? readNode(`vms/panchayatGallery/${vId}`) : Promise.resolve(null),
  ]);

  const toList = (obj) =>
    Object.entries(obj || {}).map(([id, item]) => normalizeRecordMedia({ ...(item || {}), id }));

  const carousel = toList(wmNode?.homepage?.carousel).sort(
    (a, b) => Number(a.displayOrder || 10) - Number(b.displayOrder || 10)
  );
  const galMap = { ...(legacyGalNode || {}), ...(wmNode?.gallery || {}) };
  const villageGallery = Object.entries(galMap).map(([id, g]) =>
    normalizeRecordMedia({ imageId: g?.imageId || id, ...(g || {}) })
  );
  const scrollingMessages = Object.entries(wmNode?.homepage?.scrollingMessages || {}).map(
    ([id, m]) => ({ messageId: m?.messageId || id, ...(m || {}) })
  );
  const facilities = Object.entries(wmNode?.facilities || {}).map(([id, f]) => ({
    itemId: f?.itemId || id,
    ...(f || {}),
  }));
  const contacts = Object.entries(wmNode?.contacts || {}).map(([id, c]) => ({
    itemId: c?.itemId || id,
    ...(c || {}),
  }));

  return {
    carousel,
    villageGallery,
    scrollingMessages,
    overview: wmNode?.homepage?.overview || {},
    pages: wmNode?.pages || {},
    facilities,
    contacts,
    hierarchy: { districtId: dId, mandalId: mId, villageId: vId },
  };
}

export async function saveWebTickerRtdb(payload) {
  const emp = await getActiveEmployeeSession();
  const { path } = getWmScopePath(payload, emp);
  const messageId = payload.messageId || makeId('MSG');
  const next = { ...payload, messageId, updatedBy: emp.uid, updatedAt: new Date().toISOString() };
  await set(ref(database, `${path}/homepage/scrollingMessages/${messageId}`), next);
  return next;
}

export async function deleteWebTickerRtdb(messageId, scopeParams = {}) {
  const emp = await getActiveEmployeeSession();
  const { path } = getWmScopePath(scopeParams, emp);
  await remove(ref(database, `${path}/homepage/scrollingMessages/${messageId}`));
  return { removed: true };
}

export async function saveWebOverviewRtdb(payload) {
  const emp = await getActiveEmployeeSession();
  const { path } = getWmScopePath(payload, emp);
  const next = { ...payload, updatedBy: emp.uid, updatedAt: new Date().toISOString() };
  await set(ref(database, `${path}/homepage/overview`), next);
  return next;
}

export async function saveWebPageRtdb(pageKey, payload) {
  const emp = await getActiveEmployeeSession();
  const { path } = getWmScopePath(payload, emp);
  const next = { ...payload, updatedBy: emp.uid, updatedAt: new Date().toISOString() };
  await set(ref(database, `${path}/pages/${pageKey}`), next);
  return next;
}

export async function saveWebFacilityRtdb(payload) {
  const emp = await getActiveEmployeeSession();
  const { path } = getWmScopePath(payload, emp);
  const itemId = payload.itemId || makeId('WFAC');
  const next = { ...payload, itemId, updatedBy: emp.uid, updatedAt: new Date().toISOString() };
  await set(ref(database, `${path}/facilities/${itemId}`), next);
  return next;
}

export async function deleteWebFacilityRtdb(itemId, scopeParams = {}) {
  const emp = await getActiveEmployeeSession();
  const { path } = getWmScopePath(scopeParams, emp);
  await remove(ref(database, `${path}/facilities/${itemId}`));
  return { removed: true };
}

export async function saveWebContactRtdb(payload) {
  const emp = await getActiveEmployeeSession();
  const { path } = getWmScopePath(payload, emp);
  const itemId = payload.itemId || makeId('WCON');
  const next = { ...payload, itemId, updatedBy: emp.uid, updatedAt: new Date().toISOString() };
  await set(ref(database, `${path}/contacts/${itemId}`), next);
  return next;
}

export async function deleteWebContactRtdb(itemId, scopeParams = {}) {
  const emp = await getActiveEmployeeSession();
  const { path } = getWmScopePath(scopeParams, emp);
  await remove(ref(database, `${path}/contacts/${itemId}`));
  return { removed: true };
}

export async function deleteWebCarouselSlideRtdb(slideId, scopeParams = {}) {
  const emp = await getActiveEmployeeSession();
  const { path } = getWmScopePath(scopeParams, emp);
  await remove(ref(database, `${path}/homepage/carousel/${slideId}`));
  return { removed: true };
}

export async function deleteVillageGalleryImageRtdb(imageId, scopeParams = {}) {
  const emp = await getActiveEmployeeSession();
  const vId = scopeParams.villageId || emp.villageId || emp.panchayatId;
  await Promise.all([
    remove(ref(database, `vms/webManagement/villages/${vId}/gallery/${imageId}`)),
    remove(ref(database, `vms/panchayatGallery/${vId}/${imageId}`)),
  ]);
  return { removed: true };
}

export async function fetchEmployeeAboutPanchayatRtdb(scopeParams = {}) {
  const emp = await getActiveEmployeeSession();
  const dId = scopeParams.districtId || emp.districtId || '';
  const mId = scopeParams.mandalId || emp.mandalId || '';
  const vId = scopeParams.villageId || emp.villageId || emp.panchayatId || '';
  const [aboutProfile, localNode, geoMap] = await Promise.all([
    readNode(`vms/webManagement/villages/${vId}/aboutPanchayatProfile`),
    readNode(`local-admin-data/${toLegacySlug(dId)}/${mId}/${vId}`),
    readNode('geography-constituency-map'),
  ]);

  const wardMembers = Object.entries(localNode?.wards || {}).map(([wKey, wVal], idx) => {
    const d = wVal?.['direct-details'] || wVal?.details || wVal || {};
    return {
      sno: idx + 1,
      recordId: wKey,
      wardNumber: d.assignedWard || wKey.replace(/_ward$/i, ''),
      fullName: d.fullName || '',
      gender: d.gender || '',
      qualification: d.educationQualification || '',
      phoneNumber: d.mobileNumber || '',
    };
  });

  const matchConst = (node = {}) =>
    Object.entries(node)
      .filter(([, n]) => {
        const av = Array.isArray(n?.associatedVillages) ? n.associatedVillages : [];
        const am = Array.isArray(n?.associatedMandals) ? n.associatedMandals : [];
        return (
          av.some((v) => normVal(v?.villageName) === normVal(vId)) ||
          am.some((m) => normVal(m?.mandalName) === normVal(mId))
        );
      })
      .map(([id, n]) => ({ constituencyId: id, name: n?.names?.en || id, nameTe: n?.names?.te || '' }));

  return {
    hierarchy: { districtId: dId, mandalId: mId, villageId: vId, villageName: vId, mandalName: mId, districtName: dId },
    aboutProfile: aboutProfile || {},
    localAdministration: {
      sarpanch: localNode?.sarpanch?.details || null,
      upaSarpanch: localNode?.upa_sarpanch?.details || null,
      secretary: localNode?.secretary?.details || null,
      wardMembers,
    },
    constituencies: {
      assembly: matchConst(geoMap?.['assembly-constituencies']),
      parliamentary: matchConst(geoMap?.['parliamentary-constituencies']),
    },
  };
}

export async function saveEmployeeAboutPanchayatRtdb(payload) {
  const emp = await getActiveEmployeeSession();
  const vId = payload.villageId || emp.villageId || emp.panchayatId || '';
  const next = { ...payload, updatedBy: emp.uid, updatedAt: new Date().toISOString() };
  await set(ref(database, `vms/webManagement/villages/${vId}/aboutPanchayatProfile`), next);
  return { aboutProfile: next };
}

/* ==================== CERTIFICATES & ADVERTISEMENTS ==================== */

export async function fetchPublicCertificateCatalogRtdb() {
  const [typesRaw, settings] = await Promise.all([
    readNode('certificateManagement/certificateTypes'),
    readNode('certificateManagement/certificateSettings'),
  ]);
  const types = Object.entries(typesRaw || {}).map(([id, t]) => ({ typeId: id, ...(t || {}) }));
  return { types, settings: settings || {} };
}

export async function fetchEmployeeServiceRequestsRtdb() {
  const emp = await getActiveEmployeeSession();
  const raw = (await readNode('certificateManagement/serviceRequests')) || {};
  const items = Object.entries(raw)
    .map(([id, sr]) => ({ requestId: sr?.requestId || id, ...(sr || {}) }))
    .filter((sr) => inEmployeeScope(emp, sr))
    .sort((a, b) => Date.parse(b.createdAt || 0) - Date.parse(a.createdAt || 0));
  return { items };
}

export async function fetchEmployeeCertificateApplicationsRtdb(filters = {}) {
  const emp = await getActiveEmployeeSession();
  const raw = (await readNode('certificateManagement/applications')) || {};
  const items = Object.entries(raw)
    .map(([id, a]) => ({ applicationId: a?.applicationId || id, ...(a || {}) }))
    .filter((a) => inEmployeeScope(emp, a))
    .filter((a) => {
      if (filters.status && filters.status !== 'All' && a.applicationStatus !== filters.status) return false;
      if (filters.search) {
        const q = normVal(filters.search);
        if (!normVal(`${a.referenceNumber} ${a.applicantName} ${a.mobileNumber} ${a.certificateName}`).includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => Date.parse(b.updatedAt || b.createdAt || 0) - Date.parse(a.updatedAt || a.createdAt || 0));
  return { applications: items, total: items.length };
}

export async function fetchEmployeeApplicationDetailRtdb(applicationId) {
  await getActiveEmployeeSession();
  const [app, histRaw] = await Promise.all([
    readNode(`certificateManagement/applications/${applicationId}`),
    readNode(`certificateManagement/applicationHistory/${applicationId}`),
  ]);
  if (!app) throw new Error('Application not found.');
  const history = Object.entries(histRaw || {})
    .map(([id, h]) => ({ historyId: id, ...(h || {}) }))
    .sort((a, b) => Date.parse(b.timestamp || 0) - Date.parse(a.timestamp || 0));
  return { application: { applicationId, ...app }, history };
}

export async function submitVerifierDecisionRtdb(applicationId, payload) {
  const emp = await getActiveEmployeeSession();
  const statusMap = {
    verify: 'verified_pending_secretary',
    under_verification: 'under_verification',
    request_docs: 'additional_docs_required',
  };
  const nextStatus = statusMap[payload.action] || 'verified_pending_secretary';
  const patch = {
    applicationStatus: nextStatus,
    verifierRemarks: payload.remarks || '',
    verifierUserId: emp.employeeId || emp.uid,
    verifiedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  await update(ref(database, `certificateManagement/applications/${applicationId}`), patch);
  return { application: { applicationId, ...patch } };
}

export async function submitSecretaryDecisionRtdb(applicationId, payload) {
  const emp = await getActiveEmployeeSession();
  const nextStatus = payload.action === 'reject' ? 'rejected' : 'approved';
  const patch = {
    applicationStatus: nextStatus,
    secretaryRemarks: payload.remarks || '',
    approverUserId: emp.employeeId || emp.uid,
    approvedAt: nextStatus === 'approved' ? new Date().toISOString() : null,
    updatedAt: new Date().toISOString(),
  };
  await update(ref(database, `certificateManagement/applications/${applicationId}`), patch);
  return { application: { applicationId, ...patch } };
}

export async function fetchAdminCertificateConfigRtdb() {
  return fetchPublicCertificateCatalogRtdb();
}

export async function saveAdminCertificateTypeRtdb(payload) {
  await getActiveEmployeeSession();
  const id = payload.typeId || makeId('CT');
  await set(ref(database, `certificateManagement/certificateTypes/${id}`), { ...payload, typeId: id });
  return { type: { ...payload, typeId: id } };
}

export async function updateAdminCertificateSettingsRtdb(payload) {
  await getActiveEmployeeSession();
  await update(ref(database, 'certificateManagement/certificateSettings'), payload);
  return { settings: payload };
}

export async function fetchEmployeeAdvertisementListRtdb(filters = {}) {
  const emp = await getActiveEmployeeSession();
  const raw = (await readNode('advertisementPermissions/applications')) || {};
  const applications = Object.entries(raw)
    .map(([id, a]) => ({ applicationId: a?.applicationId || id, ...(a || {}) }))
    .filter((a) => inEmployeeScope(emp, a))
    .filter((a) => {
      if (filters.status && filters.status !== 'All' && (a.applicationStatus || a.status) !== filters.status) return false;
      if (filters.search) {
        const q = normVal(filters.search);
        if (!normVal(`${a.referenceNumber} ${a.applicantName} ${a.organizationName} ${a.mobileNumber}`).includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => Date.parse(b.updatedAt || b.createdAt || 0) - Date.parse(a.updatedAt || a.createdAt || 0));
  return { applications, total: applications.length };
}

export async function submitEmployeeAdvertisementRtdb(payload) {
  const emp = await getActiveEmployeeSession();
  const id = makeId('ADV');
  const refNo = `ADV${Date.now().toString().slice(-8)}`;
  const nowIso = new Date().toISOString();
  const record = {
    ...payload,
    applicationId: id,
    referenceNumber: refNo,
    districtId: payload.districtId || emp.districtId || '',
    mandalId: payload.mandalId || emp.mandalId || '',
    panchayatId: payload.panchayatId || emp.panchayatId || emp.villageId || '',
    applicationStatus: 'pending_verifier',
    createdBy: emp.uid,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  await set(ref(database, `advertisementPermissions/applications/${id}`), record);
  return { application: record };
}

export async function submitAdVerifierDecisionRtdb(applicationId, payload) {
  const emp = await getActiveEmployeeSession();
  const nowIso = new Date().toISOString();
  const patch = {
    applicationStatus: payload.action === 'reject' ? 'rejected' : 'verified_pending_secretary',
    feeCollected: Number(payload.feeCollected || 0),
    paymentMode: payload.paymentMode || 'Cash',
    verifiedLocation: payload.verifiedLocation || '',
    verifiedLocationTe: payload.verifiedLocationTe || '',
    verifierUserId: emp.employeeId || emp.uid,
    verifiedAt: nowIso,
    updatedAt: nowIso,
  };
  await update(ref(database, `advertisementPermissions/applications/${applicationId}`), patch);
  return { application: { applicationId, ...patch } };
}

export async function submitAdSecretaryDecisionRtdb(applicationId, payload) {
  const emp = await getActiveEmployeeSession();
  const nowIso = new Date().toISOString();
  const patch = {
    applicationStatus: payload.action === 'reject' ? 'rejected' : 'permission_issued',
    secretaryRemarks: payload.remarks || '',
    approverUserId: emp.employeeId || emp.uid,
    approvedAt: nowIso,
    updatedAt: nowIso,
  };
  await update(ref(database, `advertisementPermissions/applications/${applicationId}`), patch);
  return { application: { applicationId, ...patch } };
}

export async function saveAdRemovalStatusRtdb(applicationId, payload) {
  await getActiveEmployeeSession();
  const patch = { ...payload, updatedAt: new Date().toISOString() };
  await update(ref(database, `advertisementPermissions/applications/${applicationId}`), patch);
  return { application: { applicationId, ...patch } };
}

/* ==================== EMPLOYEE DIRECTORY & LOCATION MAPPING ==================== */

export async function fetchScopedEmployeesRtdb() {
  const emp = await getActiveEmployeeSession();
  const raw = (await readNode('employees')) || {};
  return Object.entries(raw)
    .map(([uid, item]) => normalizeRecordMedia({ uid, ...(item || {}) }))
    .filter((item) => inEmployeeScope(emp, item))
    .sort((a, b) => String(a.displayName || '').localeCompare(String(b.displayName || '')));
}

export async function lookupEmployeeByNineDigitIdRtdb(employeeNumber) {
  await getActiveEmployeeSession();
  const numMap = await readNode(`employeeNumbers/${String(employeeNumber || '').trim()}`);
  if (!numMap?.uid) throw new Error(`No employee found for ID ${employeeNumber}.`);
  const emp = await readNode(`employees/${numMap.uid}`);
  if (!emp) throw new Error('Employee profile record not found.');
  return normalizeRecordMedia({ uid: numMap.uid, ...emp });
}

export async function updateSelfProfileRtdb(payload) {
  const emp = await getActiveEmployeeSession();
  if (hasFormDataFiles(payload)) {
    throw new Error(
      'Uploading a new profile photo requires the Express Drive backend (run locally or deploy render.yaml and set VITE_API_BASE_URL). Text profile updates are saved.'
    );
  }
  const fields = payload instanceof FormData ? formDataToPlainObject(payload) : payload || {};
  const allowed = {
    displayName: fields.displayName ?? emp.displayName,
    phoneNumber: fields.phoneNumber ?? emp.phoneNumber ?? '',
    officeAddress: fields.officeAddress ?? emp.officeAddress ?? '',
    updatedAt: new Date().toISOString(),
  };
  await update(ref(database, `employees/${emp.uid}`), allowed);
  return { ...emp, ...allowed };
}

export async function fetchLocationMappingMasterRtdb() {
  await getActiveEmployeeSession();
  const [dMap, mMap, pMap, geoMap] = await Promise.all([
    readNode('locations/districts'),
    readNode('locations/mandals'),
    readNode('locations/panchayats'),
    readNode('geography-constituency-map'),
  ]);

  const mandalsArr = Object.entries(mMap || {}).map(([id, m]) => ({ mandalId: id, ...(m || {}) }));
  const panchayatsArr = Object.entries(pMap || {}).map(([id, p]) => ({
    villageId: p?.villageId || p?.panchayatId || id,
    villageName: p?.panchayatName || p?.villageName || id,
    villageNameTe: p?.panchayatNameTe || p?.villageNameTe || '',
    ...(p || {}),
  }));

  const districts = Object.entries(dMap || {}).map(([id, d]) => ({
    districtId: id,
    ...(d || {}),
    mandals: mandalsArr
      .filter((m) => m.districtId === id)
      .map((m) => ({
        ...m,
        villages: panchayatsArr.filter((p) => p.mandalId === m.mandalId),
      })),
  }));

  return {
    districts,
    constituencies: await fetchConstituenciesListRtdb(),
    rawGeoMap: geoMap || {},
  };
}
