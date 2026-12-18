import express from 'express';
import multer from 'multer';
import { serverConfig } from '../config/env.js';
import { requireAuthenticatedEmployee } from '../middleware/authMiddleware.js';
import {
  deleteAdministrationRecord,
  getPublicAdministrationDirectory,
  listAdministrationRecords,
  listConstituenciesFromRtdb,
  saveAdministrationRecord,
} from '../services/administrationService.js';

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: serverConfig.uploads.maxFileSizeBytes,
    files: 1,
  },
});

/**
 * Public Sanitized Administration Directory API
 * Returns Higher, District, Mandal, Panchayat (current with photos) +
 * List of Chief Ministers, List of Panchayat Raj Ministers, List of Village Sarpanchs (lists without photos).
 */
router.get('/public/administration', async (req, res) => {
  try {
    const data = await getPublicAdministrationDirectory({
      districtId: req.query.districtId ? String(req.query.districtId) : '',
      mandalId: req.query.mandalId ? String(req.query.mandalId) : '',
      panchayatId: req.query.panchayatId ? String(req.query.panchayatId) : '',
    });
    return res.json(data);
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      error: err.message || 'Unable to load public administration directory.',
    });
  }
});

router.get('/administration/constituencies', requireAuthenticatedEmployee, async (_req, res) => {
  try {
    const data = await listConstituenciesFromRtdb();
    return res.json(data);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.get('/administration/records', requireAuthenticatedEmployee, async (req, res) => {
  try {
    const records = await listAdministrationRecords(req.query, req.employee);
    return res.json({ records });
  } catch (err) {
    return res.status(err.statusCode || 400).json({ error: err.message });
  }
});

router.post(
  '/administration/records',
  requireAuthenticatedEmployee,
  upload.single('photo'),
  async (req, res) => {
    try {
      const record = await saveAdministrationRecord({
        body: req.body || {},
        photoFile: req.file || null,
        employee: req.employee,
      });
      return res.json({ record });
    } catch (err) {
      return res.status(err.statusCode || 400).json({ error: err.message });
    }
  }
);

router.delete(
  '/administration/records/:level/:recordId',
  requireAuthenticatedEmployee,
  async (req, res) => {
    try {
      const result = await deleteAdministrationRecord({
        level: req.params.level,
        recordId: req.params.recordId,
        districtId: req.query.districtId,
        mandalId: req.query.mandalId,
        villageId: req.query.villageId,
        employee: req.employee,
      });
      return res.json(result);
    } catch (err) {
      return res.status(err.statusCode || 400).json({ error: err.message });
    }
  }
);

export default router;
