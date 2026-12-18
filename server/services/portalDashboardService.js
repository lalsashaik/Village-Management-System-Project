import crypto from 'node:crypto';
import { getFirebaseAdmin } from '../config/firebaseAdmin.js';
import { authorizeEmployeeTarget, getRoleDefinition } from '../config/roles.js';
import { resolveFirebaseLocationHierarchy } from './rtdbLocationResolver.js';
import { appendAuditLog, listAuthorizedAuditLogs } from './fileManagementService.js';
import { listScopedEmployees } from './employeeDirectoryService.js';

export const CENTRAL_MODULE_META = {
  citizen_services: {
    key: 'citizen_services',
    label: 'Citizen Services',
    rtdbPath: 'publicServices',
    defaultDepartment: 'General',
    isSingletonByPanchayat: false,
  },
  government_schemes: {
    key: 'government_schemes',
    label: 'Government Schemes',
    rtdbPath: 'governmentSchemes',
    defaultDepartment: 'Welfare',
    isSingletonByPanchayat: false,
  },
  grievances_info: {
    key: 'grievances_info',
    label: 'Public Grievance Channels',
    rtdbPath: 'grievanceInformation',
    defaultDepartment: 'Panchayat',
    isSingletonByPanchayat: false,
  },
  panchayat_info: {
    key: 'panchayat_info',
    label: 'Panchayat Profiles & Details',
    rtdbPath: 'vms/panchayatProfiles',
    defaultDepartment: 'Panchayat',
    isSingletonByPanchayat: true,
  },
  infrastructure: {
    key: 'infrastructure',
    label: 'Village Development & Infrastructure',
    rtdbPath: 'vms/modules/infrastructure',
    defaultDepartment: 'Infrastructure',
    isSingletonByPanchayat: false,
  },
  education: {
    key: 'education',
    label: 'Schools & Education',
    rtdbPath: 'vms/modules/education',
    defaultDepartment: 'Education',
    isSingletonByPanchayat: false,
  },
  health: {
    key: 'health',
    label: 'Health & Sanitation',
    rtdbPath: 'vms/modules/health',
    defaultDepartment: 'Health',
    isSingletonByPanchayat: false,
  },
  agriculture: {
    key: 'agriculture',
    label: 'Agriculture & Crops',
    rtdbPath: 'vms/modules/agriculture',
    defaultDepartment: 'Agriculture',
    isSingletonByPanchayat: false,
  },
  animal_husbandry: {
    key: 'animal_husbandry',
    label: 'Animal Husbandry & Veterinary',
    rtdbPath: 'vms/modules/animal_husbandry',
    defaultDepartment: 'Animal Husbandry',
    isSingletonByPanchayat: false,
  },
  welfare: {
    key: 'welfare',
    label: 'Welfare & Beneficiary Programmes',
    rtdbPath: 'vms/modules/welfare',
    defaultDepartment: 'Welfare',
    isSingletonByPanchayat: false,
  },
};

export function isItemInScope(employee, item) {
  if (!item || typeof item !== 'object') return false;
  return authorizeEmployeeTarget(employee, {
    scopeLevel: item.scopeLevel || (item.villageId || item.panchayatId ? 'village' : employee?.roleDef?.scopeLevel || 'village'),
    districtId: item.districtId || null,
    mandalId: item.mandalId || null,
    villageId: item.villageId || item.panchayatId || null,
    department: item.department || item.relatedDepartment || null,
  }).allowed;
}

export async function computeGeographyCounts(db, employee) {
  const roleDef = getRoleDefinition(employee?.role);
  const [dSnap, mSnap, pSnap, vSnap, gmSnap] = await Promise.all([
    db.ref('locations/districts').get().catch(() => null),
    db.ref('locations/mandals').get().catch(() => null),
    db.ref('locations/panchayats').get().catch(() => null),
    db.ref('locations/villages').get().catch(() => null),
    db.ref('geography_metadata').get().catch(() => null),
  ]);

  const districtSet = new Set();
  const mandalSet = new Set();
  const villageSet = new Set();

  if (dSnap?.exists()) {
    Object.values(dSnap.val()).forEach((d) => d?.districtName && districtSet.add(d.districtId || d.districtName));
  }
  if (mSnap?.exists()) {
    Object.values(mSnap.val()).forEach((m) => {
      if (!m) return;
      if (roleDef?.scopeLevel === 'district' && m.districtId !== employee.districtId) return;
      if (roleDef?.scopeLevel === 'mandal' && m.mandalId !== employee.mandalId) return;
      mandalSet.add(m.mandalId || m.mandalName);
    });
  }
  const addVillagePool = (raw) => {
    if (!raw) return;
    Object.values(raw).forEach((v) => {
      if (!v) return;
      if (roleDef?.scopeLevel === 'district' && v.districtId !== employee.districtId) return;
      if (roleDef?.scopeLevel === 'mandal' && v.mandalId !== employee.mandalId) return;
      if (roleDef?.scopeLevel === 'village' && (v.panchayatId || v.villageId) !== (employee.villageId || employee.panchayatId)) return;
      villageSet.add(v.panchayatId || v.villageId);
    });
  };
  if (pSnap?.exists()) addVillagePool(pSnap.val());
  if (vSnap?.exists()) addVillagePool(vSnap.val());

  if (gmSnap?.exists()) {
    Object.entries(gmSnap.val()).forEach(([dKey, dObj]) => {
      if (!dObj || typeof dObj !== 'object') return;
      if (roleDef?.scopeLevel === 'district' && dKey !== employee.districtId) return;
      if (roleDef?.scopeLevel !== 'mandal' && roleDef?.scopeLevel !== 'village') {
        districtSet.add(dKey);
      } else if (dKey === employee.districtId) {
        districtSet.add(dKey);
      }
      Object.entries(dObj).forEach(([mKey, mObj]) => {
        if (mKey === 'names' || !mObj || typeof mObj !== 'object') return;
        if (roleDef?.scopeLevel === 'mandal' && mKey !== employee.mandalId) return;
        if (roleDef?.scopeLevel === 'village' && mKey !== employee.mandalId) return;
        mandalSet.add(`${dKey}::${mKey}`);
        Object.keys(mObj).forEach((vKey) => {
          if (vKey === 'names') return;
          if (roleDef?.scopeLevel === 'village' && vKey !== (employee.villageId || employee.panchayatId)) return;
          villageSet.add(`${dKey}::${mKey}::${vKey}`);
        });
      });
    });
  }

  return {
    districts: districtSet.size,
    mandals: mandalSet.size,
    villages: villageSet.size,
  };
}

function summarizeStatusBuckets(items) {
  const counts = {
    total: items.length,
    draft: 0,
    submitted: 0,
    verified: 0,
    approved: 0,
    returned: 0,
    rejected: 0,
    published: 0,
  };
  items.forEach((item) => {
    const st = String(item.publicationStatus || item.status || 'draft').toLowerCase();
    if (st === 'published') counts.published += 1;
    else if (st === 'approved') counts.approved += 1;
    else if (st === 'verified') counts.verified += 1;
    else if (st === 'submitted') counts.submitted += 1;
    else if (st === 'returned') counts.returned += 1;
    else if (st === 'rejected') counts.rejected += 1;
    else counts.draft += 1;
  });
  return counts;
}

function isRegionalBroadcastVisible(employee, item) {
  if (!item || typeof item !== 'object') return false;
  const st = String(item.publicationStatus || item.status || '').toLowerCase();
  if (st !== 'published') return false;

  const itemScope = String(
    item.scopeLevel || (item.villageId || item.panchayatId ? 'village' : 'state')
  ).toLowerCase();
  const empScope = employee?.roleDef?.scopeLevel || 'village';

  if (empScope === 'state') return true;
  if (itemScope === 'state' || itemScope === 'higher_admin') return true;

  if (itemScope === 'district') {
    return Boolean(employee.districtId && item.districtId === employee.districtId);
  }
  if (itemScope === 'mandal') {
    if (empScope === 'district') {
      return Boolean(employee.districtId && item.districtId === employee.districtId);
    }
    return Boolean(employee.mandalId && item.mandalId === employee.mandalId);
  }

  // Village item
  if (empScope === 'district') {
    return Boolean(employee.districtId && item.districtId === employee.districtId);
  }
  if (empScope === 'mandal') {
    return Boolean(employee.mandalId && item.mandalId === employee.mandalId);
  }
  const empVillage = employee.villageId || employee.panchayatId;
  return Boolean(
    empVillage && (item.villageId === empVillage || item.panchayatId === empVillage)
  );
}

function getScopeTag(item) {
  const s = String(item?.scopeLevel || (item?.villageId || item?.panchayatId ? 'village' : 'state')).toLowerCase();
  if (s === 'state' || s === 'higher_admin') return 'Statewide';
  if (s === 'district') return 'District';
  if (s === 'mandal') return 'Mandal';
  return 'Village';
}

export async function getRoleDashboardSummary(employee) {
  const { db, configured, error } = getFirebaseAdmin();
  if (!configured || !db) throw new Error(`Firebase Admin SDK unavailable: ${error}`);

  const [geoCounts, notifSnap, newsSnap, filesSnap, scopedEmployees] = await Promise.all([
    computeGeographyCounts(db, employee),
    db.ref('vms/notifications').get().catch(() => null),
    db.ref('vms/newsEvents').get().catch(() => null),
    db.ref('driveFiles').get().catch(() => null),
    listScopedEmployees(employee).catch(() => []),
  ]);

  const allAnnouncements = notifSnap?.exists() ? Object.values(notifSnap.val()) : [];
  const allNewsEvents = newsSnap?.exists() ? Object.values(newsSnap.val()) : [];

  const scopedAnnouncements = allAnnouncements.filter((i) => isItemInScope(employee, i));
  const scopedNewsEvents = allNewsEvents.filter((i) => isItemInScope(employee, i));
  const scopedFiles = filesSnap?.exists()
    ? Object.values(filesSnap.val()).filter((i) => isItemInScope(employee, i))
    : [];

  const allWorkflowItems = [
    ...scopedAnnouncements.map((i) => ({ ...i, _kind: 'Announcement' })),
    ...scopedNewsEvents.map((i) => ({ ...i, _kind: i.recordType === 'event' ? 'Event' : 'News' })),
    ...scopedFiles.map((i) => ({ ...i, _kind: 'Data File' })),
  ];

  const workflowCounts = summarizeStatusBuckets(allWorkflowItems);

  const empStats = {
    total: scopedEmployees.length,
    active: scopedEmployees.filter((e) => e.status === 'active').length,
    inactive: scopedEmployees.filter((e) => e.status !== 'active').length,
    relieved: scopedEmployees.filter((e) => e.officeStatus === 'relieved').length,
  };

  // Left section: Actionable Pending Tasks (Pending Certificate Approvals + Pending Complaints ONLY)
  const queueItems = await getUnifiedVerificationQueue(employee, { statusFilter: 'All', kindFilter: 'All' }).catch(() => []);
  const pendingTasks = queueItems.slice(0, 20).map((q) => ({
    id: q.queueId,
    status: q.status,
    kind: q.moduleType,
    title: q.title,
    description: q.description,
    locationLabel: q.locationLabel,
    timestamp: q.updatedAt || q.createdAt,
    targetTab: q.sourceType === 'certificate' ? 'certificates' : 'verification',
  }));

  // Right section: Regional Notifications (propagating Statewide -> District -> Mandal -> Village down to user's region)
  const notifications = [];
  allAnnouncements
    .filter((item) => isRegionalBroadcastVisible(employee, item))
    .forEach((item) => {
      notifications.push({
        id: `n_ann_${item.recordId || item.notificationId}`,
        type: item.isImportant ? 'important_announcement' : 'announcement',
        scopeTag: getScopeTag(item),
        title: item.title,
        description: `${item.category || 'Announcement'} • ${
          [item.villageName || item.villageId, item.mandalName || item.mandalId, item.districtName || item.districtId]
            .filter(Boolean)
            .join(', ') || 'Andhra Pradesh Statewide'
        }`,
        timestamp: item.publishedAt || item.updatedAt || item.createdAt,
        targetTab: 'announcements',
      });
    });

  allNewsEvents
    .filter((item) => isRegionalBroadcastVisible(employee, item))
    .forEach((item) => {
      notifications.push({
        id: `n_nve_${item.recordId}`,
        type: 'news_event',
        scopeTag: getScopeTag(item),
        title: item.title,
        description: `${item.recordType === 'event' ? 'Event' : 'News'} • ${
          [item.villageName || item.villageId, item.mandalName || item.mandalId, item.districtName || item.districtId]
            .filter(Boolean)
            .join(', ') || 'Andhra Pradesh Statewide'
        }`,
        timestamp: item.publishedAt || item.updatedAt || item.createdAt,
        targetTab: item.recordType === 'event' ? 'events' : 'news',
      });
    });

  // Also include urgent returned/pending notifications in caller's own scope
  pendingTasks.slice(0, 5).forEach((task) => {
    if (['submitted', 'returned', 'rejected'].includes(task.status)) {
      notifications.push({
        id: `n_task_${task.id}`,
        type: task.status === 'submitted' ? 'pending_verification' : 'correction_needed',
        scopeTag: 'Action Required',
        title: `${task.status === 'submitted' ? 'Verify Submission' : 'Correction Needed'}: ${task.title}`,
        description: task.description,
        timestamp: task.timestamp,
        targetTab: 'verification',
      });
    }
  });

  notifications.sort((a, b) => Date.parse(b.timestamp || 0) - Date.parse(a.timestamp || 0));

  return {
    geography: geoCounts,
    employees: empStats,
    workflow: workflowCounts,
    breakdown: {
      announcements: summarizeStatusBuckets(scopedAnnouncements),
      newsEvents: summarizeStatusBuckets(scopedNewsEvents),
      driveFiles: summarizeStatusBuckets(scopedFiles),
    },
    pendingTasks: pendingTasks.slice(0, 20),
    notifications: notifications.slice(0, 20),
  };
}

function normalizeGeoMatch(val) {
  return String(val || '')
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, ' ');
}

function isComplaintInScope(employee, { districtName, mandalName, panchayatName }) {
  const roleDef = employee?.roleDef;
  if (!roleDef) return false;
  if (roleDef.scopeLevel === 'state') return true;
  if (roleDef.scopeLevel === 'district') {
    return normalizeGeoMatch(employee.districtId) === normalizeGeoMatch(districtName);
  }
  if (roleDef.scopeLevel === 'mandal') {
    return (
      normalizeGeoMatch(employee.districtId) === normalizeGeoMatch(districtName) &&
      normalizeGeoMatch(employee.mandalId) === normalizeGeoMatch(mandalName)
    );
  }
  const empVillage = employee.villageId || employee.panchayatId;
  return (
    normalizeGeoMatch(employee.districtId) === normalizeGeoMatch(districtName) &&
    normalizeGeoMatch(employee.mandalId) === normalizeGeoMatch(mandalName) &&
    normalizeGeoMatch(empVillage) === normalizeGeoMatch(panchayatName)
  );
}

export async function getUnifiedVerificationQueue(employee, { statusFilter = 'All', kindFilter = 'All' } = {}) {
  const { db, configured, error } = getFirebaseAdmin();
  if (!configured || !db) throw new Error(`Firebase Admin SDK unavailable: ${error}`);

  const roleKey = employee?.role;
  const [certSnap, grievanceSnap] = await Promise.all([
    db.ref('certificateManagement/applications').get().catch(() => null),
    db.ref('grievance-details').get().catch(() => null),
  ]);

  const queue = [];

  // 1. Pending Approvals of Certificates (strict role & Panchayat scope)
  if (certSnap?.exists() && ['verifier', 'secretary', 'super_admin'].includes(roleKey)) {
    const empVillage = employee?.villageId || employee?.panchayatId;
    Object.values(certSnap.val()).forEach((app) => {
      if (!app) return;
      const p = app.panchayatDetails || {};
      if (roleKey !== 'super_admin') {
        if (
          normalizeGeoMatch(p.districtId) !== normalizeGeoMatch(employee.districtId) ||
          normalizeGeoMatch(p.mandalId) !== normalizeGeoMatch(employee.mandalId) ||
          normalizeGeoMatch(p.panchayatId) !== normalizeGeoMatch(empVillage)
        ) {
          return;
        }
      }

      const st = String(app.applicationStatus || '').toLowerCase();
      // Only include PENDING certificate approvals relevant to the role
      const isPendingForRole =
        roleKey === 'verifier'
          ? ['pending_verifier', 'under_verification', 'additional_docs_required'].includes(st)
          : roleKey === 'secretary'
          ? ['verified_pending_secretary', 'approved'].includes(st)
          : ['pending_verifier', 'under_verification', 'additional_docs_required', 'verified_pending_secretary', 'approved'].includes(st);

      if (!isPendingForRole) return;

      queue.push({
        queueId: `cert:${app.applicationId}`,
        id: app.applicationId,
        referenceNumber: app.referenceNumber,
        sourceType: 'certificate',
        moduleType: 'Pending Certificate Approval',
        title: `${app.referenceNumber} — ${app.certificateType?.name || 'Certificate Application'}`,
        description: `Applicant: ${app.applicantDetails?.fullName || 'Citizen'} (${app.applicantDetails?.mobileNumber || '—'})`,
        category: app.certificateType?.category || 'Certificates',
        department: 'Gram Panchayat',
        locationLabel: [p.panchayatName, p.mandalName, p.districtName].filter(Boolean).join(' > ') || 'Andhra Pradesh',
        status: st,
        uploadedByName: app.applicantDetails?.fullName || 'Citizen',
        uploadedByEmployeeId: null,
        verifierRemarks: app.verificationDetails?.remarks || null,
        createdAt: app.timestamps?.createdAt || null,
        updatedAt: app.timestamps?.updatedAt || app.timestamps?.createdAt || null,
      });
    });
  }

  // 2. Pending Complaints (`grievance-details/{District}/{Mandal}/{Panchayat}/{ComplaintId}`)
  if (grievanceSnap?.exists()) {
    const distMap = grievanceSnap.val() || {};
    Object.entries(distMap).forEach(([districtKey, mandalMap]) => {
      if (!mandalMap || typeof mandalMap !== 'object') return;
      Object.entries(mandalMap).forEach(([mandalKey, panchayatMap]) => {
        if (!panchayatMap || typeof panchayatMap !== 'object') return;
        Object.entries(panchayatMap).forEach(([panchayatKey, complaintsObj]) => {
          if (!complaintsObj || typeof complaintsObj !== 'object') return;
          Object.entries(complaintsObj).forEach(([complaintId, comp]) => {
            if (!comp || typeof comp !== 'object') return;
            const reg = comp.registryLog || {};
            const distName = reg.districtEnglish || districtKey;
            const mndName = reg.mandalEnglish || mandalKey;
            const pName = reg.panchayatEnglish || panchayatKey;

            if (!isComplaintInScope(employee, { districtName: distName, mandalName: mndName, panchayatName: pName })) {
              return;
            }

            const wf = comp.workflowApprovals || {};
            const vStatus = String(wf.verifier || 'pending').toLowerCase();
            const sStatus = String(wf.secretary || 'pending').toLowerCase();
            if (['approved', 'resolved', 'rejected'].includes(sStatus)) {
              return; // Completed complaint, not pending
            }
            if (roleKey === 'verifier' && vStatus !== 'pending') {
              return;
            }
            if (roleKey === 'secretary' && sStatus !== 'pending') {
              return;
            }

            queue.push({
              queueId: `complaint:${districtKey}/${mandalKey}/${panchayatKey}/${complaintId}`,
              id: comp.applicationNumber || complaintId,
              sourceType: 'complaint',
              moduleType: 'Pending Complaint',
              districtKey,
              mandalKey,
              panchayatKey,
              complaintId,
              title: `${comp.applicationNumber || complaintId} — ${comp.complaintMeta?.type || 'Citizen Complaint'}`,
              description: comp.complaintMeta?.description || 'Citizen grievance submission',
              category: comp.complaintMeta?.type || 'Grievance',
              department: 'Public Grievances',
              locationLabel: [pName, mndName, distName].filter(Boolean).join(' > '),
              status: vStatus === 'verified' ? 'verified_pending_secretary' : 'pending_verifier',
              verifierState: vStatus,
              secretaryState: sStatus,
              uploadedByName: comp.applicantDetails?.name || 'Citizen',
              mobileNumber: comp.applicantDetails?.contactNumber || null,
              incidentDate: comp.complaintMeta?.incidentDate || null,
              remarks: wf.verifierRemarks || wf.secretaryRemarks || null,
              createdAt: reg.createdTime || null,
              updatedAt: wf.verifiedAt || reg.createdTime || null,
            });
          });
        });
      });
    });
  }

  return queue
    .filter((item) => {
      if (kindFilter !== 'All' && item.sourceType !== kindFilter) return false;
      if (statusFilter === 'All') return true;
      return item.status === statusFilter;
    })
    .sort((a, b) => Date.parse(b.updatedAt || b.createdAt || 0) - Date.parse(a.updatedAt || a.createdAt || 0));
}

export async function transitionComplaintWorkflow(
  employee,
  { districtKey, mandalKey, panchayatKey, complaintId, action, remarks = '' }
) {
  const { db, configured, error } = getFirebaseAdmin();
  if (!configured || !db) throw new Error(`Firebase Admin SDK unavailable: ${error}`);

  if (!districtKey || !mandalKey || !panchayatKey || !complaintId) {
    const err = new Error('Complete complaint reference path is required.');
    err.statusCode = 400;
    throw err;
  }

  const refPath = `grievance-details/${districtKey}/${mandalKey}/${panchayatKey}/${complaintId}`;
  const snap = await db.ref(refPath).get();
  if (!snap.exists()) {
    const err = new Error('Complaint record not found.');
    err.statusCode = 404;
    throw err;
  }

  const comp = snap.val();
  const reg = comp.registryLog || {};
  const inScope = isComplaintInScope(employee, {
    districtName: reg.districtEnglish || districtKey,
    mandalName: reg.mandalEnglish || mandalKey,
    panchayatName: reg.panchayatEnglish || panchayatKey,
  });
  if (!inScope) {
    const err = new Error('Complaint is outside your assigned Panchayat / jurisdictional scope.');
    err.statusCode = 403;
    throw err;
  }

  const roleKey = employee?.role;
  const cleanRemarks = String(remarks || '').trim();
  const nowIso = new Date().toISOString();
  const updates = {};

  if (action === 'verify') {
    if (!['verifier', 'secretary', 'mandal_manager', 'district_manager', 'super_admin'].includes(roleKey)) {
      const err = new Error('You do not have permission to verify complaints.');
      err.statusCode = 403;
      throw err;
    }
    updates['workflowApprovals/verifier'] = 'verified';
    updates['workflowApprovals/verifierEmployeeId'] = employee.employeeId || null;
    updates['workflowApprovals/verifierName'] = employee.displayName || employee.email;
    updates['workflowApprovals/verifierRemarks'] = cleanRemarks || 'Verified complaint details.';
    updates['workflowApprovals/verifiedAt'] = nowIso;
  } else if (['resolve', 'approve', 'reject'].includes(action)) {
    if (!['secretary', 'mandal_manager', 'district_manager', 'super_admin'].includes(roleKey)) {
      const err = new Error('Only Panchayat Secretary or supervisory authority can resolve/reject complaints.');
      err.statusCode = 403;
      throw err;
    }
    if (action === 'reject' && !cleanRemarks) {
      const err = new Error('Mandatory reason is required when rejecting a complaint.');
      err.statusCode = 400;
      throw err;
    }
    updates['workflowApprovals/secretary'] = action === 'reject' ? 'rejected' : 'resolved';
    updates['workflowApprovals/secretaryEmployeeId'] = employee.employeeId || null;
    updates['workflowApprovals/secretaryName'] = employee.displayName || employee.email;
    updates['workflowApprovals/secretaryRemarks'] =
      cleanRemarks || (action === 'reject' ? 'Rejected' : 'Resolved & closed.');
    updates['workflowApprovals/decidedAt'] = nowIso;
  } else {
    const err = new Error(`Unsupported complaint action "${action}".`);
    err.statusCode = 400;
    throw err;
  }

  await db.ref(refPath).update(updates);
  return { complaintId, action, updatedAt: nowIso };
}

export async function listCentralModuleRecords(moduleKey, employee, { search = '' } = {}) {
  const cfg = CENTRAL_MODULE_META[moduleKey];
  if (!cfg) {
    const err = new Error(`Unsupported module "${moduleKey}".`);
    err.statusCode = 400;
    throw err;
  }

  const { db, configured, error } = getFirebaseAdmin();
  if (!configured || !db) throw new Error(`Firebase Admin SDK unavailable: ${error}`);

  const snap = await db.ref(cfg.rtdbPath).get();
  if (!snap.exists()) return [];

  const q = String(search || '').trim().toLowerCase();
  return Object.entries(snap.val())
    .map(([key, item]) => ({
      recordId: item?.recordId || item?.serviceId || item?.schemeId || item?.panchayatId || key,
      ...item,
    }))
    .filter((item) => {
      if (!isItemInScope(employee, item)) return false;
      if (q) {
        const hay = `${item.title || item.name || item.serviceName || item.schemeName || ''} ${
          item.description || ''
        } ${item.department || ''} ${item.villageId || item.panchayatId || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => Date.parse(b.updatedAt || b.createdAt || 0) - Date.parse(a.updatedAt || a.createdAt || 0));
}

export async function saveCentralModuleRecord(moduleKey, body, employee) {
  const cfg = CENTRAL_MODULE_META[moduleKey];
  if (!cfg) {
    const err = new Error(`Unsupported module "${moduleKey}".`);
    err.statusCode = 400;
    throw err;
  }

  const { db, configured, error } = getFirebaseAdmin();
  if (!configured || !db) throw new Error(`Firebase Admin SDK unavailable: ${error}`);

  const scopeLevel = String(body.scopeLevel || 'village').toLowerCase();
  const department = String(body.department || cfg.defaultDepartment).trim();
  const authCheck = authorizeEmployeeTarget(employee, {
    scopeLevel,
    districtId: body.districtId,
    mandalId: body.mandalId,
    villageId: body.villageId || body.panchayatId,
    department,
  });
  if (!authCheck.allowed || !authCheck.roleDef.canUpload) {
    const err = new Error(authCheck.reason || 'You do not have create/edit permissions for this module.');
    err.statusCode = 403;
    throw err;
  }

  const loc = await resolveFirebaseLocationHierarchy({
    scopeLevel,
    districtId: body.districtId,
    mandalId: body.mandalId,
    villageId: body.villageId || body.panchayatId,
  });

  const title = String(body.title || body.name || body.serviceName || body.schemeName || '').trim();
  const description = String(body.description || '').trim();
  if (title.length < 2 || description.length < 5) {
    const err = new Error('Title/Name and description are required.');
    err.statusCode = 400;
    throw err;
  }

  const recordId = cfg.isSingletonByPanchayat
    ? loc.panchayatId
    : String(body.recordId || '').trim() || `${moduleKey.slice(0, 4)}_${Date.now()}_${crypto.randomUUID().slice(0, 6)}`;

  const existingSnap = await db.ref(`${cfg.rtdbPath}/${recordId}`).get();
  const existing = existingSnap.exists() ? existingSnap.val() : {};
  const now = new Date().toISOString();
  const publishDirectly = body.publishDirectly !== false && body.publishDirectly !== 'false';
  const nextStatus = publishDirectly ? 'published' : 'draft';

  const record = {
    ...existing,
    recordId,
    moduleKey,
    title,
    name: title,
    serviceName: moduleKey === 'citizen_services' ? title : existing.serviceName,
    schemeName: moduleKey === 'government_schemes' ? title : existing.schemeName,
    description,
    category: String(body.category || cfg.label).trim(),
    department,
    responsibleDepartment: department,
    eligibility: String(body.eligibility || existing.eligibility || '').trim() || undefined,
    benefits: String(body.benefits || existing.benefits || '').trim() || undefined,
    requiredDocuments: String(body.requiredDocuments || existing.requiredDocuments || '').trim() || undefined,
    applicationProcess: String(body.applicationProcess || existing.applicationProcess || '').trim() || undefined,
    officialUrl: String(body.officialUrl || existing.officialUrl || '').trim() || undefined,
    officeAddress: String(body.officeAddress || existing.officeAddress || '').trim() || undefined,
    officePhone: String(body.officePhone || existing.officePhone || '').trim() || undefined,
    officeEmail: String(body.officeEmail || existing.officeEmail || '').trim() || undefined,
    scopeLevel: loc.scopeLevel,
    districtId: loc.districtId || null,
    districtName: loc.districtName || null,
    mandalId: loc.mandalId || null,
    mandalName: loc.mandalName || null,
    villageId: loc.villageId || null,
    villageName: loc.villageName || null,
    panchayatId: loc.panchayatId || null,
    status: nextStatus,
    publicationStatus: nextStatus,
    visibility: publishDirectly ? 'public' : 'private',
    uploadedBy: existing.uploadedBy || employee.uid,
    uploadedByEmployeeId: existing.uploadedByEmployeeId || employee.employeeId || null,
    uploadedByName: existing.uploadedByName || employee.displayName || employee.email,
    updatedBy: employee.uid,
    updatedByEmployeeId: employee.employeeId || null,
    updatedByName: employee.displayName || employee.email,
    publishedAt: publishDirectly ? existing.publishedAt || now : existing.publishedAt || null,
    createdAt: existing.createdAt || now,
    updatedAt: now,
  };

  // Strip undefined properties for Firebase RTDB compatibility
  const cleanRecord = JSON.parse(JSON.stringify(record));
  await db.ref(`${cfg.rtdbPath}/${recordId}`).set(cleanRecord);

  await appendAuditLog(db, {
    action: existingSnap.exists() ? `${moduleKey}_update` : `${moduleKey}_create`,
    fileId: recordId,
    relatedRecordId: recordId,
    employee,
    locationInfo: loc,
    details: `${existingSnap.exists() ? 'Updated' : 'Created'} ${cfg.label} record "${title}" (${nextStatus}).`,
  });

  return cleanRecord;
}

export async function deleteCentralModuleRecord(moduleKey, recordId, employee) {
  const cfg = CENTRAL_MODULE_META[moduleKey];
  if (!cfg) {
    const err = new Error(`Unsupported module "${moduleKey}".`);
    err.statusCode = 400;
    throw err;
  }

  const { db, configured, error } = getFirebaseAdmin();
  if (!configured || !db) throw new Error(`Firebase Admin SDK unavailable: ${error}`);

  const snap = await db.ref(`${cfg.rtdbPath}/${recordId}`).get();
  if (!snap.exists()) {
    const err = new Error('Record not found.');
    err.statusCode = 404;
    throw err;
  }

  const existing = snap.val();
  const check = authorizeEmployeeTarget(employee, {
    scopeLevel: existing.scopeLevel || 'village',
    districtId: existing.districtId || null,
    mandalId: existing.mandalId || null,
    villageId: existing.villageId || existing.panchayatId || null,
    department: existing.department || null,
  });
  if (!check.allowed || !check.roleDef.canDeleteAny) {
    const err = new Error(check.reason || 'Delete not authorized.');
    err.statusCode = 403;
    throw err;
  }

  await db.ref(`${cfg.rtdbPath}/${recordId}`).remove();
  await appendAuditLog(db, {
    action: `${moduleKey}_delete`,
    fileId: recordId,
    relatedRecordId: recordId,
    employee,
    locationInfo: existing,
    details: `Deleted ${cfg.label} record "${existing.title || recordId}".`,
  });

  return { deleted: true, recordId };
}

export async function generateScopedReport(employee, { reportType = 'panchayat' } = {}) {
  const roleDef = getRoleDefinition(employee?.role);
  if (!roleDef?.canExportReports) {
    const err = new Error('Role is not authorized to export reports.');
    err.statusCode = 403;
    throw err;
  }

  if (reportType === 'employees' && !roleDef.canManageEmployees) {
    const err = new Error('Employee Directory report is restricted to authorized managers.');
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

  const { db } = getFirebaseAdmin();

  if (reportType === 'employees') {
    const emps = await listScopedEmployees(employee);
    return {
      reportType,
      title: 'Authorized Employees Report',
      columns: ['9-Digit ID', 'Full Name', 'Email', 'Mobile', 'Role', 'Department', 'Office / Village', 'Status'],
      rows: emps.map((e) => [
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
      ]),
    };
  }

  const queue = await getUnifiedVerificationQueue(employee, {
    statusFilter: reportType === 'pending_verification' ? 'pending' : reportType === 'published_content' ? 'published' : 'All',
  });

  if (reportType === 'pending_verification' || reportType === 'published_content') {
    return {
      reportType,
      title: reportType === 'pending_verification' ? 'Pending Verification & Submission Report' : 'Published Portal Content Report',
      columns: ['ID', 'Type', 'Title', 'Category', 'Department', 'Location', 'Posted By', '9-Digit ID', 'Status'],
      rows: queue.map((q) => [
        q.id,
        q.moduleType,
        q.title,
        q.category,
        q.department,
        q.locationLabel,
        q.uploadedByName,
        q.uploadedByEmployeeId || '—',
        q.status,
      ]),
    };
  }

  // Group counts for district, mandal, panchayat, or department
  const groups = new Map();
  queue.forEach((item) => {
    const key =
      reportType === 'department'
        ? item.department || 'General'
        : reportType === 'district'
        ? item.locationLabel.split(' > ').slice(-1)[0] || 'Andhra Pradesh'
        : reportType === 'mandal'
        ? item.locationLabel.split(' > ').slice(-2).join(' > ') || 'Andhra Pradesh'
        : item.locationLabel || 'Andhra Pradesh';

    if (!groups.has(key)) {
      groups.set(key, { key, total: 0, published: 0, pending: 0, rejected: 0 });
    }
    const g = groups.get(key);
    g.total += 1;
    if (item.status === 'published') g.published += 1;
    else if (['rejected', 'returned'].includes(item.status)) g.rejected += 1;
    else g.pending += 1;
  });

  return {
    reportType,
    title: `${reportType.charAt(0).toUpperCase() + reportType.slice(1)} Activity Report`,
    columns: ['Scope / Group', 'Total Records', 'Published', 'Pending / Draft', 'Returned / Rejected'],
    rows: Array.from(groups.values()).map((g) => [g.key, g.total, g.published, g.pending, g.rejected]),
  };
}
