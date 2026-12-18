import express from 'express';
import multer from 'multer';
import { serverConfig } from '../config/env.js';
import { requireAuthenticatedEmployee } from '../middleware/authMiddleware.js';
import {
  assignEmployeeToNewOfficeByNumber,
  assignNewEmployeeByAdmin,
  initiateEmployeePasswordReset,
  listScopedEmployees,
  lookupEmployeeByNumber,
  relieveEmployeeByNumber,
  resolveLoginEmailByIdentifier,
  toggleEmployeeAccountStatus,
  updateEmployeeAccount,
  updateSelfEmployeeProfile,
} from '../services/employeeDirectoryService.js';

const router = express.Router();
const profileUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: serverConfig.uploads.maxFileSizeBytes, files: 1 },
});

/**
 * Public Pre-Auth Identifier Resolver: maps a 9-digit User ID (e.g. 260150000) or Email
 * to the corresponding Firebase Auth email so employees can sign in or reset password with User ID.
 */
router.post('/auth/resolve-identifier', async (req, res) => {
  try {
    const result = await resolveLoginEmailByIdentifier(req.body?.identifier);
    return res.json(result);
  } catch (err) {
    return res.status(err.statusCode || 400).json({ error: err.message });
  }
});

/**
 * Super Admin self-profile update (name, email, mobile, designation, department, gender, office address, photo)
 */
router.put(
  '/employee/profile',
  requireAuthenticatedEmployee,
  profileUpload.single('photo'),
  async (req, res) => {
    try {
      const employee = await updateSelfEmployeeProfile({
        employee: req.employee,
        updates: req.body || {},
        photoFile: req.file || null,
      });
      return res.json({ employee });
    } catch (err) {
      return res.status(err.statusCode || 400).json({ error: err.message });
    }
  }
);

/**
 * List staff within caller's location scope (plus relieved staff pool for transfer onboarding)
 */
router.get('/employees/list', requireAuthenticatedEmployee, async (req, res) => {
  try {
    const employees = await listScopedEmployees(req.employee);
    return res.json({ employees });
  } catch (err) {
    return res.status(err.statusCode || 400).json({ error: err.message });
  }
});

/**
 * Look up an employee profile by 9-digit Employee ID (e.g., 261200011)
 */
router.get('/employees/lookup/:employeeNumber', requireAuthenticatedEmployee, async (req, res) => {
  try {
    const employee = await lookupEmployeeByNumber(req.params.employeeNumber);
    return res.json({ employee });
  } catch (err) {
    return res.status(err.statusCode || 400).json({ error: err.message });
  }
});

/**
 * Relieve an employee from their current office by their 9-digit Employee ID
 */
router.post('/employees/:employeeNumber/relieve', requireAuthenticatedEmployee, async (req, res) => {
  try {
    const employee = await relieveEmployeeByNumber({
      employeeNumber: req.params.employeeNumber,
      remarks: req.body?.remarks || '',
      actorEmployee: req.employee,
    });
    return res.json({ employee });
  } catch (err) {
    return res.status(err.statusCode || 400).json({ error: err.message });
  }
});

/**
 * Add/post a relieved employee to a new office using the same 9-digit Employee ID
 */
router.post('/employees/:employeeNumber/assign-office', requireAuthenticatedEmployee, async (req, res) => {
  try {
    const { districtId, mandalId, villageId, role, department, remarks } = req.body || {};
    const employee = await assignEmployeeToNewOfficeByNumber({
      employeeNumber: req.params.employeeNumber,
      districtId,
      mandalId,
      villageId,
      role,
      department,
      remarks,
      actorEmployee: req.employee,
    });
    return res.json({ employee });
  } catch (err) {
    return res.status(err.statusCode || 400).json({ error: err.message });
  }
});

/**
 * Create / onboard Firebase Auth employee account and assign 9-digit Employee ID
 */
router.post('/employees/register', requireAuthenticatedEmployee, async (req, res) => {
  try {
    const {
      email,
      displayName,
      mobileNumber,
      designation,
      role,
      department,
      districtId,
      mandalId,
      villageId,
      initialPassword,
    } = req.body || {};
    const employee = await assignNewEmployeeByAdmin({
      email,
      displayName,
      mobileNumber,
      designation,
      role,
      department,
      districtId,
      mandalId,
      villageId,
      initialPassword,
      actorEmployee: req.employee,
    });
    return res.status(201).json({ employee });
  } catch (err) {
    return res.status(err.statusCode || 400).json({ error: err.message });
  }
});

/**
 * Edit employee account details / role / location / department (anti-escalation enforced)
 */
router.put('/employees/:uid', requireAuthenticatedEmployee, async (req, res) => {
  try {
    const employee = await updateEmployeeAccount({
      targetUid: req.params.uid,
      updates: req.body || {},
      actorEmployee: req.employee,
    });
    return res.json({ employee });
  } catch (err) {
    return res.status(err.statusCode || 400).json({ error: err.message });
  }
});

/**
 * Activate / deactivate employee account (syncs Firebase Auth disabled flag)
 */
router.patch('/employees/:uid/status', requireAuthenticatedEmployee, async (req, res) => {
  try {
    const employee = await toggleEmployeeAccountStatus({
      targetUid: req.params.uid,
      status: req.body?.status,
      actorEmployee: req.employee,
    });
    return res.json({ employee });
  } catch (err) {
    return res.status(err.statusCode || 400).json({ error: err.message });
  }
});

/**
 * Secure Firebase Auth password reset link generation
 */
router.post('/employees/:uid/reset-password', requireAuthenticatedEmployee, async (req, res) => {
  try {
    const result = await initiateEmployeePasswordReset({
      targetUid: req.params.uid,
      actorEmployee: req.employee,
    });
    return res.json(result);
  } catch (err) {
    return res.status(err.statusCode || 400).json({ error: err.message });
  }
});

export default router;
