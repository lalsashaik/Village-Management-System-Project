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
import {
  confirmPasswordResetWithOtp,
  requestPasswordResetOtp,
  verifyPasswordResetOtp,
} from '../services/passwordOtpService.js';
import {
  getMailServiceStatus,
  saveMailSettings,
  sendEmployeeAlertEmail,
} from '../services/mailService.js';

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
 * Forgot Password Step 1: Send 6-digit OTP from official mail (lalsacomputers@gmail.com)
 */
router.post('/auth/forgot-password/request-otp', async (req, res) => {
  try {
    const result = await requestPasswordResetOtp(req.body?.identifier);
    return res.json(result);
  } catch (err) {
    return res.status(err.statusCode || 400).json({ error: err.message });
  }
});

/**
 * Forgot Password Step 2: Verify 6-digit OTP & obtain single-use reset token
 */
router.post('/auth/forgot-password/verify-otp', async (req, res) => {
  try {
    const result = await verifyPasswordResetOtp(req.body?.identifier, req.body?.otp);
    return res.json(result);
  } catch (err) {
    return res.status(err.statusCode || 400).json({ error: err.message });
  }
});

/**
 * Forgot Password Step 3: Change password after OTP verification
 */
router.post('/auth/forgot-password/confirm', async (req, res) => {
  try {
    const result = await confirmPasswordResetWithOtp({
      identifier: req.body?.identifier,
      resetToken: req.body?.resetToken,
      newPassword: req.body?.newPassword,
    });
    return res.json(result);
  } catch (err) {
    return res.status(err.statusCode || 400).json({ error: err.message });
  }
});

/**
 * Official Mail & Alert Server Configuration (Super Admin only)
 */
router.get('/mail/status', requireAuthenticatedEmployee, async (req, res) => {
  if (req.employee.role !== 'super_admin') {
    return res.status(403).json({ error: 'Only Super Admin can inspect mail server settings.' });
  }
  const status = await getMailServiceStatus();
  return res.json(status);
});

router.put('/mail/settings', requireAuthenticatedEmployee, async (req, res) => {
  try {
    const status = await saveMailSettings({
      actorEmployee: req.employee,
      senderEmail: req.body?.senderEmail,
      senderName: req.body?.senderName,
      smtpUser: req.body?.smtpUser,
      smtpPass: req.body?.smtpPass,
      smtpHost: req.body?.smtpHost,
      smtpPort: req.body?.smtpPort,
    });
    return res.json({ status, message: 'Official Gmail SMTP settings verified and saved.' });
  } catch (err) {
    return res.status(err.statusCode || 400).json({ error: err.message });
  }
});

router.post('/mail/test', requireAuthenticatedEmployee, async (req, res) => {
  if (req.employee.role !== 'super_admin') {
    return res.status(403).json({ error: 'Only Super Admin can send mail server tests.' });
  }
  try {
    const targetEmail = String(req.body?.to || req.employee.email || '').trim();
    const sent = await sendEmployeeAlertEmail({
      to: targetEmail,
      displayName: req.employee.displayName || 'Super Admin',
      employeeId: req.employee.employeeId || '',
      title: 'Official Mail & OTP Server Verification',
      message:
        'This is a live test alert confirming that OTP password resets and employee portal notifications are active.',
      details: [
        { label: 'Triggered By', value: `${req.employee.displayName} (${req.employee.employeeId || 'Super Admin'})` },
        { label: 'Timestamp (IST)', value: new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) },
      ],
    });
    return res.json({
      ok: true,
      message: `Test email sent successfully from ${sent.senderEmail} to ${targetEmail}.`,
    });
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
