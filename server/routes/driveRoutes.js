import crypto from 'node:crypto';
import express from 'express';
import multer from 'multer';
import { serverConfig } from '../config/env.js';
import { verifyEmployeeMediaSignature } from '../config/mediaSigning.js';
import { getFirebaseAdmin } from '../config/firebaseAdmin.js';
import { requireAuthenticatedEmployee } from '../middleware/authMiddleware.js';
import {
  getDriveConnectionStatus,
  getDriveFileMetadata,
  generateGoogleOAuthConsentUrl,
  exchangeOAuthCodeForTokens,
  isInvalidGrantError,
  listKnownDriveFolders,
  streamFileFromDrive,
} from '../services/googleDriveService.js';
import {
  uploadEmployeeFile,
  listAuthorizedFiles,
  getAuthorizedFileRecord,
  replaceEmployeeFile,
  transitionFileWorkflow,
  deleteEmployeeFile,
  listAuthorizedAuditLogs,
} from '../services/fileManagementService.js';

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: serverConfig.uploads.maxFileSizeBytes,
    files: serverConfig.uploads.maxFilesPerBatch,
  },
});

// Short-lived server memory store for OAuth CSRF state tokens
const pendingOAuthStates = new Map();

function pruneExpiredStates() {
  const now = Date.now();
  for (const [k, v] of pendingOAuthStates.entries()) {
    if (v.expiresAt <= now) pendingOAuthStates.delete(k);
  }
}

/**
 * Employee profile + backend RBAC capabilities endpoint
 */
router.get('/employee/me', requireAuthenticatedEmployee, (req, res) => {
  res.json({
    employee: req.employee,
  });
});

/**
 * Google Drive connection health & setup status (never exposes secrets/tokens)
 */
router.get('/drive/status', requireAuthenticatedEmployee, async (req, res) => {
  const status = await getDriveConnectionStatus();
  res.json(status);
});

/**
 * Lists already-created Google Drive folder paths (from RTDB cache & live VMS-AP root)
 * so employees can pick an existing path directly without creating duplicate folders.
 */
router.get('/drive/folders', requireAuthenticatedEmployee, async (_req, res) => {
  try {
    const folders = await listKnownDriveFolders();
    return res.json({ folders });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

/**
 * Site-level Google Drive OAuth 2.0 connection initializer (runs once for the entire portal)
 */
router.get('/drive/oauth/url', requireAuthenticatedEmployee, async (req, res) => {
  const status = await getDriveConnectionStatus();
  if (status.connected && !req.employee.roleDef.canManageOAuth) {
    return res.status(403).json({
      error: 'Site Google Drive is already permanently connected.',
    });
  }
  pruneExpiredStates();
  const state = crypto.randomBytes(24).toString('hex');
  pendingOAuthStates.set(state, {
    uid: req.employee.uid,
    expiresAt: Date.now() + 10 * 60 * 1000,
  });

  try {
    const authUrl = generateGoogleOAuthConsentUrl(state);
    return res.json({ authUrl });
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

/**
 * Google OAuth 2.0 callback handler (runs on server, exchanges code, redirects to Employee Portal)
 */
router.get('/drive/oauth/callback', async (req, res) => {
  const { code, state, error: oauthErr } = req.query;
  const redirectBase = `${serverConfig.frontendOrigin.replace(/\/+$/, '')}/portal/data-storage`;

  if (oauthErr) {
    return res.redirect(`${redirectBase}?oauth=error&reason=${encodeURIComponent(String(oauthErr))}`);
  }

  pruneExpiredStates();
  const stateEntry = state ? pendingOAuthStates.get(String(state)) : null;
  if (!stateEntry) {
    return res.redirect(`${redirectBase}?oauth=error&reason=${encodeURIComponent('Invalid or expired OAuth state.')}`);
  }
  pendingOAuthStates.delete(String(state));

  if (!code) {
    return res.redirect(`${redirectBase}?oauth=error&reason=${encodeURIComponent('Missing authorization code.')}`);
  }

  try {
    const result = await exchangeOAuthCodeForTokens(String(code));
    return res.redirect(
      `${redirectBase}?oauth=connected&account=${encodeURIComponent(result.email || 'connected')}`
    );
  } catch (err) {
    return res.redirect(`${redirectBase}?oauth=error&reason=${encodeURIComponent(err.message)}`);
  }
});

/**
 * List managed files strictly filtered by the employee's backend role & location scope
 */
router.get('/drive/files', requireAuthenticatedEmployee, async (req, res) => {
  try {
    const files = await listAuthorizedFiles(req.employee, req.query);
    return res.json({ files });
  } catch (err) {
    return res.status(err.statusCode || 500).json({ error: err.message });
  }
});

/**
 * Upload one or multiple files to Google Drive (auto-creating VMS-AP/District/Mandal/Village/Part/Category)
 */
router.post(
  '/drive/files/upload',
  requireAuthenticatedEmployee,
  upload.array('files', serverConfig.uploads.maxFilesPerBatch),
  async (req, res) => {
    const files = req.files || [];
    if (files.length === 0) {
      return res.status(400).json({ error: 'Please select at least one file to upload.' });
    }

    const {
      scopeLevel,
      districtId,
      mandalId,
      villageId,
      constituencyId,
      existingFolderId,
      partId,
      partName,
      category,
      department,
      title,
      description,
      relatedRecordId,
      publishDirectly,
      visibility,
    } = req.body;

    const uploaded = [];
    const failed = [];

    for (const file of files) {
      try {
        const record = await uploadEmployeeFile({
          file,
          employee: req.employee,
          scopeLevel,
          districtId,
          mandalId,
          villageId,
          constituencyId,
          existingFolderId,
          partId,
          partName,
          category,
          department,
          title,
          description,
          relatedRecordId,
          publishDirectly,
          visibility,
        });
        uploaded.push(record);
      } catch (err) {
        failed.push({
          fileName: file.originalname,
          error: err.message,
        });
      }
    }

    const statusCode = uploaded.length > 0 ? 201 : 400;
    return res.status(statusCode).json({
      uploaded,
      failed,
    });
  }
);

/**
 * Replace an existing Google Drive file while preserving fileId & audit trail
 */
router.put(
  '/drive/files/:fileId/replace',
  requireAuthenticatedEmployee,
  upload.single('file'),
  async (req, res) => {
    try {
      const updated = await replaceEmployeeFile({
        fileId: req.params.fileId,
        file: req.file,
        employee: req.employee,
        title: req.body.title,
        description: req.body.description,
      });
      return res.json({ file: updated });
    } catch (err) {
      return res.status(err.statusCode || 400).json({ error: err.message });
    }
  }
);

/**
 * Workflow transitions: verify | approve | publish | reject
 */
router.post('/drive/files/:fileId/transition', requireAuthenticatedEmployee, async (req, res) => {
  try {
    const { action, visibility, remarks } = req.body || {};
    const updated = await transitionFileWorkflow({
      fileId: req.params.fileId,
      action,
      visibility,
      remarks,
      employee: req.employee,
    });
    return res.json({ file: updated });
  } catch (err) {
    return res.status(err.statusCode || 400).json({ error: err.message });
  }
});

/**
 * Delete a file (removes from Google Drive, Firebase RTDB metadata, and public gallery)
 */
router.delete('/drive/files/:fileId', requireAuthenticatedEmployee, async (req, res) => {
  try {
    const result = await deleteEmployeeFile({
      fileId: req.params.fileId,
      employee: req.employee,
    });
    return res.json(result);
  } catch (err) {
    return res.status(err.statusCode || 400).json({ error: err.message });
  }
});

/**
 * Authenticated Employee Preview / Download stream (respects backend location & role scope)
 */
router.get('/drive/files/:fileId/preview', requireAuthenticatedEmployee, async (req, res) => {
  try {
    const { record } = await getAuthorizedFileRecord(req.params.fileId, req.employee);
    return await streamFileFromDrive(record.driveFileId, res, {
      fileName: record.fileName,
      mimeType: record.mimeType,
      inline: req.query.download !== '1',
    });
  } catch (err) {
    return res.status(err.statusCode || 500).json({ error: err.message });
  }
});

/**
 * Audit Logs endpoint scoped to the employee's authorized location hierarchy
 */
router.get('/drive/audit-logs', requireAuthenticatedEmployee, async (req, res) => {
  try {
    const logs = await listAuthorizedAuditLogs(req.employee, {
      fileId: req.query.fileId || null,
      limit: req.query.limit || 50,
    });
    return res.json({ logs });
  } catch (err) {
    return res.status(err.statusCode || 500).json({ error: err.message });
  }
});

/**
 * Public Header Officials Endpoint (reads public CM & Deputy CM / Minister PR&RD from `vms-ap` RTDB).
 * Returns only public display fields (name, role title, photoUrl).
 */
router.get('/public/header-officials', async (_req, res) => {
  const { db, configured, error } = getFirebaseAdmin();
  if (!configured || !db) {
    return res.status(503).json({ error: `Service unavailable: ${error}` });
  }

  try {
    const [cmSnap, minSnap] = await Promise.all([
      db.ref('admin-data/cheif-roles/chief_minister').get(),
      db.ref('admin-data/cheif-roles/minister_pr_rd').get(),
    ]);

    const normalize = (snap, fallbackRole) => {
      if (!snap.exists()) return null;
      const raw = snap.val();
      const d = raw?.details || raw;
      if (!d) return null;
      return {
        fullName: d.fullName || '',
        designationTitle: d.designationTitle || fallbackRole,
        roleLabel: fallbackRole,
        photoUrl: d.photoUrl || null,
      };
    };

    return res.json({
      chiefMinister: normalize(cmSnap, 'Chief Minister'),
      deputyChiefMinister: normalize(minSnap, 'Deputy Chief Minister'),
    });
  } catch (err) {
    return res.status(500).json({ error: `Unable to load header officials: ${err.message}` });
  }
});

/**
 * Public Media Delivery Endpoint for Citizen Portal.
 * Security: Serves directly from Google Drive using `appProperties.visibility === 'public'`
 * (without requiring any `driveFiles/` entry in Firebase RTDB) and strictly blocks
 * private, internal, employee_profile, or certificate documents.
 */
router.get('/drive/public/media/:fileId', async (req, res) => {
  const { db } = getFirebaseAdmin();
  const targetId = String(req.params.fileId || '').trim();
  if (!targetId) {
    return res.status(400).json({ error: 'File ID is required.' });
  }

  try {
    // 1. Direct Google Drive fileId lookup via Drive `appProperties` (primary, zero-RTDB path)
    const driveMeta = await getDriveFileMetadata(targetId);
    if (driveMeta && !driveMeta.trashed) {
      const appProps = driveMeta.appProperties || {};
      const isPrivateEmployee = appProps.module === 'employee_profile';
      const isPublicDriveAsset = !isPrivateEmployee && appProps.visibility === 'public';

      if (!isPublicDriveAsset) {
        return res.status(403).json({
          error: 'Access denied: private or internal files cannot be viewed publicly.',
        });
      }

      return await streamFileFromDrive(driveMeta.id, res, {
        fileName: driveMeta.name,
        mimeType: driveMeta.mimeType,
        inline: true,
      });
    }

    // 2. Fallback check if legacy non-Drive ID exists in RTDB `driveFiles`
    if (db) {
      const snap = await db.ref(`driveFiles/${targetId}`).get().catch(() => null);
      if (snap?.exists()) {
        const record = snap.val();
        const isPrivateEmployeeAsset =
          record.parentModule === 'employee_profile' ||
          String(record.relatedRecordId || '').startsWith('profile_');

        const isPublishedPublicAsset =
          !isPrivateEmployeeAsset &&
          record.publicationStatus === 'published' &&
          record.visibility === 'public' &&
          (record.category === 'Images' ||
            (record.category === 'Documents' &&
              ['announcement', 'news', 'event', 'web_management'].includes(record.parentModule)));

        if (!isPublishedPublicAsset) {
          return res.status(403).json({
            error: 'Access denied: private or unpublished documents cannot be viewed publicly.',
          });
        }

        return await streamFileFromDrive(record.driveFileId, res, {
          fileName: record.fileName,
          mimeType: record.mimeType,
          inline: true,
        });
      }
    }

    return res.status(404).json({ error: 'Media item not found.' });
  } catch (err) {
    if (isInvalidGrantError(err) || err?.statusCode === 503) {
      // Fallback: if the Google Drive asset is publicly readable (`anyone` permission), stream via CDN
      for (const cdnUrl of [
        `https://lh3.googleusercontent.com/d/${encodeURIComponent(targetId)}=w1600`,
        `https://drive.google.com/uc?export=download&id=${encodeURIComponent(targetId)}`,
      ]) {
        try {
          const upstream = await fetch(cdnUrl, { redirect: 'follow' });
          const cType = String(upstream.headers.get('content-type') || '').toLowerCase();
          if (upstream.ok && (cType.startsWith('image/') || cType.startsWith('application/pdf'))) {
            const buf = Buffer.from(await upstream.arrayBuffer());
            res.setHeader('Content-Type', cType);
            res.setHeader('Cache-Control', 'public, max-age=300');
            return res.status(200).send(buf);
          }
        } catch {
          // Try next CDN fallback URL
        }
      }
    }
    return res
      .status(err?.statusCode || 500)
      .json({ error: `Unable to deliver public media: ${err.message}` });
  }
});

/**
 * Signed Internal Employee Media Delivery (streams by Google Drive ID directly; zero RTDB dependency).
 */
router.get('/drive/employee-media/:fileId', async (req, res) => {
  const targetId = String(req.params.fileId || '').trim();
  if (!verifyEmployeeMediaSignature(targetId, req.query.exp, req.query.sig)) {
    return res.status(403).json({ error: 'Invalid or expired employee media signature.' });
  }

  const { db } = getFirebaseAdmin();
  try {
    const driveMeta = await getDriveFileMetadata(targetId);
    if (driveMeta && !driveMeta.trashed) {
      return await streamFileFromDrive(driveMeta.id, res, {
        fileName: driveMeta.name,
        mimeType: driveMeta.mimeType,
        inline: true,
      });
    }

    if (db) {
      const snap = await db.ref(`driveFiles/${targetId}`).get().catch(() => null);
      if (snap?.exists()) {
        const record = snap.val();
        return await streamFileFromDrive(record.driveFileId, res, {
          fileName: record.fileName,
          mimeType: record.mimeType,
          inline: true,
        });
      }
    }

    return res.status(404).json({ error: 'Media item not found.' });
  } catch (err) {
    return res.status(500).json({ error: `Unable to deliver employee media: ${err.message}` });
  }
});

// Handle Multer errors cleanly
router.use((err, _req, res, _next) => {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({
        error: `File exceeds the maximum upload limit of ${serverConfig.uploads.maxFileSizeMb} MB.`,
      });
    }
    return res.status(400).json({ error: err.message });
  }
  return res.status(500).json({ error: err?.message || 'Unexpected server error.' });
});

export default router;
