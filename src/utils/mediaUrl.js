const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

export function extractDriveFileId(rawUrl = '') {
  const str = String(rawUrl || '').trim();
  if (!str) return '';
  const apiMatch = str.match(/\/api\/drive\/(?:public\/media|employee-media)\/([A-Za-z0-9_-]+)/);
  if (apiMatch) return apiMatch[1];
  const drivePathMatch = str.match(/drive\.google\.com\/file\/d\/([A-Za-z0-9_-]+)/);
  if (drivePathMatch) return drivePathMatch[1];
  const lh3Match = str.match(/lh3\.googleusercontent\.com\/d\/([A-Za-z0-9_-]+)/);
  if (lh3Match) return lh3Match[1];
  const idParamMatch = str.match(/[?&]id=([A-Za-z0-9_-]+)/);
  if (idParamMatch && str.includes('drive.google.com')) return idParamMatch[1];
  return '';
}

export function canUseBackendMediaProxy() {
  if (API_BASE) return true;
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname;
  return host === 'localhost' || host === '127.0.0.1';
}

/**
 * Resolves public image/media URLs cleanly for BOTH local dev (`/api/drive/public/media/:id` proxy)
 * and static Firebase Hosting (`https://lh3.googleusercontent.com/d/:id=w1600` direct Google Drive CDN).
 */
export function resolvePublicMediaUrl(rawUrl, fallbackDriveFileId = '') {
  const clean = String(rawUrl || '').trim();
  const extractedId = extractDriveFileId(clean) || String(fallbackDriveFileId || '').trim();

  if (!extractedId) {
    return clean || null;
  }

  if (canUseBackendMediaProxy()) {
    return clean.startsWith('/api/drive/public/media/')
      ? `${API_BASE}${clean}`
      : `${API_BASE}/api/drive/public/media/${encodeURIComponent(extractedId)}`;
  }

  return `https://lh3.googleusercontent.com/d/${encodeURIComponent(extractedId)}=w1600`;
}

export function getDriveFallbackThumbnailUrl(rawUrl, fallbackDriveFileId = '') {
  const extractedId = extractDriveFileId(rawUrl) || String(fallbackDriveFileId || '').trim();
  if (!extractedId) return null;
  return `https://drive.google.com/thumbnail?id=${encodeURIComponent(extractedId)}&sz=w1600`;
}
