import fs from 'node:fs';
import path from 'node:path';
import nodemailer from 'nodemailer';
import { serverConfig } from '../config/env.js';
import { getFirebaseAdmin } from '../config/firebaseAdmin.js';
import { normalizeRoleKey } from '../config/roles.js';

let cachedMailConfig = null;

function buildEffectiveMailConfig(override = null) {
  const src = override || cachedMailConfig || {};
  const smtpUser = String(src.smtpUser || serverConfig.mail.smtpUser || 'lalsacomputers@gmail.com')
    .trim()
    .toLowerCase();
  const senderEmail = String(
    src.senderEmail || serverConfig.mail.senderEmail || smtpUser || 'lalsacomputers@gmail.com'
  )
    .trim()
    .toLowerCase();
  const senderName = String(
    src.senderName || serverConfig.mail.senderName || 'Mana Ooru • VMS-AP Official Alerts'
  ).trim();
  const smtpHost = String(src.smtpHost || serverConfig.mail.smtpHost || 'smtp.gmail.com').trim();
  const smtpPort = Number(src.smtpPort || serverConfig.mail.smtpPort || 465) || 465;
  const smtpSecure =
    src.smtpSecure !== undefined ? Boolean(src.smtpSecure) : Number(smtpPort) === 465;
  const smtpPass = String(src.smtpPass || serverConfig.mail.smtpPass || '')
    .replace(/\s+/g, '')
    .trim();

  return {
    smtpHost,
    smtpPort,
    smtpSecure,
    smtpUser,
    smtpPass,
    senderEmail,
    senderName,
    updatedAt: src.updatedAt || null,
    updatedByEmail: src.updatedByEmail || null,
  };
}

function escapeHtml(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function persistMailEnvNonSecretDefaults(cfg) {
  try {
    const envPath = path.join(serverConfig.projectRoot, '.env');
    if (!fs.existsSync(envPath)) return;
    let content = fs.readFileSync(envPath, 'utf8');
    const pairs = [
      ['SMTP_HOST', cfg.smtpHost],
      ['SMTP_PORT', String(cfg.smtpPort)],
      ['SMTP_SECURE', String(cfg.smtpSecure)],
      ['SMTP_USER', cfg.smtpUser],
      ['MAIL_FROM_EMAIL', cfg.senderEmail],
      ['MAIL_FROM_NAME', cfg.senderName],
    ];
    if (cfg.smtpPass) {
      pairs.push(['SMTP_PASS', cfg.smtpPass]);
    }

    let changed = false;
    for (const [key, value] of pairs) {
      const line = `${key}=${value}`;
      const regex = new RegExp(`^${key}=.*$`, 'm');
      if (regex.test(content)) {
        const replaced = content.replace(regex, line);
        if (replaced !== content) {
          content = replaced;
          changed = true;
        }
      } else {
        content = `${content.replace(/\s*$/, '')}\n${line}\n`;
        changed = true;
      }
    }
    if (changed) {
      fs.writeFileSync(envPath, content, 'utf8');
    }
  } catch {
    // Non-fatal on read-only deployment targets; Firebase RTDB retains mail config
  }
}

export async function hydrateMailConfigFromFirebase() {
  try {
    const { db, configured } = getFirebaseAdmin();
    if (!configured || !db) return false;
    const snap = await db.ref('systemConfig/mailSettings').get();
    if (snap.exists()) {
      const val = snap.val() || {};
      cachedMailConfig = val;
      if (val.smtpUser) serverConfig.mail.smtpUser = String(val.smtpUser).trim().toLowerCase();
      if (val.senderEmail) serverConfig.mail.senderEmail = String(val.senderEmail).trim().toLowerCase();
      if (val.senderName) serverConfig.mail.senderName = String(val.senderName).trim();
      if (val.smtpHost) serverConfig.mail.smtpHost = String(val.smtpHost).trim();
      if (val.smtpPort) serverConfig.mail.smtpPort = Number(val.smtpPort) || 465;
      if (val.smtpSecure !== undefined) serverConfig.mail.smtpSecure = Boolean(val.smtpSecure);
      if (val.smtpPass && !serverConfig.mail.smtpPass) {
        serverConfig.mail.smtpPass = String(val.smtpPass).replace(/\s+/g, '').trim();
      }
      return Boolean(serverConfig.mail.smtpPass || val.smtpPass);
    }
  } catch {
    // Ignore startup hydration errors
  }
  return false;
}

export async function getMailServiceStatus() {
  if (!cachedMailConfig && !serverConfig.mail.smtpPass) {
    await hydrateMailConfigFromFirebase().catch(() => false);
  }
  const cfg = buildEffectiveMailConfig();
  return {
    configured: Boolean(cfg.smtpUser && cfg.smtpPass),
    hasAppPassword: Boolean(cfg.smtpPass),
    senderEmail: cfg.senderEmail,
    senderName: cfg.senderName,
    smtpUser: cfg.smtpUser,
    smtpHost: cfg.smtpHost,
    smtpPort: cfg.smtpPort,
    smtpSecure: cfg.smtpSecure,
    updatedAt: cfg.updatedAt || null,
    updatedByEmail: cfg.updatedByEmail || null,
  };
}

function createTransporter(cfg) {
  return nodemailer.createTransport({
    host: cfg.smtpHost,
    port: cfg.smtpPort,
    secure: cfg.smtpSecure,
    auth: {
      user: cfg.smtpUser,
      pass: cfg.smtpPass,
    },
  });
}

export async function saveMailSettings({
  actorEmployee,
  senderEmail,
  senderName,
  smtpUser,
  smtpPass,
  smtpHost,
  smtpPort,
}) {
  if (actorEmployee?.role !== 'super_admin') {
    const err = new Error('Only Super Admin can configure official portal email credentials.');
    err.statusCode = 403;
    throw err;
  }

  await hydrateMailConfigFromFirebase().catch(() => false);
  const current = buildEffectiveMailConfig();
  const nextPort = Number(smtpPort || current.smtpPort || 465) || 465;
  const cleanUser = String(smtpUser || senderEmail || current.smtpUser || 'lalsacomputers@gmail.com')
    .trim()
    .toLowerCase();
  const cleanSender = String(senderEmail || cleanUser || 'lalsacomputers@gmail.com')
    .trim()
    .toLowerCase();
  const cleanPass = String(smtpPass || '').replace(/\s+/g, '').trim() || current.smtpPass;

  if (!cleanUser.includes('@') || !cleanSender.includes('@')) {
    const err = new Error('Provide a valid official sender Gmail / email address.');
    err.statusCode = 400;
    throw err;
  }
  if (!cleanPass) {
    const err = new Error(
      'Enter the 16-digit Google App Password for lalsacomputers@gmail.com to enable sending OTP & alert emails.'
    );
    err.statusCode = 400;
    throw err;
  }

  const nextCfg = buildEffectiveMailConfig({
    smtpHost: String(smtpHost || current.smtpHost || 'smtp.gmail.com').trim(),
    smtpPort: nextPort,
    smtpSecure: nextPort === 465,
    smtpUser: cleanUser,
    smtpPass: cleanPass,
    senderEmail: cleanSender,
    senderName: String(senderName || current.senderName || 'Mana Ooru • VMS-AP Official Alerts').trim(),
    updatedAt: new Date().toISOString(),
    updatedByEmail: actorEmployee.email || null,
  });

  // Verify live SMTP authentication before persisting
  const transporter = createTransporter(nextCfg);
  try {
    await transporter.verify();
  } catch (err) {
    const authErr = new Error(
      `Gmail SMTP authentication failed for ${nextCfg.smtpUser}: ${
        err?.response || err?.message || 'Check your 16-digit App Password (without spaces).'
      }`
    );
    authErr.statusCode = 400;
    throw authErr;
  }

  const { db, configured } = getFirebaseAdmin();
  if (configured && db) {
    await db.ref('systemConfig/mailSettings').set(nextCfg);
  }
  cachedMailConfig = nextCfg;
  serverConfig.mail.smtpUser = nextCfg.smtpUser;
  serverConfig.mail.smtpPass = nextCfg.smtpPass;
  serverConfig.mail.senderEmail = nextCfg.senderEmail;
  serverConfig.mail.senderName = nextCfg.senderName;
  serverConfig.mail.smtpHost = nextCfg.smtpHost;
  serverConfig.mail.smtpPort = nextCfg.smtpPort;
  serverConfig.mail.smtpSecure = nextCfg.smtpSecure;

  persistMailEnvNonSecretDefaults(nextCfg);
  return getMailServiceStatus();
}

function wrapVmsEmailHtml({ badgeText = 'OFFICIAL PORTAL ALERT', title, greeting, bodyHtml, highlightHtml = '', footerNote = '' }) {
  return `
  <div style="margin:0;padding:28px 12px;background:#ECFDF5;background-image:linear-gradient(135deg,#F8FAFC 0%,#ECFDF5 55%,#FFFBEB 100%);font-family:'Segoe UI',Arial,sans-serif;color:#1E293B;">
    <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="max-width:600px;margin:0 auto;background:#FFFFFF;border:1px solid #BBF7D0;border-radius:16px;overflow:hidden;box-shadow:0 10px 30px rgba(20,83,45,0.10);">
      <tr>
        <td style="height:4px;background:linear-gradient(90deg,#14532D,#F59E0B,#166534);font-size:0;line-height:0;">&nbsp;</td>
      </tr>
      <tr>
        <td style="background:#14532D;background-image:linear-gradient(135deg,#14532D 0%,#166534 65%,#15803D 100%);padding:22px 26px;color:#FFFFFF;">
          <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
            <tr>
              <td style="vertical-align:middle;">
                <div style="font-size:16px;font-weight:800;letter-spacing:0.3px;color:#FFFFFF;">
                  మన ఊరు &bull; MANA OORU
                </div>
                <div style="margin-top:2px;font-size:11px;font-weight:700;color:#FCD34D;">
                  అన్ని సేవలు &bull; ఒకే చోట &nbsp;|&nbsp; VMS-AP Portal
                </div>
              </td>
              <td style="text-align:right;vertical-align:middle;">
                <span style="display:inline-block;padding:4px 10px;border-radius:999px;border:1px solid rgba(252,211,77,0.45);background:rgba(255,255,255,0.12);font-size:10px;font-weight:700;letter-spacing:0.9px;text-transform:uppercase;color:#FCD34D;">
                  ${escapeHtml(badgeText)}
                </span>
              </td>
            </tr>
          </table>
          <div style="margin-top:16px;padding-top:14px;border-top:1px solid rgba(255,255,255,0.16);font-size:20px;font-weight:800;line-height:1.3;color:#FFFFFF;">
            ${escapeHtml(title)}
          </div>
          <div style="margin-top:4px;font-size:12px;color:#D1FAE5;">
            Panchayat Raj &amp; Rural Development, Government of Andhra Pradesh
          </div>
        </td>
      </tr>
      <tr>
        <td style="padding:26px;background:#FFFFFF;">
          <p style="margin:0 0 14px;font-size:14px;font-weight:600;line-height:1.6;color:#0F172A;">
            ${escapeHtml(greeting)}
          </p>
          <div style="font-size:14px;line-height:1.65;color:#334155;">
            ${bodyHtml}
          </div>
          ${highlightHtml}
        </td>
      </tr>
      <tr>
        <td style="padding:14px 26px;background:#F0FDF4;border-top:1px solid #DCFCE7;">
          <p style="margin:0;font-size:12px;line-height:1.55;color:#475569;">
            ${escapeHtml(
              footerNote ||
                'This is an automated official notification from the Mana Ooru VMS-AP Employee Portal. Do not share OTPs or credentials with anyone.'
            )}
          </p>
        </td>
      </tr>
      <tr>
        <td style="background:#14532D;border-top:2px solid #F59E0B;padding:14px 26px;color:#ECFDF5;">
          <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
            <tr>
              <td style="font-size:11px;color:#BBF7D0;">
                &copy; 2026 Mana Ooru &bull; VMS-AP Portal
              </td>
              <td style="text-align:right;font-size:11px;font-weight:700;color:#FCD34D;">
                Developed by LALSA SHAIK
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </div>`;
}

export async function sendMail({ to, subject, text, html }) {
  if (!cachedMailConfig && !serverConfig.mail.smtpPass) {
    await hydrateMailConfigFromFirebase().catch(() => false);
  }
  const cfg = buildEffectiveMailConfig();

  const recipients = Array.isArray(to)
    ? to.map((v) => String(v || '').trim()).filter(Boolean)
    : [String(to || '').trim()].filter(Boolean);

  if (recipients.length === 0) {
    const err = new Error('Recipient email address is missing.');
    err.statusCode = 400;
    throw err;
  }

  if (!cfg.smtpUser || !cfg.smtpPass) {
    const err = new Error(
      `Email delivery from ${cfg.senderEmail} is not activated yet. Add your 16-digit Gmail App Password as SMTP_PASS in .env or in Super Admin -> Profile Settings -> Official Mail Settings.`
    );
    err.statusCode = 503;
    throw err;
  }

  const transporter = createTransporter(cfg);
  const info = await transporter.sendMail({
    from: `"${cfg.senderName}" <${cfg.senderEmail}>`,
    replyTo: cfg.senderEmail,
    to: recipients.join(', '),
    subject,
    text,
    html,
  });

  return {
    messageId: info.messageId,
    accepted: info.accepted || [],
    senderEmail: cfg.senderEmail,
  };
}

export async function sendPasswordResetOtpEmail({
  to,
  displayName = 'Employee',
  employeeId = '',
  otp,
  expiresMinutes = 10,
}) {
  const digits = String(otp || '').split('');
  const otpBoxesHtml = digits
    .map(
      (d) =>
        `<td style="padding:0 4px;"><div style="width:40px;height:48px;line-height:48px;background:#FFFFFF;border:1.5px solid #86EFAC;border-radius:10px;font-family:'Consolas','Courier New',monospace;font-size:24px;font-weight:800;color:#14532D;text-align:center;box-shadow:0 2px 6px rgba(22,101,52,0.08);">${escapeHtml(
          d
        )}</div></td>`
    )
    .join('');

  const subject = `[Mana Ooru VMS-AP] Password Reset OTP: ${otp}`;
  const text = [
    `Hello ${displayName}${employeeId ? ` (User ID: ${employeeId})` : ''},`,
    '',
    `Your 6-digit One-Time Password (OTP) to reset your Mana Ooru VMS-AP Employee Portal password is: ${otp}`,
    '',
    `This OTP is valid for ${expiresMinutes} minutes and can only be used once.`,
    'If you did not request a password reset, please ignore this email or inform your Panchayat / Super Administrator immediately.',
    '',
    'Mana Ooru • VMS-AP Official Alerts | Developed by LALSA SHAIK',
  ].join('\n');

  const highlightHtml = `
    <div style="margin:22px 0 6px;padding:20px 14px;border:1.5px dashed #166534;border-radius:14px;background:#F0FDF4;background-image:linear-gradient(135deg,#F0FDF4 0%,#ECFDF5 65%,#FFFBEB 100%);text-align:center;">
      <div style="font-size:11px;font-weight:800;letter-spacing:1.2px;text-transform:uppercase;color:#166534;">
        6-Digit Verification OTP
      </div>
      <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:12px auto 0;">
        <tr>${otpBoxesHtml}</tr>
      </table>
      <div style="margin-top:12px;font-size:12px;color:#475569;">
        Expires in <strong style="color:#14532D;">${expiresMinutes} minutes</strong> &bull; Single-use security code
      </div>
    </div>`;

  const html = wrapVmsEmailHtml({
    badgeText: 'Password Reset OTP',
    title: 'Employee Password Reset Verification',
    greeting: `Dear ${displayName}${employeeId ? ` (User ID: ${employeeId})` : ''},`,
    bodyHtml:
      '<p style="margin:0;">We received a request to reset the password for your <strong>Mana Ooru VMS-AP Employee Portal</strong> account. Enter the 6-digit OTP below on the login screen to set your new password.</p>',
    highlightHtml,
  });

  return sendMail({ to, subject, text, html });
}

export async function sendPasswordChangedAlertEmail({
  to,
  displayName = 'Employee',
  employeeId = '',
  changedAt = new Date().toISOString(),
}) {
  const formattedTime = new Date(changedAt).toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Kolkata',
  });
  const subject = '[Mana Ooru VMS-AP] Security Alert: Password Changed Successfully';
  const text = [
    `Dear ${displayName}${employeeId ? ` (User ID: ${employeeId})` : ''},`,
    '',
    `Your Mana Ooru VMS-AP Employee Portal password was changed on ${formattedTime} IST using verified email OTP.`,
    'If you did NOT authorize this password change, contact your District Manager or Super Admin immediately.',
    '',
    'Mana Ooru • VMS-AP Official Alerts | Developed by LALSA SHAIK',
  ].join('\n');

  const highlightHtml = `
    <div style="margin:18px 0 4px;padding:14px 16px;border-left:4px solid #166534;border-radius:0 10px 10px 0;background:#F0FDF4;">
      <div style="font-size:12px;font-weight:700;color:#14532D;">
        Verified Password Change Recorded
      </div>
      <div style="margin-top:4px;font-size:12px;color:#334155;">
        Updated on <strong>${escapeHtml(formattedTime)} IST</strong> via 6-digit Email OTP verification.
      </div>
    </div>`;

  const html = wrapVmsEmailHtml({
    badgeText: 'Account Security',
    title: 'Password Updated Successfully',
    greeting: `Dear ${displayName}${employeeId ? ` (User ID: ${employeeId})` : ''},`,
    bodyHtml:
      '<p style="margin:0 0 10px;">Your Employee Portal password has been updated successfully. You can now sign in with your new credentials.</p><p style="margin:0;color:#B91C1C;font-weight:600;">If you did not perform this action, please contact your Super Administrator immediately.</p>',
    highlightHtml,
  });

  return sendMail({ to, subject, text, html });
}

export async function sendEmployeeAlertEmail({
  to,
  displayName = 'Employee',
  employeeId = '',
  title,
  message,
  details = [],
  badgeText = 'EMPLOYEE PORTAL ALERT',
}) {
  const cleanDetails = Array.isArray(details)
    ? details.filter((d) => d && d.label && d.value)
    : [];

  const textLines = [
    `Dear ${displayName}${employeeId ? ` (User ID: ${employeeId})` : ''},`,
    '',
    title,
    '',
    message,
  ];
  if (cleanDetails.length > 0) {
    textLines.push('');
    for (const item of cleanDetails) {
      textLines.push(`${item.label}: ${item.value}`);
    }
  }

  const rowsHtml =
    cleanDetails.length > 0
      ? `<table style="width:100%;border-collapse:collapse;margin-top:18px;border:1px solid #BBF7D0;border-radius:10px;overflow:hidden;">
          ${cleanDetails
            .map(
              (item) => `<tr>
                <td style="padding:9px 12px;border-bottom:1px solid #DCFCE7;background:#F0FDF4;font-size:12px;font-weight:700;color:#14532D;width:38%;">${escapeHtml(
                  item.label
                )}</td>
                <td style="padding:9px 12px;border-bottom:1px solid #E2E8F0;font-size:13px;color:#0F172A;">${escapeHtml(
                  item.value
                )}</td>
              </tr>`
            )
            .join('')}
        </table>`
      : '';

  const html = wrapVmsEmailHtml({
    badgeText,
    title,
    greeting: `Dear ${displayName}${employeeId ? ` (User ID: ${employeeId})` : ''},`,
    bodyHtml: `<p style="margin:0;">${escapeHtml(message).replace(/\n/g, '<br />')}</p>`,
    highlightHtml: rowsHtml,
  });

  textLines.push('', 'Mana Ooru • VMS-AP Official Alerts | Developed by LALSA SHAIK');

  return sendMail({
    to,
    subject: `[Mana Ooru VMS-AP] ${title}`,
    text: textLines.join('\n'),
    html,
  });
}

export async function notifyPanchayatEmployeesByRole({
  districtId,
  mandalId,
  panchayatId,
  targetRoles = [],
  title,
  message,
  details = [],
  badgeText = 'ACTION REQUIRED ALERT',
}) {
  try {
    const status = await getMailServiceStatus();
    if (!status.configured) return { skipped: true, reason: 'mail_not_configured' };

    const { db, configured } = getFirebaseAdmin();
    if (!configured || !db) return { skipped: true, reason: 'db_unavailable' };

    const empSnap = await db.ref('employees').get().catch(() => null);
    if (!empSnap?.exists()) return { sent: 0 };

    const norm = (v) => String(v || '').trim().toLowerCase();
    const rolesSet = new Set((Array.isArray(targetRoles) ? targetRoles : [targetRoles]).map(norm));

    const recipients = Object.values(empSnap.val()).filter((emp) => {
      if (!emp || !emp.email) return false;
      if (norm(emp.status || 'active') !== 'active') return false;
      if (norm(emp.officeStatus || 'posted') === 'relieved') return false;
      const empRole = norm(normalizeRoleKey(emp.role));
      if (!rolesSet.has(empRole)) return false;
      const empVillage = emp.villageId || emp.panchayatId;
      return (
        norm(emp.districtId) === norm(districtId) &&
        norm(emp.mandalId) === norm(mandalId) &&
        norm(empVillage) === norm(panchayatId)
      );
    });

    if (recipients.length === 0) return { sent: 0 };

    await Promise.allSettled(
      recipients.map((emp) =>
        sendEmployeeAlertEmail({
          to: emp.email,
          displayName: emp.displayName || emp.roleLabel || 'Employee',
          employeeId: emp.employeeId || '',
          title,
          message,
          details,
          badgeText,
        })
      )
    );
    return { sent: recipients.length };
  } catch {
    return { sent: 0 };
  }
}

export default {
  hydrateMailConfigFromFirebase,
  getMailServiceStatus,
  saveMailSettings,
  sendMail,
  sendPasswordResetOtpEmail,
  sendPasswordChangedAlertEmail,
  sendEmployeeAlertEmail,
  notifyPanchayatEmployeesByRole,
};
