import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  ArrowRightLeft,
  BadgeCheck,
  Building2,
  CheckCircle2,
  Copy,
  Edit3,
  KeyRound,
  Power,
  RefreshCw,
  Search,
  UserMinus,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { ALL_EMPLOYEE_ROLES, DEPARTMENT_OPTIONS } from '../../config/rolesConfig';
import {
  getDistricts,
  getMandalsByDistrict,
  getPanchayatsByMandal,
} from '../../services/locationService';
import {
  assignEmployeeToNewOffice,
  fetchScopedEmployees,
  lookupEmployeeByNineDigitId,
  registerEmployeeWithNineDigitId,
  relieveEmployeeById,
  resetEmployeePasswordById,
  toggleEmployeeStatusById,
  updateEmployeeAccountById,
} from '../../services/employeeDirectoryApiService';
import { Button } from '../common/Button';
import { Loading } from '../common/Loading';
import { NameInitialsAvatar } from '../common/NameInitialsAvatar';

export function EmployeeTransferPanel({ employee, onSelfUpdated }) {
  const roleDef = employee?.roleDef;
  const canTransfer = Boolean(roleDef?.canTransferStaff);
  const actorRank = roleDef?.rank || 1;
  const assignableRoles =
    roleDef?.scopeLevel === 'state'
      ? ALL_EMPLOYEE_ROLES
      : ALL_EMPLOYEE_ROLES.filter((r) => r.rank < actorRank);

  const [staffList, setStaffList] = useState([]);
  const [listLoading, setListLoading] = useState(true);

  const [lookupIdInput, setLookupIdInput] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [targetEmployee, setTargetEmployee] = useState(null);

  const [relieveRemarks, setRelieveRemarks] = useState('');
  const [joiningRemarks, setJoiningRemarks] = useState('');
  const [newDistrictId, setNewDistrictId] = useState(employee?.districtId || '');
  const [newMandalId, setNewMandalId] = useState(employee?.mandalId || '');
  const [newVillageId, setNewVillageId] = useState(
    employee?.villageId || employee?.panchayatId || ''
  );
  const [newRole, setNewRole] = useState('');
  const [newDepartment, setNewDepartment] = useState('General');

  const [districts, setDistricts] = useState([]);
  const [mandals, setMandals] = useState([]);
  const [villages, setVillages] = useState([]);

  const [showRegisterForm, setShowRegisterForm] = useState(false);
  const [regEmail, setRegEmail] = useState('');
  const [regName, setRegName] = useState('');
  const [regGender, setRegGender] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regMobile, setRegMobile] = useState('');
  const [regDesignation, setRegDesignation] = useState('');
  const [regRole, setRegRole] = useState('secretary');
  const [regDept, setRegDept] = useState('General');

  const [dirSearch, setDirSearch] = useState('');
  const [dirRoleFilter, setDirRoleFilter] = useState('All');
  const [dirStatusFilter, setDirStatusFilter] = useState('All');
  const [editingRow, setEditingRow] = useState(null);
  const [editForm, setEditForm] = useState({
    displayName: '',
    gender: '',
    mobileNumber: '',
    designation: '',
    role: 'secretary',
    department: 'General',
    districtId: '',
    mandalId: '',
    villageId: '',
  });

  const [actionBusy, setActionBusy] = useState(false);
  const [copiedId, setCopiedId] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const lockDistrict = Boolean(roleDef && roleDef.scopeLevel !== 'state' && employee?.districtId);
  const lockMandal = Boolean(
    roleDef && ['mandal', 'village'].includes(roleDef.scopeLevel) && employee?.mandalId
  );
  const lockVillage = Boolean(
    roleDef && roleDef.scopeLevel === 'village' && (employee?.villageId || employee?.panchayatId)
  );

  const loadStaff = useCallback(async () => {
    setListLoading(true);
    try {
      const list = await fetchScopedEmployees();
      setStaffList(list);
    } catch {
      setStaffList([]);
    } finally {
      setListLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStaff();
  }, [loadStaff]);

  useEffect(() => {
    getDistricts()
      .then((res) => setDistricts(res.items || []))
      .catch(() => setDistricts([]));
  }, []);

  useEffect(() => {
    if (!newDistrictId) {
      setMandals([]);
      return;
    }
    getMandalsByDistrict(newDistrictId)
      .then((res) => setMandals(res.items || []))
      .catch(() => setMandals([]));
  }, [newDistrictId]);

  useEffect(() => {
    if (!newDistrictId || !newMandalId) {
      setVillages([]);
      return;
    }
    getPanchayatsByMandal(newDistrictId, newMandalId)
      .then((res) => setVillages(res.items || []))
      .catch(() => setVillages([]));
  }, [newDistrictId, newMandalId]);

  const handleCopyMyId = () => {
    if (!employee?.employeeId) return;
    navigator.clipboard?.writeText(employee.employeeId).catch(() => null);
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 1800);
  };

  const selectEmployeeForTransfer = (emp) => {
    setTargetEmployee(emp);
    setLookupIdInput(emp.employeeId || '');
    setNewRole(emp.role || 'secretary');
    setNewDepartment(emp.department || 'General');
    setFeedback(null);
  };

  const handleLookup = async (e) => {
    e?.preventDefault();
    const cleaned = lookupIdInput.trim();
    if (!/^\d{9}$/.test(cleaned)) {
      setFeedback({
        type: 'error',
        text: 'Enter a valid 9-digit numeric Employee ID (example: 261200011).',
      });
      return;
    }
    setLookupLoading(true);
    setFeedback(null);
    try {
      const emp = await lookupEmployeeByNineDigitId(cleaned);
      selectEmployeeForTransfer(emp);
    } catch (err) {
      setTargetEmployee(null);
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setLookupLoading(false);
    }
  };

  const handleRelieve = async () => {
    if (!targetEmployee?.employeeId) return;
    setActionBusy(true);
    setFeedback(null);
    try {
      const updated = await relieveEmployeeById(targetEmployee.employeeId, relieveRemarks);
      setTargetEmployee(updated);
      setRelieveRemarks('');
      setFeedback({
        type: 'success',
        text: `${updated.displayName} (ID: ${updated.employeeId}) has been relieved from their current office. Add them to their new office below using the same 9-digit ID.`,
      });
      loadStaff();
      if (updated.uid === employee?.uid) onSelfUpdated?.();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setActionBusy(false);
    }
  };

  const handleAssignNewOffice = async (e) => {
    e.preventDefault();
    if (!targetEmployee?.employeeId) return;
    const roleMeta = ALL_EMPLOYEE_ROLES.find((r) => r.key === (newRole || targetEmployee.role));
    const needsLocation = roleMeta?.key !== 'super_admin';
    if (needsLocation && (!newDistrictId || !newMandalId || !newVillageId)) {
      setFeedback({
        type: 'error',
        text: 'Select the destination District, Mandal, and Village to post this employee.',
      });
      return;
    }

    setActionBusy(true);
    setFeedback(null);
    try {
      const updated = await assignEmployeeToNewOffice(targetEmployee.employeeId, {
        districtId: newDistrictId,
        mandalId: newMandalId,
        villageId: newVillageId,
        role: newRole || targetEmployee.role,
        department: newDepartment || targetEmployee.department,
        remarks: joiningRemarks,
      });
      setTargetEmployee(updated);
      setJoiningRemarks('');
      setFeedback({
        type: 'success',
        text: `${updated.displayName} (Same ID: ${updated.employeeId}) posted to ${
          [updated.villageId, updated.mandalId, updated.districtId].filter(Boolean).join(' > ') ||
          'Andhra Pradesh'
        }.`,
      });
      loadStaff();
      if (updated.uid === employee?.uid) onSelfUpdated?.();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setActionBusy(false);
    }
  };

  const handleRegisterNewStaff = async (e) => {
    e.preventDefault();
    setActionBusy(true);
    setFeedback(null);
    try {
      const created = await registerEmployeeWithNineDigitId({
        email: regEmail,
        displayName: regName,
        gender: regGender,
        mobileNumber: regMobile,
        designation: regDesignation,
        initialPassword: regPassword,
        role: regRole,
        department: regDept,
        districtId: newDistrictId,
        mandalId: newMandalId,
        villageId: newVillageId,
      });
      setFeedback({
        type: 'success',
        text: `Assigned permanent 9-digit ID ${created.employeeId} to ${created.displayName} (${created.roleLabel}).`,
      });
      setRegEmail('');
      setRegName('');
      setRegGender('');
      setRegPassword('');
      setRegMobile('');
      setRegDesignation('');
      setShowRegisterForm(false);
      selectEmployeeForTransfer(created);
      loadStaff();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setActionBusy(false);
    }
  };

  const openEditEmployee = (row) => {
    setEditingRow(row);
    setEditForm({
      displayName: row.displayName || '',
      gender: row.gender || '',
      mobileNumber: row.mobileNumber || '',
      designation: row.designation || row.roleLabel || '',
      role: row.role || 'secretary',
      department: row.department || 'General',
      districtId: row.districtId || newDistrictId || '',
      mandalId: row.mandalId || newMandalId || '',
      villageId: row.villageId || row.panchayatId || newVillageId || '',
    });
  };

  const handleSaveEmployeeEdit = async (e) => {
    e.preventDefault();
    if (!editingRow) return;
    setActionBusy(true);
    setFeedback(null);
    try {
      const updated = await updateEmployeeAccountById(editingRow.uid, editForm);
      setEditingRow(null);
      setFeedback({
        type: 'success',
        text: `Updated "${updated.displayName}" (ID: ${updated.employeeId}).`,
      });
      loadStaff();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setActionBusy(false);
    }
  };

  const handleToggleStatus = async (row) => {
    const nextStatus = row.status === 'active' ? 'inactive' : 'active';
    setActionBusy(true);
    setFeedback(null);
    try {
      const updated = await toggleEmployeeStatusById(row.uid, nextStatus);
      setFeedback({
        type: 'success',
        text: `Account "${updated.displayName}" (ID: ${updated.employeeId}) is now ${updated.status}.`,
      });
      loadStaff();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setActionBusy(false);
    }
  };

  const handleResetPassword = async (row) => {
    setActionBusy(true);
    setFeedback(null);
    try {
      const res = await resetEmployeePasswordById(row.uid);
      setFeedback({
        type: 'success',
        text: `${res.message} Link: ${res.resetLink}`,
      });
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setActionBusy(false);
    }
  };

  const filteredStaff = staffList.filter((row) => {
    if (dirRoleFilter !== 'All' && row.role !== dirRoleFilter) return false;
    if (dirStatusFilter !== 'All' && row.status !== dirStatusFilter) return false;
    if (dirSearch.trim()) {
      const q = dirSearch.trim().toLowerCase();
      const hay = `${row.employeeId || ''} ${row.displayName || ''} ${row.email || ''} ${
        row.roleLabel || ''
      } ${row.villageId || ''} ${row.mandalId || ''} ${row.districtId || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Signed-in Employee Identity Badge Card */}
      <section className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <NameInitialsAvatar
              name={employee?.displayName || employee?.email}
              gender={employee?.gender}
              photoUrl={employee?.photoUrl}
              driveFileId={employee?.driveFileId}
              className="h-12 w-12 rounded-2xl border border-emerald-200 shadow-xs"
              textClassName="text-base"
            />
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#166534]">
                Your Employee Identity &amp; Office Status
              </p>
              <div className="mt-1 flex flex-wrap items-center gap-2.5">
                <h2 className="text-lg font-extrabold text-[#1E293B]">
                  {employee?.displayName || employee?.email}
                </h2>
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1 font-mono text-xs font-extrabold text-[#166534]">
                  ID: {employee?.employeeId || 'Assigning...'}
                  <button
                    type="button"
                    onClick={handleCopyMyId}
                    className="text-[#166534] hover:text-[#14532D] cursor-pointer"
                    title="Copy 9-digit Employee ID"
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </button>
                </span>
                {copiedId && <span className="text-[11px] font-semibold text-[#166534]">Copied</span>}
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                    employee?.officeStatus === 'relieved'
                      ? 'bg-amber-100 text-amber-900'
                      : 'bg-emerald-100 text-[#166534]'
                  }`}
                >
                  {employee?.officeStatus === 'relieved' ? 'Relieved (Pending Transfer)' : 'Active in Office'}
                </span>
              </div>
              <p className="mt-1 text-xs text-[#64748B]">
                Role: <strong className="text-[#1E293B]">{employee?.roleLabel}</strong> &bull; Field:{' '}
                <strong className="text-[#1E293B]">{employee?.department || 'General'}</strong> &bull;{' '}
                Office:{' '}
                <strong className="text-[#1E293B]">
                  {[employee?.districtId, employee?.mandalId, employee?.villageId]
                    .filter(Boolean)
                    .join(' > ') ||
                    (employee?.officeStatus === 'relieved'
                      ? 'Relieved — Awaiting New Office Assignment'
                      : 'Andhra Pradesh (State-Wide)')}
                </strong>
              </p>
            </div>
          </div>
        </div>
      </section>

      {feedback && (
        <div
          className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-xs font-medium ${
            feedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-[#166534]'
              : 'border-red-200 bg-red-50 text-red-700'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Transfer Console (Managers & Super Admin) */}
      {canTransfer && (
        <section className="rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xs space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] pb-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-[#F59E0B]">
                <ArrowRightLeft className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#1E293B]">
                  Employee Transfer by 9-Digit Employee ID
                </h3>
                <p className="text-xs text-[#64748B]">
                  Step 1: Relieve employee from their current office by 9-digit number. Step 2: Add
                  them to the new office with the exact same 9-digit number.
                </p>
              </div>
            </div>

            <Button
              variant="secondary"
              size="sm"
              leftIcon={UserPlus}
              onClick={() => setShowRegisterForm((v) => !v)}
            >
              {showRegisterForm ? 'Hide Staff Onboarding' : 'Assign ID / Onboard Staff'}
            </Button>
          </div>

          {/* Optional Register/Assign Staff Form */}
          {showRegisterForm && (
            <form
              onSubmit={handleRegisterNewStaff}
              className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-3"
            >
              <p className="text-xs font-bold text-[#1E293B]">
                Onboard Firebase Auth Account &amp; Auto-Assign 9-Digit Employee ID
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <label className="block text-[11px] font-bold text-[#334155]">Official Email *</label>
                  <input
                    type="email"
                    required
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    placeholder="name.panchayat@gmail.com"
                    className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#334155]">Full Name *</label>
                  <input
                    type="text"
                    required
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    placeholder="Full Name"
                    className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#334155]">Gender *</label>
                  <select
                    required
                    value={regGender}
                    onChange={(e) => setRegGender(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs"
                  >
                    <option value="">Select Gender</option>
                    <option value="Female">Female</option>
                    <option value="Male">Male</option>
                    <option value="Others">Others</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#334155]">Initial Password</label>
                  <input
                    type="password"
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    placeholder="Required for new Auth account"
                    className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#334155]">Mobile Number</label>
                  <input
                    type="tel"
                    value={regMobile}
                    onChange={(e) => setRegMobile(e.target.value)}
                    placeholder="10-digit mobile (optional)"
                    className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#334155]">Designation</label>
                  <input
                    type="text"
                    value={regDesignation}
                    onChange={(e) => setRegDesignation(e.target.value)}
                    placeholder="e.g., Panchayat Secretary"
                    className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#334155]">Portal Role *</label>
                  <select
                    value={regRole}
                    onChange={(e) => setRegRole(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs"
                  >
                    {assignableRoles.map((r) => (
                      <option key={r.key} value={r.key}>
                        {r.label} ({r.scope})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#334155]">Department *</label>
                  <select
                    value={regDept}
                    onChange={(e) => setRegDept(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs"
                  >
                    {DEPARTMENT_OPTIONS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="block text-[11px] font-bold text-[#334155]">District</label>
                  <select
                    value={newDistrictId}
                    disabled={lockDistrict}
                    onChange={(e) => {
                      setNewDistrictId(e.target.value);
                      setNewMandalId('');
                      setNewVillageId('');
                    }}
                    className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs disabled:bg-slate-100"
                  >
                    <option value="">Select District</option>
                    {districts.map((d) => (
                      <option key={d.districtId} value={d.districtId}>
                        {d.districtName}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#334155]">Mandal</label>
                  <select
                    value={newMandalId}
                    disabled={lockMandal || !newDistrictId}
                    onChange={(e) => {
                      setNewMandalId(e.target.value);
                      setNewVillageId('');
                    }}
                    className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs disabled:bg-slate-100"
                  >
                    <option value="">Select Mandal</option>
                    {mandals.map((m) => (
                      <option key={m.mandalId} value={m.mandalId}>
                        {m.mandalName}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#334155]">Village / Panchayat</label>
                  <select
                    value={newVillageId}
                    disabled={lockVillage || !newMandalId}
                    onChange={(e) => setNewVillageId(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs disabled:bg-slate-100"
                  >
                    <option value="">Select Village / Panchayat</option>
                    {villages.map((v) => (
                      <option key={v.panchayatId} value={v.panchayatId}>
                        {v.panchayatName}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <Button type="submit" size="sm" disabled={actionBusy}>
                Assign 9-Digit ID &amp; Activate
              </Button>
            </form>
          )}

          {/* Search Bar by 9-digit Employee ID */}
          <form onSubmit={handleLookup} className="flex flex-wrap items-center gap-2.5">
            <div className="relative min-w-[260px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
              <input
                type="text"
                inputMode="numeric"
                maxLength={9}
                value={lookupIdInput}
                onChange={(e) => setLookupIdInput(e.target.value.replace(/\D/g, '').slice(0, 9))}
                placeholder="Enter 9-digit Employee ID (e.g. 261200011)"
                className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] py-2.5 pl-9 pr-3 font-mono text-xs text-[#1E293B]"
              />
            </div>
            <Button type="submit" size="sm" disabled={lookupLoading}>
              {lookupLoading ? 'Looking up...' : 'Find Employee'}
            </Button>
          </form>

          {/* Looked-Up Employee Transfer Action Card */}
          {targetEmployee && (
            <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-5 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E2E8F0] pb-4">
                <div className="flex items-start gap-3">
                  <NameInitialsAvatar
                    name={targetEmployee.displayName || targetEmployee.email}
                    gender={targetEmployee.gender}
                    photoUrl={targetEmployee.photoUrl}
                    driveFileId={targetEmployee.driveFileId}
                    className="h-11 w-11 rounded-xl border border-[#E2E8F0]"
                    textClassName="text-xs"
                  />
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="text-base font-bold text-[#1E293B]">
                        {targetEmployee.displayName}
                      </h4>
                    <span className="rounded-lg bg-emerald-100 px-2.5 py-0.5 font-mono text-xs font-extrabold text-[#166534]">
                      ID: {targetEmployee.employeeId}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                        targetEmployee.officeStatus === 'relieved'
                          ? 'bg-amber-100 text-amber-900'
                          : 'bg-emerald-50 text-[#166534] border border-emerald-200'
                      }`}
                    >
                      {targetEmployee.officeStatus === 'relieved'
                        ? 'Relieved — Ready for New Office'
                        : 'Currently Posted'}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#64748B]">
                    {targetEmployee.roleLabel} ({targetEmployee.department}) &bull;{' '}
                    {targetEmployee.officeStatus === 'relieved'
                      ? `Relieved from: ${
                          [
                            targetEmployee.relievedFrom?.villageId,
                            targetEmployee.relievedFrom?.mandalId,
                            targetEmployee.relievedFrom?.districtId,
                          ]
                            .filter(Boolean)
                            .join(' > ') || 'Previous Office'
                        }`
                      : `Current Office: ${
                          [
                            targetEmployee.villageId,
                            targetEmployee.mandalId,
                            targetEmployee.districtId,
                          ]
                            .filter(Boolean)
                            .join(' > ') || 'Andhra Pradesh'
                        }`}
                  </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                {/* Step A: Relieve */}
                <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 space-y-3">
                  <p className="flex items-center gap-1.5 text-xs font-bold text-[#1E293B]">
                    <UserMinus className="h-4 w-4 text-amber-600" />
                    <span>Step 1: Relieve from Current Office</span>
                  </p>
                  <input
                    type="text"
                    value={relieveRemarks}
                    onChange={(e) => setRelieveRemarks(e.target.value)}
                    disabled={targetEmployee.officeStatus === 'relieved'}
                    placeholder="Transfer order / relieving note (optional)"
                    className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs disabled:opacity-60"
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={actionBusy || targetEmployee.officeStatus === 'relieved'}
                    onClick={handleRelieve}
                  >
                    {targetEmployee.officeStatus === 'relieved'
                      ? 'Already Relieved'
                      : `Relieve ID ${targetEmployee.employeeId}`}
                  </Button>
                </div>

                {/* Step B: Add to New Office by same number */}
                <form
                  onSubmit={handleAssignNewOffice}
                  className="rounded-xl border border-[#E2E8F0] bg-white p-4 space-y-3"
                >
                  <p className="flex items-center gap-1.5 text-xs font-bold text-[#1E293B]">
                    <UserCheck className="h-4 w-4 text-[#166534]" />
                    <span>Step 2: Add to New Office (Same ID: {targetEmployee.employeeId})</span>
                  </p>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    <select
                      value={newDistrictId}
                      disabled={lockDistrict}
                      onChange={(e) => {
                        setNewDistrictId(e.target.value);
                        setNewMandalId('');
                        setNewVillageId('');
                      }}
                      className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 text-xs disabled:bg-slate-100"
                    >
                      <option value="">District</option>
                      {districts.map((d) => (
                        <option key={d.districtId} value={d.districtId}>
                          {d.districtName}
                        </option>
                      ))}
                    </select>
                    <select
                      value={newMandalId}
                      disabled={lockMandal || !newDistrictId}
                      onChange={(e) => {
                        setNewMandalId(e.target.value);
                        setNewVillageId('');
                      }}
                      className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 text-xs disabled:bg-slate-100"
                    >
                      <option value="">Mandal</option>
                      {mandals.map((m) => (
                        <option key={m.mandalId} value={m.mandalId}>
                          {m.mandalName}
                        </option>
                      ))}
                    </select>
                    <select
                      value={newVillageId}
                      disabled={lockVillage || !newMandalId}
                      onChange={(e) => setNewVillageId(e.target.value)}
                      className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 text-xs disabled:bg-slate-100"
                    >
                      <option value="">Village</option>
                      {villages.map((v) => (
                        <option key={v.panchayatId} value={v.panchayatId}>
                          {v.panchayatName}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <select
                      value={newRole}
                      onChange={(e) => setNewRole(e.target.value)}
                      className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 text-xs"
                    >
                      {assignableRoles.map((r) => (
                        <option key={r.key} value={r.key}>
                          {r.label}
                        </option>
                      ))}
                    </select>
                    <select
                      value={newDepartment}
                      onChange={(e) => setNewDepartment(e.target.value)}
                      className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 text-xs"
                    >
                      {DEPARTMENT_OPTIONS.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </div>

                  <input
                    type="text"
                    value={joiningRemarks}
                    onChange={(e) => setJoiningRemarks(e.target.value)}
                    placeholder="Joining / posting note (optional)"
                    className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-xs"
                  />

                  <Button
                    type="submit"
                    size="sm"
                    disabled={
                      actionBusy ||
                      (targetEmployee.officeStatus !== 'relieved' &&
                        roleDef?.scopeLevel !== 'state')
                    }
                  >
                    Add ID {targetEmployee.employeeId} to New Office
                  </Button>
                </form>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Scoped Staff & 9-Digit Directory Table */}
      <section className="rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-[#166534]">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#1E293B]">
                Employee Directory ({filteredStaff.length} / {staffList.length})
              </h3>
              <p className="text-xs text-[#64748B]">
                Create, edit, assign roles/locations, activate/deactivate, reset passwords, or
                transfer staff by 9-digit Employee ID.
              </p>
            </div>
          </div>

          <Button
            variant="secondary"
            size="sm"
            leftIcon={RefreshCw}
            onClick={loadStaff}
            disabled={listLoading}
          >
            Refresh List
          </Button>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
            <input
              type="text"
              value={dirSearch}
              onChange={(e) => setDirSearch(e.target.value)}
              placeholder="Search 9-digit ID, name, email, village..."
              className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] py-2 pl-9 pr-3 text-xs"
            />
          </div>
          <select
            value={dirRoleFilter}
            onChange={(e) => setDirRoleFilter(e.target.value)}
            className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs"
          >
            <option value="All">All 11 Roles</option>
            {ALL_EMPLOYEE_ROLES.map((r) => (
              <option key={r.key} value={r.key}>
                {r.label}
              </option>
            ))}
          </select>
          <select
            value={dirStatusFilter}
            onChange={(e) => setDirStatusFilter(e.target.value)}
            className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs"
          >
            <option value="All">All Account States</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>

        {listLoading ? (
          <Loading label="Loading employee directory..." />
        ) : filteredStaff.length === 0 ? (
          <p className="mt-6 text-center text-xs text-[#64748B]">
            No employee records match your filter.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="min-w-full divide-y divide-[#E2E8F0] text-left text-xs">
              <thead>
                <tr className="bg-[#F8FAFC] text-[11px] font-bold uppercase tracking-wider text-[#475569]">
                  <th className="px-3 py-2.5">9-Digit ID</th>
                  <th className="px-3 py-2.5">Employee Name</th>
                  <th className="px-3 py-2.5">Role &amp; Field</th>
                  <th className="px-3 py-2.5">Office / Posting</th>
                  <th className="px-3 py-2.5">Status</th>
                  {canTransfer && <th className="px-3 py-2.5">Manage</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {filteredStaff.map((row) => (
                  <tr key={row.uid} className="hover:bg-slate-50/80">
                    <td className="whitespace-nowrap px-3 py-2.5 font-mono font-bold text-[#166534]">
                      {row.employeeId}
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex items-center gap-2.5">
                        <NameInitialsAvatar
                          name={row.displayName || row.email}
                          gender={row.gender}
                          photoUrl={row.photoUrl}
                          driveFileId={row.driveFileId}
                          className="h-9 w-9 rounded-xl"
                          textClassName="text-xs"
                        />
                        <div className="min-w-0">
                          <p className="font-semibold text-[#1E293B]">
                            {row.displayName}
                            {row.gender && (
                              <span
                                className={`ml-1.5 inline-block rounded-full px-1.5 py-0.5 text-[9px] font-bold ${
                                  row.gender === 'Female'
                                    ? 'bg-rose-50 text-rose-700'
                                    : 'bg-slate-100 text-[#475569]'
                                }`}
                              >
                                {row.gender}
                              </span>
                            )}
                          </p>
                          <p className="text-[11px] text-[#64748B]">
                            {row.email}
                            {row.mobileNumber ? ` • ${row.mobileNumber}` : ''}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-2.5">
                      <p className="font-medium text-[#1E293B]">{row.roleLabel}</p>
                      <p className="text-[11px] text-[#64748B]">{row.department}</p>
                    </td>
                    <td className="px-3 py-2.5 text-[#475569]">
                      <span className="inline-flex items-center gap-1">
                        <Building2 className="h-3.5 w-3.5 text-[#166534]" />
                        {row.officeStatus === 'relieved'
                          ? `Relieved (Prev: ${row.relievedFrom?.villageId || '—'})`
                          : [row.villageId, row.mandalId, row.districtId]
                              .filter(Boolean)
                              .join(' > ') || 'Andhra Pradesh'}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 space-y-1">
                      <span
                        className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          row.status === 'inactive'
                            ? 'bg-red-100 text-red-700'
                            : row.officeStatus === 'relieved'
                            ? 'bg-amber-100 text-amber-900'
                            : 'bg-emerald-50 text-[#166534]'
                        }`}
                      >
                        {row.status === 'inactive'
                          ? 'Inactive'
                          : row.officeStatus === 'relieved'
                          ? 'Relieved'
                          : 'Active'}
                      </span>
                    </td>
                    {canTransfer && (
                      <td className="px-3 py-2.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditEmployee(row)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2 py-1 text-[11px] font-semibold text-[#1E293B] hover:border-[#166534] cursor-pointer"
                            title="Edit Details & Role"
                          >
                            <Edit3 className="h-3 w-3" /> Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => selectEmployeeForTransfer(row)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2 py-1 text-[11px] font-semibold text-[#166534] hover:border-[#166534] cursor-pointer"
                            title="Relieve or Transfer"
                          >
                            <ArrowRightLeft className="h-3 w-3" /> Transfer
                          </button>
                          <button
                            type="button"
                            disabled={row.uid === employee?.uid}
                            onClick={() => handleToggleStatus(row)}
                            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold cursor-pointer disabled:opacity-40 ${
                              row.status === 'active'
                                ? 'border-red-200 text-red-700 hover:bg-red-50'
                                : 'border-emerald-200 text-[#166534] hover:bg-emerald-50'
                            }`}
                            title={row.status === 'active' ? 'Deactivate Account' : 'Activate Account'}
                          >
                            <Power className="h-3 w-3" />
                            {row.status === 'active' ? 'Deactivate' : 'Activate'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleResetPassword(row)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2 py-1 text-[11px] font-semibold text-[#475569] hover:text-[#166534] cursor-pointer"
                            title="Generate Password Reset Link"
                          >
                            <KeyRound className="h-3 w-3" /> Reset
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {editingRow &&
        createPortal(
          <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/60 p-4">
            <div className="w-full max-w-lg rounded-3xl border border-[#E2E8F0] bg-white p-6 shadow-2xl space-y-4">
              <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
                <div className="flex items-center gap-3">
                  <NameInitialsAvatar
                    name={editForm.displayName || editingRow.displayName}
                    gender={editForm.gender}
                    photoUrl={editingRow.photoUrl}
                    driveFileId={editingRow.driveFileId}
                    className="h-10 w-10 rounded-xl"
                    textClassName="text-xs"
                  />
                  <h3 className="text-base font-bold text-[#1E293B]">
                    Edit Employee (ID: {editingRow.employeeId})
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingRow(null)}
                  className="rounded-lg p-1 text-[#64748B] hover:bg-slate-100 cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <form onSubmit={handleSaveEmployeeEdit} className="space-y-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-[11px] font-bold text-[#334155]">Full Name *</label>
                    <input
                      type="text"
                      required
                      value={editForm.displayName}
                      onChange={(e) => setEditForm({ ...editForm, displayName: e.target.value })}
                      placeholder="Full Name"
                      className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[#334155]">Gender</label>
                    <select
                      value={editForm.gender}
                      onChange={(e) => setEditForm({ ...editForm, gender: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs"
                    >
                      <option value="">Select Gender</option>
                      <option value="Female">Female</option>
                      <option value="Male">Male</option>
                      <option value="Others">Others</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[#334155]">Mobile Number</label>
                    <input
                      type="tel"
                      value={editForm.mobileNumber}
                      onChange={(e) => setEditForm({ ...editForm, mobileNumber: e.target.value })}
                      placeholder="Mobile Number"
                      className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[#334155]">Designation</label>
                    <input
                      type="text"
                      value={editForm.designation}
                      onChange={(e) => setEditForm({ ...editForm, designation: e.target.value })}
                      placeholder="Designation"
                      className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[#334155]">Portal Role *</label>
                    <select
                      value={editForm.role}
                      onChange={(e) => setEditForm({ ...editForm, role: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs"
                    >
                      {assignableRoles.map((r) => (
                        <option key={r.key} value={r.key}>
                          {r.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[#334155]">Department</label>
                    <select
                      value={editForm.department}
                      onChange={(e) => setEditForm({ ...editForm, department: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs"
                    >
                      {DEPARTMENT_OPTIONS.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[#334155]">District</label>
                    <input
                      type="text"
                      value={editForm.districtId}
                      disabled={lockDistrict}
                      onChange={(e) => setEditForm({ ...editForm, districtId: e.target.value })}
                      placeholder="District"
                      className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs disabled:bg-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[#334155]">Mandal</label>
                    <input
                      type="text"
                      value={editForm.mandalId}
                      disabled={lockMandal}
                      onChange={(e) => setEditForm({ ...editForm, mandalId: e.target.value })}
                      placeholder="Mandal"
                      className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs disabled:bg-slate-100"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-bold text-[#334155]">Village / Panchayat</label>
                    <input
                      type="text"
                      value={editForm.villageId}
                      disabled={lockVillage}
                      onChange={(e) => setEditForm({ ...editForm, villageId: e.target.value })}
                      placeholder="Village / Panchayat"
                      className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs disabled:bg-slate-100"
                    />
                  </div>
                </div>
                <div className="flex justify-end gap-2 pt-3 border-t border-[#E2E8F0]">
                  <Button type="button" variant="secondary" size="sm" onClick={() => setEditingRow(null)}>
                    Cancel
                  </Button>
                  <Button type="submit" size="sm" disabled={actionBusy}>
                    Save Changes
                  </Button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
