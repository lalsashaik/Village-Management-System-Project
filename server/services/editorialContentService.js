import crypto from 'node:crypto';
import { getFirebaseAdmin } from '../config/firebaseAdmin.js';
import { authorizeEmployeeTarget, getRoleDefinition } from '../config/roles.js';
import { serverConfig } from '../config/env.js';
import { validateUploadedFile } from './validationService.js';
import { resolveFirebaseLocationHierarchy } from './rtdbLocationResolver.js';
import {
  ensureModuleMediaFolder,
  uploadFileToDrive,
  replaceFileInDrive,
  deleteFileFromDrive,
} from './googleDriveService.js';
import { appendAuditLog } from './fileManagementService.js';

export const ANNOUNCEMENT_CATEGORIES = [
  'Government Announcements',
  'Panchayat Announcements',
  'Village Notices',
  'Government Scheme Updates',
  'Public Service Announcements',
  'Important Administrative Notices',
  'Emergency Announcements',
  'Public Awareness Messages',
];

export const NEWS_EVENT_CATEGORIES = [
  'Village Development News',
  'Government Programme Updates',
  'Panchayat Activities',
  'Public Meetings',
  'Gram Sabha Meetings',
  'Awareness Programmes',
  'Health Camps',
  'Agriculture Programmes',
  'Educational Events',
  'Government Visits',
  'Community Development Activities',
];

export const EDITORIAL_STATUSES = {
  DRAFT: 'draft',
  SUBMITTED: 'submitted',
  VERIFIED: 'verified',
  APPROVED: 'approved',
  PUBLISHED: 'published',
  REJECTED: 'rejected',
  ARCHIVED: 'archived',
};

function getModuleConfig(moduleType) {
  if (moduleType === 'announcements' || moduleType === 'announcement') {
    return {
      key: 'announcement',
      rtdbPath: 'vms/notifications',
      driveFolderName: 'Announcements',
      idPrefix: 'ann',
      allowedCategories: ANNOUNCEMENT_CATEGORIES,
    };
  }
  if (moduleType === 'news' || moduleType === 'events' || moduleType === 'news_events') {
    return {
      key: moduleType === 'events' ? 'event' : 'news_event',
      rtdbPath: 'vms/newsEvents',
      driveFolderName: moduleType === 'events' ? 'Events' : 'News',
      idPrefix: 'nve',
      allowedCategories: NEWS_EVENT_CATEGORIES,
    };
  }
  const err = new Error(`Invalid moduleType "${moduleType}".`);
  err.statusCode = 400;
  throw err;
}

function resolveDriveFolderType(moduleType, recordType) {
  if (moduleType === 'announcements' || recordType === 'announcement') return 'Announcements';
  if (recordType === 'event' || moduleType === 'events') return 'Events';
  return 'News';
}

function buildPublicMediaUrl(fileId) {
  const prefix = serverConfig.publicApiBaseUrl || '';
  return `${prefix}/api/drive/public/media/${encodeURIComponent(fileId)}`;
}

function validateEditorialPayload(body, cfg, { imageFiles = [], documentFiles = [] } = {}) {
  const title = String(body.title || '').trim();
  const description = String(body.description || '').trim();
  const category = String(body.category || '').trim();

  if (title.length < 3 || title.length > 200) {
    throw new Error('Title must be between 3 and 200 characters.');
  }
  if (cfg.key === 'announcement') {
    if (description.length > 5000) {
      throw new Error('Description must not exceed 5000 characters.');
    }
  } else if (description.length < 10 || description.length > 5000) {
    throw new Error('Description must be between 10 and 5000 characters.');
  }
  if (!cfg.allowedCategories.includes(category)) {
    throw new Error(`Invalid category "${category}".`);
  }

  const externalUrl = String(body.externalUrl || '').trim();
  const externalLinkLabel = String(body.externalLinkLabel || '').trim().slice(0, 120);
  if (externalUrl) {
    let parsedUrl;
    try {
      parsedUrl = new URL(externalUrl);
    } catch {
      throw new Error('Please enter a valid http:// or https:// link URL.');
    }
    if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
      throw new Error('Notification links must start with http:// or https://.');
    }
  }

  if (cfg.key === 'announcement') {
    if (imageFiles.length > 0) {
      throw new Error(
        'Images are not permitted on notifications. Attach a PDF document (PDF only) or an external link only.'
      );
    }
    for (const f of documentFiles) {
      const mime = String(f.mimetype || '').toLowerCase();
      const name = String(f.originalname || '').toLowerCase();
      if (mime !== 'application/pdf' && !name.endsWith('.pdf')) {
        throw new Error(
          `"${f.originalname || 'File'}" is not a PDF. Notifications only allow PDF files or a link.`
        );
      }
    }
    if (externalUrl && documentFiles.length > 0) {
      throw new Error('Attach either a PDF document OR an external link only, not both.');
    }
  }

  const publishedAt = body.publishedAt ? new Date(body.publishedAt) : null;
  if (body.publishedAt && Number.isNaN(publishedAt.getTime())) {
    throw new Error('Invalid publication date format.');
  }
  const expiryAt = body.expiryAt ? new Date(body.expiryAt) : null;
  if (body.expiryAt && Number.isNaN(expiryAt.getTime())) {
    throw new Error('Invalid expiry date format.');
  }
  if (publishedAt && expiryAt && expiryAt <= publishedAt) {
    throw new Error('Expiry date must be later than publication date.');
  }

  const eventDate = body.eventDate ? new Date(body.eventDate) : null;
  if (body.eventDate && Number.isNaN(eventDate.getTime())) {
    throw new Error('Invalid event date format.');
  }

  const requestedAttachType = String(body.attachmentType || '').trim().toLowerCase();

  return {
    title,
    description,
    category,
    externalUrl: externalUrl || null,
    externalLinkLabel: externalLinkLabel || null,
    requestedAttachType: ['none', 'pdf', 'link'].includes(requestedAttachType)
      ? requestedAttachType
      : null,
    department: String(body.department || 'General').trim() || 'General',
    issuingAuthority: String(body.issuingAuthority || '').trim() || null,
    organizingAuthority: String(body.organizingAuthority || body.issuingAuthority || '').trim() || null,
    eventLocation: String(body.eventLocation || '').trim() || null,
    eventDate: eventDate ? eventDate.toISOString() : null,
    publishedAt: publishedAt ? publishedAt.toISOString() : null,
    expiryAt: expiryAt ? expiryAt.toISOString() : null,
    isImportant:
      String(body.isImportant).toLowerCase() === 'true' ||
      category === 'Emergency Announcements' ||
      category === 'Important Administrative Notices',
    recordType:
      cfg.key === 'announcement'
        ? 'announcement'
        : String(body.recordType || '').toLowerCase() === 'event'
        ? 'event'
        : 'news',
    scopeLevel: ['state', 'higher_admin', 'district', 'constituency', 'mandal', 'village'].includes(
      body.scopeLevel === 'panchayat' ? 'village' : body.scopeLevel
    )
      ? body.scopeLevel === 'panchayat'
        ? 'village'
        : body.scopeLevel
      : 'village',
  };
}

async function uploadAttachmentsToDrive({
  db,
  files = [],
  mediaSubfolder,
  locationInfo,
  moduleFolderName,
  parentModule,
  recordId,
  employee,
  visibility = 'private',
  publicationStatus = 'draft',
}) {
  if (!files || files.length === 0) return [];

  const { drive, targetFolderId, folderPath } = await ensureModuleMediaFolder(
    locationInfo,
    moduleFolderName,
    mediaSubfolder
  );

  const saved = [];
  for (const file of files) {
    const validation = validateUploadedFile(file, mediaSubfolder);
    if (!validation.valid) {
      // Rollback any files uploaded in this batch before throwing
      for (const prev of saved) {
        await deleteFileFromDrive(prev.driveFileId).catch(() => null);
        await db.ref(`driveFiles/${prev.fileId}`).remove().catch(() => null);
      }
      const err = new Error(`${file.originalname}: ${validation.error}`);
      err.statusCode = 400;
      throw err;
    }

    const uploaded = await uploadFileToDrive({
      drive,
      folderId: targetFolderId,
      fileName: validation.cleanFileName,
      mimeType: validation.mimeType,
      buffer: file.buffer,
      description: `${moduleFolderName} attachment for ${locationInfo.villageName} (${recordId})`,
    });

    const fileId = `drv_${Date.now()}_${crypto.randomUUID().slice(0, 8)}`;
    const now = new Date().toISOString();
    const driveRecord = {
      fileId,
      fileName: uploaded.name || validation.cleanFileName,
      title: validation.cleanFileName,
      driveFileId: uploaded.id,
      driveFolderId: targetFolderId,
      folderPath,
      districtId: locationInfo.districtId,
      districtName: locationInfo.districtName,
      mandalId: locationInfo.mandalId,
      mandalName: locationInfo.mandalName,
      villageId: locationInfo.villageId,
      villageName: locationInfo.villageName,
      panchayatId: locationInfo.panchayatId,
      partId: 'general',
      department: 'General',
      category: mediaSubfolder,
      parentModule,
      relatedRecordId: recordId,
      mimeType: validation.mimeType,
      fileExtension: validation.extension,
      fileSize: Number(uploaded.size || validation.fileSize),
      checksum: validation.sha256,
      uploadedBy: employee.uid,
      uploadedByEmployeeId: employee.employeeId || null,
      uploadedByName: employee.displayName || employee.email || employee.uid,
      uploadedByRole: employee.roleLabel || employee.role,
      uploadTimestamp: now,
      updatedAt: now,
      verificationStatus: publicationStatus === 'published' ? 'verified' : 'pending',
      publicationStatus,
      status: publicationStatus,
      visibility,
      publicImageUrl: buildPublicMediaUrl(fileId),
    };

    try {
      await db.ref(`driveFiles/${fileId}`).set(driveRecord);
    } catch (dbErr) {
      await deleteFileFromDrive(uploaded.id).catch(() => null);
      throw dbErr;
    }

    saved.push({
      fileId,
      driveFileId: uploaded.id,
      driveFolderId: targetFolderId,
      fileName: driveRecord.fileName,
      mimeType: driveRecord.mimeType,
      fileSize: driveRecord.fileSize,
      folderPath,
      mediaType: mediaSubfolder,
      publicUrl: buildPublicMediaUrl(fileId),
    });
  }

  return saved;
}

async function syncAttachmentStates(db, record, { publicationStatus, visibility }) {
  const allAttachments = [
    ...(record?.attachments?.images || []),
    ...(record?.attachments?.documents || []),
  ];
  const now = new Date().toISOString();

  await Promise.all(
    allAttachments.map(async (att) => {
      if (!att?.fileId) return;
      await db.ref(`driveFiles/${att.fileId}`).update({
        publicationStatus,
        status: publicationStatus,
        visibility,
        updatedAt: now,
      });
    })
  );
}

export async function createEditorialRecord({
  moduleType,
  body,
  imageFiles = [],
  documentFiles = [],
  employee,
}) {
  const cfg = getModuleConfig(moduleType);
  const { db, configured, error } = getFirebaseAdmin();
  if (!configured || !db) throw new Error(`Firebase Admin SDK unavailable: ${error}`);

  const parsed = validateEditorialPayload(body, cfg, { imageFiles, documentFiles });
  const { districtId, mandalId, villageId, constituencyId, existingFolderId } = body;

  const authCheck = authorizeEmployeeTarget(employee, {
    scopeLevel: parsed.scopeLevel,
    districtId,
    mandalId,
    villageId,
    department: parsed.department,
  });
  if (!authCheck.allowed) {
    const err = new Error(authCheck.reason);
    err.statusCode = 403;
    throw err;
  }
  if (!authCheck.roleDef.canUpload) {
    const err = new Error(`Role "${authCheck.roleDef.label}" cannot create records.`);
    err.statusCode = 403;
    throw err;
  }

  const locationInfo = await resolveFirebaseLocationHierarchy({
    scopeLevel: parsed.scopeLevel,
    districtId,
    mandalId,
    villageId,
    constituencyId,
    existingFolderId,
  });

  // Duplicate check within same Panchayat & category (non-archived)
  const existingSnap = await db
    .ref(cfg.rtdbPath)
    .orderByChild('panchayatId')
    .equalTo(locationInfo.panchayatId)
    .get();
  if (existingSnap.exists()) {
    const dup = Object.values(existingSnap.val()).find(
      (r) =>
        r &&
        r.status !== EDITORIAL_STATUSES.ARCHIVED &&
        String(r.title || '').toLowerCase() === parsed.title.toLowerCase() &&
        r.category === parsed.category
    );
    if (dup) {
      const err = new Error(
        `An active "${parsed.category}" record titled "${parsed.title}" already exists for ${locationInfo.villageName}.`
      );
      err.statusCode = 409;
      throw err;
    }
  }

  const recordId = `${cfg.idPrefix}_${Date.now()}_${crypto.randomUUID().slice(0, 8)}`;
  const driveFolderName = resolveDriveFolderType(moduleType, parsed.recordType);

  const publishDirectly = body.publishDirectly !== false && body.publishDirectly !== 'false';
  const initialStatus = publishDirectly ? EDITORIAL_STATUSES.PUBLISHED : EDITORIAL_STATUSES.DRAFT;
  const initialVisibility = publishDirectly ? 'public' : 'private';

  const uploadedImages = await uploadAttachmentsToDrive({
    db,
    files: imageFiles,
    mediaSubfolder: 'Images',
    locationInfo,
    moduleFolderName: driveFolderName,
    parentModule: parsed.recordType,
    recordId,
    employee,
    visibility: initialVisibility,
    publicationStatus: initialStatus,
  });

  let uploadedDocs = [];
  try {
    uploadedDocs = await uploadAttachmentsToDrive({
      db,
      files: documentFiles,
      mediaSubfolder: 'Documents',
      locationInfo,
      moduleFolderName: driveFolderName,
      parentModule: parsed.recordType,
      recordId,
      employee,
      visibility: initialVisibility,
      publicationStatus: initialStatus,
    });
  } catch (docErr) {
    // Cleanup images if doc upload fails
    for (const img of uploadedImages) {
      await deleteFileFromDrive(img.driveFileId).catch(() => null);
      await db.ref(`driveFiles/${img.fileId}`).remove().catch(() => null);
    }
    throw docErr;
  }

  const now = new Date().toISOString();
  const driveFileIds = [
    ...uploadedImages.map((i) => i.driveFileId),
    ...uploadedDocs.map((d) => d.driveFileId),
  ];

  const record = {
    recordId,
    notificationId: cfg.key === 'announcement' ? recordId : undefined,
    recordType: parsed.recordType,
    title: parsed.title,
    description: parsed.description,
    category: parsed.category,
    isImportant: parsed.isImportant,
    department: parsed.department,
    relatedDepartment: parsed.department,
    issuingAuthority: parsed.issuingAuthority || `${locationInfo.villageName} Secretariat`,
    organizingAuthority: parsed.organizingAuthority || `${locationInfo.villageName} Secretariat`,
    eventDate: parsed.eventDate,
    eventLocation: parsed.eventLocation,
    districtId: locationInfo.districtId,
    districtName: locationInfo.districtName,
    mandalId: locationInfo.mandalId,
    mandalName: locationInfo.mandalName,
    villageId: locationInfo.villageId,
    villageName: locationInfo.villageName,
    panchayatId: locationInfo.panchayatId,
    scopeLevel: parsed.scopeLevel,
    publishedAt: publishDirectly ? parsed.publishedAt || now : parsed.publishedAt,
    expiryAt: parsed.expiryAt,
    attachmentType:
      uploadedDocs.length > 0 ? 'pdf' : parsed.externalUrl ? 'link' : 'none',
    externalUrl: uploadedDocs.length > 0 ? null : parsed.externalUrl,
    externalLinkLabel: uploadedDocs.length > 0 ? null : parsed.externalLinkLabel,
    attachments: {
      images: uploadedImages,
      documents: uploadedDocs,
    },
    driveFileIds,
    uploadedBy: employee.uid,
    uploadedByEmployeeId: employee.employeeId || null,
    uploadedByName: employee.displayName || employee.email || employee.uid,
    uploadedByRole: employee.roleLabel || employee.role,
    publishedBy: publishDirectly ? employee.uid : null,
    publishedByEmployeeId: publishDirectly ? employee.employeeId || null : null,
    publishedByName: publishDirectly ? employee.displayName || employee.email : null,
    createdAt: now,
    updatedAt: now,
    verificationStatus: publishDirectly ? 'published' : 'pending',
    publicationStatus: initialStatus,
    status: initialStatus,
    visibility: initialVisibility,
  };

  await db.ref(`${cfg.rtdbPath}/${recordId}`).set(record);
  await appendAuditLog(db, {
    action: publishDirectly ? `${parsed.recordType}_publish_direct` : `${parsed.recordType}_create`,
    fileId: recordId,
    driveFileId: driveFileIds[0] || null,
    relatedRecordId: recordId,
    employee,
    locationInfo,
    details: `${publishDirectly ? 'Directly published' : 'Created draft'} ${parsed.recordType} "${parsed.title}" (${driveFileIds.length} Drive files attached).`,
  });

  return record;
}

export async function listEditorialRecords(moduleType, employee, filters = {}) {
  const cfg = getModuleConfig(moduleType);
  const { db, configured, error } = getFirebaseAdmin();
  if (!configured || !db) throw new Error(`Firebase Admin SDK unavailable: ${error}`);

  const roleDef = getRoleDefinition(employee?.role);
  if (!roleDef) {
    const err = new Error('Unauthorized role.');
    err.statusCode = 403;
    throw err;
  }

  let snap;
  if (roleDef.scopeLevel === 'village' && (employee.villageId || employee.panchayatId)) {
    snap = await db
      .ref(cfg.rtdbPath)
      .orderByChild('panchayatId')
      .equalTo(employee.panchayatId || employee.villageId)
      .get();
  } else if (roleDef.scopeLevel === 'mandal' && employee.mandalId) {
    snap = await db.ref(cfg.rtdbPath).orderByChild('mandalId').equalTo(employee.mandalId).get();
  } else if (roleDef.scopeLevel === 'district' && employee.districtId) {
    snap = await db
      .ref(cfg.rtdbPath)
      .orderByChild('districtId')
      .equalTo(employee.districtId)
      .get();
  } else {
    snap = await db.ref(cfg.rtdbPath).get();
  }

  const raw = snap.exists() ? Object.values(snap.val()) : [];
  const nowMs = Date.now();

  return raw
    .filter((item) => {
      if (!item) return false;
      const access = authorizeEmployeeTarget(employee, {
        districtId: item.districtId,
        mandalId: item.mandalId,
        villageId: item.villageId || item.panchayatId,
        department: item.department,
      });
      if (!access.allowed) return false;

      if (
        (moduleType === 'news' && item.recordType === 'event') ||
        (moduleType === 'events' && item.recordType === 'news')
      ) {
        return false;
      }

      const isExpired = Boolean(item.expiryAt && Date.parse(item.expiryAt) <= nowMs);
      if (filters.status && filters.status !== 'All') {
        if (filters.status === 'expired') {
          if (!isExpired) return false;
        } else if (item.status !== filters.status) {
          return false;
        }
      }
      if (filters.category && filters.category !== 'All' && item.category !== filters.category) {
        return false;
      }
      if (filters.search) {
        const q = String(filters.search).toLowerCase();
        const hay = `${item.title || ''} ${item.description || ''} ${item.villageName || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .map((item) => ({
      ...item,
      isExpired: Boolean(item.expiryAt && Date.parse(item.expiryAt) <= nowMs),
    }))
    .sort((a, b) => Date.parse(b.updatedAt || b.createdAt || 0) - Date.parse(a.updatedAt || a.createdAt || 0));
}

async function getAuthorizedEditorialRecord(moduleType, recordId, employee) {
  const cfg = getModuleConfig(moduleType);
  const { db, configured, error } = getFirebaseAdmin();
  if (!configured || !db) throw new Error(`Firebase Admin SDK unavailable: ${error}`);

  const snap = await db.ref(`${cfg.rtdbPath}/${recordId}`).get();
  if (!snap.exists()) {
    const err = new Error('Record not found.');
    err.statusCode = 404;
    throw err;
  }

  const record = snap.val();
  const check = authorizeEmployeeTarget(employee, {
    districtId: record.districtId,
    mandalId: record.mandalId,
    villageId: record.villageId || record.panchayatId,
    department: record.department,
  });
  if (!check.allowed) {
    const err = new Error(check.reason);
    err.statusCode = 403;
    throw err;
  }

  return { db, cfg, record, roleDef: check.roleDef };
}

export async function updateEditorialRecord({
  moduleType,
  recordId,
  body,
  imageFiles = [],
  documentFiles = [],
  employee,
}) {
  const { db, cfg, record, roleDef } = await getAuthorizedEditorialRecord(
    moduleType,
    recordId,
    employee
  );

  if (cfg.key === 'announcement' && !['secretary', 'super_admin'].includes(employee?.role)) {
    const err = new Error(
      'Only Panchayat Secretary and Super Admin have permission to edit published notifications.'
    );
    err.statusCode = 403;
    throw err;
  }

  const canEdit =
    roleDef.canReplaceAny ||
    (roleDef.canReplaceDraft &&
      [EDITORIAL_STATUSES.DRAFT, EDITORIAL_STATUSES.REJECTED].includes(record.status));
  if (!canEdit) {
    const err = new Error(`Role "${roleDef.label}" cannot edit a record in "${record.status}" status.`);
    err.statusCode = 403;
    throw err;
  }

  const parsed = validateEditorialPayload(body, cfg, { imageFiles, documentFiles });
  const locationInfo = {
    districtId: record.districtId,
    districtName: record.districtName,
    mandalId: record.mandalId,
    mandalName: record.mandalName,
    villageId: record.villageId || record.panchayatId,
    villageName: record.villageName,
    panchayatId: record.panchayatId,
  };
  const driveFolderName = resolveDriveFolderType(moduleType, parsed.recordType);

  const publishDirectly = body.publishDirectly !== false && body.publishDirectly !== 'false';
  const nextStatus = publishDirectly ? EDITORIAL_STATUSES.PUBLISHED : EDITORIAL_STATUSES.DRAFT;
  const nextVisibility = publishDirectly ? 'public' : 'private';
  const nowEdit = new Date().toISOString();

  const newImages = await uploadAttachmentsToDrive({
    db,
    files: imageFiles,
    mediaSubfolder: 'Images',
    locationInfo,
    moduleFolderName: driveFolderName,
    parentModule: parsed.recordType,
    recordId,
    employee,
    visibility: nextVisibility,
    publicationStatus: nextStatus,
  });
  const newDocs = await uploadAttachmentsToDrive({
    db,
    files: documentFiles,
    mediaSubfolder: 'Documents',
    locationInfo,
    moduleFolderName: driveFolderName,
    parentModule: parsed.recordType,
    recordId,
    employee,
    visibility: nextVisibility,
    publicationStatus: nextStatus,
  });

  let existingDocs = [...(record.attachments?.documents || [])];
  if (cfg.key === 'announcement' && ['none', 'link'].includes(parsed.requestedAttachType || '')) {
    for (const oldDoc of existingDocs) {
      if (oldDoc?.driveFileId) await deleteFileFromDrive(oldDoc.driveFileId).catch(() => null);
      if (oldDoc?.fileId) await db.ref(`driveFiles/${oldDoc.fileId}`).remove().catch(() => null);
    }
    existingDocs = [];
  }

  const images = [...(record.attachments?.images || []), ...newImages];
  const documents = [...existingDocs, ...newDocs];
  const driveFileIds = [
    ...images.map((i) => i.driveFileId),
    ...documents.map((d) => d.driveFileId),
  ];

  const finalAttachmentType =
    cfg.key === 'announcement'
      ? parsed.requestedAttachType === 'none'
        ? 'none'
        : documents.length > 0 && parsed.requestedAttachType !== 'link'
          ? 'pdf'
          : parsed.externalUrl
            ? 'link'
            : 'none'
      : record.attachmentType || null;

  const updated = {
    ...record,
    recordType: parsed.recordType,
    title: parsed.title,
    description: parsed.description,
    category: parsed.category,
    isImportant: parsed.isImportant,
    department: parsed.department,
    relatedDepartment: parsed.department,
    issuingAuthority: parsed.issuingAuthority || record.issuingAuthority,
    organizingAuthority: parsed.organizingAuthority || record.organizingAuthority,
    eventDate: parsed.eventDate,
    eventLocation: parsed.eventLocation,
    publishedAt: publishDirectly ? parsed.publishedAt || record.publishedAt || nowEdit : parsed.publishedAt,
    expiryAt: parsed.expiryAt,
    scopeLevel: parsed.scopeLevel,
    attachmentType: finalAttachmentType,
    externalUrl: finalAttachmentType === 'link' ? parsed.externalUrl : null,
    externalLinkLabel: finalAttachmentType === 'link' ? parsed.externalLinkLabel : null,
    attachments: { images, documents },
    driveFileIds,
    updatedBy: employee.uid,
    updatedByEmployeeId: employee.employeeId || null,
    updatedByName: employee.displayName || employee.email || employee.uid,
    updatedAt: nowEdit,
    verificationStatus: publishDirectly ? 'published' : 'pending',
    publicationStatus: nextStatus,
    status: nextStatus,
    visibility: nextVisibility,
  };

  await db.ref(`${cfg.rtdbPath}/${recordId}`).set(updated);
  await syncAttachmentStates(db, updated, {
    publicationStatus: nextStatus,
    visibility: nextVisibility,
  });

  await appendAuditLog(db, {
    action: `${parsed.recordType}_edit`,
    fileId: recordId,
    relatedRecordId: recordId,
    employee,
    locationInfo: updated,
    details: `Updated ${parsed.recordType} "${updated.title}" (${nextStatus}).`,
  });

  return updated;
}

export async function replaceEditorialAttachment({
  moduleType,
  recordId,
  fileId,
  file,
  employee,
}) {
  const { db, cfg, record, roleDef } = await getAuthorizedEditorialRecord(
    moduleType,
    recordId,
    employee
  );

  if (cfg.key === 'announcement' && !['secretary', 'super_admin'].includes(employee?.role)) {
    const err = new Error('Only Panchayat Secretary and Super Admin can edit notifications.');
    err.statusCode = 403;
    throw err;
  }

  if (cfg.key === 'announcement') {
    const mime = String(file?.mimetype || '').toLowerCase();
    const fname = String(file?.originalname || '').toLowerCase();
    if (mime !== 'application/pdf' && !fname.endsWith('.pdf')) {
      const err = new Error('Notifications only allow PDF attachments.');
      err.statusCode = 400;
      throw err;
    }
  }

  const canReplace =
    roleDef.canReplaceAny ||
    (roleDef.canReplaceDraft &&
      [EDITORIAL_STATUSES.DRAFT, EDITORIAL_STATUSES.REJECTED].includes(record.status));
  if (!canReplace) {
    const err = new Error(`Role "${roleDef.label}" cannot replace files in "${record.status}" status.`);
    err.statusCode = 403;
    throw err;
  }

  const allAttachments = [
    ...(record.attachments?.images || []),
    ...(record.attachments?.documents || []),
  ];
  const existingAtt = allAttachments.find((a) => a.fileId === fileId);
  if (!existingAtt) {
    const err = new Error('Attachment not found on this record.');
    err.statusCode = 404;
    throw err;
  }

  const mediaType = existingAtt.mediaType || 'Documents';
  const validation = validateUploadedFile(file, mediaType);
  if (!validation.valid) {
    throw new Error(validation.error);
  }

  const updatedDrive = await replaceFileInDrive({
    driveFileId: existingAtt.driveFileId,
    fileName: validation.cleanFileName,
    mimeType: validation.mimeType,
    buffer: file.buffer,
  });

  const now = new Date().toISOString();
  const patchAtt = (att) =>
    att.fileId === fileId
      ? {
          ...att,
          fileName: updatedDrive.name || validation.cleanFileName,
          mimeType: validation.mimeType,
          fileSize: Number(updatedDrive.size || validation.fileSize),
        }
      : att;

  const keepPublished =
    record.publicationStatus === EDITORIAL_STATUSES.PUBLISHED && Boolean(roleDef.canDirectPublish);
  const nextStatus = keepPublished ? EDITORIAL_STATUSES.PUBLISHED : EDITORIAL_STATUSES.DRAFT;
  const nextVisibility = keepPublished ? 'public' : 'private';

  const updatedRecord = {
    ...record,
    attachments: {
      images: (record.attachments?.images || []).map(patchAtt),
      documents: (record.attachments?.documents || []).map(patchAtt),
    },
    updatedBy: employee.uid,
    updatedByEmployeeId: employee.employeeId || null,
    updatedByName: employee.displayName || employee.email || employee.uid,
    updatedAt: now,
    verificationStatus: keepPublished ? 'published' : 'pending',
    publicationStatus: nextStatus,
    status: nextStatus,
    visibility: nextVisibility,
  };

  await db.ref(`driveFiles/${fileId}`).update({
    fileName: updatedDrive.name || validation.cleanFileName,
    mimeType: validation.mimeType,
    fileExtension: validation.extension,
    fileSize: Number(updatedDrive.size || validation.fileSize),
    checksum: validation.sha256,
    updatedAt: now,
    replacedBy: employee.uid,
    replacedByEmployeeId: employee.employeeId || null,
    verificationStatus: keepPublished ? 'published' : 'pending',
    publicationStatus: nextStatus,
    status: nextStatus,
    visibility: nextVisibility,
  });
  await db.ref(`${cfg.rtdbPath}/${recordId}`).set(updatedRecord);
  await syncAttachmentStates(db, updatedRecord, {
    publicationStatus: nextStatus,
    visibility: nextVisibility,
  });

  await appendAuditLog(db, {
    action: `${record.recordType}_attachment_replace`,
    fileId,
    driveFileId: existingAtt.driveFileId,
    relatedRecordId: recordId,
    employee,
    locationInfo: record,
    details: `Replaced attachment "${validation.cleanFileName}" on "${record.title}".`,
  });

  return updatedRecord;
}

export async function removeEditorialAttachment({ moduleType, recordId, fileId, employee }) {
  const { db, cfg, record, roleDef } = await getAuthorizedEditorialRecord(
    moduleType,
    recordId,
    employee
  );
  if (cfg.key === 'announcement' && !['secretary', 'super_admin'].includes(employee?.role)) {
    const err = new Error('Only Panchayat Secretary and Super Admin can edit notifications.');
    err.statusCode = 403;
    throw err;
  }
  const canEdit =
    roleDef.canDeleteAny ||
    (roleDef.canDeleteDraft &&
      [EDITORIAL_STATUSES.DRAFT, EDITORIAL_STATUSES.REJECTED].includes(record.status));
  if (!canEdit) {
    const err = new Error('Not authorized to remove attachments in current status.');
    err.statusCode = 403;
    throw err;
  }

  const all = [
    ...(record.attachments?.images || []),
    ...(record.attachments?.documents || []),
  ];
  const target = all.find((a) => a.fileId === fileId);
  if (!target) {
    const err = new Error('Attachment not found.');
    err.statusCode = 404;
    throw err;
  }

  await deleteFileFromDrive(target.driveFileId);
  await db.ref(`driveFiles/${fileId}`).remove();

  const images = (record.attachments?.images || []).filter((a) => a.fileId !== fileId);
  const documents = (record.attachments?.documents || []).filter((a) => a.fileId !== fileId);
  const updated = {
    ...record,
    attachments: { images, documents },
    driveFileIds: [...images.map((i) => i.driveFileId), ...documents.map((d) => d.driveFileId)],
    updatedAt: new Date().toISOString(),
  };
  await db.ref(`${cfg.rtdbPath}/${recordId}`).set(updated);

  await appendAuditLog(db, {
    action: `${record.recordType}_attachment_delete`,
    fileId,
    driveFileId: target.driveFileId,
    relatedRecordId: recordId,
    employee,
    locationInfo: record,
    details: `Removed attachment "${target.fileName}" from "${record.title}".`,
  });

  return updated;
}

export async function transitionEditorialWorkflow({
  moduleType,
  recordId,
  action,
  remarks = '',
  employee,
}) {
  const { db, cfg, record, roleDef } = await getAuthorizedEditorialRecord(
    moduleType,
    recordId,
    employee
  );
  const now = new Date().toISOString();
  const next = { ...record, updatedAt: now };
  let details = '';

  if (action === 'submit') {
    if (!roleDef.canUpload) {
      const err = new Error(`Role "${roleDef.label}" cannot submit records.`);
      err.statusCode = 403;
      throw err;
    }
    if (![EDITORIAL_STATUSES.DRAFT, EDITORIAL_STATUSES.REJECTED].includes(record.status)) {
      throw new Error('Only Draft or Rejected records can be submitted for verification.');
    }
    next.verificationStatus = 'submitted';
    next.publicationStatus = EDITORIAL_STATUSES.SUBMITTED;
    next.status = EDITORIAL_STATUSES.SUBMITTED;
    next.submittedBy = employee.uid;
    next.submittedAt = now;
    details = `Submitted "${record.title}" for verification.`;
  } else if (action === 'verify') {
    if (!roleDef.canVerify) {
      const err = new Error(`Role "${roleDef.label}" cannot verify records.`);
      err.statusCode = 403;
      throw err;
    }
    if (record.status === EDITORIAL_STATUSES.SUBMITTED && record.uploadedBy === employee.uid && roleDef.key !== 'super_admin') {
      const err = new Error('Governance rule: employees cannot verify their own submitted record.');
      err.statusCode = 403;
      throw err;
    }
    if (![EDITORIAL_STATUSES.SUBMITTED, EDITORIAL_STATUSES.DRAFT, 'returned'].includes(record.status)) {
      throw new Error('Only Submitted, Draft, or Returned records can be verified.');
    }
    next.verificationStatus = 'verified';
    next.publicationStatus = EDITORIAL_STATUSES.VERIFIED;
    next.status = EDITORIAL_STATUSES.VERIFIED;
    next.verifiedBy = employee.uid;
    next.verifiedAt = now;
    next.verificationRemarks = String(remarks || '').trim() || null;
    details = `Verified "${record.title}".`;
  } else if (action === 'approve') {
    if (!roleDef.canApprove) {
      const err = new Error(`Role "${roleDef.label}" cannot approve records.`);
      err.statusCode = 403;
      throw err;
    }
    if (record.uploadedBy === employee.uid && roleDef.key !== 'super_admin') {
      const err = new Error('Governance rule: employees cannot approve their own submission.');
      err.statusCode = 403;
      throw err;
    }
    if (record.status !== EDITORIAL_STATUSES.VERIFIED) {
      throw new Error('Record must be Verified before Approval.');
    }
    next.publicationStatus = EDITORIAL_STATUSES.APPROVED;
    next.status = EDITORIAL_STATUSES.APPROVED;
    next.approvedBy = employee.uid;
    next.approvedAt = now;
    details = `Approved "${record.title}".`;
  } else if (action === 'return_correction') {
    if (!roleDef.canVerify && !roleDef.canApprove) {
      const err = new Error(`Role "${roleDef.label}" cannot return records for correction.`);
      err.statusCode = 403;
      throw err;
    }
    const reason = String(remarks || '').trim();
    if (!reason) throw new Error('Correction instructions are required when returning a record.');
    next.verificationStatus = 'returned';
    next.publicationStatus = 'returned';
    next.status = 'returned';
    next.visibility = 'private';
    next.returnedBy = employee.uid;
    next.returnedAt = now;
    next.correctionRemarks = reason;
    details = `Returned "${record.title}" for correction: ${reason}`;
  } else if (action === 'publish') {
    if (!roleDef.canPublish && !roleDef.canDirectPublish) {
      const err = new Error(`Role "${roleDef.label}" cannot publish records.`);
      err.statusCode = 403;
      throw err;
    }
    next.verificationStatus = 'published';
    next.publicationStatus = EDITORIAL_STATUSES.PUBLISHED;
    next.status = EDITORIAL_STATUSES.PUBLISHED;
    next.visibility = 'public';
    next.publishedBy = employee.uid;
    next.publishedByEmployeeId = employee.employeeId || null;
    next.publishedByName = employee.displayName || employee.email || employee.uid;
    next.publishedAt = record.publishedAt || now;
    details = `Published "${record.title}" to the Public Portal.`;
  } else if (action === 'reject') {
    if (!roleDef.canReject) {
      const err = new Error(`Role "${roleDef.label}" cannot reject records.`);
      err.statusCode = 403;
      throw err;
    }
    const reason = String(remarks || '').trim();
    if (!reason) {
      throw new Error('A rejection reason is required.');
    }
    next.verificationStatus = 'rejected';
    next.publicationStatus = EDITORIAL_STATUSES.REJECTED;
    next.status = EDITORIAL_STATUSES.REJECTED;
    next.visibility = 'private';
    next.rejectedBy = employee.uid;
    next.rejectedAt = now;
    next.rejectionRemarks = reason;
    details = `Rejected "${record.title}": ${reason}`;
  } else if (action === 'archive') {
    if (cfg.key === 'announcement' && !['secretary', 'super_admin'].includes(employee?.role)) {
      const err = new Error('Only Panchayat Secretary and Super Admin can archive notifications.');
      err.statusCode = 403;
      throw err;
    }
    if (!roleDef.canPublish) {
      const err = new Error(`Role "${roleDef.label}" cannot archive records.`);
      err.statusCode = 403;
      throw err;
    }
    next.publicationStatus = EDITORIAL_STATUSES.ARCHIVED;
    next.status = EDITORIAL_STATUSES.ARCHIVED;
    next.visibility = 'private';
    next.archivedBy = employee.uid;
    next.archivedAt = now;
    details = `Archived "${record.title}".`;
  } else {
    throw new Error(`Unsupported workflow action "${action}".`);
  }

  await db.ref(`${cfg.rtdbPath}/${recordId}`).set(next);
  await syncAttachmentStates(db, next, {
    publicationStatus: next.publicationStatus === 'published' ? 'published' : 'draft',
    visibility: next.visibility === 'public' ? 'public' : 'private',
  });

  await appendAuditLog(db, {
    action: `${record.recordType}_${action}`,
    fileId: recordId,
    relatedRecordId: recordId,
    employee,
    locationInfo: next,
    details,
  });

  return next;
}

export async function deleteEditorialRecord({ moduleType, recordId, employee }) {
  const { db, cfg, record, roleDef } = await getAuthorizedEditorialRecord(
    moduleType,
    recordId,
    employee
  );
  if (cfg.key === 'announcement' && !['secretary', 'super_admin'].includes(employee?.role)) {
    const err = new Error(
      'Only Panchayat Secretary and Super Admin have permission to delete notifications.'
    );
    err.statusCode = 403;
    throw err;
  }
  const canDelete =
    roleDef.canDeleteAny ||
    (roleDef.canDeleteDraft &&
      [EDITORIAL_STATUSES.DRAFT, EDITORIAL_STATUSES.REJECTED].includes(record.status));
  if (!canDelete) {
    const err = new Error(`Role "${roleDef.label}" cannot delete a "${record.status}" record.`);
    err.statusCode = 403;
    throw err;
  }

  const allAttachments = [
    ...(record.attachments?.images || []),
    ...(record.attachments?.documents || []),
  ];

  for (const att of allAttachments) {
    if (att.driveFileId) {
      await deleteFileFromDrive(att.driveFileId).catch(() => null);
    }
    if (att.fileId) {
      await db.ref(`driveFiles/${att.fileId}`).remove().catch(() => null);
    }
  }

  await db.ref(`${cfg.rtdbPath}/${recordId}`).remove();
  await appendAuditLog(db, {
    action: `${record.recordType}_delete`,
    fileId: recordId,
    relatedRecordId: recordId,
    employee,
    locationInfo: record,
    details: `Deleted ${record.recordType} "${record.title}" and ${allAttachments.length} Drive attachment(s).`,
  });

  return { deleted: true, recordId };
}
