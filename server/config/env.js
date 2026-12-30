import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..', '..');

dotenv.config({ path: path.join(projectRoot, '.env') });

const maxMb = Number(process.env.DRIVE_MAX_FILE_SIZE_MB || 10);

export const serverConfig = {
  projectRoot,
  port: Number(process.env.DRIVE_API_PORT || process.env.PORT || 5001),
  frontendOrigin: process.env.FRONTEND_ORIGIN || 'http://localhost:5173',
  publicApiBaseUrl: (process.env.PUBLIC_API_BASE_URL || '').replace(/\/+$/, ''),
  firebase: {
    projectId: process.env.VITE_FIREBASE_PROJECT_ID || 'vms-ap',
    databaseURL:
      process.env.FIREBASE_DATABASE_URL ||
      process.env.VITE_FIREBASE_DATABASE_URL ||
      'https://vms-ap-default-rtdb.asia-southeast1.firebasedatabase.app',
    serviceAccountPath: process.env.GOOGLE_APPLICATION_CREDENTIALS || '',
    serviceAccountJson: process.env.FIREBASE_SERVICE_ACCOUNT_JSON || '',
  },
  drive: {
    authMode: (process.env.GOOGLE_DRIVE_AUTH_MODE || 'oauth2').toLowerCase(),
    rootFolderId: (process.env.VMS_DRIVE_ROOT_FOLDER_ID || '').trim(),
    rootFolderName: (process.env.VMS_DRIVE_ROOT_FOLDER_NAME || 'VMS-AP').trim(),
    clientId: (process.env.GOOGLE_CLIENT_ID || '').trim(),
    clientSecret: (process.env.GOOGLE_CLIENT_SECRET || '').trim(),
    redirectUri:
      (process.env.GOOGLE_REDIRECT_URI || '').trim() ||
      `http://localhost:${Number(process.env.DRIVE_API_PORT || 5001)}/api/drive/oauth/callback`,
    refreshToken: (process.env.GOOGLE_DRIVE_REFRESH_TOKEN || '').trim(),
    tokenStorePath: path.join(projectRoot, 'server', '.drive-oauth-tokens.json'),
    serviceAccountKey: (process.env.GOOGLE_DRIVE_SERVICE_ACCOUNT_KEY || '').trim(),
  },
  uploads: {
    maxFileSizeMb: Number.isFinite(maxMb) && maxMb > 0 ? maxMb : 10,
    maxFileSizeBytes: (Number.isFinite(maxMb) && maxMb > 0 ? maxMb : 10) * 1024 * 1024,
    maxFilesPerBatch: 10,
  },
  mail: {
    smtpHost: (process.env.SMTP_HOST || 'smtp.gmail.com').trim(),
    smtpPort: Number(process.env.SMTP_PORT || 465),
    smtpSecure: String(process.env.SMTP_SECURE || 'true').toLowerCase() !== 'false',
    smtpUser: (process.env.SMTP_USER || process.env.MAIL_FROM_EMAIL || 'lalsacomputers@gmail.com')
      .trim()
      .toLowerCase(),
    smtpPass: (process.env.SMTP_PASS || '').replace(/\s+/g, '').trim(),
    senderEmail: (process.env.MAIL_FROM_EMAIL || process.env.SMTP_USER || 'lalsacomputers@gmail.com')
      .trim()
      .toLowerCase(),
    senderName: (process.env.MAIL_FROM_NAME || 'Mana Ooru • VMS-AP Official Alerts').trim(),
  },
};

export default serverConfig;
