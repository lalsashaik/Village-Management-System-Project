import express from 'express';
import multer from 'multer';
import { requireAuthenticatedEmployee } from '../middleware/authMiddleware.js';
import {
  bookCitizenAppointment,
  createPublicServiceRequest,
  getApplicationDetailForEmployee,
  getCertificateCatalogPublic,
  listApplicationsForEmployee,
  listCertificateTypesForAdmin,
  listEmployeeServiceRequests,
  performSecretaryAction,
  performVerifierAction,
  registerPublicComplaint,
  resubmitCitizenAdditionalDocuments,
  saveCertificateTypeForAdmin,
  streamApplicationDocumentForEmployee,
  streamCitizenAcknowledgementPdf,
  streamIssuedCertificateForCitizen,
  submitCitizenCertificateApplication,
  submitCitizenFeedback,
  submitEmployeeCertificateApplication,
  trackCitizenCertificateApplication,
  updateCertificateSettingsForAdmin,
  verifyPublicCertificateByNumber,
} from '../services/certificateService.js';

const router = express.Router();

const uploadCertDocs = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024,
    files: 8,
  },
});

function handleRouteError(res, err, fallbackStatus = 500) {
  const status = Number(err?.statusCode || fallbackStatus);
  return res.status(status).json({ error: err?.message || 'Certificate request failed.' });
}

/* ==================== PUBLIC CITIZEN CERTIFICATE ROUTES ==================== */

router.get('/certificates/public/types', async (_req, res) => {
  try {
    const data = await getCertificateCatalogPublic();
    res.json(data);
  } catch (err) {
    handleRouteError(res, err);
  }
});

router.post('/certificates/public/service-request', async (req, res) => {
  try {
    const result = await createPublicServiceRequest(req.body || {});
    res.status(201).json(result);
  } catch (err) {
    handleRouteError(res, err, 400);
  }
});

router.post('/services/public/complaint', async (req, res) => {
  try {
    const result = await registerPublicComplaint(req.body || {});
    res.status(201).json(result);
  } catch (err) {
    handleRouteError(res, err, 400);
  }
});

router.post('/services/public/appointment', async (req, res) => {
  try {
    const result = await bookCitizenAppointment(req.body || {});
    res.status(201).json(result);
  } catch (err) {
    handleRouteError(res, err, 400);
  }
});

router.post('/services/public/feedback', async (req, res) => {
  try {
    const result = await submitCitizenFeedback(req.body || {});
    res.status(201).json(result);
  } catch (err) {
    handleRouteError(res, err, 400);
  }
});

router.get('/services/public/acknowledgement', async (req, res) => {
  try {
    await streamCitizenAcknowledgementPdf(
      {
        referenceNumber: req.query.referenceNumber,
        mobileNumber: req.query.mobileNumber,
      },
      res
    );
  } catch (err) {
    if (!res.headersSent) {
      handleRouteError(res, err, 400);
    }
  }
});

router.post('/certificates/public/apply', uploadCertDocs.array('documents', 8), async (req, res) => {
  try {
    const result = await submitCitizenCertificateApplication({
      payload: req.body || {},
      files: req.files || [],
    });
    res.status(201).json(result);
  } catch (err) {
    handleRouteError(res, err, 400);
  }
});

router.get('/certificates/public/track', async (req, res) => {
  try {
    const data = await trackCitizenCertificateApplication({
      referenceNumber: req.query.referenceNumber,
      mobileNumber: req.query.mobileNumber,
    });
    res.json(data);
  } catch (err) {
    handleRouteError(res, err, 400);
  }
});

router.post('/certificates/public/resubmit', uploadCertDocs.array('documents', 8), async (req, res) => {
  try {
    const data = await resubmitCitizenAdditionalDocuments({
      referenceNumber: req.body?.referenceNumber,
      mobileNumber: req.body?.mobileNumber,
      note: req.body?.note || '',
      files: req.files || [],
    });
    res.json(data);
  } catch (err) {
    handleRouteError(res, err, 400);
  }
});

router.get('/certificates/public/download', async (req, res) => {
  try {
    await streamIssuedCertificateForCitizen(
      {
        referenceNumber: req.query.referenceNumber,
        mobileNumber: req.query.mobileNumber,
      },
      res
    );
  } catch (err) {
    if (!res.headersSent) {
      handleRouteError(res, err, 400);
    }
  }
});

router.get('/certificates/public/verify/:certificateNumber', async (req, res) => {
  try {
    const data = await verifyPublicCertificateByNumber(req.params.certificateNumber);
    res.json(data);
  } catch (err) {
    handleRouteError(res, err, 404);
  }
});

/* ==================== EMPLOYEE WORKFLOW ROUTES (STRICT RBAC) ==================== */

router.get('/certificates/employee/service-requests', requireAuthenticatedEmployee, async (req, res) => {
  try {
    const items = await listEmployeeServiceRequests(req.employee);
    res.json({ items });
  } catch (err) {
    handleRouteError(res, err);
  }
});

router.post(
  '/certificates/employee/apply',
  requireAuthenticatedEmployee,
  uploadCertDocs.array('documents', 8),
  async (req, res) => {
    try {
      const result = await submitEmployeeCertificateApplication(req.employee, {
        payload: req.body || {},
        files: req.files || [],
      });
      res.status(201).json(result);
    } catch (err) {
      handleRouteError(res, err, 400);
    }
  }
);

router.get('/certificates/employee/applications', requireAuthenticatedEmployee, async (req, res) => {
  try {
    const data = await listApplicationsForEmployee(req.employee, {
      search: req.query.search,
      status: req.query.status,
      certificateTypeId: req.query.certificateTypeId,
      fromDate: req.query.fromDate,
      toDate: req.query.toDate,
      page: req.query.page,
      pageSize: req.query.pageSize,
    });
    res.json(data);
  } catch (err) {
    handleRouteError(res, err);
  }
});

router.get('/certificates/employee/applications/:applicationId', requireAuthenticatedEmployee, async (req, res) => {
  try {
    const data = await getApplicationDetailForEmployee(req.employee, req.params.applicationId);
    res.json(data);
  } catch (err) {
    handleRouteError(res, err);
  }
});

router.post('/certificates/employee/applications/:applicationId/verifier-action', requireAuthenticatedEmployee, async (req, res) => {
  try {
    const updated = await performVerifierAction(req.employee, req.params.applicationId, {
      action: req.body?.action,
      remarks: req.body?.remarks,
      requestedDocumentsNote: req.body?.requestedDocumentsNote,
    });
    res.json({ application: updated });
  } catch (err) {
    handleRouteError(res, err);
  }
});

router.post('/certificates/employee/applications/:applicationId/secretary-action', requireAuthenticatedEmployee, async (req, res) => {
  try {
    const updated = await performSecretaryAction(req.employee, req.params.applicationId, {
      action: req.body?.action,
      remarks: req.body?.remarks,
    });
    res.json({ application: updated });
  } catch (err) {
    handleRouteError(res, err);
  }
});

router.get(
  '/certificates/employee/applications/:applicationId/documents/:docId/download',
  requireAuthenticatedEmployee,
  async (req, res) => {
    try {
      const inline = req.query.download !== '1';
      await streamApplicationDocumentForEmployee(
        req.employee,
        req.params.applicationId,
        req.params.docId,
        res,
        { inline }
      );
    } catch (err) {
      if (!res.headersSent) {
        handleRouteError(res, err);
      }
    }
  }
);

/* ==================== SUPER ADMIN CONFIG ROUTES ==================== */

router.get('/certificates/admin/config', requireAuthenticatedEmployee, async (req, res) => {
  try {
    const data = await listCertificateTypesForAdmin(req.employee);
    res.json(data);
  } catch (err) {
    handleRouteError(res, err);
  }
});

router.post('/certificates/admin/types', requireAuthenticatedEmployee, async (req, res) => {
  try {
    const record = await saveCertificateTypeForAdmin(req.employee, req.body || {});
    res.json({ type: record });
  } catch (err) {
    handleRouteError(res, err);
  }
});

router.put('/certificates/admin/settings', requireAuthenticatedEmployee, async (req, res) => {
  try {
    const settings = await updateCertificateSettingsForAdmin(req.employee, req.body || {});
    res.json({ settings });
  } catch (err) {
    handleRouteError(res, err);
  }
});

// Handle Multer errors cleanly as JSON instead of HTML stack traces
router.use((err, _req, res, next) => {
  if (err && err.name === 'MulterError') {
    return res.status(400).json({ error: `Document upload error: ${err.message}` });
  }
  return next(err);
});

export default router;
