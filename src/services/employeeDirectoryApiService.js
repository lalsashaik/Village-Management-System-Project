import { auth } from '../config/firebase';
import {
  assignEmployeeToNewOfficeRtdb,
  fetchScopedEmployeesRtdb,
  lookupEmployeeByNineDigitIdRtdb,
  relieveEmployeeByIdRtdb,
  runWithRtdbFallback,
  toggleEmployeeStatusByIdRtdb,
  updateEmployeeAccountByIdRtdb,
  updateSelfProfileRtdb,
} from './employeeRtdbFallback';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

async function requestEmployeeApi(path, options = {}) {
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

export async function fetchScopedEmployees() {
  return runWithRtdbFallback(
    async () => {
      const data = await requestEmployeeApi('/employees/list');
      return data.employees || [];
    },
    () => fetchScopedEmployeesRtdb()
  );
}

export async function lookupEmployeeByNineDigitId(employeeNumber) {
  return runWithRtdbFallback(
    async () => {
      const data = await requestEmployeeApi(
        `/employees/lookup/${encodeURIComponent(String(employeeNumber || '').trim())}`
      );
      return data.employee;
    },
    () => lookupEmployeeByNineDigitIdRtdb(employeeNumber)
  );
}

export async function relieveEmployeeById(employeeNumber, remarks = '') {
  return runWithRtdbFallback(
    async () => {
      const data = await requestEmployeeApi(
        `/employees/${encodeURIComponent(String(employeeNumber || '').trim())}/relieve`,
        {
          method: 'POST',
          body: JSON.stringify({ remarks }),
        }
      );
      return data.employee;
    },
    () => relieveEmployeeByIdRtdb(employeeNumber, remarks)
  );
}

export async function assignEmployeeToNewOffice(employeeNumber, payload) {
  return runWithRtdbFallback(
    async () => {
      const data = await requestEmployeeApi(
        `/employees/${encodeURIComponent(String(employeeNumber || '').trim())}/assign-office`,
        {
          method: 'POST',
          body: JSON.stringify(payload),
        }
      );
      return data.employee;
    },
    () => assignEmployeeToNewOfficeRtdb(employeeNumber, payload)
  );
}

export async function registerEmployeeWithNineDigitId(payload) {
  const data = await requestEmployeeApi('/employees/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return data.employee;
}

export async function updateEmployeeAccountById(uid, payload) {
  return runWithRtdbFallback(
    async () => {
      const data = await requestEmployeeApi(`/employees/${encodeURIComponent(uid)}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      return data.employee;
    },
    () => updateEmployeeAccountByIdRtdb(uid, payload)
  );
}

export async function toggleEmployeeStatusById(uid, status) {
  return runWithRtdbFallback(
    async () => {
      const data = await requestEmployeeApi(`/employees/${encodeURIComponent(uid)}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      return data.employee;
    },
    () => toggleEmployeeStatusByIdRtdb(uid, status)
  );
}

export async function resetEmployeePasswordById(uid) {
  return requestEmployeeApi(`/employees/${encodeURIComponent(uid)}/reset-password`, {
    method: 'POST',
  });
}

export async function updateSelfProfile(payload) {
  return runWithRtdbFallback(
    async () => {
      const isFormData = payload instanceof FormData;
      const data = await requestEmployeeApi('/employee/profile', {
        method: 'PUT',
        body: isFormData ? payload : JSON.stringify(payload),
      });
      return data.employee;
    },
    () => updateSelfProfileRtdb(payload)
  );
}

/* ==================== PUBLIC 6-DIGIT OTP PASSWORD RESET ==================== */

async function requestPublicAuthJson(path, body) {
  const res = await fetch(`${API_BASE}/api${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (HTTP ${res.status}).`);
  }
  return data;
}

export async function requestPasswordResetOtpApi(identifier) {
  return requestPublicAuthJson('/auth/forgot-password/request-otp', { identifier });
}

export async function verifyPasswordResetOtpApi(identifier, otp) {
  return requestPublicAuthJson('/auth/forgot-password/verify-otp', { identifier, otp });
}

export async function confirmPasswordResetWithOtpApi({ identifier, resetToken, newPassword }) {
  return requestPublicAuthJson('/auth/forgot-password/confirm', {
    identifier,
    resetToken,
    newPassword,
  });
}

/* ==================== SUPER ADMIN OFFICIAL MAIL SETTINGS ==================== */

export async function fetchMailServerStatus() {
  return runWithRtdbFallback(
    () => requestEmployeeApi('/mail/status'),
    () => ({ configured: false, offline: true, senderEmail: 'lalsacomputers@gmail.com' })
  );
}

export async function updateMailServerSettings(payload) {
  return requestEmployeeApi('/mail/settings', {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export async function sendMailServerTest(to = '') {
  return requestEmployeeApi('/mail/test', {
    method: 'POST',
    body: JSON.stringify({ to }),
  });
}
