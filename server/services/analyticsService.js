import { getFirebaseAdmin } from '../config/firebaseAdmin.js';
import { authorizeEmployeeTarget, getRoleDefinition } from '../config/roles.js';
import { listAuthorizedAuditLogs } from './fileManagementService.js';
import { listScopedEmployees } from './employeeDirectoryService.js';
import {
  CENTRAL_MODULE_META,
  computeGeographyCounts,
  isItemInScope,
} from './portalDashboardService.js';

const CANONICAL_DEPARTMENTS = [
  'General',
  'Welfare',
  'Agriculture',
  'Animal Husbandry',
  'Education',
  'Health',
  'Infrastructure',
  'Public Services',
];

function normalizeDepartmentBucket(dept, moduleKey) {
  const raw = String(dept || '').trim().toLowerCase();
  if (raw.includes('welfare') || moduleKey === 'welfare' || moduleKey === 'government_schemes') return 'Welfare';
  if (raw.includes('agri') || raw.includes('horti') || moduleKey === 'agriculture') return 'Agriculture';
  if (raw.includes('animal') || raw.includes('veterin') || moduleKey === 'animal_husbandry') return 'Animal Husbandry';
  if (raw.includes('educat') || raw.includes('school') || moduleKey === 'education') return 'Education';
  if (raw.includes('health') || raw.includes('sanitat') || moduleKey === 'health') return 'Health';
  if (raw.includes('infra') || raw.includes('develop') || raw.includes('survey') || moduleKey === 'infrastructure') {
    return 'Infrastructure';
  }
  if (raw.includes('service') || moduleKey === 'citizen_services') return 'Public Services';
  return 'General';
}

function getRecordTimestamp(item) {
  return item.publishedAt || item.updatedAt || item.createdAt || item.uploadTimestamp || null;
}

function matchesAnalyticsFilters(item, filters = {}, roleDef = null) {
  if (filters.districtId && filters.districtId !== 'All' && item.districtId !== filters.districtId) {
    return false;
  }
  if (filters.mandalId && filters.mandalId !== 'All' && item.mandalId !== filters.mandalId) {
    return false;
  }
  if (
    filters.villageId &&
    filters.villageId !== 'All' &&
    item.villageId !== filters.villageId &&
    item.panchayatId !== filters.villageId
  ) {
    return false;
  }
  if (filters.department && filters.department !== 'All') {
    if (
      item.departmentBucket.toLowerCase() !== String(filters.department).toLowerCase() &&
      String(item.department || '').toLowerCase() !== String(filters.department).toLowerCase()
    ) {
      return false;
    }
  }
  if (filters.employeeUid && filters.employeeUid !== 'All') {
    if (
      item.uploadedBy !== filters.employeeUid &&
      item.uploadedByEmployeeId !== filters.employeeUid
    ) {
      return false;
    }
  }
  if (filters.category && filters.category !== 'All') {
    const catTarget = String(filters.category).toLowerCase();
    if (
      String(item.recordModule || '').toLowerCase() !== catTarget &&
      String(item.category || '').toLowerCase() !== catTarget
    ) {
      return false;
    }
  }
  if (filters.verificationStatus && filters.verificationStatus !== 'All') {
    const vTarget = String(filters.verificationStatus).toLowerCase();
    if (vTarget === 'pending') {
      if (!['draft', 'submitted', 'pending', 'returned'].includes(item.workflowStatus)) return false;
    } else if (item.workflowStatus !== vTarget && item.verificationStatus !== vTarget) {
      return false;
    }
  }
  if (filters.publicationStatus && filters.publicationStatus !== 'All') {
    if (item.publicationStatus !== String(filters.publicationStatus).toLowerCase()) return false;
  }

  // Date range filter
  if (filters.dateFrom || filters.dateTo) {
    const ts = Date.parse(item.timestamp || 0);
    if (!Number.isFinite(ts) || ts <= 0) return false;
    if (filters.dateFrom) {
      const fromMs = Date.parse(`${filters.dateFrom}T00:00:00.000Z`);
      if (Number.isFinite(fromMs) && ts < fromMs) return false;
    }
    if (filters.dateTo) {
      const toMs = Date.parse(`${filters.dateTo}T23:59:59.999Z`);
      if (Number.isFinite(toMs) && ts > toMs) return false;
    }
  }

  if (filters.search) {
    const q = String(filters.search).trim().toLowerCase();
    const hay = `${item.title} ${item.category} ${item.department} ${item.locationLabel} ${
      item.uploadedByName || ''
    } ${item.uploadedByEmployeeId || ''}`.toLowerCase();
    if (!hay.includes(q)) return false;
  }

  // Enforce allowedDepartments filter even if caller belongs to specialized assistant role
  if (roleDef && Array.isArray(roleDef.allowedDepartments)) {
    const allowedLower = roleDef.allowedDepartments.map((d) => d.toLowerCase());
    if (
      !allowedLower.includes(String(item.department || '').toLowerCase()) &&
      !allowedLower.includes(item.departmentBucket.toLowerCase())
    ) {
      return false;
    }
  }

  return true;
}

/**
 * Collects scoped, deduplicated records across all existing Firebase RTDB collections
 * without double-counting.
 */
async function collectScopedAnalyticsRecords(db, employee, filters = {}) {
  const roleDef = getRoleDefinition(employee?.role);
  if (!roleDef) {
    const err = new Error('Unauthorized employee role.');
    err.statusCode = 403;
    throw err;
  }

  // Narrow scope parameters when role is restricted
  const effectiveFilters = { ...filters };
  if (roleDef.scopeLevel === 'district' && employee.districtId) {
    if (effectiveFilters.districtId && effectiveFilters.districtId !== 'All' && effectiveFilters.districtId !== employee.districtId) {
      const err = new Error(`District Manager can only view reports for "${employee.districtId}".`);
      err.statusCode = 403;
      throw err;
    }
    effectiveFilters.districtId = employee.districtId;
  } else if (roleDef.scopeLevel === 'mandal' && employee.mandalId) {
    if (
      (effectiveFilters.districtId && effectiveFilters.districtId !== 'All' && effectiveFilters.districtId !== employee.districtId) ||
      (effectiveFilters.mandalId && effectiveFilters.mandalId !== 'All' && effectiveFilters.mandalId !== employee.mandalId)
    ) {
      const err = new Error(`Mandal Manager can only view reports for "${employee.mandalId}".`);
      err.statusCode = 403;
      throw err;
    }
    effectiveFilters.districtId = employee.districtId;
    effectiveFilters.mandalId = employee.mandalId;
  } else if (roleDef.scopeLevel === 'village') {
    const vId = employee.villageId || employee.panchayatId;
    if (
      (effectiveFilters.districtId && effectiveFilters.districtId !== 'All' && effectiveFilters.districtId !== employee.districtId) ||
      (effectiveFilters.mandalId && effectiveFilters.mandalId !== 'All' && effectiveFilters.mandalId !== employee.mandalId) ||
      (effectiveFilters.villageId && effectiveFilters.villageId !== 'All' && effectiveFilters.villageId !== vId)
    ) {
      const err = new Error(`Access restricted to your assigned village ("${vId}").`);
      err.statusCode = 403;
      throw err;
    }
    effectiveFilters.districtId = employee.districtId;
    effectiveFilters.mandalId = employee.mandalId;
    effectiveFilters.villageId = vId;
  }

  const moduleEntries = Object.values(CENTRAL_MODULE_META);
  const [notifSnap, newsSnap, filesSnap, ...modSnaps] = await Promise.all([
    db.ref('vms/notifications').get().catch(() => null),
    db.ref('vms/newsEvents').get().catch(() => null),
    db.ref('driveFiles').get().catch(() => null),
    ...moduleEntries.map((m) => db.ref(m.rtdbPath).get().catch(() => null)),
  ]);

  const seenIds = new Set();
  const normalized = [];

  const pushRecord = (rawKey, raw, recordModule, collectionLabel) => {
    if (!raw || typeof raw !== 'object') return;
    // Skip deleted/placeholder nodes
    if (raw._placeholder_node_ === true) return;
    if (!isItemInScope(employee, raw)) return;

    const uidKey = `${recordModule}::${raw.recordId || raw.fileId || raw.panchayatId || rawKey}`;
    if (seenIds.has(uidKey)) return;
    seenIds.add(uidKey);

    const pubStatus = String(raw.publicationStatus || raw.status || 'draft').toLowerCase();
    const verStatus = String(raw.verificationStatus || pubStatus || 'pending').toLowerCase();
    const deptBucket = normalizeDepartmentBucket(raw.department || raw.relatedDepartment || raw.responsibleDepartment, recordModule);
    const ts = getRecordTimestamp(raw);

    const item = {
      uidKey,
      id: raw.recordId || raw.fileId || raw.panchayatId || rawKey,
      recordModule,
      collectionLabel,
      title: raw.title || raw.fileName || raw.serviceName || raw.schemeName || raw.name || rawKey,
      category: raw.category || raw.fileCategory || collectionLabel,
      department: raw.department || raw.relatedDepartment || raw.responsibleDepartment || deptBucket,
      departmentBucket: deptBucket,
      districtId: raw.districtId || null,
      mandalId: raw.mandalId || null,
      villageId: raw.villageId || raw.panchayatId || null,
      panchayatId: raw.panchayatId || raw.villageId || null,
      locationLabel:
        [raw.villageName || raw.villageId, raw.mandalName || raw.mandalId, raw.districtName || raw.districtId]
          .filter(Boolean)
          .join(' > ') || 'Andhra Pradesh (Statewide)',
      workflowStatus: pubStatus,
      publicationStatus: pubStatus,
      verificationStatus: verStatus,
      uploadedBy: raw.uploadedBy || null,
      uploadedByName: raw.uploadedByName || 'Employee',
      uploadedByEmployeeId: raw.uploadedByEmployeeId || null,
      timestamp: ts,
      createdAt: raw.createdAt || raw.uploadTimestamp || ts,
      publishedAt: raw.publishedAt || null,
    };

    if (matchesAnalyticsFilters(item, effectiveFilters, roleDef)) {
      normalized.push(item);
    }
  };

  if (notifSnap?.exists()) {
    Object.entries(notifSnap.val()).forEach(([k, v]) =>
      pushRecord(k, v, 'announcements', 'Announcements')
    );
  }
  if (newsSnap?.exists()) {
    Object.entries(newsSnap.val()).forEach(([k, v]) =>
      pushRecord(k, v, v?.recordType === 'event' ? 'events' : 'news', v?.recordType === 'event' ? 'Events' : 'News')
    );
  }
  if (filesSnap?.exists()) {
    Object.entries(filesSnap.val()).forEach(([k, v]) => {
      // Avoid double counting Drive attachments that already belong to an editorial item if tracking module counts cleanly
      pushRecord(k, v, 'drive_files', 'Google Drive Files');
    });
  }
  moduleEntries.forEach((meta, idx) => {
    const snap = modSnaps[idx];
    if (snap?.exists()) {
      Object.entries(snap.val()).forEach(([k, v]) => pushRecord(k, v, meta.key, meta.label));
    }
  });

  return { normalized, effectiveFilters, roleDef };
}

function buildEmployeeActivityRows(scopedEmployees, logs, records, filters = {}) {
  const activityMap = new Map();

  scopedEmployees.forEach((emp) => {
    if (filters.districtId && filters.districtId !== 'All' && emp.districtId !== filters.districtId) return;
    if (filters.mandalId && filters.mandalId !== 'All' && emp.mandalId !== filters.mandalId) return;
    if (
      filters.villageId &&
      filters.villageId !== 'All' &&
      emp.villageId !== filters.villageId &&
      emp.panchayatId !== filters.villageId
    ) {
      return;
    }
    if (filters.employeeUid && filters.employeeUid !== 'All' && emp.uid !== filters.employeeUid) {
      return;
    }

    activityMap.set(emp.uid, {
      uid: emp.uid,
      employeeId: emp.employeeId || '—',
      displayName: emp.displayName,
      roleLabel: emp.roleLabel,
      department: emp.department || 'General',
      locationLabel:
        emp.officeStatus === 'relieved'
          ? 'Relieved'
          : [emp.villageId, emp.mandalId, emp.districtId].filter(Boolean).join(' > ') || 'Andhra Pradesh',
      recordsCreated: 0,
      recordsUpdated: 0,
      filesUploaded: 0,
      submittedForVerification: 0,
      verificationActions: 0,
      lastActivityTimestamp: emp.lastLoginAt || emp.updatedAt || null,
    });
  });

  const touchTs = (entry, ts) => {
    if (!ts) return;
    if (!entry.lastActivityTimestamp || Date.parse(ts) > Date.parse(entry.lastActivityTimestamp)) {
      entry.lastActivityTimestamp = ts;
    }
  };

  logs.forEach((log) => {
    const entry = activityMap.get(log.employeeUid);
    if (!entry) return;
    if (filters.dateFrom || filters.dateTo) {
      const ts = Date.parse(log.timestamp || 0);
      if (filters.dateFrom && ts < Date.parse(`${filters.dateFrom}T00:00:00.000Z`)) return;
      if (filters.dateTo && ts > Date.parse(`${filters.dateTo}T23:59:59.999Z`)) return;
    }
    const act = String(log.action || '').toLowerCase();
    if (act.includes('upload')) entry.filesUploaded += 1;
    else if (act.includes('create') || act.includes('publish_direct')) entry.recordsCreated += 1;
    else if (act.includes('edit') || act.includes('update')) entry.recordsUpdated += 1;
    if (act.includes('submit')) entry.submittedForVerification += 1;
    if (act.includes('verify') || act.includes('approve') || act.includes('reject') || act.includes('return')) {
      entry.verificationActions += 1;
    }
    touchTs(entry, log.timestamp);
  });

  // Also include directly counted creations where historical records pre-date audit entries
  records.forEach((rec) => {
    const entry = rec.uploadedBy ? activityMap.get(rec.uploadedBy) : null;
    if (!entry) return;
    if (rec.recordModule === 'drive_files') {
      if (entry.filesUploaded === 0) entry.filesUploaded += 1;
    } else if (entry.recordsCreated === 0) {
      entry.recordsCreated += 1;
    }
    touchTs(entry, rec.timestamp);
  });

  return Array.from(activityMap.values()).sort(
    (a, b) => Date.parse(b.lastActivityTimestamp || 0) - Date.parse(a.lastActivityTimestamp || 0)
  );
}

/**
 * Master Analytics & Charts computation strictly backed by real Firebase RTDB data.
 */
export async function getAnalyticsOverview(employee, filters = {}) {
  const { db, configured, error } = getFirebaseAdmin();
  if (!configured || !db) throw new Error(`Firebase Admin SDK unavailable: ${error}`);

  const [{ normalized, effectiveFilters, roleDef }, geoCounts, scopedEmployees] =
    await Promise.all([
      collectScopedAnalyticsRecords(db, employee, filters),
      computeGeographyCounts(db, employee),
      listScopedEmployees(employee).catch(() => []),
    ]);
  const logs = [];

  // Filter scoped employees to selected location filter when applicable
  const filteredEmployees = scopedEmployees.filter((emp) => {
    if (effectiveFilters.districtId && effectiveFilters.districtId !== 'All' && emp.districtId !== effectiveFilters.districtId) {
      return false;
    }
    if (effectiveFilters.mandalId && effectiveFilters.mandalId !== 'All' && emp.mandalId !== effectiveFilters.mandalId) {
      return false;
    }
    if (
      effectiveFilters.villageId &&
      effectiveFilters.villageId !== 'All' &&
      emp.villageId !== effectiveFilters.villageId &&
      emp.panchayatId !== effectiveFilters.villageId
    ) {
      return false;
    }
    return true;
  });

  const countMod = (modKey) => normalized.filter((r) => r.recordModule === modKey).length;
  const countStatus = (st) => normalized.filter((r) => r.workflowStatus === st).length;

  const summary = {
    totalDistricts: geoCounts.districts,
    totalMandals: geoCounts.mandals,
    totalVillages: geoCounts.villages,
    totalEmployees: filteredEmployees.length,
    activeEmployees: filteredEmployees.filter((e) => e.status === 'active').length,
    inactiveEmployees: filteredEmployees.filter((e) => e.status !== 'active').length,
    relievedEmployees: filteredEmployees.filter((e) => e.officeStatus === 'relieved').length,
    totalPublicServices: countMod('citizen_services'),
    totalGovernmentSchemes: countMod('government_schemes'),
    totalGrievances: countMod('grievances_info'),
    totalPanchayatProfiles: countMod('panchayat_info'),
    totalInfrastructure: countMod('infrastructure'),
    totalEducation: countMod('education'),
    totalHealth: countMod('health'),
    totalAgriculture: countMod('agriculture'),
    totalAnimalHusbandry: countMod('animal_husbandry'),
    totalWelfare: countMod('welfare'),
    totalAnnouncements: countMod('announcements'),
    totalNewsEvents: countMod('news') + countMod('events'),
    totalDriveFiles: countMod('drive_files'),
    totalRecords: normalized.length,
    submittedRecords: countStatus('submitted'),
    draftRecords: countStatus('draft'),
    pendingVerification: countStatus('submitted') + countStatus('draft'),
    verifiedRecords: countStatus('verified'),
    approvedRecords: countStatus('approved'),
    rejectedRecords: countStatus('rejected'),
    returnedRecords: countStatus('returned'),
    publishedRecords: countStatus('published'),
    archivedRecords: countStatus('archived'),
  };

  // Chart 1: District-wise breakdown (scoped)
  const distMap = new Map();
  const mandalMap = new Map();
  normalized.forEach((rec) => {
    const dKey = rec.districtId || 'Statewide (AP)';
    if (!distMap.has(dKey)) {
      distMap.set(dKey, { label: dKey, total: 0, published: 0, pending: 0, infrastructure: 0 });
    }
    const d = distMap.get(dKey);
    d.total += 1;
    if (rec.workflowStatus === 'published') d.published += 1;
    else if (['draft', 'submitted', 'returned', 'verified', 'approved'].includes(rec.workflowStatus)) d.pending += 1;
    if (rec.recordModule === 'infrastructure') d.infrastructure += 1;

    if (rec.mandalId) {
      const mKey = `${dKey} > ${rec.mandalId}`;
      if (!mandalMap.has(mKey)) {
        mandalMap.set(mKey, { label: rec.mandalId, districtId: dKey, total: 0, published: 0, pending: 0 });
      }
      const m = mandalMap.get(mKey);
      m.total += 1;
      if (rec.workflowStatus === 'published') m.published += 1;
      else if (['draft', 'submitted', 'returned', 'verified', 'approved'].includes(rec.workflowStatus)) m.pending += 1;
    }
  });

  // Chart 2: Department-wise breakdown restricted by role's allowedDepartments
  const allowedDeptsLower = Array.isArray(roleDef.allowedDepartments)
    ? roleDef.allowedDepartments.map((d) => d.toLowerCase())
    : null;
  const visibleDepts = CANONICAL_DEPARTMENTS.filter((dept) => {
    if (!allowedDeptsLower) return true;
    return (
      allowedDeptsLower.includes(dept.toLowerCase()) ||
      (dept === 'Infrastructure' && allowedDeptsLower.includes('survey & revenue'))
    );
  });

  const departmentChart = visibleDepts.map((dept) => {
    const matching = normalized.filter((r) => r.departmentBucket === dept);
    const pending = matching.filter((r) =>
      ['draft', 'submitted', 'returned', 'verified', 'approved'].includes(r.workflowStatus)
    ).length;
    const published = matching.filter((r) => r.workflowStatus === 'published').length;
    const latestTs = matching.reduce((acc, cur) => {
      const t = Date.parse(cur.timestamp || 0);
      return t > acc ? t : acc;
    }, 0);
    return {
      department: dept,
      total: matching.length,
      published,
      pending,
      lastUpdated: latestTs > 0 ? new Date(latestTs).toISOString() : null,
    };
  });

  // Chart 3: Verification Status distribution
  const verificationDistribution = [
    { key: 'published', label: 'Published', count: summary.publishedRecords, color: '#166534' },
    { key: 'submitted', label: 'Submitted', count: summary.submittedRecords, color: '#4F46E5' },
    { key: 'draft', label: 'Draft', count: summary.draftRecords, color: '#64748B' },
    { key: 'verified', label: 'Verified', count: summary.verifiedRecords, color: '#0284C7' },
    { key: 'approved', label: 'Approved', count: summary.approvedRecords, color: '#D97706' },
    { key: 'returned', label: 'Needs Correction', count: summary.returnedRecords, color: '#EA580C' },
    { key: 'rejected', label: 'Rejected', count: summary.rejectedRecords, color: '#DC2626' },
    { key: 'archived', label: 'Archived', count: summary.archivedRecords, color: '#94A3B8' },
  ].filter((item) => item.count > 0);

  // Chart 4: Monthly Creation & Publication trends
  const monthBuckets = new Map();
  normalized.forEach((rec) => {
    if (rec.createdAt) {
      const dt = new Date(rec.createdAt);
      if (!Number.isNaN(dt.getTime())) {
        const key = dt.toISOString().slice(0, 7);
        if (!monthBuckets.has(key)) monthBuckets.set(key, { month: key, created: 0, published: 0 });
        monthBuckets.get(key).created += 1;
      }
    }
    if (rec.workflowStatus === 'published' && (rec.publishedAt || rec.timestamp)) {
      const dt = new Date(rec.publishedAt || rec.timestamp);
      if (!Number.isNaN(dt.getTime())) {
        const key = dt.toISOString().slice(0, 7);
        if (!monthBuckets.has(key)) monthBuckets.set(key, { month: key, created: 0, published: 0 });
        monthBuckets.get(key).published += 1;
      }
    }
  });
  const monthlyTrends = Array.from(monthBuckets.values()).sort((a, b) =>
    a.month.localeCompare(b.month)
  );

  // Chart 5: Infrastructure & Sector Breakdown
  const infrastructureBreakdown = [
    { label: 'Public Services', count: summary.totalPublicServices },
    { label: 'Govt Schemes', count: summary.totalGovernmentSchemes },
    { label: 'Infrastructure', count: summary.totalInfrastructure },
    { label: 'Education', count: summary.totalEducation },
    { label: 'Health', count: summary.totalHealth },
    { label: 'Agriculture', count: summary.totalAgriculture },
    { label: 'Animal Husbandry', count: summary.totalAnimalHusbandry },
    { label: 'Announcements', count: summary.totalAnnouncements },
    { label: 'News & Events', count: summary.totalNewsEvents },
  ];

  // Employee Activity & Privacy Enforcement
  const canViewEmployeeDetails = Boolean(roleDef.canManageEmployees);
  const employeeActivity = canViewEmployeeDetails
    ? buildEmployeeActivityRows(filteredEmployees, logs, normalized, effectiveFilters)
    : [];

  return {
    generatedAt: new Date().toISOString(),
    appliedFilters: effectiveFilters,
    scopeLevel: roleDef.scopeLevel,
    canViewEmployeeDetails,
    summary,
    charts: {
      districtStats: ['state', 'district'].includes(roleDef.scopeLevel)
        ? Array.from(distMap.values())
        : [],
      mandalStats: ['state', 'district', 'mandal'].includes(roleDef.scopeLevel)
        ? Array.from(mandalMap.values())
        : [],
      departmentStats: departmentChart,
      verificationDistribution,
      employeeStats: [
        { label: 'Active', count: summary.activeEmployees, color: '#166534' },
        { label: 'Inactive', count: summary.inactiveEmployees, color: '#DC2626' },
        { label: 'Relieved', count: summary.relievedEmployees, color: '#F59E0B' },
      ].filter((e) => e.count > 0),
      monthlyTrends,
      infrastructureBreakdown,
    },
    employeeOptions: canViewEmployeeDetails
      ? filteredEmployees.map((e) => ({
          uid: e.uid,
          employeeId: e.employeeId,
          displayName: e.displayName,
          roleLabel: e.roleLabel,
        }))
      : [],
    employeeActivity,
    records: normalized.sort(
      (a, b) => Date.parse(b.timestamp || 0) - Date.parse(a.timestamp || 0)
    ),
  };
}

/**
 * Generates Role-Scoped Detailed Reports for CSV, Excel, and Printable PDF export.
 */
export async function buildDetailedAnalyticsReport(
  employee,
  { reportType = 'panchayat', filters = {} } = {}
) {
  const roleDef = getRoleDefinition(employee?.role);
  if (!roleDef?.canExportReports) {
    const err = new Error('Role is not authorized to view or export reports.');
    err.statusCode = 403;
    throw err;
  }

  if (['employees', 'employee_activity'].includes(reportType) && !roleDef.canManageEmployees) {
    const err = new Error('Employee & Activity reports are restricted to authorized administrators.');
    err.statusCode = 403;
    throw err;
  }
  if (reportType === 'district' && !['state', 'district'].includes(roleDef.scopeLevel)) {
    const err = new Error('District reports require District Manager or Super Admin access.');
    err.statusCode = 403;
    throw err;
  }
  if (reportType === 'mandal' && !['state', 'district', 'mandal'].includes(roleDef.scopeLevel)) {
    const err = new Error('Mandal reports require Mandal Manager, District Manager, or Super Admin access.');
    err.statusCode = 403;
    throw err;
  }

  const analytics = await getAnalyticsOverview(employee, filters);
  const { summary, charts, employeeActivity, records, appliedFilters } = analytics;

  let title = 'VMS-AP Operational Report';
  let columns = [];
  let rows = [];

  if (reportType === 'district') {
    title = 'District-Level Administrative Report';
    columns = ['District', 'Total Records', 'Published', 'Pending / In-Workflow', 'Infrastructure Records'];
    rows = charts.districtStats.map((d) => [d.label, d.total, d.published, d.pending, d.infrastructure]);
  } else if (reportType === 'mandal') {
    title = 'Mandal-Level Administrative Report';
    columns = ['Mandal', 'Parent District', 'Total Records', 'Published', 'Pending / In-Workflow'];
    rows = charts.mandalStats.map((m) => [m.label, m.districtId, m.total, m.published, m.pending]);
  } else if (reportType === 'department') {
    title = 'Department-Wise Analytics Report';
    columns = ['Department', 'Total Records', 'Published', 'Pending Tasks', 'Last Updated'];
    rows = charts.departmentStats.map((d) => [
      d.department,
      d.total,
      d.published,
      d.pending,
      d.lastUpdated ? new Date(d.lastUpdated).toLocaleDateString('en-IN') : 'No activity yet',
    ]);
  } else if (reportType === 'verification' || reportType === 'pending_verification') {
    title = 'Verification & Approval Analytics Report';
    const subset =
      reportType === 'pending_verification'
        ? records.filter((r) => ['draft', 'submitted', 'returned', 'verified'].includes(r.workflowStatus))
        : records;
    columns = [
      'Record ID',
      'Module',
      'Title',
      'Department',
      'Location',
      'Posted By',
      '9-Digit ID',
      'Verification Status',
      'Publication Status',
      'Updated Date',
    ];
    rows = subset.map((r) => [
      r.id,
      r.collectionLabel,
      r.title,
      r.department,
      r.locationLabel,
      r.uploadedByName,
      r.uploadedByEmployeeId || '—',
      r.verificationStatus,
      r.publicationStatus,
      r.timestamp ? new Date(r.timestamp).toLocaleDateString('en-IN') : '—',
    ]);
  } else if (reportType === 'employee_activity') {
    title = 'Employee Activity & Monitoring Report';
    columns = [
      'Employee Name',
      '9-Digit ID',
      'Firebase UID',
      'Role',
      'Assigned Location',
      'Records Created',
      'Records Updated',
      'Files Uploaded',
      'Submitted',
      'Verification Actions',
      'Last Activity',
    ];
    rows = employeeActivity.map((e) => [
      e.displayName,
      e.employeeId,
      e.uid,
      e.roleLabel,
      e.locationLabel,
      e.recordsCreated,
      e.recordsUpdated,
      e.filesUploaded,
      e.submittedForVerification,
      e.verificationActions,
      e.lastActivityTimestamp ? new Date(e.lastActivityTimestamp).toLocaleString('en-IN') : '—',
    ]);
  } else if (reportType === 'employees') {
    title = 'Authorized Employee Roster Report';
    const emps = await listScopedEmployees(employee);
    const filteredEmps = emps.filter((e) => {
      if (appliedFilters.districtId && appliedFilters.districtId !== 'All' && e.districtId !== appliedFilters.districtId) return false;
      if (appliedFilters.mandalId && appliedFilters.mandalId !== 'All' && e.mandalId !== appliedFilters.mandalId) return false;
      if (appliedFilters.villageId && appliedFilters.villageId !== 'All' && e.villageId !== appliedFilters.villageId) return false;
      return true;
    });
    columns = ['9-Digit ID', 'Full Name', 'Email', 'Mobile', 'Role', 'Department', 'Location', 'Status'];
    rows = filteredEmps.map((e) => [
      e.employeeId || '—',
      e.displayName,
      e.email,
      e.mobileNumber || '—',
      e.roleLabel,
      e.department,
      e.officeStatus === 'relieved'
        ? 'Relieved (Pending Transfer)'
        : [e.villageId, e.mandalId, e.districtId].filter(Boolean).join(' > ') || 'Andhra Pradesh',
      `${e.status} / ${e.officeStatus}`,
    ]);
  } else {
    title =
      reportType === 'published_content'
        ? 'Published Public Portal Content Report'
        : reportType === 'panchayat'
        ? 'Panchayat & Village Operational Report'
        : 'Centralized Records Report';
    const subset =
      reportType === 'published_content'
        ? records.filter((r) => r.workflowStatus === 'published')
        : records;
    columns = ['Record ID', 'Module', 'Title', 'Category', 'Department', 'Location', 'Posted By', '9-Digit ID', 'Status', 'Date'];
    rows = subset.map((r) => [
      r.id,
      r.collectionLabel,
      r.title,
      r.category,
      r.department,
      r.locationLabel,
      r.uploadedByName,
      r.uploadedByEmployeeId || '—',
      r.workflowStatus,
      r.timestamp ? new Date(r.timestamp).toLocaleDateString('en-IN') : '—',
    ]);
  }

  return {
    reportType,
    title,
    generatedAt: analytics.generatedAt,
    selectedLocation:
      [appliedFilters.villageId, appliedFilters.mandalId, appliedFilters.districtId]
        .filter((v) => v && v !== 'All')
        .join(' > ') || 'Andhra Pradesh (All Authorized Scope)',
    selectedDepartment: appliedFilters.department || 'All Authorized Departments',
    summary,
    columns,
    rows,
  };
}
