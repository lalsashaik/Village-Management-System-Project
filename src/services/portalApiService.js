import { auth } from '../config/firebase';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

async function requestPortalApi(path, options = {}) {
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

export async function fetchRoleDashboardSummary() {
  return requestPortalApi('/portal/dashboard');
}

export async function fetchVerificationQueue(filters = {}) {
  const params = new URLSearchParams();
  if (filters.status) params.set('status', filters.status);
  if (filters.kind) params.set('kind', filters.kind);
  const data = await requestPortalApi(`/portal/verification?${params.toString()}`);
  return data.items || [];
}

export async function fetchCentralModuleRecords(moduleKey, search = '') {
  const params = new URLSearchParams();
  if (search) params.set('search', search);
  const data = await requestPortalApi(
    `/portal/records/${encodeURIComponent(moduleKey)}?${params.toString()}`
  );
  return data.records || [];
}

export async function saveCentralModuleRecord(moduleKey, payload) {
  const data = await requestPortalApi(`/portal/records/${encodeURIComponent(moduleKey)}`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return data.record;
}

export async function deleteCentralModuleRecord(moduleKey, recordId) {
  return requestPortalApi(
    `/portal/records/${encodeURIComponent(moduleKey)}/${encodeURIComponent(recordId)}`,
    { method: 'DELETE' }
  );
}

export async function saveEducationRecordFormData(formData) {
  const data = await requestPortalApi('/portal/education', {
    method: 'POST',
    body: formData,
  });
  return data.record;
}

export async function fetchPublicEducationDirectory({
  districtId = '',
  mandalId = '',
  panchayatId = '',
} = {}) {
  const params = new URLSearchParams();
  if (districtId) params.set('districtId', districtId);
  if (mandalId) params.set('mandalId', mandalId);
  if (panchayatId) params.set('panchayatId', panchayatId);
  const res = await fetch(`${API_BASE}/api/public/education?${params.toString()}`);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Unable to load education directory (HTTP ${res.status}).`);
  }
  return data;
}

export async function fetchPublicFacilitiesDirectory({
  districtId = '',
  mandalId = '',
  panchayatId = '',
} = {}) {
  const params = new URLSearchParams();
  if (districtId) params.set('districtId', districtId);
  if (mandalId) params.set('mandalId', mandalId);
  if (panchayatId) params.set('panchayatId', panchayatId);
  const res = await fetch(`${API_BASE}/api/public/facilities?${params.toString()}`);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Unable to load facilities directory (HTTP ${res.status}).`);
  }
  return data;
}

export async function fetchEmployeeFacilities({ categoryKey = 'education', search = '' } = {}) {
  const params = new URLSearchParams({ category: categoryKey });
  if (search) params.set('search', search);
  const data = await requestPortalApi(`/portal/facilities?${params.toString()}`);
  return data.records || [];
}

export async function saveEmployeeFacilityFormData(formData) {
  const data = await requestPortalApi('/portal/facilities', {
    method: 'POST',
    body: formData,
  });
  return data.record;
}

export async function deleteEmployeeFacilityApi(categoryKey, recordId) {
  return requestPortalApi(
    `/portal/facilities/${encodeURIComponent(categoryKey)}/${encodeURIComponent(recordId)}`,
    { method: 'DELETE' }
  );
}

export async function fetchAnalyticsOverview(filters = {}) {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '' && v !== 'All') {
      params.set(k, v);
    }
  });
  return requestPortalApi(`/portal/analytics?${params.toString()}`);
}

export async function fetchScopedReport(reportType, filters = {}) {
  const params = new URLSearchParams({ reportType });
  Object.entries(filters).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '' && v !== 'All') {
      params.set(k, v);
    }
  });
  return requestPortalApi(`/portal/reports?${params.toString()}`);
}

export async function transitionComplaintRecord(payload) {
  return requestPortalApi('/portal/complaints/transition', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function fetchLocationMappingMaster() {
  return requestPortalApi('/mapping/master');
}

export async function saveGeographyMappingNode(payload) {
  return requestPortalApi('/mapping/geography', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function deleteGeographyMappingNode(payload) {
  return requestPortalApi('/mapping/geography', {
    method: 'DELETE',
    body: JSON.stringify(payload),
  });
}

export async function saveConstituencyMappingRecord(payload) {
  return requestPortalApi('/mapping/constituency', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function deleteConstituencyMappingRecord(payload) {
  return requestPortalApi('/mapping/constituency', {
    method: 'DELETE',
    body: JSON.stringify(payload),
  });
}

/* ==================== HIERARCHICAL WEB MANAGEMENT API ==================== */

export async function fetchWebManagementState(scopeParams = {}) {
  const params = new URLSearchParams();
  Object.entries(scopeParams).forEach(([k, v]) => {
    if (v) params.set(k, v);
  });
  return requestPortalApi(`/web-management?${params.toString()}`);
}

export async function uploadWebCarouselSlide({ formData }) {
  const user = auth.currentUser;
  if (!user) throw new Error('Employee authentication required.');
  const token = await user.getIdToken();
  const res = await fetch(`${API_BASE}/api/web-management/carousel`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: formData,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Failed to upload carousel slide (HTTP ${res.status}).`);
  return data.slide;
}

export async function deleteWebCarouselSlide(slideId, scopeParams = {}) {
  const params = new URLSearchParams();
  Object.entries(scopeParams).forEach(([k, v]) => v && params.set(k, v));
  return requestPortalApi(
    `/web-management/carousel/${encodeURIComponent(slideId)}?${params.toString()}`,
    { method: 'DELETE' }
  );
}

export async function uploadVillageGalleryImage({ formData }) {
  const user = auth.currentUser;
  if (!user) throw new Error('Employee authentication required.');
  const token = await user.getIdToken();
  const res = await fetch(`${API_BASE}/api/web-management/gallery`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: formData,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Failed to upload gallery photo (HTTP ${res.status}).`);
  return data.item;
}

export async function deleteVillageGalleryImage(imageId, scopeParams = {}) {
  const params = new URLSearchParams();
  Object.entries(scopeParams).forEach(([k, v]) => v && params.set(k, v));
  return requestPortalApi(
    `/web-management/gallery/${encodeURIComponent(imageId)}?${params.toString()}`,
    { method: 'DELETE' }
  );
}

export async function saveWebScrollingRibbon(payload) {
  const data = await requestPortalApi('/web-management/ticker', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return data.message;
}

export async function deleteWebScrollingRibbon(messageId, scopeParams = {}) {
  const params = new URLSearchParams();
  Object.entries(scopeParams).forEach(([k, v]) => v && params.set(k, v));
  return requestPortalApi(
    `/web-management/ticker/${encodeURIComponent(messageId)}?${params.toString()}`,
    { method: 'DELETE' }
  );
}

export async function saveWebHomepageOverviewApi(payload) {
  const data = await requestPortalApi('/web-management/homepage-overview', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return data.overview;
}

export async function saveWebPageSectionApi(pageKey, payload) {
  const data = await requestPortalApi(`/web-management/page/${encodeURIComponent(pageKey)}`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return data.page;
}

export async function saveWebFacilityApi(payload) {
  const data = await requestPortalApi('/web-management/facilities', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return data.item;
}

export async function deleteWebFacilityApi(itemId, scopeParams = {}) {
  const params = new URLSearchParams();
  Object.entries(scopeParams).forEach(([k, v]) => v && params.set(k, v));
  return requestPortalApi(
    `/web-management/facilities/${encodeURIComponent(itemId)}?${params.toString()}`,
    { method: 'DELETE' }
  );
}

export async function saveWebContactApi(payload) {
  const data = await requestPortalApi('/web-management/contacts', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return data.item;
}

export async function deleteWebContactApi(itemId, scopeParams = {}) {
  const params = new URLSearchParams();
  Object.entries(scopeParams).forEach(([k, v]) => v && params.set(k, v));
  return requestPortalApi(
    `/web-management/contacts/${encodeURIComponent(itemId)}?${params.toString()}`,
    { method: 'DELETE' }
  );
}

export async function fetchPublicAboutPanchayat({ districtId, mandalId, panchayatId }) {
  const params = new URLSearchParams();
  if (districtId) params.set('districtId', districtId);
  if (mandalId) params.set('mandalId', mandalId);
  if (panchayatId) params.set('panchayatId', panchayatId);
  const res = await fetch(`${API_BASE}/api/public/about-panchayat?${params.toString()}`);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Failed to load About Panchayat details.');
  return data;
}

export async function fetchEmployeeAboutPanchayat(scopeParams = {}) {
  const params = new URLSearchParams();
  Object.entries(scopeParams).forEach(([k, v]) => v && params.set(k, v));
  return requestPortalApi(`/web-management/about-panchayat?${params.toString()}`);
}

export async function saveEmployeeAboutPanchayat(payload) {
  return requestPortalApi('/web-management/about-panchayat', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}
