import crypto from 'node:crypto';
import { serverConfig } from './env.js';

function getSigningSecret() {
  return (
    serverConfig.googleOAuth?.clientSecret ||
    serverConfig.firebase?.serviceAccountJson ||
    serverConfig.firebase?.projectId ||
    'vms-ap-internal-media-key'
  );
}

export function createEmployeeMediaSignature(fileId, expMs) {
  return crypto
    .createHmac('sha256', getSigningSecret())
    .update(`${String(fileId)}:${String(expMs)}`)
    .digest('hex');
}

export function verifyEmployeeMediaSignature(fileId, expMs, sig) {
  if (!fileId || !expMs || !sig) return false;
  const expiry = Number(expMs);
  if (!Number.isFinite(expiry) || Date.now() > expiry) return false;
  const expected = createEmployeeMediaSignature(fileId, expiry);
  try {
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(String(sig)));
  } catch {
    return false;
  }
}

export function signEmployeeMediaUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return rawUrl;
  const match = rawUrl.match(/^\/api\/drive\/(?:employee-media|public\/media)\/([^/?#]+)/);
  if (!match) return rawUrl;
  const fileId = decodeURIComponent(match[1]);
  const exp = Date.now() + 12 * 60 * 60 * 1000;
  const sig = createEmployeeMediaSignature(fileId, exp);
  const prefix = serverConfig.publicApiBaseUrl || '';
  return `${prefix}/api/drive/employee-media/${encodeURIComponent(fileId)}?exp=${exp}&sig=${sig}`;
}
