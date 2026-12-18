import express from 'express';
import multer from 'multer';
import { serverConfig } from '../config/env.js';
import { getFirebaseAdmin } from '../config/firebaseAdmin.js';
import { requireAuthenticatedEmployee } from '../middleware/authMiddleware.js';
import {
  createEditorialRecord,
  listEditorialRecords,
  updateEditorialRecord,
  replaceEditorialAttachment,
  removeEditorialAttachment,
  transitionEditorialWorkflow,
  deleteEditorialRecord,
} from '../services/editorialContentService.js';

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: serverConfig.uploads.maxFileSizeBytes,
    files: 12,
  },
});

const uploadFields = upload.fields([
  { name: 'images', maxCount: 6 },
  { name: 'documents', maxCount: 6 },
]);

function filterPublishedPublicEditorial(rawMap, { districtId, mandalId, panchayatId } = {}) {
  if (!rawMap || typeof rawMap !== 'object') return [];
  const nowMs = Date.now();

  return Object.entries(rawMap)
    .map(([key, item]) => ({
      recordId: item?.recordId || item?.notificationId || key,
      ...item,
    }))
    .filter((item) => {
      const status = String(item.publicationStatus || item.status || '').toLowerCase();
      if (status !== 'published') return false;
      if (String(item.visibility || '').toLowerCase() !== 'public') return false;
      if (item.publishedAt) {
        const pubMs = Date.parse(item.publishedAt);
        if (!Number.isNaN(pubMs) && pubMs > nowMs) return false;
      }
      if (item.expiryAt) {
        const expMs = Date.parse(item.expiryAt);
        if (!Number.isNaN(expMs) && expMs <= nowMs) return false;
      }

      if (panchayatId) {
        const matchesVillage =
          item.panchayatId === panchayatId || item.villageId === panchayatId;
        const matchesMandalScope = item.mandalId === mandalId && item.scopeLevel === 'mandal';
        const matchesDistScope = item.districtId === districtId && item.scopeLevel === 'district';
        if (!matchesVillage && !matchesMandalScope && !matchesDistScope) return false;
      } else {
        if (districtId && item.districtId !== districtId) return false;
        if (mandalId && item.mandalId !== mandalId) return false;
      }
      return true;
    })
    .sort((a, b) => Date.parse(b.publishedAt || b.createdAt || 0) - Date.parse(a.publishedAt || a.createdAt || 0));
}

async function fetchPublicCollection(db, rtdbPath) {
  try {
    const snap = await db.ref(rtdbPath).orderByChild('visibility').equalTo('public').get();
    return snap.val();
  } catch (err) {
    if (String(err?.message || '').includes('Index not defined')) {
      const snap = await db.ref(rtdbPath).get();
      return snap.val();
    }
    throw err;
  }
}

/**
 * Public Read Endpoint: Published, Non-Expired Announcements (`vms/notifications`)
 */
router.get('/public/announcements', async (req, res) => {
  const { db, configured, error } = getFirebaseAdmin();
  if (!configured || !db) return res.status(503).json({ error });

  try {
    const raw = await fetchPublicCollection(db, 'vms/notifications');
    const items = filterPublishedPublicEditorial(raw, req.query);
    return res.json({ items });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

/**
 * Public Read Endpoint: Published News & Events (`vms/newsEvents`)
 */
router.get('/public/news-events', async (req, res) => {
  const { db, configured, error } = getFirebaseAdmin();
  if (!configured || !db) return res.status(503).json({ error });

  try {
    const raw = await fetchPublicCollection(db, 'vms/newsEvents');
    const items = filterPublishedPublicEditorial(raw, req.query);
    return res.json({ items });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

/**
 * Employee RBAC-Scoped List Endpoint
 */
router.get('/content/records', requireAuthenticatedEmployee, async (req, res) => {
  try {
    const moduleType = String(req.query.moduleType || 'announcements');
    const records = await listEditorialRecords(moduleType, req.employee, req.query);
    return res.json({ records });
  } catch (err) {
    return res.status(err.statusCode || 400).json({ error: err.message });
  }
});

/**
 * Employee Create Record + Multiple Drive Images/Documents Upload
 */
router.post(
  '/content/records',
  requireAuthenticatedEmployee,
  uploadFields,
  async (req, res) => {
    try {
      const moduleType = String(req.body.moduleType || 'announcements');
      const record = await createEditorialRecord({
        moduleType,
        body: req.body,
        imageFiles: req.files?.images || [],
        documentFiles: req.files?.documents || [],
        employee: req.employee,
      });
      return res.status(201).json({ record });
    } catch (err) {
      return res.status(err.statusCode || 400).json({ error: err.message });
    }
  }
);

/**
 * Employee Edit Existing Record + Add Media Attachments
 */
router.put(
  '/content/records/:moduleType/:recordId',
  requireAuthenticatedEmployee,
  uploadFields,
  async (req, res) => {
    try {
      const record = await updateEditorialRecord({
        moduleType: req.params.moduleType,
        recordId: req.params.recordId,
        body: req.body,
        imageFiles: req.files?.images || [],
        documentFiles: req.files?.documents || [],
        employee: req.employee,
      });
      return res.json({ record });
    } catch (err) {
      return res.status(err.statusCode || 400).json({ error: err.message });
    }
  }
);

/**
 * Replace an uploaded Drive attachment on an Announcement/News/Event record
 */
router.put(
  '/content/records/:moduleType/:recordId/attachments/:fileId/replace',
  requireAuthenticatedEmployee,
  upload.single('file'),
  async (req, res) => {
    try {
      const record = await replaceEditorialAttachment({
        moduleType: req.params.moduleType,
        recordId: req.params.recordId,
        fileId: req.params.fileId,
        file: req.file,
        employee: req.employee,
      });
      return res.json({ record });
    } catch (err) {
      return res.status(err.statusCode || 400).json({ error: err.message });
    }
  }
);

/**
 * Remove a single attachment from Google Drive and the record
 */
router.delete(
  '/content/records/:moduleType/:recordId/attachments/:fileId',
  requireAuthenticatedEmployee,
  async (req, res) => {
    try {
      const record = await removeEditorialAttachment({
        moduleType: req.params.moduleType,
        recordId: req.params.recordId,
        fileId: req.params.fileId,
        employee: req.employee,
      });
      return res.json({ record });
    } catch (err) {
      return res.status(err.statusCode || 400).json({ error: err.message });
    }
  }
);

/**
 * Workflow Transition: submit | verify | approve | publish | reject | archive
 */
router.post(
  '/content/records/:moduleType/:recordId/transition',
  requireAuthenticatedEmployee,
  async (req, res) => {
    try {
      const { action, remarks } = req.body || {};
      const record = await transitionEditorialWorkflow({
        moduleType: req.params.moduleType,
        recordId: req.params.recordId,
        action,
        remarks,
        employee: req.employee,
      });
      return res.json({ record });
    } catch (err) {
      return res.status(err.statusCode || 400).json({ error: err.message });
    }
  }
);

/**
 * Delete Record & Cleanup Google Drive Attachments
 */
router.delete(
  '/content/records/:moduleType/:recordId',
  requireAuthenticatedEmployee,
  async (req, res) => {
    try {
      const result = await deleteEditorialRecord({
        moduleType: req.params.moduleType,
        recordId: req.params.recordId,
        employee: req.employee,
      });
      return res.json(result);
    } catch (err) {
      return res.status(err.statusCode || 400).json({ error: err.message });
    }
  }
);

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
