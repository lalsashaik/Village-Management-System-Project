import { auth } from '../config/firebase';
import {
  deleteDriveFileMetadataRtdb,
  fetchAuditLogsRtdb,
  fetchDriveFilesRtdb,
  fetchDrivePreviewUrlRtdb,
  fetchDriveStatusRtdb,
  fetchKnownDriveFoldersRtdb,
  getActiveEmployeeSession,
  replaceDriveFileRtdb,
  runWithRtdbFallback,
  transitionDriveFileRtdb,
  uploadDriveFilesRtdb,
} from './employeeRtdbFallback';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

function apiUrl(path) {
  return `${API_BASE}/api${path.startsWith('/') ? path : `/${path}`}`;
}

async function getBearerToken() {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('You must sign in to the Employee Portal first.');
  }
  return user.getIdToken();
}

async function requestJson(path, options = {}) {
  const token = await getBearerToken();
  let response;
  try {
    response = await fetch(apiUrl(path), {
      ...options,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(options.body && !(options.body instanceof FormData)
          ? { 'Content-Type': 'application/json' }
          : {}),
        ...(options.headers || {}),
      },
    });
  } catch (networkErr) {
    const err = new Error(networkErr?.message || 'Network connection to Drive backend failed.');
    err.isNetworkError = true;
    throw err;
  }

  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    const err = new Error('Backend API server is not reachable on this host.');
    err.isNetworkError = true;
    throw err;
  }

  const data = await response.json().catch(() => null);
  if (!response.ok || !data) {
    const err = new Error(data?.error || `Request failed with HTTP ${response.status}`);
    err.status = response.status;
    throw err;
  }
  return data;
}

export async function fetchEmployeeProfileFromServer() {
  return runWithRtdbFallback(
    async () => {
      const data = await requestJson('/employee/me');
      return data.employee;
    },
    () => getActiveEmployeeSession()
  );
}

export async function fetchDriveStatus() {
  return runWithRtdbFallback(
    () => requestJson('/drive/status'),
    () => fetchDriveStatusRtdb()
  );
}

export async function startGoogleDriveOAuth() {
  return runWithRtdbFallback(
    () => requestJson('/drive/oauth/url'),
    () => {
      throw new Error(
        'Google Drive OAuth connection requires the Express API server (run locally via `npm run dev` or deploy `render.yaml` and set VITE_API_BASE_URL).'
      );
    }
  );
}

export async function fetchKnownDriveFolders() {
  return runWithRtdbFallback(
    async () => {
      const data = await requestJson('/drive/folders');
      return data.folders || [];
    },
    () => fetchKnownDriveFoldersRtdb()
  );
}

export async function fetchDriveFiles(filters = {}) {
  return runWithRtdbFallback(
    async () => {
      const params = new URLSearchParams();
      Object.entries(filters).forEach(([k, v]) => {
        if (v && v !== 'All') params.set(k, v);
      });
      const qs = params.toString();
      const data = await requestJson(`/drive/files${qs ? `?${qs}` : ''}`);
      return data.files || [];
    },
    () => fetchDriveFilesRtdb(filters)
  );
}

/**
 * Uses XMLHttpRequest so callers receive live upload progress percentage (0-100).
 */
export async function uploadDriveFilesWithProgress({ formData, onProgress }) {
  return runWithRtdbFallback(
    async () => {
      const token = await getBearerToken();

      return new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('POST', apiUrl('/drive/files/upload'));
        xhr.setRequestHeader('Authorization', `Bearer ${token}`);

        xhr.upload.onprogress = (event) => {
          if (event.lengthComputable && typeof onProgress === 'function') {
            const pct = Math.round((event.loaded / event.total) * 100);
            onProgress(pct);
          }
        };

        xhr.onload = () => {
          try {
            const parsed = JSON.parse(xhr.responseText || '{}');
            if (xhr.status >= 200 && xhr.status < 300) {
              resolve(parsed);
            } else {
              reject(new Error(parsed.error || `Upload failed (HTTP ${xhr.status}).`));
            }
          } catch {
            const err = new Error(`Unexpected response from server (HTTP ${xhr.status}).`);
            err.isNetworkError = true;
            reject(err);
          }
        };

        xhr.onerror = () => {
          const err = new Error('Network error while uploading to Google Drive backend.');
          err.isNetworkError = true;
          reject(err);
        };

        xhr.send(formData);
      });
    },
    () => uploadDriveFilesRtdb(formData, onProgress)
  );
}

export async function replaceDriveFileWithProgress({
  fileId,
  file,
  title,
  description,
  onProgress,
}) {
  return runWithRtdbFallback(
    async () => {
      const token = await getBearerToken();
      const formData = new FormData();
      formData.append('file', file);
      if (title !== undefined) formData.append('title', title);
      if (description !== undefined) formData.append('description', description);

      return new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('PUT', apiUrl(`/drive/files/${encodeURIComponent(fileId)}/replace`));
        xhr.setRequestHeader('Authorization', `Bearer ${token}`);

        xhr.upload.onprogress = (event) => {
          if (event.lengthComputable && typeof onProgress === 'function') {
            onProgress(Math.round((event.loaded / event.total) * 100));
          }
        };

        xhr.onload = () => {
          try {
            const parsed = JSON.parse(xhr.responseText || '{}');
            if (xhr.status >= 200 && xhr.status < 300) {
              resolve(parsed.file);
            } else {
              reject(new Error(parsed.error || `Replacement failed (HTTP ${xhr.status}).`));
            }
          } catch {
            const err = new Error(`Unexpected response from server (HTTP ${xhr.status}).`);
            err.isNetworkError = true;
            reject(err);
          }
        };

        xhr.onerror = () => {
          const err = new Error('Network error while replacing file in Google Drive.');
          err.isNetworkError = true;
          reject(err);
        };

        xhr.send(formData);
      });
    },
    () => replaceDriveFileRtdb({ fileId, file, title, description, onProgress })
  );
}

export async function transitionDriveFileWorkflow({ fileId, action, visibility, remarks }) {
  return runWithRtdbFallback(
    async () => {
      const data = await requestJson(`/drive/files/${encodeURIComponent(fileId)}/transition`, {
        method: 'POST',
        body: JSON.stringify({ action, visibility, remarks }),
      });
      return data.file;
    },
    () => transitionDriveFileRtdb({ fileId, action, visibility, remarks })
  );
}

export async function deleteDriveFile(fileId) {
  return runWithRtdbFallback(
    () =>
      requestJson(`/drive/files/${encodeURIComponent(fileId)}`, {
        method: 'DELETE',
      }),
    () => deleteDriveFileMetadataRtdb(fileId)
  );
}

export async function fetchEmployeePreviewBlobUrl(fileId, download = false) {
  return runWithRtdbFallback(
    async () => {
      const token = await getBearerToken();
      const response = await fetch(
        apiUrl(`/drive/files/${encodeURIComponent(fileId)}/preview${download ? '?download=1' : ''}`),
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      const ct = String(response.headers.get('content-type') || '').toLowerCase();
      if (ct.includes('text/html')) {
        const err = new Error('Drive API preview endpoint not hosted on static server.');
        err.isNetworkError = true;
        throw err;
      }
      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || `Unable to preview file (HTTP ${response.status}).`);
      }
      const blob = await response.blob();
      return URL.createObjectURL(blob);
    },
    () => fetchDrivePreviewUrlRtdb(fileId, download)
  );
}

export async function fetchAuditLogs(filters = {}) {
  return runWithRtdbFallback(
    async () => {
      const params = new URLSearchParams();
      if (filters.fileId) params.set('fileId', filters.fileId);
      if (filters.limit) params.set('limit', String(filters.limit));
      const qs = params.toString();
      const data = await requestJson(`/drive/audit-logs${qs ? `?${qs}` : ''}`);
      return data.logs || [];
    },
    () => fetchAuditLogsRtdb(filters)
  );
}
