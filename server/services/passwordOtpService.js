import crypto from 'node:crypto';
import { getFirebaseAdmin } from '../config/firebaseAdmin.js';
import { isValidNineDigitId } from './employeeDirectoryService.js';
import {
  getMailServiceStatus,
  sendPasswordChangedAlertEmail,
  sendPasswordResetOtpEmail,
} from './mailService.js';

const OTP_TTL_MS = 10 * 60 * 1000;
const RESEND_COOLDOWN_MS = 45 * 1000;
const MAX_VERIFY_ATTEMPTS = 5;

function createHttpError(statusCode, message) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

function maskEmail(email) {
  const clean = String(email || '').trim().toLowerCase();
  const [local, domain] = clean.split('@');
  if (!local || !domain) return clean;
  if (local.length <= 2) return `${local[0] || '*'}***@${domain}`;
  return `${local.slice(0, 2)}${'*'.repeat(Math.min(6, Math.max(2, local.length - 2)))}@${domain}`;
}

function hashWithSalt(value, salt) {
  return crypto.createHmac('sha256', salt).update(String(value)).digest('hex');
}

function safeHexEqual(a, b) {
  const bufA = Buffer.from(String(a || ''), 'hex');
  const bufB = Buffer.from(String(b || ''), 'hex');
  if (bufA.length === 0 || bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Resolves an active Employee by either their 9-digit User ID or Official Email ID.
 */
async function resolveActiveEmployeeByIdentifier(identifier) {
  const clean = String(identifier || '').trim();
  if (!clean) {
    throw createHttpError(400, 'Please enter your 9-digit User ID or Official Email ID.');
  }

  const { db, auth, configured, error } = getFirebaseAdmin();
  if (!configured || !db || !auth) {
    throw createHttpError(503, `Firebase Admin SDK unavailable: ${error || 'not configured'}`);
  }

  let matchedUid = null;
  let profile = null;

  if (clean.includes('@')) {
    const emailLower = clean.toLowerCase();
    try {
      const userRecord = await auth.getUserByEmail(emailLower);
      matchedUid = userRecord.uid;
      const empSnap = await db.ref(`employees/${matchedUid}`).get();
      if (empSnap.exists()) {
        profile = empSnap.val();
      }
    } catch {
      const allSnap = await db.ref('employees').get();
      if (allSnap.exists()) {
        for (const [uid, val] of Object.entries(allSnap.val())) {
          if (val && String(val.email || '').trim().toLowerCase() === emailLower) {
            matchedUid = uid;
            profile = val;
            break;
          }
        }
      }
    }
  } else if (isValidNineDigitId(clean)) {
    const numSnap = await db.ref(`employeeNumbers/${clean}`).get();
    if (numSnap.exists() && numSnap.val()?.uid) {
      matchedUid = numSnap.val().uid;
      const empSnap = await db.ref(`employees/${matchedUid}`).get();
      profile = empSnap.exists() ? empSnap.val() : numSnap.val();
    } else {
      const allSnap = await db.ref('employees').get();
      if (allSnap.exists()) {
        for (const [uid, val] of Object.entries(allSnap.val())) {
          if (val && String(val.employeeId || '').trim() === clean) {
            matchedUid = uid;
            profile = val;
            break;
          }
        }
      }
    }
  } else {
    throw createHttpError(400, 'Enter a valid 9-digit User ID (e.g., 260150000) or Official Email ID.');
  }

  if (!matchedUid || !profile?.email) {
    throw createHttpError(404, `No active employee account found for "${clean}".`);
  }

  if (String(profile.status || 'active').toLowerCase() !== 'active') {
    throw createHttpError(403, 'This employee account is inactive. Contact your administrator.');
  }

  let authUser;
  try {
    authUser = await auth.getUser(matchedUid);
  } catch {
    throw createHttpError(404, 'Authentication account not found for this employee.');
  }

  if (authUser.disabled) {
    throw createHttpError(403, 'This employee account is disabled. Contact your administrator.');
  }

  return {
    db,
    auth,
    uid: matchedUid,
    email: String(authUser.email || profile.email).trim().toLowerCase(),
    displayName: String(profile.displayName || authUser.displayName || 'Employee').trim(),
    employeeId: String(profile.employeeId || '').trim(),
  };
}

/**
 * Step 1: Generates and emails a 6-digit OTP to the employee's registered email via lalsacomputers@gmail.com.
 */
export async function requestPasswordResetOtp(identifier) {
  const emp = await resolveActiveEmployeeByIdentifier(identifier);
  const otpRef = emp.db.ref(`systemConfig/passwordResetOtps/${emp.uid}`);
  const existingSnap = await otpRef.get();
  const existing = existingSnap.exists() ? existingSnap.val() : null;

  const now = Date.now();
  if (existing?.requestedAtMs && now - Number(existing.requestedAtMs) < RESEND_COOLDOWN_MS) {
    const waitSec = Math.ceil((RESEND_COOLDOWN_MS - (now - Number(existing.requestedAtMs))) / 1000);
    throw createHttpError(
      429,
      `OTP already sent recently. Please wait ${waitSec} seconds before requesting another OTP.`
    );
  }

  const mailStatus = await getMailServiceStatus();
  if (!mailStatus.configured) {
    throw createHttpError(
      503,
      `Official mail server (${mailStatus.senderEmail}) is not configured with an App Password yet. Ask Super Admin to set SMTP_PASS in .env or Employee Portal -> Profile Settings.`
    );
  }

  const otp = String(crypto.randomInt(100000, 1000000));
  const salt = crypto.randomBytes(16).toString('hex');
  const otpHash = hashWithSalt(otp, salt);
  const expiresAtMs = now + OTP_TTL_MS;

  await sendPasswordResetOtpEmail({
    to: emp.email,
    displayName: emp.displayName,
    employeeId: emp.employeeId,
    otp,
    expiresMinutes: 10,
  });

  await otpRef.set({
    uid: emp.uid,
    email: emp.email,
    employeeId: emp.employeeId || null,
    salt,
    otpHash,
    attempts: 0,
    maxAttempts: MAX_VERIFY_ATTEMPTS,
    verified: false,
    resetTokenHash: null,
    requestedAtMs: now,
    expiresAtMs,
  });

  const maskedEmail = maskEmail(emp.email);
  return {
    ok: true,
    maskedEmail,
    senderEmail: mailStatus.senderEmail,
    expiresInSeconds: Math.floor(OTP_TTL_MS / 1000),
    resendCooldownSeconds: Math.floor(RESEND_COOLDOWN_MS / 1000),
    message: `A 6-digit OTP has been sent from ${mailStatus.senderEmail} to ${maskedEmail}.`,
  };
}

/**
 * Step 2: Verifies the 6-digit OTP and returns a short-lived single-use reset token.
 */
export async function verifyPasswordResetOtp(identifier, otp) {
  const cleanOtp = String(otp || '').replace(/\s+/g, '').trim();
  if (!/^\d{6}$/.test(cleanOtp)) {
    throw createHttpError(400, 'Please enter the exact 6-digit numeric OTP.');
  }

  const emp = await resolveActiveEmployeeByIdentifier(identifier);
  const otpRef = emp.db.ref(`systemConfig/passwordResetOtps/${emp.uid}`);
  const snap = await otpRef.get();
  if (!snap.exists()) {
    throw createHttpError(400, 'No active OTP found. Please request a new 6-digit OTP.');
  }

  const record = snap.val();
  const now = Date.now();
  if (now > Number(record.expiresAtMs || 0)) {
    await otpRef.remove().catch(() => null);
    throw createHttpError(400, 'This OTP has expired. Please request a new 6-digit OTP.');
  }

  const attempts = Number(record.attempts || 0);
  const maxAttempts = Number(record.maxAttempts || MAX_VERIFY_ATTEMPTS);
  if (attempts >= maxAttempts) {
    await otpRef.remove().catch(() => null);
    throw createHttpError(429, 'Too many invalid OTP attempts. Request a new 6-digit OTP.');
  }

  const expectedHash = hashWithSalt(cleanOtp, record.salt);
  if (!safeHexEqual(expectedHash, record.otpHash)) {
    const nextAttempts = attempts + 1;
    if (nextAttempts >= maxAttempts) {
      await otpRef.remove().catch(() => null);
      throw createHttpError(429, 'Too many invalid OTP attempts. Please request a new 6-digit OTP.');
    }
    await otpRef.update({ attempts: nextAttempts });
    const left = maxAttempts - nextAttempts;
    throw createHttpError(400, `Incorrect 6-digit OTP. ${left} attempt${left === 1 ? '' : 's'} remaining.`);
  }

  const resetToken = crypto.randomBytes(32).toString('hex');
  const resetTokenHash = hashWithSalt(resetToken, record.salt);

  await otpRef.update({
    verified: true,
    verifiedAtMs: now,
    expiresAtMs: now + OTP_TTL_MS,
    resetTokenHash,
  });

  return {
    ok: true,
    resetToken,
    maskedEmail: maskEmail(emp.email),
    displayName: emp.displayName,
    employeeId: emp.employeeId,
    message: 'OTP verified. Enter your new password below.',
  };
}

/**
 * Step 3: Validates single-use reset token and updates the employee password in Firebase Auth.
 */
export async function confirmPasswordResetWithOtp({ identifier, resetToken, newPassword }) {
  const tokenStr = String(resetToken || '').trim();
  const pass = String(newPassword || '');
  if (!tokenStr) {
    throw createHttpError(400, 'OTP verification session missing. Please verify your 6-digit OTP first.');
  }
  if (pass.length < 8 || pass.length > 128) {
    throw createHttpError(400, 'New password must be between 8 and 128 characters.');
  }
  if (!/[A-Za-z]/.test(pass) || !/[0-9!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(pass)) {
    throw createHttpError(
      400,
      'New password must contain at least one letter and one number or special character.'
    );
  }

  const emp = await resolveActiveEmployeeByIdentifier(identifier);
  const otpRef = emp.db.ref(`systemConfig/passwordResetOtps/${emp.uid}`);
  const snap = await otpRef.get();
  if (!snap.exists()) {
    throw createHttpError(400, 'Reset session expired or already used. Please request a new OTP.');
  }

  const record = snap.val();
  const now = Date.now();
  if (!record.verified || !record.resetTokenHash || now > Number(record.expiresAtMs || 0)) {
    await otpRef.remove().catch(() => null);
    throw createHttpError(400, 'Reset session expired. Please request a new 6-digit OTP.');
  }

  const suppliedHash = hashWithSalt(tokenStr, record.salt);
  if (!safeHexEqual(suppliedHash, record.resetTokenHash)) {
    throw createHttpError(403, 'Invalid password reset verification token.');
  }

  await emp.auth.updateUser(emp.uid, { password: pass });
  await emp.auth.revokeRefreshTokens(emp.uid).catch(() => null);
  await otpRef.remove().catch(() => null);

  // Fire non-blocking password changed security alert from official mail
  sendPasswordChangedAlertEmail({
    to: emp.email,
    displayName: emp.displayName,
    employeeId: emp.employeeId,
    changedAt: new Date().toISOString(),
  }).catch(() => null);

  return {
    ok: true,
    email: emp.email,
    employeeId: emp.employeeId || null,
    message: 'Your password has been updated successfully. Please sign in with your new password.',
  };
}
