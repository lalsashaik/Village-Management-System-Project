import crypto from 'node:crypto';
import { getFirebaseAdmin } from '../config/firebaseAdmin.js';
import {
  authorizeEmployeeTarget,
  getRoleDefinition,
  WORKFLOW_STATUSES,
} from '../config/roles.js';
import { serverConfig } from '../config/env.js';
import { validateUploadedFile } from './validationService.js';
import { resolveFirebaseLocationHierarchy } from './rtdbLocationResolver.js';
import {
  ensureHierarchyFolders,
  findDuplicateInDriveFolder,
  uploadFileToDrive,
  replaceFileInDrive,
  deleteFileFromDrive,
} from './googleDriveService.js';

function buildPublicMediaUrl(fileId) {
  const prefix = serverConfig.publicApiBaseUrl || '';
  return `${prefix}/api/drive/public/media/${encodeURIComponent(fileId)}`;
}

export async function appendAuditLog() {
  // Administrative activity / audit logging is intentionally disabled — do not store in database.
  return null;
}

/**
 * Automatically synchronizes approved & published public Images into `vms/panchayatGallery/{panchayatId}/{fileId}`
 * and removes them when rejected, replaced back to draft, made private, or deleted.
 */
async function syncPublicPortalGallery(db, fileRecord) {
  const panchayatId = fileRecord?.panchayatId || fileRecord?.villageId;
  if (!panchayatId || !fileRecord?.fileId) return;

  const isPrivateEmployeeAsset =
    fileRecord.parentModule === 'employee_profile' ||
    String(fileRecord.relatedRecordId || '').startsWith('profile_');

  const galleryRef = db.ref(`vms/panchayatGallery/${panchayatId}/${fileRecord.fileId}`);
  const isPublicImage =
    !isPrivateEmployeeAsset &&
    fileRecord.category === 'Images' &&
    fileRecord.publicationStatus === WORKFLOW_STATUSES.PUBLISHED &&
    fileRecord.visibility === 'public';

  if (isPublicImage) {
    await galleryRef.set({
      imageId: fileRecord.fileId,
      panchayatId,
      villageId: fileRecord.villageId,
      districtId: fileRecord.districtId,
      mandalId: fileRecord.mandalId,
      partId: fileRecord.partId || 'general',
      driveFileId: fileRecord.driveFileId,
      driveFolderId: fileRecord.driveFolderId,
      title: fileRecord.title || fileRecord.fileName,
      description:
        fileRecord.description ||
        `Published photo for ${fileRecord.villageName || panchayatId}`,
      category: fileRecord.department || 'Community',
      imageUrl: buildPublicMediaUrl(fileRecord.fileId),
      displayOrder: Number(fileRecord.displayOrder) || 10,
      status: 'published',
      visibility: 'public',
      publishedAt: fileRecord.publishedAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
  } else {
    await galleryRef.remove();
  }
}

export async function uploadEmployeeFile({
  file,
  employee,
  scopeLevel = 'village',
  districtId,
  mandalId,
  villageId,
  constituencyId,
  existingFolderId,
  partId,
  partName,
  category,
  department = 'General',
  title = '',
  description = '',
  relatedRecordId = '',
  publishDirectly = true,
  visibility,
}) {
  const { db, configured, error } = getFirebaseAdmin();
  if (!configured || !db) {
    throw new Error(`Firebase Admin SDK unavailable: ${error}`);
  }

  // 1. Validate file binary, extension, MIME, size, and category
  const validation = validateUploadedFile(file, category);
  if (!validation.valid) {
    throw new Error(validation.error);
  }

  // 2. Enforce RBAC + level + location + department + category
  const authCheck = authorizeEmployeeTarget(employee, {
    scopeLevel,
    districtId,
    mandalId,
    villageId,
    department,
    category,
  });
  if (!authCheck.allowed) {
    const err = new Error(authCheck.reason);
    err.statusCode = 403;
    throw err;
  }
  if (!authCheck.roleDef.canUpload) {
    const err = new Error(`Role "${authCheck.roleDef.label}" does not have upload permission.`);
    err.statusCode = 403;
    throw err;
  }

  // 3. Verify and resolve level/location hierarchy from Firebase RTDB
  const locationInfo = await resolveFirebaseLocationHierarchy({
    scopeLevel,
    districtId,
    mandalId,
    villageId,
    constituencyId,
    partId,
    partName,
    existingFolderId,
  });

  // 4. Create/reuse Google Drive folder hierarchy:
  // VMS-AP / District / Mandal / Village / Part / {Images|Documents|Certificates|Reports|Other}
  const { drive, categoryFolderId, folderPath } = await ensureHierarchyFolders(
    locationInfo,
    category
  );

  // 5. Duplicate prevention: check both Firebase metadata checksum in this folder AND Drive filename
  const folderFilesSnap = await db
    .ref('driveFiles')
    .orderByChild('driveFolderId')
    .equalTo(categoryFolderId)
    .get();

  if (folderFilesSnap.exists()) {
    const existingList = Object.values(folderFilesSnap.val());
    const dupName = existingList.find(
      (item) =>
        item &&
        String(item.fileName || '').toLowerCase() === validation.cleanFileName.toLowerCase()
    );
    if (dupName) {
      const err = new Error(
        `A file named "${validation.cleanFileName}" already exists in "${folderPath}". Use Replace instead.`
      );
      err.statusCode = 409;
      throw err;
    }
    const dupHash = existingList.find((item) => item && item.checksum === validation.sha256);
    if (dupHash) {
      const err = new Error(
        `Identical file content already exists as "${dupHash.fileName}" in "${folderPath}".`
      );
      err.statusCode = 409;
      throw err;
    }
  }

  const driveDup = await findDuplicateInDriveFolder(
    drive,
    categoryFolderId,
    validation.cleanFileName
  );
  if (driveDup) {
    const err = new Error(
      `File "${validation.cleanFileName}" already exists in Google Drive folder "${folderPath}".`
    );
    err.statusCode = 409;
    throw err;
  }

  // 6. Upload actual file binary to Google Drive
  const uploadedDriveFile = await uploadFileToDrive({
    drive,
    folderId: categoryFolderId,
    fileName: validation.cleanFileName,
    mimeType: validation.mimeType,
    buffer: file.buffer,
    description: `${locationInfo.districtName} > ${locationInfo.mandalName} > ${locationInfo.villageName} | ${category}`,
  });

  // 7. Save metadata to Firebase RTDB (rollback Drive upload if RTDB write fails to prevent orphan files)
  // Direct publish to Public Portal by default for non-Certificate files (or when publishDirectly is true)
  const shouldPublishDirect =
    publishDirectly !== false && publishDirectly !== 'false' && category !== 'Certificates';
  const requestedVisibility =
    visibility === 'private'
      ? 'private'
      : shouldPublishDirect || visibility === 'public'
      ? 'public'
      : 'private';
  const initialStatus = shouldPublishDirect ? WORKFLOW_STATUSES.PUBLISHED : WORKFLOW_STATUSES.DRAFT;

  const fileId = `drv_${Date.now()}_${crypto.randomUUID().slice(0, 8)}`;
  const now = new Date().toISOString();
  const fileRecord = {
    fileId,
    fileName: uploadedDriveFile.name || validation.cleanFileName,
    title: String(title || '').trim() || validation.cleanFileName,
    description: String(description || '').trim(),
    driveFileId: uploadedDriveFile.id,
    driveFolderId: categoryFolderId,
    folderPath,
    scopeLevel: locationInfo.scopeLevel || 'village',
    constituencyId: locationInfo.constituencyId || null,
    constituencyName: locationInfo.constituencyName || null,
    districtId: locationInfo.districtId,
    districtName: locationInfo.districtName,
    mandalId: locationInfo.mandalId,
    mandalName: locationInfo.mandalName,
    villageId: locationInfo.villageId,
    villageName: locationInfo.villageName,
    panchayatId: locationInfo.panchayatId,
    partId: locationInfo.partId,
    partName: locationInfo.partName,
    department: String(department || 'General').trim(),
    fileCategory: category,
    category,
    mimeType: validation.mimeType,
    fileExtension: validation.extension,
    fileSize: Number(uploadedDriveFile.size || validation.fileSize),
    checksum: validation.sha256,
    uploadedBy: employee.uid,
    uploadedByEmployeeId: employee.employeeId || null,
    uploadedByName: employee.displayName || employee.email || employee.uid,
    uploadedByRole: employee.roleLabel || employee.role,
    uploadTimestamp: now,
    updatedAt: now,
    relatedRecordId: String(relatedRecordId || '').trim() || null,
    verificationStatus: shouldPublishDirect ? 'published' : 'pending',
    publicationStatus: initialStatus,
    status: initialStatus,
    visibility: requestedVisibility,
    verifiedBy: shouldPublishDirect ? employee.uid : null,
    verifiedAt: shouldPublishDirect ? now : null,
    approvedBy: shouldPublishDirect ? employee.uid : null,
    approvedAt: shouldPublishDirect ? now : null,
    publishedBy: shouldPublishDirect ? employee.uid : null,
    publishedByName: shouldPublishDirect ? employee.displayName || employee.email : null,
    publishedByEmployeeId: shouldPublishDirect ? employee.employeeId || null : null,
    publishedAt: shouldPublishDirect ? now : null,
    publicImageUrl:
      shouldPublishDirect && category === 'Images' ? buildPublicMediaUrl(fileId) : null,
  };

  try {
    await db.ref(`driveFiles/${fileId}`).set(fileRecord);
    if (shouldPublishDirect && category === 'Images' && requestedVisibility === 'public') {
      await syncPublicPortalGallery(db, fileRecord);
    }
    await appendAuditLog(db, {
      action: shouldPublishDirect ? 'upload_and_publish' : 'upload',
      fileId,
      driveFileId: fileRecord.driveFileId,
      relatedRecordId: fileRecord.relatedRecordId,
      employee,
      locationInfo,
      details: `${shouldPublishDirect ? 'Uploaded & published directly' : 'Uploaded draft'} "${fileRecord.fileName}" (${fileRecord.fileSize} bytes) to "${folderPath}".`,
    });
  } catch (dbErr) {
    // Rollback orphaned Drive file cleanly
    await deleteFileFromDrive(uploadedDriveFile.id).catch(() => null);
    throw new Error(`Upload rolled back because Firebase metadata save failed: ${dbErr.message}`);
  }

  return fileRecord;
}

export async function listAuthorizedFiles(employee, filters = {}) {
  const { db, configured, error } = getFirebaseAdmin();
  if (!configured || !db) {
    throw new Error(`Firebase Admin SDK unavailable: ${error}`);
  }

  const roleDef = getRoleDefinition(employee?.role);
  if (!roleDef) {
    const err = new Error('Invalid employee role.');
    err.statusCode = 403;
    throw err;
  }

  // Narrow RTDB query based on employee's hierarchy scope
  let snap;
  if (roleDef.scopeLevel === 'village' && (employee.villageId || employee.panchayatId)) {
    const targetVillage = employee.villageId || employee.panchayatId;
    snap = await db.ref('driveFiles').orderByChild('villageId').equalTo(targetVillage).get();
  } else if (roleDef.scopeLevel === 'mandal' && employee.mandalId) {
    snap = await db.ref('driveFiles').orderByChild('mandalId').equalTo(employee.mandalId).get();
  } else if (roleDef.scopeLevel === 'district' && employee.districtId) {
    snap = await db.ref('driveFiles').orderByChild('districtId').equalTo(employee.districtId).get();
  } else {
    snap = await db.ref('driveFiles').get();
  }

  const raw = snap.exists() ? Object.values(snap.val()) : [];

  return raw
    .filter((item) => {
      if (!item) return false;
      const access = authorizeEmployeeTarget(employee, {
        districtId: item.districtId,
        mandalId: item.mandalId,
        villageId: item.villageId,
        department: item.department,
        category: item.category,
      });
      if (!access.allowed) return false;

      if (filters.districtId && item.districtId !== filters.districtId) return false;
      if (filters.mandalId && item.mandalId !== filters.mandalId) return false;
      if (filters.villageId && item.villageId !== filters.villageId) return false;
      if (filters.partId && item.partId !== filters.partId) return false;
      if (filters.category && filters.category !== 'All' && item.category !== filters.category)
        return false;
      if (filters.status && filters.status !== 'All' && item.status !== filters.status)
        return false;
      if (filters.search) {
        const term = String(filters.search).toLowerCase();
        const hay = `${item.fileName || ''} ${item.title || ''} ${item.folderPath || ''} ${
          item.relatedRecordId || ''
        }`.toLowerCase();
        if (!hay.includes(term)) return false;
      }
      return true;
    })
    .sort((a, b) => Date.parse(b.uploadTimestamp || 0) - Date.parse(a.uploadTimestamp || 0));
}

export async function getAuthorizedFileRecord(fileId, employee) {
  const { db, configured, error } = getFirebaseAdmin();
  if (!configured || !db) {
    throw new Error(`Firebase Admin SDK unavailable: ${error}`);
  }
  const snap = await db.ref(`driveFiles/${fileId}`).get();
  if (!snap.exists()) {
    const err = new Error('File record not found.');
    err.statusCode = 404;
    throw err;
  }
  const record = snap.val();
  const check = authorizeEmployeeTarget(employee, {
    districtId: record.districtId,
    mandalId: record.mandalId,
    villageId: record.villageId,
    department: record.department,
    category: record.category,
  });
  if (!check.allowed) {
    const err = new Error(check.reason);
    err.statusCode = 403;
    throw err;
  }
  return { db, record, roleDef: check.roleDef };
}

export async function replaceEmployeeFile({ fileId, file, employee, title, description }) {
  const { db, record, roleDef } = await getAuthorizedFileRecord(fileId, employee);

  const canReplace =
    roleDef.canReplaceAny ||
    (roleDef.canReplaceDraft &&
      (record.status === WORKFLOW_STATUSES.DRAFT || record.status === WORKFLOW_STATUSES.REJECTED));
  if (!canReplace) {
    const err = new Error(
      `Role "${roleDef.label}" cannot replace a file in "${record.status}" status.`
    );
    err.statusCode = 403;
    throw err;
  }

  const validation = validateUploadedFile(file, record.category);
  if (!validation.valid) {
    throw new Error(validation.error);
  }

  const updatedDrive = await replaceFileInDrive({
    driveFileId: record.driveFileId,
    fileName: validation.cleanFileName,
    mimeType: validation.mimeType,
    buffer: file.buffer,
    description: description !== undefined ? String(description) : record.description,
  });

  const now = new Date().toISOString();
  const updatedRecord = {
    ...record,
    fileName: updatedDrive.name || validation.cleanFileName,
    title: title !== undefined && String(title).trim() ? String(title).trim() : record.title,
    description: description !== undefined ? String(description).trim() : record.description,
    mimeType: validation.mimeType,
    fileExtension: validation.extension,
    fileSize: Number(updatedDrive.size || validation.fileSize),
    checksum: validation.sha256,
    updatedAt: now,
    replacedBy: employee.uid,
    replacedAt: now,
    // Security: replaced file returns to Draft for fresh Verification -> Approval -> Publish
    verificationStatus: 'pending',
    publicationStatus: WORKFLOW_STATUSES.DRAFT,
    status: WORKFLOW_STATUSES.DRAFT,
    visibility: 'private',
    publicImageUrl: null,
  };

  await db.ref(`driveFiles/${fileId}`).set(updatedRecord);
  await syncPublicPortalGallery(db, updatedRecord);
  await appendAuditLog(db, {
    action: 'replace',
    fileId,
    driveFileId: updatedRecord.driveFileId,
    relatedRecordId: updatedRecord.relatedRecordId,
    employee,
    locationInfo: updatedRecord,
    details: `Replaced file content with "${updatedRecord.fileName}" (${updatedRecord.fileSize} bytes); status reset to draft for re-verification.`,
  });

  return updatedRecord;
}

export async function transitionFileWorkflow({
  fileId,
  action,
  visibility = 'public',
  remarks = '',
  employee,
}) {
  const { db, record, roleDef } = await getAuthorizedFileRecord(fileId, employee);
  const now = new Date().toISOString();
  const next = { ...record, updatedAt: now };
  let auditAction = action;
  let details = '';

  if (action === 'verify') {
    if (!roleDef.canVerify) {
      const err = new Error(`Role "${roleDef.label}" cannot verify files.`);
      err.statusCode = 403;
      throw err;
    }
    if (record.uploadedBy === employee.uid && roleDef.key !== 'super_admin') {
      const err = new Error('Governance rule: employees cannot verify their own uploaded draft.');
      err.statusCode = 403;
      throw err;
    }
    if (record.status !== WORKFLOW_STATUSES.DRAFT) {
      throw new Error('Only Draft files can be verified.');
    }
    next.verificationStatus = 'verified';
    next.publicationStatus = WORKFLOW_STATUSES.VERIFIED;
    next.status = WORKFLOW_STATUSES.VERIFIED;
    next.verifiedBy = employee.uid;
    next.verifiedAt = now;
    next.verificationRemarks = String(remarks || '').trim() || null;
    details = `Verified file "${record.fileName}".`;
  } else if (action === 'approve') {
    if (!roleDef.canApprove) {
      const err = new Error(`Role "${roleDef.label}" cannot approve files.`);
      err.statusCode = 403;
      throw err;
    }
    if (record.uploadedBy === employee.uid && roleDef.key !== 'super_admin') {
      const err = new Error('Governance rule: employees cannot approve their own uploaded draft.');
      err.statusCode = 403;
      throw err;
    }
    if (record.status !== WORKFLOW_STATUSES.VERIFIED) {
      throw new Error('Only Verified files can be approved.');
    }
    next.publicationStatus = WORKFLOW_STATUSES.APPROVED;
    next.status = WORKFLOW_STATUSES.APPROVED;
    next.approvedBy = employee.uid;
    next.approvedAt = now;
    next.approvalRemarks = String(remarks || '').trim() || null;
    details = `Approved file "${record.fileName}".`;
  } else if (action === 'publish') {
    if (!roleDef.canPublish && !roleDef.canDirectPublish) {
      const err = new Error(`Role "${roleDef.label}" cannot publish files.`);
      err.statusCode = 403;
      throw err;
    }
    // Security: Never accidentally make Certificates public unless explicitly requested and safe
    const safeVisibility =
      record.category === 'Certificates' ? 'private' : visibility === 'public' ? 'public' : 'private';

    next.verificationStatus = 'published';
    next.publicationStatus = WORKFLOW_STATUSES.PUBLISHED;
    next.status = WORKFLOW_STATUSES.PUBLISHED;
    next.visibility = safeVisibility;
    next.publishedBy = employee.uid;
    next.publishedByEmployeeId = employee.employeeId || null;
    next.publishedByName = employee.displayName || employee.email || employee.uid;
    next.publishedAt = now;
    next.publicImageUrl =
      record.category === 'Images' && safeVisibility === 'public'
        ? buildPublicMediaUrl(record.fileId)
        : null;
    details = `Published file "${record.fileName}" with visibility="${safeVisibility}".`;
  } else if (action === 'reject') {
    if (!roleDef.canReject) {
      const err = new Error(`Role "${roleDef.label}" cannot reject files.`);
      err.statusCode = 403;
      throw err;
    }
    next.verificationStatus = 'rejected';
    next.publicationStatus = WORKFLOW_STATUSES.REJECTED;
    next.status = WORKFLOW_STATUSES.REJECTED;
    next.visibility = 'private';
    next.publicImageUrl = null;
    next.rejectedBy = employee.uid;
    next.rejectedAt = now;
    next.verificationRemarks = String(remarks || '').trim() || 'Rejected during review.';
    details = `Rejected file "${record.fileName}": ${next.verificationRemarks}`;
  } else {
    throw new Error(`Unsupported workflow action "${action}".`);
  }

  await db.ref(`driveFiles/${fileId}`).set(next);
  await syncPublicPortalGallery(db, next);
  await appendAuditLog(db, {
    action: auditAction,
    fileId,
    driveFileId: next.driveFileId,
    relatedRecordId: next.relatedRecordId,
    employee,
    locationInfo: next,
    details,
  });

  return next;
}

export async function deleteEmployeeFile({ fileId, employee }) {
  const { db, record, roleDef } = await getAuthorizedFileRecord(fileId, employee);

  const canDelete =
    roleDef.canDeleteAny ||
    (roleDef.canDeleteDraft &&
      (record.status === WORKFLOW_STATUSES.DRAFT || record.status === WORKFLOW_STATUSES.REJECTED));

  if (!canDelete) {
    const err = new Error(
      `Role "${roleDef.label}" is not authorized to delete files in "${record.status}" status.`
    );
    err.statusCode = 403;
    throw err;
  }

  // Delete Drive file first so we never leave broken RTDB references if Drive denies deletion
  await deleteFileFromDrive(record.driveFileId);

  // Remove any synced gallery entry and RTDB file metadata
  await syncPublicPortalGallery(db, { ...record, publicationStatus: 'deleted', visibility: 'private' });
  await db.ref(`driveFiles/${fileId}`).remove();

  await appendAuditLog(db, {
    action: 'delete',
    fileId,
    driveFileId: record.driveFileId,
    relatedRecordId: record.relatedRecordId,
    employee,
    locationInfo: record,
    details: `Deleted file "${record.fileName}" (${record.folderPath}) from Google Drive and RTDB.`,
  });

  return { deleted: true, fileId, driveFileId: record.driveFileId };
}

export async function listAuthorizedAuditLogs() {
  // Administrative activity logs are disabled and not stored or returned.
  return [];
}
