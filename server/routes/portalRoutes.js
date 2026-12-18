import express from 'express';
import multer from 'multer';
import { requireAuthenticatedEmployee } from '../middleware/authMiddleware.js';
import {
  addVillageGalleryImage,
  addWebCarouselSlide,
  deleteWebScrollingMessage,
  getPublicWebPortalCascade,
  getScopedWebManagementData,
  removeVillageGalleryImage,
  removeWebCarouselSlide,
  removeWebFacilityOrContact,
  saveWebFacilityOrContact,
  saveWebHomepageOverview,
  saveWebPageSection,
  saveWebScrollingMessage,
} from '../services/webManagementService.js';
import {
  deleteCentralModuleRecord,
  getRoleDashboardSummary,
  getUnifiedVerificationQueue,
  listCentralModuleRecords,
  saveCentralModuleRecord,
  transitionComplaintWorkflow,
} from '../services/portalDashboardService.js';
import {
  deleteConstituencyMapping,
  deleteGeographyNode,
  getLocationMappingMaster,
  saveConstituencyMapping,
  saveGeographyNode,
} from '../services/locationMappingService.js';
import {
  buildDetailedAnalyticsReport,
  getAnalyticsOverview,
} from '../services/analyticsService.js';

const router = express.Router();
const uploadWebImage = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: 1 },
});

router.get('/portal/dashboard', requireAuthenticatedEmployee, async (req, res) => {
  try {
    const summary = await getRoleDashboardSummary(req.employee);
    return res.json(summary);
  } catch (err) {
    return res.status(err.statusCode || 500).json({ error: err.message });
  }
});

router.get('/portal/verification', requireAuthenticatedEmployee, async (req, res) => {
  try {
    const items = await getUnifiedVerificationQueue(req.employee, {
      statusFilter: req.query.status || 'All',
      kindFilter: req.query.kind || 'All',
    });
    return res.json({ items });
  } catch (err) {
    return res.status(err.statusCode || 400).json({ error: err.message });
  }
});

router.post('/portal/complaints/transition', requireAuthenticatedEmployee, async (req, res) => {
  try {
    const result = await transitionComplaintWorkflow(req.employee, req.body || {});
    return res.json(result);
  } catch (err) {
    return res.status(err.statusCode || 400).json({ error: err.message });
  }
});

/* ==================== SUPER ADMIN LOCATION & CONSTITUENCY MAPPING ==================== */

router.get('/mapping/master', requireAuthenticatedEmployee, async (req, res) => {
  try {
    const data = await getLocationMappingMaster(req.employee);
    return res.json(data);
  } catch (err) {
    return res.status(err.statusCode || 403).json({ error: err.message });
  }
});

router.post('/mapping/geography', requireAuthenticatedEmployee, async (req, res) => {
  try {
    const data = await saveGeographyNode(req.employee, req.body || {});
    return res.status(201).json(data);
  } catch (err) {
    return res.status(err.statusCode || 400).json({ error: err.message });
  }
});

router.delete('/mapping/geography', requireAuthenticatedEmployee, async (req, res) => {
  try {
    const data = await deleteGeographyNode(req.employee, req.body || {});
    return res.json(data);
  } catch (err) {
    return res.status(err.statusCode || 400).json({ error: err.message });
  }
});

router.post('/mapping/constituency', requireAuthenticatedEmployee, async (req, res) => {
  try {
    const data = await saveConstituencyMapping(req.employee, req.body || {});
    return res.status(201).json(data);
  } catch (err) {
    return res.status(err.statusCode || 400).json({ error: err.message });
  }
});

router.delete('/mapping/constituency', requireAuthenticatedEmployee, async (req, res) => {
  try {
    const data = await deleteConstituencyMapping(req.employee, req.body || {});
    return res.json(data);
  } catch (err) {
    return res.status(err.statusCode || 400).json({ error: err.message });
  }
});

router.get('/portal/records/:moduleKey', requireAuthenticatedEmployee, async (req, res) => {
  try {
    const records = await listCentralModuleRecords(req.params.moduleKey, req.employee, {
      search: req.query.search || '',
    });
    return res.json({ records });
  } catch (err) {
    return res.status(err.statusCode || 400).json({ error: err.message });
  }
});

router.post('/portal/records/:moduleKey', requireAuthenticatedEmployee, async (req, res) => {
  try {
    const record = await saveCentralModuleRecord(req.params.moduleKey, req.body || {}, req.employee);
    return res.status(201).json({ record });
  } catch (err) {
    return res.status(err.statusCode || 400).json({ error: err.message });
  }
});

router.delete(
  '/portal/records/:moduleKey/:recordId',
  requireAuthenticatedEmployee,
  async (req, res) => {
    try {
      const result = await deleteCentralModuleRecord(
        req.params.moduleKey,
        req.params.recordId,
        req.employee
      );
      return res.json(result);
    } catch (err) {
      return res.status(err.statusCode || 400).json({ error: err.message });
    }
  }
);

const translateCache = new Map();

async function translateSingleText(text, targetLang = 'te') {
  const clean = String(text || '').trim();
  if (!clean) return '';
  if (clean.length > 900) return clean;
  // Skip strings that are purely numbers/punctuation or already primarily Telugu script
  if (!/[a-zA-Z]/.test(clean) || /^[\u0C00-\u0C7F\s\d.,!?•\-:/()]+$/.test(clean)) {
    return clean;
  }

  const cacheKey = `${targetLang}::${clean}`;
  if (translateCache.has(cacheKey)) {
    return translateCache.get(cacheKey);
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4500);
  try {
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=${encodeURIComponent(
      targetLang
    )}&dt=t&q=${encodeURIComponent(clean)}`;
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': 'Mozilla/5.0' },
    });
    if (!response.ok) return clean;
    const json = await response.json();
    const translated = Array.isArray(json?.[0])
      ? json[0].map((part) => (Array.isArray(part) ? part[0] || '' : '')).join('').trim()
      : '';
    const finalStr = translated || clean;
    if (translateCache.size > 3000) {
      const oldestKey = translateCache.keys().next().value;
      if (oldestKey) translateCache.delete(oldestKey);
    }
    translateCache.set(cacheKey, finalStr);
    return finalStr;
  } catch {
    return clean;
  } finally {
    clearTimeout(timeout);
  }
}

router.post('/public/translate', async (req, res) => {
  try {
    const rawList = Array.isArray(req.body?.texts) ? req.body.texts : [];
    const targetLang = req.body?.targetLang === 'en' ? 'en' : 'te';
    const uniqueTexts = Array.from(
      new Set(
        rawList
          .map((t) => String(t || '').trim())
          .filter((t) => t.length > 0 && t.length <= 900)
      )
    ).slice(0, 50);

    const translations = {};
    const chunkSize = 6;
    for (let i = 0; i < uniqueTexts.length; i += chunkSize) {
      const chunk = uniqueTexts.slice(i, i + chunkSize);
      const results = await Promise.all(
        chunk.map((item) => translateSingleText(item, targetLang))
      );
      chunk.forEach((orig, idx) => {
        translations[orig] = results[idx] || orig;
      });
    }

    return res.json({ targetLang, translations });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Translation failed.' });
  }
});

router.get('/portal/analytics', requireAuthenticatedEmployee, async (req, res) => {
  try {
    const data = await getAnalyticsOverview(req.employee, req.query || {});
    return res.json(data);
  } catch (err) {
    return res.status(err.statusCode || 400).json({ error: err.message });
  }
});

router.get('/portal/reports', requireAuthenticatedEmployee, async (req, res) => {
  try {
    const reportType = String(req.query.reportType || 'panchayat');
    const report = await buildDetailedAnalyticsReport(req.employee, {
      reportType,
      filters: req.query || {},
    });
    return res.json(report);
  } catch (err) {
    return res.status(err.statusCode || 400).json({ error: err.message });
  }
});

/* ==================== HIERARCHICAL WEB MANAGEMENT ROUTES ==================== */

router.get('/public/web-management', async (req, res) => {
  try {
    const data = await getPublicWebPortalCascade({
      districtId: req.query.districtId,
      mandalId: req.query.mandalId,
      panchayatId: req.query.panchayatId || req.query.villageId,
    });
    return res.json(data);
  } catch (err) {
    return res.status(err.statusCode || 500).json({ error: err.message });
  }
});

router.get('/web-management', requireAuthenticatedEmployee, async (req, res) => {
  try {
    const data = await getScopedWebManagementData(req.employee, req.query || {});
    return res.json(data);
  } catch (err) {
    return res.status(err.statusCode || 400).json({ error: err.message });
  }
});

router.post(
  '/web-management/carousel',
  requireAuthenticatedEmployee,
  uploadWebImage.single('image'),
  async (req, res) => {
    try {
      const slide = await addWebCarouselSlide({
        employee: req.employee,
        body: req.body || {},
        file: req.file || null,
      });
      return res.status(201).json({ slide });
    } catch (err) {
      return res.status(err.statusCode || 400).json({ error: err.message });
    }
  }
);

router.delete('/web-management/carousel/:slideId', requireAuthenticatedEmployee, async (req, res) => {
  try {
    const result = await removeWebCarouselSlide({
      employee: req.employee,
      slideId: req.params.slideId,
      query: req.query || {},
    });
    return res.json(result);
  } catch (err) {
    return res.status(err.statusCode || 400).json({ error: err.message });
  }
});

router.post(
  '/web-management/gallery',
  requireAuthenticatedEmployee,
  uploadWebImage.single('image'),
  async (req, res) => {
    try {
      const item = await addVillageGalleryImage({
        employee: req.employee,
        body: req.body || {},
        file: req.file || null,
      });
      return res.status(201).json({ item });
    } catch (err) {
      return res.status(err.statusCode || 400).json({ error: err.message });
    }
  }
);

router.delete('/web-management/gallery/:imageId', requireAuthenticatedEmployee, async (req, res) => {
  try {
    const result = await removeVillageGalleryImage({
      employee: req.employee,
      imageId: req.params.imageId,
      query: req.query || {},
    });
    return res.json(result);
  } catch (err) {
    return res.status(err.statusCode || 400).json({ error: err.message });
  }
});

router.post('/web-management/ticker', requireAuthenticatedEmployee, async (req, res) => {
  try {
    const message = await saveWebScrollingMessage({
      employee: req.employee,
      body: req.body || {},
    });
    return res.status(201).json({ message });
  } catch (err) {
    return res.status(err.statusCode || 400).json({ error: err.message });
  }
});

router.delete('/web-management/ticker/:messageId', requireAuthenticatedEmployee, async (req, res) => {
  try {
    const result = await deleteWebScrollingMessage({
      employee: req.employee,
      messageId: req.params.messageId,
      query: req.query || {},
    });
    return res.json(result);
  } catch (err) {
    return res.status(err.statusCode || 400).json({ error: err.message });
  }
});

router.post('/web-management/homepage-overview', requireAuthenticatedEmployee, async (req, res) => {
  try {
    const overview = await saveWebHomepageOverview({
      employee: req.employee,
      body: req.body || {},
    });
    return res.json({ overview });
  } catch (err) {
    return res.status(err.statusCode || 400).json({ error: err.message });
  }
});

router.post('/web-management/page/:pageKey', requireAuthenticatedEmployee, async (req, res) => {
  try {
    const page = await saveWebPageSection({
      employee: req.employee,
      pageKey: req.params.pageKey,
      body: req.body || {},
    });
    return res.json({ page });
  } catch (err) {
    return res.status(err.statusCode || 400).json({ error: err.message });
  }
});

router.post('/web-management/facilities', requireAuthenticatedEmployee, async (req, res) => {
  try {
    const item = await saveWebFacilityOrContact({
      employee: req.employee,
      kind: 'facility',
      body: req.body || {},
    });
    return res.status(201).json({ item });
  } catch (err) {
    return res.status(err.statusCode || 400).json({ error: err.message });
  }
});

router.delete('/web-management/facilities/:itemId', requireAuthenticatedEmployee, async (req, res) => {
  try {
    const result = await removeWebFacilityOrContact({
      employee: req.employee,
      kind: 'facility',
      itemId: req.params.itemId,
      query: req.query || {},
    });
    return res.json(result);
  } catch (err) {
    return res.status(err.statusCode || 400).json({ error: err.message });
  }
});

router.post('/web-management/contacts', requireAuthenticatedEmployee, async (req, res) => {
  try {
    const item = await saveWebFacilityOrContact({
      employee: req.employee,
      kind: 'contact',
      body: req.body || {},
    });
    return res.status(201).json({ item });
  } catch (err) {
    return res.status(err.statusCode || 400).json({ error: err.message });
  }
});

router.delete('/web-management/contacts/:itemId', requireAuthenticatedEmployee, async (req, res) => {
  try {
    const result = await removeWebFacilityOrContact({
      employee: req.employee,
      kind: 'contact',
      itemId: req.params.itemId,
      query: req.query || {},
    });
    return res.json(result);
  } catch (err) {
    return res.status(err.statusCode || 400).json({ error: err.message });
  }
});

export default router;
