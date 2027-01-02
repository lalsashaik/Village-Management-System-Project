import { auth } from '../config/firebase';
import {
  fetchAdminCertificateConfigRtdb,
  fetchEmployeeApplicationDetailRtdb,
  fetchEmployeeCertificateApplicationsRtdb,
  fetchEmployeeServiceRequestsRtdb,
  fetchPublicCertificateCatalogRtdb,
  runWithRtdbFallback,
  saveAdminCertificateTypeRtdb,
  submitSecretaryDecisionRtdb,
  submitVerifierDecisionRtdb,
  updateAdminCertificateSettingsRtdb,
} from './employeeRtdbFallback';
import {
  submitCitizenAppointmentRtdb,
  submitCitizenFeedbackRtdb,
  submitPublicComplaintRtdb,
  submitPublicServiceRequestRtdb,
  trackCitizenApplicationRtdb,
  verifyPublicCertificateNumberRtdb,
} from './publicCitizenRtdbFallback';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

export const CERTIFICATE_STATUS_META = {
  service_requested: {
    label: 'Service Request Raised',
    shortLabel: 'Service Requested',
    badgeClass: 'bg-purple-50 text-purple-800 border-purple-200',
    stepIndex: 1,
  },
  pending_verifier: {
    label: 'Pending Verifier (Level 1)',
    shortLabel: 'Pending Verifier',
    badgeClass: 'bg-indigo-50 text-indigo-800 border-indigo-200',
    stepIndex: 1,
  },
  under_verification: {
    label: 'Under Verification (Level 1)',
    shortLabel: 'Under Verification',
    badgeClass: 'bg-sky-50 text-sky-800 border-sky-200',
    stepIndex: 2,
  },
  additional_docs_required: {
    label: 'Additional Documents Required',
    shortLabel: 'Additional Docs Needed',
    badgeClass: 'bg-amber-50 text-amber-900 border-amber-300',
    stepIndex: 2,
  },
  verified_pending_secretary: {
    label: 'Verified – Pending Secretary Approval',
    shortLabel: 'Pending Secretary',
    badgeClass: 'bg-cyan-50 text-cyan-800 border-cyan-200',
    stepIndex: 3,
  },
  approved: {
    label: 'Approved – Ready for Issuance',
    shortLabel: 'Approved',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    stepIndex: 4,
  },
  certificate_issued: {
    label: 'Certificate Issued',
    shortLabel: 'Certificate Issued',
    badgeClass: 'bg-emerald-600 text-white border-emerald-700',
    stepIndex: 5,
  },
  rejected: {
    label: 'Rejected by Panchayat Secretary',
    shortLabel: 'Rejected',
    badgeClass: 'bg-red-50 text-red-700 border-red-200',
    stepIndex: 4,
  },
};

async function parseApiJson(res) {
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

async function authHeaders(extra = {}) {
  const user = auth.currentUser;
  if (!user) throw new Error('Employee authentication required.');
  const token = await user.getIdToken();
  return {
    Authorization: `Bearer ${token}`,
    ...extra,
  };
}

/* ==================== PUBLIC CITIZEN CLIENT ==================== */

export async function fetchPublicCertificateCatalog() {
  return runWithRtdbFallback(
    async () => {
      const res = await fetch(`${API_BASE}/api/certificates/public/types`);
      return parseApiJson(res);
    },
    () => fetchPublicCertificateCatalogRtdb()
  );
}

export async function submitPublicServiceRequest(payload) {
  return runWithRtdbFallback(
    async () => {
      const res = await fetch(`${API_BASE}/api/certificates/public/service-request`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      return parseApiJson(res);
    },
    () => submitPublicServiceRequestRtdb(payload)
  );
}

export async function submitPublicComplaint(payload) {
  return runWithRtdbFallback(
    async () => {
      const res = await fetch(`${API_BASE}/api/services/public/complaint`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      return parseApiJson(res);
    },
    () => submitPublicComplaintRtdb(payload)
  );
}

export async function submitCitizenAppointment(payload) {
  return runWithRtdbFallback(
    async () => {
      const res = await fetch(`${API_BASE}/api/services/public/appointment`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      return parseApiJson(res);
    },
    () => submitCitizenAppointmentRtdb(payload)
  );
}

export async function submitCitizenFeedback(payload) {
  return runWithRtdbFallback(
    async () => {
      const res = await fetch(`${API_BASE}/api/services/public/feedback`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      return parseApiJson(res);
    },
    () => submitCitizenFeedbackRtdb(payload)
  );
}

export async function submitCitizenCertificateForm(formData) {
  const res = await fetch(`${API_BASE}/api/certificates/public/apply`, {
    method: 'POST',
    body: formData,
  });
  return parseApiJson(res);
}

export async function trackCitizenApplication(referenceNumber, mobileNumber) {
  return runWithRtdbFallback(
    async () => {
      const params = new URLSearchParams({
        referenceNumber: String(referenceNumber || '').trim(),
        mobileNumber: String(mobileNumber || '').trim(),
      });
      const res = await fetch(`${API_BASE}/api/certificates/public/track?${params.toString()}`);
      return parseApiJson(res);
    },
    () => trackCitizenApplicationRtdb(referenceNumber, mobileNumber)
  );
}

export async function resubmitCitizenDocumentsForm(formData) {
  const res = await fetch(`${API_BASE}/api/certificates/public/resubmit`, {
    method: 'POST',
    body: formData,
  });
  return parseApiJson(res);
}

export function buildCitizenCertificateDownloadUrl(referenceNumber, mobileNumber) {
  const params = new URLSearchParams({
    referenceNumber: String(referenceNumber || '').trim(),
    mobileNumber: String(mobileNumber || '').trim(),
  });
  return `${API_BASE}/api/certificates/public/download?${params.toString()}`;
}

export function buildCitizenAcknowledgementDownloadUrl(referenceNumber, mobileNumber) {
  const params = new URLSearchParams({
    referenceNumber: String(referenceNumber || '').trim(),
    mobileNumber: String(mobileNumber || '').trim(),
  });
  return `${API_BASE}/api/services/public/acknowledgement?${params.toString()}`;
}

export async function verifyPublicCertificateNumber(certificateNumber) {
  return runWithRtdbFallback(
    async () => {
      const res = await fetch(
        `${API_BASE}/api/certificates/public/verify/${encodeURIComponent(String(certificateNumber || '').trim())}`
      );
      return parseApiJson(res);
    },
    () => verifyPublicCertificateNumberRtdb(certificateNumber)
  );
}

/* ==================== EMPLOYEE WORKFLOW CLIENT ==================== */

export async function fetchEmployeeServiceRequests() {
  return runWithRtdbFallback(
    async () => {
      const headers = await authHeaders();
      const res = await fetch(`${API_BASE}/api/certificates/employee/service-requests`, { headers });
      return parseApiJson(res);
    },
    () => fetchEmployeeServiceRequestsRtdb()
  );
}

export async function submitEmployeeCertificateForm(formData) {
  const headers = await authHeaders();
  const res = await fetch(`${API_BASE}/api/certificates/employee/apply`, {
    method: 'POST',
    body: formData,
    headers,
  });
  return parseApiJson(res);
}

export async function fetchEmployeeCertificateApplications(filters = {}) {
  return runWithRtdbFallback(
    async () => {
      const params = new URLSearchParams();
      Object.entries(filters).forEach(([k, v]) => {
        if (v !== undefined && v !== null && String(v).trim() !== '' && v !== 'All') {
          params.set(k, String(v));
        }
      });
      const headers = await authHeaders();
      const res = await fetch(`${API_BASE}/api/certificates/employee/applications?${params.toString()}`, {
        headers,
      });
      return parseApiJson(res);
    },
    () => fetchEmployeeCertificateApplicationsRtdb(filters)
  );
}

export async function fetchEmployeeApplicationDetail(applicationId) {
  return runWithRtdbFallback(
    async () => {
      const headers = await authHeaders();
      const res = await fetch(
        `${API_BASE}/api/certificates/employee/applications/${encodeURIComponent(applicationId)}`,
        { headers }
      );
      return parseApiJson(res);
    },
    () => fetchEmployeeApplicationDetailRtdb(applicationId)
  );
}

export async function submitVerifierDecision(applicationId, payload) {
  return runWithRtdbFallback(
    async () => {
      const headers = await authHeaders({ 'Content-Type': 'application/json' });
      const res = await fetch(
        `${API_BASE}/api/certificates/employee/applications/${encodeURIComponent(applicationId)}/verifier-action`,
        {
          method: 'POST',
          headers,
          body: JSON.stringify(payload),
        }
      );
      return parseApiJson(res);
    },
    () => submitVerifierDecisionRtdb(applicationId, payload)
  );
}

export async function submitSecretaryDecision(applicationId, payload) {
  return runWithRtdbFallback(
    async () => {
      const headers = await authHeaders({ 'Content-Type': 'application/json' });
      const res = await fetch(
        `${API_BASE}/api/certificates/employee/applications/${encodeURIComponent(applicationId)}/secretary-action`,
        {
          method: 'POST',
          headers,
          body: JSON.stringify(payload),
        }
      );
      return parseApiJson(res);
    },
    () => submitSecretaryDecisionRtdb(applicationId, payload)
  );
}

export async function fetchProtectedDocumentObjectUrl(applicationId, docId, download = false) {
  const headers = await authHeaders();
  const url = `${API_BASE}/api/certificates/employee/applications/${encodeURIComponent(
    applicationId
  )}/documents/${encodeURIComponent(docId)}/download${download ? '?download=1' : ''}`;
  const res = await fetch(url, { headers });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || `Unable to fetch document (HTTP ${res.status}).`);
  }
  const blob = await res.blob();
  return {
    objectUrl: URL.createObjectURL(blob),
    mimeType: blob.type || 'application/octet-stream',
  };
}

export async function fetchAdminCertificateConfig() {
  return runWithRtdbFallback(
    async () => {
      const headers = await authHeaders();
      const res = await fetch(`${API_BASE}/api/certificates/admin/config`, { headers });
      return parseApiJson(res);
    },
    () => fetchAdminCertificateConfigRtdb()
  );
}

export async function saveAdminCertificateType(payload) {
  return runWithRtdbFallback(
    async () => {
      const headers = await authHeaders({ 'Content-Type': 'application/json' });
      const res = await fetch(`${API_BASE}/api/certificates/admin/types`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      });
      return parseApiJson(res);
    },
    () => saveAdminCertificateTypeRtdb(payload)
  );
}

export async function updateAdminCertificateSettings(payload) {
  return runWithRtdbFallback(
    async () => {
      const headers = await authHeaders({ 'Content-Type': 'application/json' });
      const res = await fetch(`${API_BASE}/api/certificates/admin/settings`, {
        method: 'PUT',
        headers,
        body: JSON.stringify(payload),
      });
      return parseApiJson(res);
    },
    () => updateAdminCertificateSettingsRtdb(payload)
  );
}
