import { auth } from '../config/firebase';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

async function requestEmployeeApi(path, options = {}) {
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

export async function fetchScopedEmployees() {
  const data = await requestEmployeeApi('/employees/list');
  return data.employees || [];
}

export async function lookupEmployeeByNineDigitId(employeeNumber) {
  const data = await requestEmployeeApi(
    `/employees/lookup/${encodeURIComponent(String(employeeNumber || '').trim())}`
  );
  return data.employee;
}

export async function relieveEmployeeById(employeeNumber, remarks = '') {
  const data = await requestEmployeeApi(
    `/employees/${encodeURIComponent(String(employeeNumber || '').trim())}/relieve`,
    {
      method: 'POST',
      body: JSON.stringify({ remarks }),
    }
  );
  return data.employee;
}

export async function assignEmployeeToNewOffice(employeeNumber, payload) {
  const data = await requestEmployeeApi(
    `/employees/${encodeURIComponent(String(employeeNumber || '').trim())}/assign-office`,
    {
      method: 'POST',
      body: JSON.stringify(payload),
    }
  );
  return data.employee;
}

export async function registerEmployeeWithNineDigitId(payload) {
  const data = await requestEmployeeApi('/employees/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return data.employee;
}

export async function updateEmployeeAccountById(uid, payload) {
  const data = await requestEmployeeApi(`/employees/${encodeURIComponent(uid)}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
  return data.employee;
}

export async function toggleEmployeeStatusById(uid, status) {
  const data = await requestEmployeeApi(`/employees/${encodeURIComponent(uid)}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
  return data.employee;
}

export async function resetEmployeePasswordById(uid) {
  return requestEmployeeApi(`/employees/${encodeURIComponent(uid)}/reset-password`, {
    method: 'POST',
  });
}

export async function updateSelfProfile(payload) {
  const isFormData = payload instanceof FormData;
  const data = await requestEmployeeApi('/employee/profile', {
    method: 'PUT',
    body: isFormData ? payload : JSON.stringify(payload),
  });
  return data.employee;
}
