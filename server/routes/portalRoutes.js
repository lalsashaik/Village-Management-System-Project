import express from 'express';
import multer from 'multer';
import { requireAuthenticatedEmployee } from '../middleware/authMiddleware.js';
import {
  addVillageGalleryImage,
  addWebCarouselSlide,
  deleteWebPopupBanner,
  deleteWebScrollingMessage,
  getPublicWebPortalCascade,
  getScopedWebManagementData,
  getWebPopupBanner,
  removeVillageGalleryImage,
  removeWebCarouselSlide,
  removeWebFacilityOrContact,
  saveWebFacilityOrContact,
  saveWebHomepageOverview,
  saveWebPageSection,
  saveWebPopupBanner,
  saveWebScrollingMessage,
  saveWebSiteAppearance,
} from '../services/webManagementService.js';
import {
  getEmployeeAboutPanchayatData,
  getPublicAboutPanchayatData,
  saveEmployeeAboutPanchayatData,
} from '../services/aboutPanchayatService.js';
import {
  deleteCentralModuleRecord,
  deleteEmployeeFacilityRecord,
  getPublicEducationDirectory,
  getPublicFacilitiesDirectory,
  getRoleDashboardSummary,
  getUnifiedVerificationQueue,
  listCentralModuleRecords,
  listEmployeeFacilities,
  saveCentralModuleRecord,
  saveEducationFacilityRecord,
  saveEmployeeFacilityRecord,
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
import { translateSingleText } from '../services/translationService.js';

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

router.get('/public/education', async (req, res) => {
  try {
    const data = await getPublicEducationDirectory({
      districtId: req.query.districtId ? String(req.query.districtId) : '',
      mandalId: req.query.mandalId ? String(req.query.mandalId) : '',
      panchayatId: req.query.panchayatId ? String(req.query.panchayatId) : '',
    });
    return res.json(data);
  } catch (err) {
    return res.status(err.statusCode || 500).json({ error: err.message });
  }
});

router.get('/public/facilities', async (req, res) => {
  try {
    const data = await getPublicFacilitiesDirectory({
      districtId: req.query.districtId ? String(req.query.districtId) : '',
      mandalId: req.query.mandalId ? String(req.query.mandalId) : '',
      panchayatId: req.query.panchayatId ? String(req.query.panchayatId) : '',
    });
    return res.json(data);
  } catch (err) {
    return res.status(err.statusCode || 500).json({ error: err.message });
  }
});

router.post(
  '/portal/education',
  requireAuthenticatedEmployee,
  uploadWebImage.array('photos', 10),
  async (req, res) => {
    try {
      const record = await saveEducationFacilityRecord({
        body: req.body || {},
        files: req.files || [],
        employee: req.employee,
      });
      return res.status(201).json({ record });
    } catch (err) {
      return res.status(err.statusCode || 400).json({ error: err.message });
    }
  }
);

router.get('/portal/facilities', requireAuthenticatedEmployee, async (req, res) => {
  try {
    const records = await listEmployeeFacilities(req.employee, {
      categoryKey: req.query.category ? String(req.query.category) : 'education',
      search: req.query.search ? String(req.query.search) : '',
    });
    return res.json({ records });
  } catch (err) {
    return res.status(err.statusCode || 400).json({ error: err.message });
  }
});

router.post(
  '/portal/facilities',
  requireAuthenticatedEmployee,
  uploadWebImage.array('photos', 10),
  async (req, res) => {
    try {
      const record = await saveEmployeeFacilityRecord({
        body: req.body || {},
        files: req.files || [],
        employee: req.employee,
      });
      return res.status(201).json({ record });
    } catch (err) {
      return res.status(err.statusCode || 400).json({ error: err.message });
    }
  }
);

router.delete(
  '/portal/facilities/:categoryKey/:recordId',
  requireAuthenticatedEmployee,
  async (req, res) => {
    try {
      const result = await deleteEmployeeFacilityRecord(
        req.params.categoryKey,
        req.params.recordId,
        req.employee
      );
      return res.json(result);
    } catch (err) {
      return res.status(err.statusCode || 400).json({ error: err.message });
    }
  }
);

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

router.post('/public/translate', async (req, res) => {
  try {
    const rawList = Array.isArray(req.body?.texts) ? req.body.texts : [];
    const targetLang = req.body?.targetLang === 'en' ? 'en' : 'te';
    const modesMap = req.body?.modes && typeof req.body.modes === 'object' ? req.body.modes : {};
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
        chunk.map((item) =>
          translateSingleText(item, targetLang, {
            mode: modesMap[item] || 'general',
          })
        )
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

router.post('/web-management/site-appearance', requireAuthenticatedEmployee, async (req, res) => {
  try {
    const siteAppearance = await saveWebSiteAppearance({
      employee: req.employee,
      body: req.body || {},
    });
    return res.json({ siteAppearance });
  } catch (err) {
    return res.status(err.statusCode || 400).json({ error: err.message });
  }
});

router.get('/web-management/popup-banner', requireAuthenticatedEmployee, async (req, res) => {
  try {
    const popupBanner = await getWebPopupBanner({
      employee: req.employee,
      query: req.query || {},
    });
    return res.json({ popupBanner });
  } catch (err) {
    return res.status(err.statusCode || 400).json({ error: err.message });
  }
});

router.post(
  '/web-management/popup-banner',
  requireAuthenticatedEmployee,
  uploadWebImage.single('image'),
  async (req, res) => {
    try {
      const popupBanner = await saveWebPopupBanner({
        employee: req.employee,
        body: req.body || {},
        file: req.file || null,
      });
      return res.json({ popupBanner });
    } catch (err) {
      return res.status(err.statusCode || 400).json({ error: err.message });
    }
  }
);

router.delete('/web-management/popup-banner', requireAuthenticatedEmployee, async (req, res) => {
  try {
    const result = await deleteWebPopupBanner({
      employee: req.employee,
      query: req.query || {},
    });
    return res.json(result);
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

/* ==================== ABOUT PANCHAYAT PROFILE (WEB MANAGEMENT & PUBLIC) ==================== */

router.get('/public/about-panchayat', async (req, res) => {
  try {
    const data = await getPublicAboutPanchayatData({
      districtId: req.query.districtId,
      mandalId: req.query.mandalId,
      panchayatId: req.query.panchayatId || req.query.villageId,
    });
    return res.json(data);
  } catch (err) {
    return res.status(err.statusCode || 400).json({ error: err.message });
  }
});

router.get('/web-management/about-panchayat', requireAuthenticatedEmployee, async (req, res) => {
  try {
    const data = await getEmployeeAboutPanchayatData(req.employee, req.query || {});
    return res.json(data);
  } catch (err) {
    return res.status(err.statusCode || 400).json({ error: err.message });
  }
});

router.post('/web-management/about-panchayat', requireAuthenticatedEmployee, async (req, res) => {
  try {
    const data = await saveEmployeeAboutPanchayatData(req.employee, req.body || {});
    return res.json(data);
  } catch (err) {
    return res.status(err.statusCode || 400).json({ error: err.message });
  }
});

const mapPinCache = new Map();

/**
 * Safely resolves the exact place coordinates & name embedded inside a Google Maps
 * `https://www.google.com/maps/embed?pb=...` URL so the frontend can display a clean
 * pin-only iframe at the exact place location (instead of Google's panned viewport center)
 * without Google's large white address overlay card.
 */
router.get('/public/resolve-map-pin', async (req, res) => {
  try {
    const rawUrl = String(req.query.url || '').trim();
    if (!rawUrl || !rawUrl.startsWith('https://www.google.com/maps/embed')) {
      return res.status(400).json({ error: 'Valid Google Maps embed URL is required.' });
    }

    if (mapPinCache.has(rawUrl)) {
      return res.json(mapPinCache.get(rawUrl));
    }

    const response = await fetch(rawUrl, {
      headers: { 'User-Agent': 'Mozilla/5.0' },
    });
    if (!response.ok) {
      return res.status(502).json({ error: 'Failed to inspect Google Maps embed.' });
    }

    const html = await response.text();
    // Matches: ["0x...:0x...","Full Place Address",[lat,lng],"cid"],"Place Title"
    const exactMatch = html.match(
      /\["0x[0-9a-f]+:0x[0-9a-f]+","[^"]*",\[(-?\d+\.\d+),(-?\d+\.\d+)\],"\d+"\]\s*(?:,"([^"]*)")?/i
    );

    if (!exactMatch) {
      return res.json({ resolved: false });
    }

    const payload = {
      resolved: true,
      lat: Number(exactMatch[1]),
      lng: Number(exactMatch[2]),
      placeTitle: exactMatch[3] || '',
    };
    mapPinCache.set(rawUrl, payload);
    return res.json(payload);
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Map pin resolution failed.' });
  }
});

export default router;
