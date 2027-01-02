import { ref, get, query, orderByChild, equalTo } from 'firebase/database';
import { auth, database } from '../config/firebase';
import { fetchApiJsonOrNull } from '../utils/apiResponse';
import {
  deleteEmployeeEditorialRtdb,
  fetchEmployeeEditorialRecordsRtdb,
  runWithRtdbFallback,
  saveEmployeeEditorialRtdb,
  transitionEditorialRecordRtdb,
} from './employeeRtdbFallback';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

export const ANNOUNCEMENT_CATEGORIES = [
  'All',
  'Government Announcements',
  'Panchayat Announcements',
  'Village Notices',
  'Government Scheme Updates',
  'Public Service Announcements',
  'Important Administrative Notices',
  'Emergency Announcements',
  'Public Awareness Messages',
];

export const NEWS_EVENT_CATEGORIES = [
  'All',
  'Village Development News',
  'Government Programme Updates',
  'Panchayat Activities',
  'Public Meetings',
  'Gram Sabha Meetings',
  'Awareness Programmes',
  'Health Camps',
  'Agriculture Programmes',
  'Educational Events',
  'Government Visits',
  'Community Development Activities',
];

export const EDITORIAL_STATUS_BADGES = {
  draft: { label: 'Draft', className: 'bg-slate-100 text-slate-700 border-slate-200' },
  submitted: { label: 'Submitted', className: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  verified: { label: 'Verified', className: 'bg-sky-50 text-sky-700 border-sky-200' },
  approved: { label: 'Approved', className: 'bg-amber-50 text-amber-800 border-amber-200' },
  published: { label: 'Published', className: 'bg-emerald-50 text-[#166534] border-emerald-200' },
  rejected: { label: 'Rejected', className: 'bg-red-50 text-red-700 border-red-200' },
  archived: { label: 'Archived', className: 'bg-slate-200 text-slate-600 border-slate-300' },
  expired: { label: 'Expired', className: 'bg-orange-50 text-orange-700 border-orange-200' },
};

function apiUrl(path) {
  return `${API_BASE}/api${path.startsWith('/') ? path : `/${path}`}`;
}

async function getBearerToken() {
  const user = auth.currentUser;
  if (!user) throw new Error('Employee authentication required.');
  return user.getIdToken();
}

async function authJsonRequest(path, options = {}) {
  const token = await getBearerToken();
  let res;
  try {
    res = await fetch(apiUrl(path), {
      ...options,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(options.body && !(options.body instanceof FormData)
          ? { 'Content-Type': 'application/json' }
          : {}),
        ...(options.headers || {}),
      },
    });
  } catch (netErr) {
    const err = new Error(netErr?.message || 'API server unreachable.');
    err.isNetworkError = true;
    throw err;
  }
  const ct = String(res.headers.get('content-type') || '').toLowerCase();
  if (!ct.includes('application/json')) {
    const err = new Error('Backend API server is not reachable on this host.');
    err.isNetworkError = true;
    throw err;
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (HTTP ${res.status}).`);
  }
  return data;
}

function filterPublicEditorialItems(rawMap, { districtId, mandalId, panchayatId } = {}) {
  if (!rawMap || typeof rawMap !== 'object') return [];
  const nowMs = Date.now();

  return Object.entries(rawMap)
    .map(([key, item]) => ({
      recordId: item?.recordId || item?.notificationId || key,
      ...item,
    }))
    .filter((item) => {
      const status = String(item.publicationStatus || item.status || '').toLowerCase();
      if (status !== 'published') return false;
      if (String(item.visibility || '').toLowerCase() !== 'public') return false;

      if (item.publishedAt) {
        const pubMs = Date.parse(item.publishedAt);
        if (!Number.isNaN(pubMs) && pubMs > nowMs) return false;
      }
      if (item.expiryAt) {
        const expMs = Date.parse(item.expiryAt);
        if (!Number.isNaN(expMs) && expMs <= nowMs) return false;
      }

      if (panchayatId) {
        const isStateWide =
          item.scopeLevel === 'state' || item.scopeLevel === 'higher_admin';
        const matchesVillage =
          item.panchayatId === panchayatId || item.villageId === panchayatId;
        const matchesMandal = item.mandalId === mandalId && item.scopeLevel === 'mandal';
        const matchesDist = item.districtId === districtId && item.scopeLevel === 'district';
        if (!isStateWide && !matchesVillage && !matchesMandal && !matchesDist) return false;
      } else {
        if (districtId && item.districtId !== districtId) return false;
        if (mandalId && item.mandalId !== mandalId) return false;
      }
      return true;
    })
    .sort((a, b) => Date.parse(b.publishedAt || b.createdAt || 0) - Date.parse(a.publishedAt || a.createdAt || 0));
}

/**
 * Fetches published, non-expired Public Announcements from Firebase RTDB
 * (falling back cleanly to `/api/public/announcements` when direct RTDB rules are pending).
 */
export async function fetchPublicAnnouncements({ districtId, mandalId, panchayatId } = {}) {
  try {
    const q = query(
      ref(database, 'vms/notifications'),
      orderByChild('visibility'),
      equalTo('public')
    );
    const snap = await get(q);
    if (snap.exists()) {
      return {
        items: filterPublicEditorialItems(snap.val(), { districtId, mandalId, panchayatId }),
        error: null,
      };
    }
  } catch {
    // Fallback to public API endpoint
  }

  const qs = new URLSearchParams();
  if (districtId) qs.set('districtId', districtId);
  if (mandalId) qs.set('mandalId', mandalId);
  if (panchayatId) qs.set('panchayatId', panchayatId);
  const json = await fetchApiJsonOrNull(apiUrl(`/public/announcements?${qs.toString()}`));
  if (json) {
    return { items: json.items || [], error: null };
  }

  return { items: [], error: null };
}

/**
 * Fetches published Public News & Events from Firebase RTDB
 * (or `/api/public/news-events`).
 */
export async function fetchPublicNewsEvents({ districtId, mandalId, panchayatId } = {}) {
  try {
    const q = query(
      ref(database, 'vms/newsEvents'),
      orderByChild('visibility'),
      equalTo('public')
    );
    const snap = await get(q);
    if (snap.exists()) {
      return {
        items: filterPublicEditorialItems(snap.val(), { districtId, mandalId, panchayatId }),
        error: null,
      };
    }
  } catch {
    // Fallback to public API endpoint
  }

  const qs = new URLSearchParams();
  if (districtId) qs.set('districtId', districtId);
  if (mandalId) qs.set('mandalId', mandalId);
  if (panchayatId) qs.set('panchayatId', panchayatId);
  const json = await fetchApiJsonOrNull(apiUrl(`/public/news-events?${qs.toString()}`));
  if (json) {
    return { items: json.items || [], error: null };
  }

  return { items: [], error: null };
}

// ============================================================================
// EMPLOYEE PORTAL API OPERATIONS
// ============================================================================

export async function fetchEmployeeEditorialRecords(moduleType, filters = {}) {
  return runWithRtdbFallback(
    async () => {
      const params = new URLSearchParams({ moduleType });
      Object.entries(filters).forEach(([k, v]) => {
        if (v && v !== 'All') params.set(k, v);
      });
      const data = await authJsonRequest(`/content/records?${params.toString()}`);
      return data.records || [];
    },
    () => fetchEmployeeEditorialRecordsRtdb(moduleType, filters)
  );
}

export async function createEmployeeEditorialRecord(formData) {
  return runWithRtdbFallback(
    async () => {
      const data = await authJsonRequest('/content/records', {
        method: 'POST',
        body: formData,
      });
      return data.record;
    },
    () => saveEmployeeEditorialRtdb(null, null, formData, true)
  );
}

export async function updateEmployeeEditorialRecord(moduleType, recordId, formData) {
  return runWithRtdbFallback(
    async () => {
      const data = await authJsonRequest(
        `/content/records/${encodeURIComponent(moduleType)}/${encodeURIComponent(recordId)}`,
        {
          method: 'PUT',
          body: formData,
        }
      );
      return data.record;
    },
    () => saveEmployeeEditorialRtdb(moduleType, recordId, formData, false)
  );
}

export async function replaceEditorialRecordAttachment(moduleType, recordId, fileId, file) {
  const formData = new FormData();
  formData.append('file', file);
  const data = await authJsonRequest(
    `/content/records/${encodeURIComponent(moduleType)}/${encodeURIComponent(
      recordId
    )}/attachments/${encodeURIComponent(fileId)}/replace`,
    {
      method: 'PUT',
      body: formData,
    }
  );
  return data.record;
}

export async function deleteEditorialRecordAttachment(moduleType, recordId, fileId) {
  const data = await authJsonRequest(
    `/content/records/${encodeURIComponent(moduleType)}/${encodeURIComponent(
      recordId
    )}/attachments/${encodeURIComponent(fileId)}`,
    { method: 'DELETE' }
  );
  return data.record;
}

export async function transitionEditorialRecord(moduleType, recordId, action, remarks = '') {
  return runWithRtdbFallback(
    async () => {
      const data = await authJsonRequest(
        `/content/records/${encodeURIComponent(moduleType)}/${encodeURIComponent(recordId)}/transition`,
        {
          method: 'POST',
          body: JSON.stringify({ action, remarks }),
        }
      );
      return data.record;
    },
    () => transitionEditorialRecordRtdb(moduleType, recordId, action, remarks)
  );
}

export async function deleteEmployeeEditorialRecord(moduleType, recordId) {
  return runWithRtdbFallback(
    () =>
      authJsonRequest(
        `/content/records/${encodeURIComponent(moduleType)}/${encodeURIComponent(recordId)}`,
        { method: 'DELETE' }
      ),
    () => deleteEmployeeEditorialRtdb(moduleType, recordId)
  );
}
