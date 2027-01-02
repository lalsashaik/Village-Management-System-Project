import { auth } from '../config/firebase';
import { translateTextsResilient } from '../utils/clientTeluguTranslate';
import {
  openAdvertisementCashReceiptPrint,
  openAdvertisementPermissionSlipPrint,
  openAdvertisementRegisterPrint,
} from '../utils/citizenReceiptPrint';
import {
  canUseApiBackend,
  fetchEmployeeAdvertisementListRtdb,
  runWithRtdbFallback,
  saveAdRemovalStatusRtdb,
  submitAdSecretaryDecisionRtdb,
  submitAdVerifierDecisionRtdb,
  submitEmployeeAdvertisementRtdb,
} from './employeeRtdbFallback';
import { submitPublicAdvertisementRtdb } from './publicCitizenRtdbFallback';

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

/* ==================== PUBLIC PORTAL CLIENT ==================== */

export async function submitPublicAdvertisementApplication(payload) {
  return runWithRtdbFallback(
    async () => {
      const res = await fetch(`${API_BASE}/api/advertisements/public/apply`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      return parseJson(res);
    },
    () => submitPublicAdvertisementRtdb(payload)
  );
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
  try {
    return await translateTextsResilient(texts, modes);
  } catch {
    return {};
  }
}

/* ==================== EMPLOYEE PORTAL CLIENT ==================== */

export async function submitEmployeeAdvertisementApplication(payload) {
  return runWithRtdbFallback(
    async () => {
      const headers = await authHeaders({ 'Content-Type': 'application/json' });
      const res = await fetch(`${API_BASE}/api/advertisements/employee/apply`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      });
      return parseJson(res);
    },
    () => submitEmployeeAdvertisementRtdb(payload)
  );
}

export async function fetchEmployeeAdvertisementList(filters = {}) {
  return runWithRtdbFallback(
    async () => {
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
    },
    () => fetchEmployeeAdvertisementListRtdb(filters)
  );
}

export async function submitAdvertisementVerifierDecision(applicationId, payload) {
  return runWithRtdbFallback(
    async () => {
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
    },
    () => submitAdVerifierDecisionRtdb(applicationId, payload)
  );
}

export async function submitAdvertisementSecretaryDecision(applicationId, payload) {
  return runWithRtdbFallback(
    async () => {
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
    },
    () => submitAdSecretaryDecisionRtdb(applicationId, payload)
  );
}

export async function saveAdvertisementRemovalStatus(applicationId, payload) {
  return runWithRtdbFallback(
    async () => {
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
    },
    () => saveAdRemovalStatusRtdb(applicationId, payload)
  );
}

export async function openAuthenticatedAdPdf(
  pathWithQuery,
  fallbackFilename = 'Document.pdf',
  fallbackCtx = null
) {
  if (canUseApiBackend()) {
    try {
      const headers = await authHeaders();
      const res = await fetch(`${API_BASE}/api${pathWithQuery}`, { headers });
      const ct = String(res.headers.get('content-type') || '').toLowerCase();
      if (res.ok && !ct.includes('text/html')) {
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const win = window.open(url, '_blank', 'noopener,noreferrer');
        if (!win) {
          const a = document.createElement('a');
          a.href = url;
          a.download = fallbackFilename;
          a.click();
        }
        return;
      }
    } catch {
      // Fall through cleanly to client-side A4 print view
    }
  }

  if (fallbackCtx?.kind === 'register') {
    openAdvertisementRegisterPrint(fallbackCtx.items || [], fallbackCtx.employee || {});
    return;
  }
  if (fallbackCtx?.kind === 'cash_receipt' && fallbackCtx.record) {
    openAdvertisementCashReceiptPrint(fallbackCtx.record);
    return;
  }
  if (fallbackCtx?.kind === 'permission_slip' && fallbackCtx.record) {
    await openAdvertisementPermissionSlipPrint(fallbackCtx.record);
    return;
  }
  throw new Error('Unable to generate PDF document.');
}
