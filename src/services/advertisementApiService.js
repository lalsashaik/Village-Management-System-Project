import { auth } from '../config/firebase';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

export const AD_STATUS_META = {
  pending_verifier: {
    label: 'Pending Verifier (Fee & Verification)',
    shortLabel: 'Pending Fee / Verifier',
    badgeClass: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  },
  verified_pending_secretary: {
    label: 'Verified & Fee Paid — Pending Secretary',
    shortLabel: 'Pending Secretary',
    badgeClass: 'bg-amber-50 text-amber-900 border-amber-200',
  },
  permission_issued: {
    label: 'Permission Issued (GP Slip Ready)',
    shortLabel: 'Permission Issued',
    badgeClass: 'bg-emerald-600 text-white border-emerald-700',
  },
  rejected: {
    label: 'Rejected by Panchayat Secretary',
    shortLabel: 'Rejected',
    badgeClass: 'bg-red-50 text-red-700 border-red-200',
  },
};

async function parseJson(res) {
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

/* ==================== PUBLIC PORTAL CLIENT ==================== */

export async function submitPublicAdvertisementApplication(payload) {
  const res = await fetch(`${API_BASE}/api/advertisements/public/apply`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseJson(res);
}

export function buildPublicAdAckPdfUrl(referenceNumber, mobileNumber) {
  const params = new URLSearchParams({
    referenceNumber: String(referenceNumber || '').trim(),
    mobileNumber: String(mobileNumber || '').trim(),
  });
  return `${API_BASE}/api/advertisements/public/acknowledgement?${params.toString()}`;
}

export function buildPublicAdCashReceiptUrl(referenceNumber, mobileNumber) {
  const params = new URLSearchParams({
    referenceNumber: String(referenceNumber || '').trim(),
    mobileNumber: String(mobileNumber || '').trim(),
  });
  return `${API_BASE}/api/advertisements/public/cash-receipt?${params.toString()}`;
}

export async function translateAdTextsToTelugu(texts = [], modes = {}) {
  const cleanList = Array.from(
    new Set(texts.map((t) => String(t || '').trim()).filter(Boolean))
  );
  if (cleanList.length === 0) return {};
  try {
    const res = await fetch(`${API_BASE}/api/public/translate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ texts: cleanList, targetLang: 'te', modes }),
    });
    if (!res.ok) return {};
    const data = await res.json();
    return data?.translations || {};
  } catch {
    return {};
  }
}

/* ==================== EMPLOYEE PORTAL CLIENT ==================== */

export async function submitEmployeeAdvertisementApplication(payload) {
  const headers = await authHeaders({ 'Content-Type': 'application/json' });
  const res = await fetch(`${API_BASE}/api/advertisements/employee/apply`, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  return parseJson(res);
}

export async function fetchEmployeeAdvertisementList(filters = {}) {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([k, v]) => {
    if (v !== undefined && v !== null && String(v).trim() !== '' && v !== 'All') {
      params.set(k, String(v));
    }
  });
  const headers = await authHeaders();
  const res = await fetch(`${API_BASE}/api/advertisements/employee/list?${params.toString()}`, {
    headers,
  });
  return parseJson(res);
}

export async function submitAdvertisementVerifierDecision(applicationId, payload) {
  const headers = await authHeaders({ 'Content-Type': 'application/json' });
  const res = await fetch(
    `${API_BASE}/api/advertisements/employee/${encodeURIComponent(applicationId)}/verifier-action`,
    {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    }
  );
  return parseJson(res);
}

export async function submitAdvertisementSecretaryDecision(applicationId, payload) {
  const headers = await authHeaders({ 'Content-Type': 'application/json' });
  const res = await fetch(
    `${API_BASE}/api/advertisements/employee/${encodeURIComponent(applicationId)}/secretary-action`,
    {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    }
  );
  return parseJson(res);
}

export async function saveAdvertisementRemovalStatus(applicationId, payload) {
  const headers = await authHeaders({ 'Content-Type': 'application/json' });
  const res = await fetch(
    `${API_BASE}/api/advertisements/employee/${encodeURIComponent(applicationId)}/removal-status`,
    {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    }
  );
  return parseJson(res);
}

export async function openAuthenticatedAdPdf(pathWithQuery, fallbackFilename = 'Document.pdf') {
  const headers = await authHeaders();
  const res = await fetch(`${API_BASE}/api${pathWithQuery}`, { headers });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || `Unable to generate PDF (HTTP ${res.status}).`);
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const win = window.open(url, '_blank', 'noopener,noreferrer');
  if (!win) {
    const a = document.createElement('a');
    a.href = url;
    a.download = fallbackFilename;
    a.click();
  }
}
