import crypto from 'node:crypto';
import { getFirebaseAdmin } from '../config/firebaseAdmin.js';
import { serverConfig } from '../config/env.js';
import { authorizeEmployeeTarget, getRoleDefinition } from '../config/roles.js';
import { resolveFirebaseLocationHierarchy } from './rtdbLocationResolver.js';
import { validateUploadedFile } from './validationService.js';
import {
  deleteFileFromDrive,
  ensureModuleMediaFolder,
  uploadFileToDrive,
} from './googleDriveService.js';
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
  const [certSnap, grievanceSnap, adSnap] = await Promise.all([
    db.ref('certificateManagement/applications').get().catch(() => null),
    db.ref('grievance-details').get().catch(() => null),
    db.ref('advertisementPermissions/applications').get().catch(() => null),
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

  // 3. Pending Advertisement Display Permission Applications (Verifier Fee Check -> Secretary Permission)
  if (adSnap?.exists() && ['verifier', 'secretary', 'super_admin'].includes(roleKey)) {
    const empVillage = employee?.villageId || employee?.panchayatId;
    Object.values(adSnap.val()).forEach((ad) => {
      if (!ad) return;
      const p = ad.panchayatDetails || {};
      if (roleKey !== 'super_admin') {
        if (
          normalizeGeoMatch(p.districtId) !== normalizeGeoMatch(employee.districtId) ||
          normalizeGeoMatch(p.mandalId) !== normalizeGeoMatch(employee.mandalId) ||
          normalizeGeoMatch(p.panchayatId) !== normalizeGeoMatch(empVillage)
        ) {
          return;
        }
      }

      const st = String(ad.applicationStatus || '').toLowerCase();
      const isPendingForRole =
        roleKey === 'verifier'
          ? st === 'pending_verifier'
          : roleKey === 'secretary'
          ? st === 'verified_pending_secretary'
          : ['pending_verifier', 'verified_pending_secretary'].includes(st);

      if (!isPendingForRole) return;

      queue.push({
        queueId: `ad:${ad.applicationId}`,
        id: ad.applicationId,
        referenceNumber: ad.referenceNumber,
        sourceType: 'advertisement',
        moduleType: 'Advertisement Display Permission',
        title: `${ad.referenceNumber} — Banner Permission (${ad.bannerDetails?.proposedLocation || 'Main Center'})`,
        description: `${ad.applicantDetails?.applicantName || 'Applicant'} (${ad.applicantDetails?.mobileNumber || '-'}) • ${ad.bannerDetails?.widthFt || 0}x${ad.bannerDetails?.heightFt || 0} ft (${ad.bannerDetails?.totalAreaSqFt || 0} Sq.Ft)`,
        category: ad.bannerDetails?.adType || 'Advertisement',
        department: 'Gram Panchayat',
        locationLabel: [p.panchayatName, p.mandalName, p.districtName].filter(Boolean).join(' > ') || 'Andhra Pradesh',
        status: st,
        uploadedByName: ad.applicantDetails?.applicantName || 'Applicant',
        mobileNumber: ad.applicantDetails?.mobileNumber || null,
        verifierRemarks: ad.verificationDetails?.remarks || null,
        createdAt: ad.timestamps?.createdAt || null,
        updatedAt: ad.timestamps?.updatedAt || ad.timestamps?.createdAt || null,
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

  if (moduleKey === 'education' && Array.isArray(existing.photos)) {
    for (const p of existing.photos) {
      if (p?.driveFileId) {
        await deleteFileFromDrive(p.driveFileId).catch(() => null);
      }
    }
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

function normalizePhotoArray(rawPhotos, fallbackPhotoUrl, fallbackCaption = '') {
  const list = [];
  const seen = new Set();
  const push = (item, idx) => {
    if (!item) return;
    const url = typeof item === 'string' ? item : item.imageUrl || item.photoUrl || '';
    if (!url || seen.has(url)) return;
    seen.add(url);
    list.push({
      photoId: (typeof item === 'object' && item.photoId) || `ph_${idx + 1}`,
      imageUrl: url,
      driveFileId: (typeof item === 'object' && item.driveFileId) || null,
      caption: (typeof item === 'object' && item.caption) || fallbackCaption || '',
    });
  };
  if (Array.isArray(rawPhotos)) {
    rawPhotos.forEach((p, idx) => push(p, idx));
  } else if (rawPhotos && typeof rawPhotos === 'object') {
    Object.values(rawPhotos).forEach((p, idx) => push(p, idx));
  }
  if (fallbackPhotoUrl) {
    push({ imageUrl: fallbackPhotoUrl, caption: fallbackCaption }, list.length);
  }
  return list;
}

/**
 * Creates or updates a School / Library / Education Facility with multi-photo Google Drive uploads.
 * Stores metadata cleanly in `vms/modules/education/{recordId}` with zero `driveFiles` RTDB entries.
 */
export async function saveEducationFacilityRecord({ body = {}, files = [], employee }) {
  const { db, configured, error } = getFirebaseAdmin();
  if (!configured || !db) throw new Error(`Firebase Admin SDK unavailable: ${error}`);

  const scopeLevel = String(body.scopeLevel || 'village').toLowerCase();
  const authCheck = authorizeEmployeeTarget(employee, {
    scopeLevel,
    districtId: body.districtId,
    mandalId: body.mandalId,
    villageId: body.villageId || body.panchayatId,
    department: 'Education',
  });
  if (!authCheck.allowed || !authCheck.roleDef.canUpload) {
    const err = new Error(authCheck.reason || 'You do not have permission to manage Education records.');
    err.statusCode = 403;
    throw err;
  }

  const loc = await resolveFirebaseLocationHierarchy({
    scopeLevel,
    districtId: body.districtId,
    mandalId: body.mandalId,
    villageId: body.villageId || body.panchayatId,
  });

  const title = String(body.title || body.name || '').trim();
  const description = String(body.description || '').trim();
  const facilityType = String(body.facilityType || 'School').trim();
  if (title.length < 2 || description.length < 5) {
    const err = new Error('Institution/Facility Name and Description are required.');
    err.statusCode = 400;
    throw err;
  }

  const recordId =
    String(body.recordId || '').trim() ||
    `edu_${Date.now()}_${crypto.randomUUID().slice(0, 6)}`;
  const existingSnap = await db.ref(`vms/modules/education/${recordId}`).get();
  const existing = existingSnap.exists() ? existingSnap.val() : {};

  // Parse retained existing photos
  let retainedPhotos = [];
  if (body.existingPhotosJson) {
    try {
      const parsed = JSON.parse(body.existingPhotosJson);
      if (Array.isArray(parsed)) retainedPhotos = parsed.filter((p) => p && p.imageUrl);
    } catch {
      retainedPhotos = Array.isArray(existing.photos) ? existing.photos : [];
    }
  } else if (existingSnap.exists() && Array.isArray(existing.photos)) {
    retainedPhotos = existing.photos;
  }

  // Delete Drive files explicitly removed during edit
  if (Array.isArray(existing.photos)) {
    const keptUrls = new Set(retainedPhotos.map((p) => p.imageUrl));
    for (const oldPhoto of existing.photos) {
      const isSharedSeededPhoto = String(oldPhoto?.photoId || '').startsWith('real_');
      if (oldPhoto?.driveFileId && !isSharedSeededPhoto && !keptUrls.has(oldPhoto.imageUrl)) {
        await deleteFileFromDrive(oldPhoto.driveFileId).catch(() => null);
      }
    }
  }

  // Optional pasted URLs (newline/comma separated)
  const extraUrls = String(body.photoUrls || '')
    .split(/[\r\n,]+/)
    .map((u) => u.trim())
    .filter((u) => /^https?:\/\//i.test(u))
    .map((u, i) => ({
      photoId: `url_${Date.now()}_${i}`,
      imageUrl: u,
      driveFileId: null,
      caption: '',
    }));

  // Upload any newly attached image files directly to Google Drive (`appProperties: { visibility: 'public', module: 'education' }`)
  const uploadedPhotos = [];
  if (Array.isArray(files) && files.length > 0) {
    const folderInfo = await ensureModuleMediaFolder(loc, 'Education', 'Images');
    const prefix = serverConfig.publicApiBaseUrl || '';
    for (const file of files) {
      const validation = validateUploadedFile(file, 'Images');
      if (!validation.valid) {
        const err = new Error(validation.error);
        err.statusCode = 400;
        throw err;
      }
      const safeName = `edu_${recordId}_${Date.now()}_${validation.cleanFileName}`;
      const driveRes = await uploadFileToDrive({
        drive: folderInfo.drive,
        folderId: folderInfo.targetFolderId,
        fileName: safeName,
        mimeType: validation.mimeType,
        buffer: file.buffer,
        description: `VMS-AP Education Facility photo for ${title}`,
        appProperties: {
          visibility: 'public',
          module: 'education',
          scopeLevel: loc.scopeLevel,
        },
      });
      uploadedPhotos.push({
        photoId: `edup_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
        imageUrl: `${prefix}/api/drive/public/media/${encodeURIComponent(driveRes.id)}`,
        driveFileId: driveRes.id,
        caption: '',
      });
    }
  }

  const photos = normalizePhotoArray([...retainedPhotos, ...uploadedPhotos, ...extraUrls]);
  const amenitiesList = Array.isArray(body.amenities)
    ? body.amenities
    : String(body.amenities || '')
        .split(/[\r\n,]+/)
        .map((a) => a.trim())
        .filter(Boolean);

  const now = new Date().toISOString();
  const publishDirectly = body.publishDirectly !== false && body.publishDirectly !== 'false';
  const nextStatus = publishDirectly ? 'published' : 'draft';

  const record = {
    ...existing,
    recordId,
    moduleKey: 'education',
    facilityType,
    category: facilityType,
    title,
    name: title,
    description,
    schoolCode: String(body.schoolCode || '').trim() || undefined,
    establishedYear: String(body.establishedYear || '').trim() || undefined,
    managementType: String(body.managementType || '').trim() || undefined,
    medium: String(body.medium || '').trim() || undefined,
    classesOffered: String(body.classesOffered || '').trim() || undefined,
    studentStrength: String(body.studentStrength || '').trim() || undefined,
    headName: String(body.headName || '').trim() || undefined,
    timings: String(body.timings || '').trim() || undefined,
    isWithinVillage:
      body.isWithinVillage === undefined
        ? existing.isWithinVillage
        : body.isWithinVillage === true || body.isWithinVillage === 'true',
    distanceKm:
      body.isWithinVillage === true || body.isWithinVillage === 'true'
        ? undefined
        : String(body.distanceKm || '').trim() || undefined,
    stationCode: String(body.stationCode || '').trim() || undefined,
    ifscCode: String(body.ifscCode || '').trim() || undefined,
    micrCode: String(body.micrCode || '').trim() || undefined,
    routeInfo: String(body.routeInfo || '').trim() || undefined,
    amenities: amenitiesList,
    officeAddress: String(body.officeAddress || '').trim() || undefined,
    officePhone: String(body.officePhone || '').trim() || undefined,
    officeEmail: String(body.officeEmail || '').trim() || undefined,
    officialUrl: String(body.officialUrl || '').trim() || undefined,
    photos,
    photoUrl: photos[0]?.imageUrl || undefined,
    department: 'Education',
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
    uploadedByEmployeeId: existing.uploadedByEmployeeId || employee.employeeId || null,
    updatedByEmployeeId: employee.employeeId || null,
    updatedByName: employee.displayName || employee.email,
    publishedAt: publishDirectly ? existing.publishedAt || now : existing.publishedAt || null,
    createdAt: existing.createdAt || now,
    updatedAt: now,
  };

  const cleanRecord = JSON.parse(JSON.stringify(record));
  await db.ref(`vms/modules/education/${recordId}`).set(cleanRecord);
  return cleanRecord;
}

/**
 * Public Sanitized Schools & Education Directory API
 * Returns Schools, Libraries, Anganwadis, and Other Education Facilities with photos array (for single photo or carousel).
 */
export async function getPublicEducationDirectory({ districtId = '', mandalId = '', panchayatId = '' } = {}) {
  const { db, configured, error } = getFirebaseAdmin();
  if (!configured || !db) throw new Error(`Firebase Admin SDK unavailable: ${error}`);

  const normToken = (v) => String(v || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const slugLegacy = (v) =>
    String(v || '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');

  const distTok = normToken(districtId);
  const mndTok = normToken(mandalId);
  const vilTok = normToken(panchayatId);

  const [eduSnap, facSnap, legSnap] = await Promise.all([
    db.ref('vms/modules/education').get().catch(() => null),
    panchayatId ? db.ref(`vms/panchayatFacilities/${panchayatId}`).get().catch(() => null) : null,
    districtId && mandalId && panchayatId
      ? db
          .ref(
            `facilities/schools-and-libraries/${slugLegacy(districtId)}/${slugLegacy(
              mandalId
            )}/${slugLegacy(panchayatId)}`
          )
          .get()
          .catch(() => null)
      : null,
  ]);

  const items = [];
  const seenIds = new Set();

  if (eduSnap?.exists()) {
    Object.entries(eduSnap.val() || {}).forEach(([k, item]) => {
      if (!item || typeof item !== 'object') return;
      const st = String(item.publicationStatus || item.status || '').toLowerCase();
      if (st !== 'published') return;
      if (String(item.visibility || 'public').toLowerCase() !== 'public') return;

      if (vilTok) {
        const sc = String(item.scopeLevel || (item.villageId || item.panchayatId ? 'village' : 'state')).toLowerCase();
        const matchesVillage =
          normToken(item.panchayatId) === vilTok || normToken(item.villageId) === vilTok;
        const matchesMandal = sc === 'mandal' && normToken(item.mandalId) === mndTok;
        const matchesDist = sc === 'district' && normToken(item.districtId) === distTok;
        const matchesState = sc === 'state' || sc === 'higher_admin';
        if (!matchesVillage && !matchesMandal && !matchesDist && !matchesState) return;
      }

      const id = item.recordId || k;
      if (seenIds.has(id)) return;
      seenIds.add(id);

      const photos = normalizePhotoArray(item.photos, item.photoUrl || item.imageUrl, item.title);
      items.push({
        recordId: id,
        title: item.title || item.name || 'Education Facility',
        facilityType: item.facilityType || item.category || 'School',
        description: item.description || '',
        schoolCode: item.schoolCode || '',
        establishedYear: item.establishedYear || '',
        managementType: item.managementType || '',
        medium: item.medium || '',
        classesOffered: item.classesOffered || '',
        studentStrength: item.studentStrength || '',
        headName: item.headName || '',
        timings: item.timings || '',
        amenities: Array.isArray(item.amenities) ? item.amenities : [],
        officeAddress: item.officeAddress || '',
        officePhone: item.officePhone || '',
        officeEmail: item.officeEmail || '',
        officialUrl: item.officialUrl || '',
        photos,
        updatedAt: item.updatedAt || item.publishedAt || item.createdAt || '',
      });
    });
  }

  // Bridge published Education / School / Library facilities stored under `vms/panchayatFacilities`
  if (facSnap?.exists()) {
    Object.entries(facSnap.val() || {}).forEach(([k, f]) => {
      if (!f || String(f.visibility || '').toLowerCase() !== 'public') return;
      const cat = String(f.category || '').toLowerCase();
      if (!/(education|school|library|anganwadi|college)/.test(cat)) return;
      const id = f.facilityId || k;
      if (seenIds.has(id)) return;
      seenIds.add(id);

      const photos = normalizePhotoArray(f.photos, f.photoUrl || f.imageUrl, f.name);
      items.push({
        recordId: id,
        title: f.name || f.title || 'Education Facility',
        facilityType: /library/i.test(cat)
          ? 'Library'
          : /school|education/i.test(cat)
          ? 'School'
          : 'Other Education Facility',
        description: f.description || '',
        schoolCode: '',
        establishedYear: '',
        managementType: '',
        medium: '',
        classesOffered: '',
        studentStrength: '',
        headName: '',
        timings: '',
        amenities: [],
        officeAddress: f.address || '',
        officePhone: f.phone || '',
        officeEmail: '',
        officialUrl: '',
        photos,
        updatedAt: f.updatedAt || '',
      });
    });
  }

  // Bridge legacy `facilities/schools-and-libraries` if present
  if (legSnap?.exists()) {
    Object.entries(legSnap.val() || {}).forEach(([k, l], idx) => {
      if (!l || typeof l !== 'object') return;
      const id = l.recordId || `leg_edu_${idx}`;
      if (seenIds.has(id)) return;
      seenIds.add(id);
      const photos = normalizePhotoArray(l.photos, l.photoUrl || l.imageUrl, l.title || l.name);
      items.push({
        recordId: id,
        title: l.title || l.name || 'Education Facility',
        facilityType: l.facilityType || (/library/i.test(l.title || '') ? 'Library' : 'School'),
        description: l.about || l.description || '',
        schoolCode: l.schoolId || '',
        establishedYear: l.established || '',
        managementType: '',
        medium: '',
        classesOffered: '',
        studentStrength: l.strength || l.count || '',
        headName: '',
        timings: '',
        amenities: Array.isArray(l.points) ? l.points : [],
        officeAddress: l.location || '',
        officePhone: l.contact || '',
        officeEmail: '',
        officialUrl: '',
        photos,
        updatedAt: '',
      });
    });
  }

  // Strip stale unreachable return - handled below
  return { items };
}

const ALL_FACILITY_CATEGORY_MAP = {
  education: { key: 'education', rtdbPath: 'vms/modules/education', driveFolder: 'Education', label: 'Schools & Education' },
  water_resources: { key: 'water_resources', rtdbPath: 'vms/modules/water_resources', driveFolder: 'WaterResources', label: 'Water Resources' },
  agriculture: { key: 'agriculture', rtdbPath: 'vms/modules/agriculture', driveFolder: 'Agriculture', label: 'Agriculture' },
  horticulture: { key: 'horticulture', rtdbPath: 'vms/modules/horticulture', driveFolder: 'Horticulture', label: 'Horticulture' },
  animal_husbandry: { key: 'animal_husbandry', rtdbPath: 'vms/modules/animal_husbandry', driveFolder: 'AnimalHusbandry', label: 'Animal Husbandry' },
  health: { key: 'health', rtdbPath: 'vms/modules/health', driveFolder: 'Health', label: 'Health & Sanitation' },
  infrastructure: { key: 'infrastructure', rtdbPath: 'vms/modules/infrastructure', driveFolder: 'Infrastructure', label: 'Infrastructure' },
  transportation: { key: 'transportation', rtdbPath: 'vms/modules/transportation', driveFolder: 'Transportation', label: 'Transportation & Connectivity' },
  banking: { key: 'banking', rtdbPath: 'vms/modules/banking', driveFolder: 'BankingATMs', label: 'Banks & ATMs' },
  other_facilities: { key: 'other_facilities', rtdbPath: 'vms/modules/other_facilities', driveFolder: 'OtherFacilities', label: 'Other Basic & Important Facilities' },
};

function assertFacilitiesRoleAuthorized(employee) {
  const roleDef = employee?.roleDef || getRoleDefinition(employee?.role);
  if (!roleDef || !Array.isArray(roleDef.allowedModules) || !roleDef.allowedModules.includes('facilities')) {
    const err = new Error(`Role "${roleDef?.label || employee?.role}" is not authorized to manage Facilities.`);
    err.statusCode = 403;
    throw err;
  }
  return roleDef;
}

/**
 * Employee Portal: Lists facility records in a category filtered strictly by employee location scope.
 */
export async function listEmployeeFacilities(employee, { categoryKey = 'education', search = '' } = {}) {
  assertFacilitiesRoleAuthorized(employee);
  const cfg = ALL_FACILITY_CATEGORY_MAP[categoryKey];
  if (!cfg) {
    const err = new Error(`Unsupported facility category "${categoryKey}".`);
    err.statusCode = 400;
    throw err;
  }

  const { db, configured, error } = getFirebaseAdmin();
  if (!configured || !db) throw new Error(`Firebase Admin SDK unavailable: ${error}`);

  const snap = await db.ref(cfg.rtdbPath).get();
  if (!snap.exists()) return [];

  const q = String(search || '').trim().toLowerCase();
  return Object.entries(snap.val() || {})
    .map(([k, item]) => ({
      recordId: item?.recordId || k,
      categoryKey: cfg.key,
      ...item,
    }))
    .filter((item) => {
      const check = authorizeEmployeeTarget(employee, {
        scopeLevel: item.scopeLevel || (item.villageId || item.panchayatId ? 'village' : 'state'),
        districtId: item.districtId || null,
        mandalId: item.mandalId || null,
        villageId: item.villageId || item.panchayatId || null,
      });
      if (!check.allowed) return false;
      if (!q) return true;
      const hay = `${item.title || item.name || ''} ${item.facilityType || ''} ${item.description || ''} ${item.officeAddress || ''}`.toLowerCase();
      return hay.includes(q);
    })
    .sort((a, b) => Date.parse(b.updatedAt || b.createdAt || 0) - Date.parse(a.updatedAt || a.createdAt || 0));
}

/**
 * Employee Portal: Creates or updates any Facility category record with optional single/multiple Google Drive photos.
 */
export async function saveEmployeeFacilityRecord({ body = {}, files = [], employee }) {
  assertFacilitiesRoleAuthorized(employee);
  const categoryKey = String(body.categoryKey || 'education').trim();
  const cfg = ALL_FACILITY_CATEGORY_MAP[categoryKey];
  if (!cfg) {
    const err = new Error(`Unsupported facility category "${categoryKey}".`);
    err.statusCode = 400;
    throw err;
  }

  const { db, configured, error } = getFirebaseAdmin();
  if (!configured || !db) throw new Error(`Firebase Admin SDK unavailable: ${error}`);

  const scopeLevel = String(body.scopeLevel || employee?.roleDef?.scopeLevel || 'village').toLowerCase();
  const authCheck = authorizeEmployeeTarget(employee, {
    scopeLevel,
    districtId: body.districtId || employee.districtId,
    mandalId: body.mandalId || employee.mandalId,
    villageId: body.villageId || body.panchayatId || employee.villageId || employee.panchayatId,
  });
  if (!authCheck.allowed || !authCheck.roleDef.canUpload) {
    const err = new Error(authCheck.reason || 'Permission denied.');
    err.statusCode = 403;
    throw err;
  }

  const loc = await resolveFirebaseLocationHierarchy({
    scopeLevel,
    districtId: body.districtId || employee.districtId,
    mandalId: body.mandalId || employee.mandalId,
    villageId: body.villageId || body.panchayatId || employee.villageId || employee.panchayatId,
  });

  const title = String(body.title || body.name || '').trim();
  const description = String(body.description || '').trim();
  const facilityType = String(body.facilityType || cfg.label).trim();
  if (title.length < 2 || description.length < 5) {
    const err = new Error('Facility Name / Title and Description are required.');
    err.statusCode = 400;
    throw err;
  }

  const recordId =
    String(body.recordId || '').trim() ||
    `${categoryKey.slice(0, 4)}_${Date.now()}_${crypto.randomUUID().slice(0, 6)}`;
  const existingSnap = await db.ref(`${cfg.rtdbPath}/${recordId}`).get();
  const existing = existingSnap.exists() ? existingSnap.val() : {};

  let retainedPhotos = [];
  if (body.existingPhotosJson) {
    try {
      const parsed = JSON.parse(body.existingPhotosJson);
      if (Array.isArray(parsed)) retainedPhotos = parsed.filter((p) => p && p.imageUrl);
    } catch {
      retainedPhotos = Array.isArray(existing.photos) ? existing.photos : [];
    }
  } else if (existingSnap.exists() && Array.isArray(existing.photos)) {
    retainedPhotos = existing.photos;
  }

  if (Array.isArray(existing.photos)) {
    const keptUrls = new Set(retainedPhotos.map((p) => p.imageUrl));
    for (const oldPhoto of existing.photos) {
      const isSharedSeededPhoto = String(oldPhoto?.photoId || '').startsWith('real_');
      if (oldPhoto?.driveFileId && !isSharedSeededPhoto && !keptUrls.has(oldPhoto.imageUrl)) {
        await deleteFileFromDrive(oldPhoto.driveFileId).catch(() => null);
      }
    }
  }

  const uploadedPhotos = [];
  if (Array.isArray(files) && files.length > 0) {
    const folderInfo = await ensureModuleMediaFolder(loc, `Facilities_${cfg.driveFolder}`, 'Images');
    const prefix = serverConfig.publicApiBaseUrl || '';
    for (const file of files) {
      const validation = validateUploadedFile(file, 'Images');
      if (!validation.valid) {
        const err = new Error(validation.error);
        err.statusCode = 400;
        throw err;
      }
      const safeName = `${categoryKey}_${recordId}_${Date.now()}_${validation.cleanFileName}`;
      const driveRes = await uploadFileToDrive({
        drive: folderInfo.drive,
        folderId: folderInfo.targetFolderId,
        fileName: safeName,
        mimeType: validation.mimeType,
        buffer: file.buffer,
        description: `VMS-AP Facility photo (${cfg.label}) for ${title}`,
        appProperties: {
          visibility: 'public',
          module: 'facilities',
          categoryKey,
          scopeLevel: loc.scopeLevel,
        },
      });
      uploadedPhotos.push({
        photoId: `facp_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
        imageUrl: `${prefix}/api/drive/public/media/${encodeURIComponent(driveRes.id)}`,
        driveFileId: driveRes.id,
        caption: '',
      });
    }
  }

  const photos = normalizePhotoArray([...retainedPhotos, ...uploadedPhotos]);
  const amenitiesList = Array.isArray(body.amenities)
    ? body.amenities
    : String(body.amenities || '')
        .split(/[\r\n,]+/)
        .map((a) => a.trim())
        .filter(Boolean);

  const now = new Date().toISOString();
  const publishDirectly = body.publishDirectly !== false && body.publishDirectly !== 'false';
  const nextStatus = publishDirectly ? 'published' : 'draft';

  const record = {
    ...existing,
    recordId,
    moduleKey: categoryKey,
    categoryKey,
    facilityType,
    category: facilityType,
    title,
    name: title,
    description,
    schoolCode: String(body.schoolCode || '').trim() || undefined,
    establishedYear: String(body.establishedYear || '').trim() || undefined,
    managementType: String(body.managementType || '').trim() || undefined,
    medium: String(body.medium || '').trim() || undefined,
    classesOffered: String(body.classesOffered || '').trim() || undefined,
    studentStrength: String(body.studentStrength || body.capacity || '').trim() || undefined,
    capacity: String(body.capacity || body.studentStrength || '').trim() || undefined,
    headName: String(body.headName || '').trim() || undefined,
    timings: String(body.timings || '').trim() || undefined,
    isWithinVillage:
      body.isWithinVillage === undefined
        ? existing.isWithinVillage
        : body.isWithinVillage === true || body.isWithinVillage === 'true',
    distanceKm:
      body.isWithinVillage === true || body.isWithinVillage === 'true'
        ? undefined
        : String(body.distanceKm || '').trim() || undefined,
    stationCode: String(body.stationCode || '').trim() || undefined,
    ifscCode: String(body.ifscCode || '').trim() || undefined,
    micrCode: String(body.micrCode || '').trim() || undefined,
    routeInfo: String(body.routeInfo || '').trim() || undefined,
    amenities: amenitiesList,
    officeAddress: String(body.officeAddress || '').trim() || undefined,
    officePhone: String(body.officePhone || '').trim() || undefined,
    officeEmail: String(body.officeEmail || '').trim() || undefined,
    officialUrl: String(body.officialUrl || '').trim() || undefined,
    photos,
    photoUrl: photos[0]?.imageUrl || undefined,
    department: cfg.label,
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
    uploadedByEmployeeId: existing.uploadedByEmployeeId || employee.employeeId || null,
    updatedByEmployeeId: employee.employeeId || null,
    updatedByName: employee.displayName || employee.email,
    publishedAt: publishDirectly ? existing.publishedAt || now : existing.publishedAt || null,
    createdAt: existing.createdAt || now,
    updatedAt: now,
  };

  const cleanRecord = JSON.parse(JSON.stringify(record));
  await db.ref(`${cfg.rtdbPath}/${recordId}`).set(cleanRecord);
  return cleanRecord;
}

export async function deleteEmployeeFacilityRecord(categoryKey, recordId, employee) {
  assertFacilitiesRoleAuthorized(employee);
  const cfg = ALL_FACILITY_CATEGORY_MAP[categoryKey];
  if (!cfg) {
    const err = new Error(`Unsupported facility category "${categoryKey}".`);
    err.statusCode = 400;
    throw err;
  }

  const { db, configured, error } = getFirebaseAdmin();
  if (!configured || !db) throw new Error(`Firebase Admin SDK unavailable: ${error}`);

  const snap = await db.ref(`${cfg.rtdbPath}/${recordId}`).get();
  if (!snap.exists()) {
    const err = new Error('Facility record not found.');
    err.statusCode = 404;
    throw err;
  }

  const existing = snap.val();
  const check = authorizeEmployeeTarget(employee, {
    scopeLevel: existing.scopeLevel || 'village',
    districtId: existing.districtId || null,
    mandalId: existing.mandalId || null,
    villageId: existing.villageId || existing.panchayatId || null,
  });
  if (!check.allowed || !check.roleDef.canDeleteAny) {
    const err = new Error(check.reason || 'Delete not authorized.');
    err.statusCode = 403;
    throw err;
  }

  if (Array.isArray(existing.photos)) {
    for (const p of existing.photos) {
      const isSharedSeededPhoto = String(p?.photoId || '').startsWith('real_');
      if (p?.driveFileId && !isSharedSeededPhoto) {
        await deleteFileFromDrive(p.driveFileId).catch(() => null);
      }
    }
  }

  await db.ref(`${cfg.rtdbPath}/${recordId}`).remove();
  return { deleted: true, recordId };
}

const FACILITY_MODULE_DEFS = [
  { key: 'water_resources', rtdbPath: 'vms/modules/water_resources', legacySlug: 'water-facilities', label: 'Water Resources' },
  { key: 'agriculture', rtdbPath: 'vms/modules/agriculture', legacySlug: null, label: 'Agriculture' },
  { key: 'horticulture', rtdbPath: 'vms/modules/horticulture', legacySlug: null, label: 'Horticulture' },
  { key: 'animal_husbandry', rtdbPath: 'vms/modules/animal_husbandry', legacySlug: null, label: 'Animal Husbandry' },
  { key: 'health', rtdbPath: 'vms/modules/health', legacySlug: 'health-facility', label: 'Health & Sanitation' },
  { key: 'infrastructure', rtdbPath: 'vms/modules/infrastructure', legacySlug: null, label: 'Infrastructure' },
  { key: 'transportation', rtdbPath: 'vms/modules/transportation', legacySlug: 'transportation', label: 'Transportation & Connectivity' },
  { key: 'banking', rtdbPath: 'vms/modules/banking', legacySlug: 'banks-atms', label: 'Banks & ATMs' },
  { key: 'other_facilities', rtdbPath: 'vms/modules/other_facilities', legacySlug: 'sachivalayam', label: 'Other Basic & Important Facilities' },
];

function classifyFacilityBucket(rawCategory = '') {
  const c = String(rawCategory || '').toLowerCase();
  if (/(education|school|library|anganwadi|college)/.test(c)) return 'education';
  if (/(water|pond|river|canal|tank|rws|drinking)/.test(c)) return 'water_resources';
  if (/(horticulture|nursery|orchard|plantation)/.test(c)) return 'horticulture';
  if (/(agri|crop|rythu|soil|fertilizer|seed)/.test(c)) return 'agriculture';
  if (/(animal|veterinary|livestock|cattle|dairy)/.test(c)) return 'animal_husbandry';
  if (/(health|hospital|clinic|phc|sanitation|medical|sub-center)/.test(c)) return 'health';
  if (/(transport|bus|railway|train|airport|auto stand|connectivity)/.test(c)) return 'transportation';
  if (/(bank|atm|ifsc|credit society|pacs|micro-atm|financial)/.test(c)) return 'banking';
  if (/(infra|road|building|hall|light|market|drainage)/.test(c)) return 'infrastructure';
  return 'other_facilities';
}

/**
 * Unified Public Facilities Directory API
 * Aggregates Education, Water Resources, Agriculture, Horticulture, Animal Husbandry, Health, Infrastructure, and Other Facilities.
 */
export async function getPublicFacilitiesDirectory({ districtId = '', mandalId = '', panchayatId = '' } = {}) {
  const { db, configured, error } = getFirebaseAdmin();
  if (!configured || !db) throw new Error(`Firebase Admin SDK unavailable: ${error}`);

  const normToken = (v) => String(v || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const slugLegacy = (v) =>
    String(v || '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');

  const distTok = normToken(districtId);
  const mndTok = normToken(mandalId);
  const vilTok = normToken(panchayatId);

  const eduData = await getPublicEducationDirectory({ districtId, mandalId, panchayatId }).catch(() => ({ items: [] }));

  const byCategory = {
    education: eduData.items || [],
    water_resources: [],
    agriculture: [],
    horticulture: [],
    animal_husbandry: [],
    health: [],
    infrastructure: [],
    transportation: [],
    banking: [],
    other_facilities: [],
  };

  const seenIds = new Set(byCategory.education.map((x) => x.recordId));

  const [modSnaps, facSnap, legacySnaps] = await Promise.all([
    Promise.all(FACILITY_MODULE_DEFS.map((d) => db.ref(d.rtdbPath).get().catch(() => null))),
    panchayatId ? db.ref(`vms/panchayatFacilities/${panchayatId}`).get().catch(() => null) : null,
    Promise.all(
      FACILITY_MODULE_DEFS.map((d) =>
        d.legacySlug && districtId && mandalId && panchayatId
          ? db
              .ref(
                `facilities/${d.legacySlug}/${slugLegacy(districtId)}/${slugLegacy(
                  mandalId
                )}/${slugLegacy(panchayatId)}`
              )
              .get()
              .catch(() => null)
          : Promise.resolve(null)
      )
    ),
  ]);

  FACILITY_MODULE_DEFS.forEach((def, idx) => {
    const snap = modSnaps[idx];
    if (snap?.exists()) {
      Object.entries(snap.val() || {}).forEach(([k, item]) => {
        if (!item || typeof item !== 'object') return;
        const st = String(item.publicationStatus || item.status || '').toLowerCase();
        if (st !== 'published') return;
        if (String(item.visibility || 'public').toLowerCase() !== 'public') return;

        if (vilTok) {
          const sc = String(item.scopeLevel || (item.villageId || item.panchayatId ? 'village' : 'state')).toLowerCase();
          const mVil = normToken(item.panchayatId) === vilTok || normToken(item.villageId) === vilTok;
          const mMnd = sc === 'mandal' && normToken(item.mandalId) === mndTok;
          const mDist = sc === 'district' && normToken(item.districtId) === distTok;
          const mState = sc === 'state' || sc === 'higher_admin';
          if (!mVil && !mMnd && !mDist && !mState) return;
        }

        const id = item.recordId || k;
        if (seenIds.has(id)) return;
        seenIds.add(id);

        byCategory[def.key].push({
          recordId: id,
          title: item.title || item.name || def.label,
          facilityType: item.facilityType || item.category || def.label,
          description: item.description || '',
          establishedYear: item.establishedYear || '',
          managementType: item.managementType || '',
          officeAddress: item.officeAddress || item.location || '',
          officePhone: item.officePhone || item.contact || '',
          officeEmail: item.officeEmail || '',
          officialUrl: item.officialUrl || '',
          timings: item.timings || '',
          headName: item.headName || '',
          schoolCode: item.schoolCode || '',
          medium: item.medium || '',
          classesOffered: item.classesOffered || '',
          studentStrength: item.studentStrength || '',
          capacity: item.studentStrength || item.capacity || item.count || '',
          isWithinVillage: item.isWithinVillage !== false,
          distanceKm: item.distanceKm || '',
          stationCode: item.stationCode || '',
          ifscCode: item.ifscCode || '',
          micrCode: item.micrCode || '',
          routeInfo: item.routeInfo || '',
          amenities: Array.isArray(item.amenities) ? item.amenities : [],
          photos: normalizePhotoArray(item.photos, item.photoUrl || item.imageUrl, item.title || item.name),
          updatedAt: item.updatedAt || item.publishedAt || item.createdAt || '',
        });
      });
    }

    const legSnap = legacySnaps[idx];
    if (legSnap?.exists()) {
      Object.entries(legSnap.val() || {}).forEach(([k, l], i) => {
        if (!l || typeof l !== 'object') return;
        const id = l.recordId || `leg_${def.key}_${i}`;
        if (seenIds.has(id)) return;
        seenIds.add(id);
        byCategory[def.key].push({
          recordId: id,
          title: l.title || l.name || def.label,
          facilityType: def.label,
          description: l.about || l.description || '',
          officeAddress: l.location || '',
          officePhone: l.contact || '',
          officialUrl: '',
          timings: l.timings || '',
          headName: '',
          capacity: l.count || l.strength || '',
          amenities: Array.isArray(l.points) ? l.points : [],
          photos: normalizePhotoArray(l.photos, l.photoUrl || l.imageUrl, l.title || l.name),
          updatedAt: '',
        });
      });
    }
  });

  if (facSnap?.exists()) {
    Object.entries(facSnap.val() || {}).forEach(([k, f]) => {
      if (!f || String(f.visibility || '').toLowerCase() !== 'public') return;
      const id = f.facilityId || k;
      if (seenIds.has(id)) return;
      seenIds.add(id);
      const bucket = classifyFacilityBucket(f.category || f.name);
      byCategory[bucket].push({
        recordId: id,
        title: f.name || f.title || 'Public Facility',
        facilityType: f.category || 'Facility',
        description: f.description || '',
        officeAddress: f.address || '',
        officePhone: f.phone || '',
        officialUrl: f.officialUrl || '',
        timings: f.timings || '',
        headName: '',
        capacity: '',
        amenities: [],
        photos: normalizePhotoArray(f.photos, f.photoUrl || f.imageUrl, f.name),
        updatedAt: f.updatedAt || '',
      });
    });
  }

  return { byCategory };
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
