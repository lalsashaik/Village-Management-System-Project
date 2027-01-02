import { equalTo, get, orderByChild, query, ref } from 'firebase/database';
import { auth, database } from '../config/firebase';
import { fetchApiJsonOrNull } from '../utils/apiResponse';
import { resolvePublicMediaUrl } from '../utils/mediaUrl';
import { fetchPublicAdministrationDirectory } from './administrationApiService';
import {
  deleteCentralModuleRecordRtdb,
  deleteEmployeeFacilityRtdb,
  deleteVillageGalleryImageRtdb,
  deleteWebCarouselSlideRtdb,
  deleteWebContactRtdb,
  deleteWebFacilityRtdb,
  deleteWebPopupBannerRtdb,
  deleteWebTickerRtdb,
  fetchAnalyticsOverviewRtdb,
  fetchCentralModuleRecordsRtdb,
  fetchEmployeeAboutPanchayatRtdb,
  fetchEmployeeFacilitiesRtdb,
  fetchLocationMappingMasterRtdb,
  fetchRoleDashboardSummaryRtdb,
  fetchScopedReportRtdb,
  fetchVerificationQueueRtdb,
  fetchWebManagementStateRtdb,
  fetchWebPopupBannerRtdb,
  runWithRtdbFallback,
  saveCentralModuleRecordRtdb,
  saveEmployeeAboutPanchayatRtdb,
  saveEmployeeFacilityRtdb,
  saveWebContactRtdb,
  saveWebFacilityRtdb,
  saveWebOverviewRtdb,
  saveWebPageRtdb,
  saveWebPopupBannerRtdb,
  saveWebSiteAppearanceRtdb,
  saveWebTickerRtdb,
  transitionComplaintRecordRtdb,
  uploadVillageGalleryImageRtdb,
  uploadWebCarouselSlideRtdb,
} from './employeeRtdbFallback';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

const RTDB_FACILITY_CATEGORIES = [
  'education',
  'water_resources',
  'agriculture',
  'horticulture',
  'animal_husbandry',
  'health',
  'infrastructure',
  'transportation',
  'banking',
  'other_facilities',
];

function normGeo(v) {
  return String(v || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function normPhotos(rawPhotos, fallbackUrl, caption = '') {
  const list = [];
  const push = (item) => {
    const raw = typeof item === 'string' ? item : item?.imageUrl || item?.photoUrl || '';
    const url = resolvePublicMediaUrl(raw, item?.driveFileId || item?.fileId);
    if (!url) return;
    list.push({ imageUrl: url, driveFileId: item?.driveFileId || item?.fileId || '', caption: item?.caption || caption });
  };
  if (Array.isArray(rawPhotos)) rawPhotos.forEach(push);
  else if (rawPhotos && typeof rawPhotos === 'object') Object.values(rawPhotos).forEach(push);
  if (list.length === 0 && fallbackUrl) push({ imageUrl: fallbackUrl, caption });
  return list;
}

async function requestPortalApi(path, options = {}) {
  const user = auth.currentUser;
  if (!user) throw new Error('Employee authentication required.');
  const token = await user.getIdToken();

  let res;
  try {
    res = await fetch(`${API_BASE}/api${path}`, {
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

export async function fetchRoleDashboardSummary() {
  return runWithRtdbFallback(
    () => requestPortalApi('/portal/dashboard'),
    () => fetchRoleDashboardSummaryRtdb()
  );
}

export async function fetchVerificationQueue(filters = {}) {
  return runWithRtdbFallback(
    async () => {
      const params = new URLSearchParams();
      if (filters.status) params.set('status', filters.status);
      if (filters.kind) params.set('kind', filters.kind);
      const data = await requestPortalApi(`/portal/verification?${params.toString()}`);
      return data.items || [];
    },
    () => fetchVerificationQueueRtdb(filters)
  );
}

export async function fetchCentralModuleRecords(moduleKey, search = '') {
  return runWithRtdbFallback(
    async () => {
      const params = new URLSearchParams();
      if (search) params.set('search', search);
      const data = await requestPortalApi(
        `/portal/records/${encodeURIComponent(moduleKey)}?${params.toString()}`
      );
      return data.records || [];
    },
    () => fetchCentralModuleRecordsRtdb(moduleKey, search)
  );
}

export async function saveCentralModuleRecord(moduleKey, payload) {
  return runWithRtdbFallback(
    async () => {
      const data = await requestPortalApi(`/portal/records/${encodeURIComponent(moduleKey)}`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      return data.record;
    },
    () => saveCentralModuleRecordRtdb(moduleKey, payload)
  );
}

export async function deleteCentralModuleRecord(moduleKey, recordId) {
  return runWithRtdbFallback(
    () =>
      requestPortalApi(
        `/portal/records/${encodeURIComponent(moduleKey)}/${encodeURIComponent(recordId)}`,
        { method: 'DELETE' }
      ),
    () => deleteCentralModuleRecordRtdb(moduleKey, recordId)
  );
}

export async function saveEducationRecordFormData(formData) {
  return runWithRtdbFallback(
    async () => {
      const data = await requestPortalApi('/portal/education', {
        method: 'POST',
        body: formData,
      });
      return data.record;
    },
    () => saveEmployeeFacilityRtdb(formData)
  );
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
  const apiJson = await fetchApiJsonOrNull(`${API_BASE}/api/public/education?${params.toString()}`);
  if (apiJson) return apiJson;

  const full = await fetchPublicFacilitiesDirectory({ districtId, mandalId, panchayatId });
  return { items: full?.byCategory?.education || [] };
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
  const apiJson = await fetchApiJsonOrNull(`${API_BASE}/api/public/facilities?${params.toString()}`);
  if (apiJson) return apiJson;

  const byCategory = {};
  RTDB_FACILITY_CATEGORIES.forEach((k) => {
    byCategory[k] = [];
  });

  const dTok = normGeo(districtId);
  const mTok = normGeo(mandalId);
  const pTok = normGeo(panchayatId);

  const snaps = await Promise.all(
    RTDB_FACILITY_CATEGORIES.map((k) =>
      get(query(ref(database, `vms/modules/${k}`), orderByChild('visibility'), equalTo('public'))).catch(
        () => null
      )
    )
  );

  snaps.forEach((snap, idx) => {
    const key = RTDB_FACILITY_CATEGORIES[idx];
    if (!snap?.exists()) return;
    Object.entries(snap.val() || {}).forEach(([id, item]) => {
      if (!item || String(item.status || 'published').toLowerCase() !== 'published') return;
      const sc = String(item.scopeLevel || (item.panchayatId || item.villageId ? 'village' : 'state')).toLowerCase();
      if (pTok) {
        const mVil = normGeo(item.panchayatId || item.villageId) === pTok;
        const mMnd = sc === 'mandal' && normGeo(item.mandalId) === mTok;
        const mDist = sc === 'district' && normGeo(item.districtId) === dTok;
        const mState = sc === 'state' || sc === 'higher_admin';
        if (!mVil && !mMnd && !mDist && !mState) return;
      }
      byCategory[key].push({
        recordId: item.recordId || id,
        title: item.title || item.name || key,
        facilityType: item.facilityType || item.category || key,
        description: item.description || '',
        establishedYear: item.establishedYear || '',
        managementType: item.managementType || '',
        officeAddress: item.officeAddress || item.location || '',
        officePhone: item.officePhone || item.contact || '',
        officeEmail: item.officeEmail || '',
        officialUrl: item.officialUrl || '',
        timings: item.timings || '',
        headName: item.headName || '',
        schoolCode: item.schoolCode || '',
        medium: item.medium || '',
        classesOffered: item.classesOffered || '',
        studentStrength: item.studentStrength || '',
        capacity: item.studentStrength || item.capacity || item.count || '',
        isWithinVillage: item.isWithinVillage !== false,
        distanceKm: item.distanceKm || '',
        stationCode: item.stationCode || '',
        ifscCode: item.ifscCode || '',
        micrCode: item.micrCode || '',
        routeInfo: item.routeInfo || '',
        amenities: Array.isArray(item.amenities) ? item.amenities : [],
        photos: normPhotos(item.photos, item.photoUrl || item.imageUrl, item.title || item.name),
        updatedAt: item.updatedAt || item.publishedAt || item.createdAt || '',
      });
    });
  });

  return { byCategory };
}

export async function fetchEmployeeFacilities({ categoryKey = 'education', search = '' } = {}) {
  return runWithRtdbFallback(
    async () => {
      const params = new URLSearchParams({ category: categoryKey });
      if (search) params.set('search', search);
      const data = await requestPortalApi(`/portal/facilities?${params.toString()}`);
      return data.records || [];
    },
    () => fetchEmployeeFacilitiesRtdb({ categoryKey, search })
  );
}

export async function saveEmployeeFacilityFormData(formData) {
  return runWithRtdbFallback(
    async () => {
      const data = await requestPortalApi('/portal/facilities', {
        method: 'POST',
        body: formData,
      });
      return data.record;
    },
    () => saveEmployeeFacilityRtdb(formData)
  );
}

export async function deleteEmployeeFacilityApi(categoryKey, recordId) {
  return runWithRtdbFallback(
    () =>
      requestPortalApi(
        `/portal/facilities/${encodeURIComponent(categoryKey)}/${encodeURIComponent(recordId)}`,
        { method: 'DELETE' }
      ),
    () => deleteEmployeeFacilityRtdb(categoryKey, recordId)
  );
}

export async function fetchAnalyticsOverview(filters = {}) {
  return runWithRtdbFallback(
    async () => {
      const params = new URLSearchParams();
      Object.entries(filters).forEach(([k, v]) => {
        if (v !== undefined && v !== null && v !== '' && v !== 'All') {
          params.set(k, v);
        }
      });
      return requestPortalApi(`/portal/analytics?${params.toString()}`);
    },
    () => fetchAnalyticsOverviewRtdb(filters)
  );
}

export async function fetchScopedReport(reportType, filters = {}) {
  return runWithRtdbFallback(
    async () => {
      const params = new URLSearchParams({ reportType });
      Object.entries(filters).forEach(([k, v]) => {
        if (v !== undefined && v !== null && v !== '' && v !== 'All') {
          params.set(k, v);
        }
      });
      return requestPortalApi(`/portal/reports?${params.toString()}`);
    },
    () => fetchScopedReportRtdb(reportType, filters)
  );
}

export async function transitionComplaintRecord(payload) {
  return runWithRtdbFallback(
    () =>
      requestPortalApi('/portal/complaints/transition', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    () => transitionComplaintRecordRtdb(payload)
  );
}

export async function fetchLocationMappingMaster() {
  return runWithRtdbFallback(
    () => requestPortalApi('/mapping/master'),
    () => fetchLocationMappingMasterRtdb()
  );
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
  return runWithRtdbFallback(
    async () => {
      const params = new URLSearchParams();
      Object.entries(scopeParams).forEach(([k, v]) => {
        if (v) params.set(k, v);
      });
      return requestPortalApi(`/web-management?${params.toString()}`);
    },
    () => fetchWebManagementStateRtdb(scopeParams)
  );
}

export async function uploadWebCarouselSlide({ formData }) {
  return runWithRtdbFallback(
    async () => {
      const user = auth.currentUser;
      if (!user) throw new Error('Employee authentication required.');
      const token = await user.getIdToken();
      const res = await fetch(`${API_BASE}/api/web-management/carousel`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      const ct = String(res.headers.get('content-type') || '').toLowerCase();
      if (!ct.includes('application/json')) {
        const err = new Error('Drive API backend not reachable on this host.');
        err.isNetworkError = true;
        throw err;
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `Failed to upload carousel slide (HTTP ${res.status}).`);
      return data.slide;
    },
    () => uploadWebCarouselSlideRtdb(formData)
  );
}

export async function deleteWebCarouselSlide(slideId, scopeParams = {}) {
  return runWithRtdbFallback(
    async () => {
      const params = new URLSearchParams();
      Object.entries(scopeParams).forEach(([k, v]) => v && params.set(k, v));
      return requestPortalApi(
        `/web-management/carousel/${encodeURIComponent(slideId)}?${params.toString()}`,
        { method: 'DELETE' }
      );
    },
    () => deleteWebCarouselSlideRtdb(slideId, scopeParams)
  );
}

export async function uploadVillageGalleryImage({ formData }) {
  return runWithRtdbFallback(
    async () => {
      const user = auth.currentUser;
      if (!user) throw new Error('Employee authentication required.');
      const token = await user.getIdToken();
      const res = await fetch(`${API_BASE}/api/web-management/gallery`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      const ct = String(res.headers.get('content-type') || '').toLowerCase();
      if (!ct.includes('application/json')) {
        const err = new Error('Drive API backend not reachable on this host.');
        err.isNetworkError = true;
        throw err;
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `Failed to upload gallery photo (HTTP ${res.status}).`);
      return data.item;
    },
    () => uploadVillageGalleryImageRtdb(formData)
  );
}

export async function deleteVillageGalleryImage(imageId, scopeParams = {}) {
  return runWithRtdbFallback(
    async () => {
      const params = new URLSearchParams();
      Object.entries(scopeParams).forEach(([k, v]) => v && params.set(k, v));
      return requestPortalApi(
        `/web-management/gallery/${encodeURIComponent(imageId)}?${params.toString()}`,
        { method: 'DELETE' }
      );
    },
    () => deleteVillageGalleryImageRtdb(imageId, scopeParams)
  );
}

export async function saveWebScrollingRibbon(payload) {
  return runWithRtdbFallback(
    async () => {
      const data = await requestPortalApi('/web-management/ticker', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      return data.message;
    },
    () => saveWebTickerRtdb(payload)
  );
}

export async function deleteWebScrollingRibbon(messageId, scopeParams = {}) {
  return runWithRtdbFallback(
    async () => {
      const params = new URLSearchParams();
      Object.entries(scopeParams).forEach(([k, v]) => v && params.set(k, v));
      return requestPortalApi(
        `/web-management/ticker/${encodeURIComponent(messageId)}?${params.toString()}`,
        { method: 'DELETE' }
      );
    },
    () => deleteWebTickerRtdb(messageId, scopeParams)
  );
}

export async function saveWebHomepageOverviewApi(payload) {
  return runWithRtdbFallback(
    async () => {
      const data = await requestPortalApi('/web-management/homepage-overview', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      return data.overview;
    },
    () => saveWebOverviewRtdb(payload)
  );
}

export async function saveWebSiteAppearanceApi(payload) {
  return runWithRtdbFallback(
    async () => {
      const data = await requestPortalApi('/web-management/site-appearance', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      return data.siteAppearance;
    },
    () => saveWebSiteAppearanceRtdb(payload)
  );
}

export async function fetchWebPopupBannerApi(scopeParams = {}) {
  return runWithRtdbFallback(
    async () => {
      const params = new URLSearchParams();
      Object.entries(scopeParams).forEach(([k, v]) => v && params.set(k, v));
      const data = await requestPortalApi(`/web-management/popup-banner?${params.toString()}`);
      return data?.popupBanner || null;
    },
    () => fetchWebPopupBannerRtdb(scopeParams)
  );
}

export async function saveWebPopupBannerApi(formData) {
  return runWithRtdbFallback(
    async () => {
      const data = await requestPortalApi('/web-management/popup-banner', {
        method: 'POST',
        body: formData,
      });
      return data.popupBanner;
    },
    () => saveWebPopupBannerRtdb(formData)
  );
}

export async function deleteWebPopupBannerApi(scopeParams = {}) {
  return runWithRtdbFallback(
    async () => {
      const params = new URLSearchParams();
      Object.entries(scopeParams).forEach(([k, v]) => v && params.set(k, v));
      return requestPortalApi(`/web-management/popup-banner?${params.toString()}`, {
        method: 'DELETE',
      });
    },
    () => deleteWebPopupBannerRtdb(scopeParams)
  );
}

export async function saveWebPageSectionApi(pageKey, payload) {
  return runWithRtdbFallback(
    async () => {
      const data = await requestPortalApi(`/web-management/page/${encodeURIComponent(pageKey)}`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      return data.page;
    },
    () => saveWebPageRtdb(pageKey, payload)
  );
}

export async function saveWebFacilityApi(payload) {
  return runWithRtdbFallback(
    async () => {
      const data = await requestPortalApi('/web-management/facilities', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      return data.item;
    },
    () => saveWebFacilityRtdb(payload)
  );
}

export async function deleteWebFacilityApi(itemId, scopeParams = {}) {
  return runWithRtdbFallback(
    async () => {
      const params = new URLSearchParams();
      Object.entries(scopeParams).forEach(([k, v]) => v && params.set(k, v));
      return requestPortalApi(
        `/web-management/facilities/${encodeURIComponent(itemId)}?${params.toString()}`,
        { method: 'DELETE' }
      );
    },
    () => deleteWebFacilityRtdb(itemId, scopeParams)
  );
}

export async function saveWebContactApi(payload) {
  return runWithRtdbFallback(
    async () => {
      const data = await requestPortalApi('/web-management/contacts', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      return data.item;
    },
    () => saveWebContactRtdb(payload)
  );
}

export async function deleteWebContactApi(itemId, scopeParams = {}) {
  return runWithRtdbFallback(
    async () => {
      const params = new URLSearchParams();
      Object.entries(scopeParams).forEach(([k, v]) => v && params.set(k, v));
      return requestPortalApi(
        `/web-management/contacts/${encodeURIComponent(itemId)}?${params.toString()}`,
        { method: 'DELETE' }
      );
    },
    () => deleteWebContactRtdb(itemId, scopeParams)
  );
}

export async function fetchPublicAboutPanchayat({ districtId, mandalId, panchayatId }) {
  const params = new URLSearchParams();
  if (districtId) params.set('districtId', districtId);
  if (mandalId) params.set('mandalId', mandalId);
  if (panchayatId) params.set('panchayatId', panchayatId);
  const apiJson = await fetchApiJsonOrNull(`${API_BASE}/api/public/about-panchayat?${params.toString()}`);
  if (apiJson) return apiJson;

  const [aboutSnap, adminDir] = await Promise.all([
    panchayatId
      ? get(ref(database, `vms/webManagement/villages/${panchayatId}/aboutPanchayatProfile`)).catch(
          () => null
        )
      : Promise.resolve(null),
    fetchPublicAdministrationDirectory({ districtId, mandalId, panchayatId }).catch(() => null),
  ]);

  const gov = adminDir?.panchayatAdministration?.governingBody || [];
  const sarpanch =
    gov.find((g) => g.roleKey === 'sarpanch' || (/sarpanch/i.test(g.designationTitle || '') && !/upa|vice/i.test(g.designationTitle || ''))) ||
    null;
  const upaSarpanch =
    gov.find((g) => g.roleKey === 'upa_sarpanch' || /upa|vice/i.test(g.designationTitle || '')) || null;
  const secretary =
    gov.find((g) => g.roleKey === 'secretary' || /secretary/i.test(g.designationTitle || '')) || null;
  const wardMembers = (adminDir?.panchayatAdministration?.wardMembers || []).map((w, idx) => ({
    sno: idx + 1,
    recordId: w.recordId || `ward_${idx + 1}`,
    wardNumber:
      w.assignedWard ||
      String(w.constituency || '').replace(/^Ward\s*/i, '').trim() ||
      String(idx + 1),
    fullName: w.fullName || '',
    gender: w.gender || '',
    qualification: w.educationQualification || '',
    phoneNumber: w.mobileNumber || '',
    photoUrl: w.photoUrl || null,
  }));

  return {
    hierarchy: {
      districtId,
      districtName: districtId,
      mandalId,
      mandalName: mandalId,
      villageId: panchayatId,
      villageName: panchayatId,
    },
    aboutProfile: aboutSnap?.exists() ? aboutSnap.val() : null,
    localAdministration: {
      sarpanch: sarpanch
        ? {
            fullName: sarpanch.fullName || '',
            designationTitle: sarpanch.designationTitle || 'Panchayat Sarpanch',
            gender: sarpanch.gender || '',
            educationQualification: sarpanch.educationQualification || '',
            phoneNumber: sarpanch.mobileNumber || '',
            emailId: sarpanch.emailId || '',
            photoUrl: sarpanch.photoUrl || null,
          }
        : null,
      upaSarpanch: upaSarpanch
        ? {
            fullName: upaSarpanch.fullName || '',
            designationTitle: upaSarpanch.designationTitle || 'Upa-Sarpanch',
            assignedWard: upaSarpanch.assignedWard || '',
            gender: upaSarpanch.gender || '',
            educationQualification: upaSarpanch.educationQualification || '',
            phoneNumber: upaSarpanch.mobileNumber || '',
            emailId: upaSarpanch.emailId || '',
            photoUrl: upaSarpanch.photoUrl || null,
          }
        : null,
      secretary: secretary
        ? {
            fullName: secretary.fullName || '',
            designationTitle: secretary.designationTitle || 'Panchayat Secretary',
            gender: secretary.gender || '',
            educationQualification: secretary.educationQualification || '',
            phoneNumber: secretary.mobileNumber || '',
            emailId: secretary.emailId || '',
            photoUrl: secretary.photoUrl || null,
          }
        : null,
      wardMembers,
      source: 'local-administration',
    },
    constituencies: adminDir?.higherAdministration?.constituencies || {
      assembly: [],
      parliamentary: [],
    },
  };
}

export async function fetchEmployeeAboutPanchayat(scopeParams = {}) {
  return runWithRtdbFallback(
    async () => {
      const params = new URLSearchParams();
      Object.entries(scopeParams).forEach(([k, v]) => v && params.set(k, v));
      return requestPortalApi(`/web-management/about-panchayat?${params.toString()}`);
    },
    () => fetchEmployeeAboutPanchayatRtdb(scopeParams)
  );
}

export async function saveEmployeeAboutPanchayat(payload) {
  return runWithRtdbFallback(
    () =>
      requestPortalApi('/web-management/about-panchayat', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    () => saveEmployeeAboutPanchayatRtdb(payload)
  );
}
