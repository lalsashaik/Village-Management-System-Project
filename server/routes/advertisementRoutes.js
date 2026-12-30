import express from 'express';
import { requireAuthenticatedEmployee } from '../middleware/authMiddleware.js';
import {
  listAdvertisementApplicationsForEmployee,
  performAdvertisementSecretaryAction,
  performAdvertisementVerifierAction,
  streamAdvertisementAckPdf,
  streamAdvertisementCashReceiptPdf,
  streamAdvertisementPermissionSlipPdf,
  streamAdvertisementRegisterPdf,
  submitAdvertisementPermissionApplication,
  updateAdvertisementRemovalStatus,
} from '../services/advertisementService.js';

const router = express.Router();

function handleError(res, err, fallbackStatus = 500) {
  return res.status(Number(err?.statusCode || fallbackStatus)).json({
    error: err?.message || 'Advertisement permission operation failed.',
  });
}

/* ==================== PUBLIC CITIZEN PORTAL ROUTES ==================== */

router.post('/advertisements/public/apply', async (req, res) => {
  try {
    const record = await submitAdvertisementPermissionApplication({
      payload: req.body || {},
      enteredByEmployee: null,
    });
    res.status(201).json(record);
  } catch (err) {
    handleError(res, err, 400);
  }
});

router.get('/advertisements/public/acknowledgement', async (req, res) => {
  try {
    await streamAdvertisementAckPdf(
      {
        referenceNumber: req.query.referenceNumber,
        mobileNumber: req.query.mobileNumber,
      },
      res
    );
  } catch (err) {
    if (!res.headersSent) handleError(res, err, 400);
  }
});

router.get('/advertisements/public/permission-slip', (req, res) => {
  return res.status(403).json({
    error:
      'Permission Slip PDF download is restricted on the Public Portal. Details can be verified online via Mana Ooru Portal, and a printed copy with Panchayat Secretary physical signature & office seal (required for ground-level validation) must be collected from the Gram Panchayat office.',
  });
});

router.get('/advertisements/public/cash-receipt', async (req, res) => {
  try {
    await streamAdvertisementCashReceiptPdf(
      {
        referenceNumber: req.query.referenceNumber,
        mobileNumber: req.query.mobileNumber,
      },
      res
    );
  } catch (err) {
    if (!res.headersSent) handleError(res, err, 400);
  }
});

/* ==================== EMPLOYEE PORTAL ROUTES (RBAC SCOPED) ==================== */

router.post('/advertisements/employee/apply', requireAuthenticatedEmployee, async (req, res) => {
  try {
    const record = await submitAdvertisementPermissionApplication({
      payload: req.body || {},
      enteredByEmployee: req.employee,
    });
    res.status(201).json(record);
  } catch (err) {
    handleError(res, err, 400);
  }
});

router.get('/advertisements/employee/list', requireAuthenticatedEmployee, async (req, res) => {
  try {
    const data = await listAdvertisementApplicationsForEmployee(req.employee, {
      search: req.query.search,
      status: req.query.status,
      month: req.query.month,
    });
    res.json(data);
  } catch (err) {
    handleError(res, err);
  }
});

router.post(
  '/advertisements/employee/:applicationId/verifier-action',
  requireAuthenticatedEmployee,
  async (req, res) => {
    try {
      const updated = await performAdvertisementVerifierAction(
        req.employee,
        req.params.applicationId,
        req.body || {}
      );
      res.json({ application: updated });
    } catch (err) {
      handleError(res, err, 400);
    }
  }
);

router.post(
  '/advertisements/employee/:applicationId/secretary-action',
  requireAuthenticatedEmployee,
  async (req, res) => {
    try {
      const updated = await performAdvertisementSecretaryAction(
        req.employee,
        req.params.applicationId,
        req.body || {}
      );
      res.json({ application: updated });
    } catch (err) {
      handleError(res, err, 400);
    }
  }
);

router.post(
  '/advertisements/employee/:applicationId/removal-status',
  requireAuthenticatedEmployee,
  async (req, res) => {
    try {
      const updated = await updateAdvertisementRemovalStatus(
        req.employee,
        req.params.applicationId,
        req.body || {}
      );
      res.json({ application: updated });
    } catch (err) {
      handleError(res, err, 400);
    }
  }
);

router.get(
  '/advertisements/employee/:applicationId/permission-slip',
  requireAuthenticatedEmployee,
  async (req, res) => {
    try {
      await streamAdvertisementPermissionSlipPdf(
        {
          referenceNumber: req.params.applicationId,
          employee: req.employee,
        },
        res
      );
    } catch (err) {
      if (!res.headersSent) handleError(res, err);
    }
  }
);

router.get(
  '/advertisements/employee/:applicationId/cash-receipt',
  requireAuthenticatedEmployee,
  async (req, res) => {
    try {
      await streamAdvertisementCashReceiptPdf(
        {
          referenceNumber: req.params.applicationId,
          employee: req.employee,
        },
        res
      );
    } catch (err) {
      if (!res.headersSent) handleError(res, err);
    }
  }
);

router.get('/advertisements/employee/register-pdf', requireAuthenticatedEmployee, async (req, res) => {
  try {
    await streamAdvertisementRegisterPdf(
      req.employee,
      {
        search: req.query.search,
        status: req.query.status,
        month: req.query.month,
      },
      res
    );
  } catch (err) {
    if (!res.headersSent) handleError(res, err);
  }
});

export default router;
