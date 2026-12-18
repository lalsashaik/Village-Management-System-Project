import { auth } from '../config/firebase';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

export async function fetchPublicAdministrationDirectory({
  districtId = '',
  mandalId = '',
  panchayatId = '',
} = {}) {
  const qs = new URLSearchParams();
  if (districtId) qs.set('districtId', districtId);
  if (mandalId) qs.set('mandalId', mandalId);
  if (panchayatId) qs.set('panchayatId', panchayatId);

  const res = await fetch(`${API_BASE}/api/public/administration?${qs.toString()}`);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Unable to load administration directory (HTTP ${res.status}).`);
  }
  return data;
}

async function requestAdminApi(path, options = {}) {
  const user = auth.currentUser;
  if (!user) throw new Error('Employee authentication required.');
  const token = await user.getIdToken();

  const res = await fetch(`${API_BASE}/api${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(options.body && !(options.body instanceof FormData)
        ? { 'Content-Type': 'application/json' }
        : {}),
      ...(options.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (HTTP ${res.status}).`);
  }
  return data;
}

export async function fetchConstituenciesList() {
  return requestAdminApi('/administration/constituencies');
}

export async function fetchAdministrationRecords(params = {}) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v) qs.set(k, v);
  });
  const data = await requestAdminApi(`/administration/records?${qs.toString()}`);
  return data.records || [];
}

export async function saveAdministrationRecord(formData) {
  const data = await requestAdminApi('/administration/records', {
    method: 'POST',
    body: formData,
  });
  return data.record;
}

export async function deleteAdministrationRecord(level, recordId, params = {}) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v) qs.set(k, v);
  });
  return requestAdminApi(
    `/administration/records/${encodeURIComponent(level)}/${encodeURIComponent(
      recordId
    )}?${qs.toString()}`,
    { method: 'DELETE' }
  );
}
