import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  BadgeCheck,
  CheckCircle2,
  KeyRound,
  Lock,
  Shield,
  UploadCloud,
  UserCog,
} from 'lucide-react';
import { DEPARTMENT_OPTIONS } from '../../config/rolesConfig';
import {
  resetEmployeePasswordById,
  updateSelfProfile,
} from '../../services/employeeDirectoryApiService';
import { Button } from '../common/Button';

export function EmployeeProfileSettings({ employee, onProfileUpdated }) {
  const roleDef = employee?.roleDef;
  const isSuperAdmin = employee?.role === 'super_admin';

  const [displayName, setDisplayName] = useState(employee?.displayName || '');
  const [email, setEmail] = useState(employee?.email || '');
  const [mobileNumber, setMobileNumber] = useState(employee?.mobileNumber || '');
  const [designation, setDesignation] = useState(employee?.designation || employee?.roleLabel || '');
  const [department, setDepartment] = useState(employee?.department || 'General');
  const [gender, setGender] = useState(employee?.gender || '');
  const [officeAddress, setOfficeAddress] = useState(employee?.officeAddress || '');
  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState(null);

  const [saving, setSaving] = useState(false);
  const [resetResult, setResetResult] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const fileRef = useRef(null);

  useEffect(() => {
    setDisplayName(employee?.displayName || '');
    setEmail(employee?.email || '');
    setMobileNumber(employee?.mobileNumber || '');
    setDesignation(employee?.designation || employee?.roleLabel || '');
    setDepartment(employee?.department || 'General');
    setGender(employee?.gender || '');
    setOfficeAddress(employee?.officeAddress || '');
  }, [employee]);

  useEffect(() => {
    return () => {
      if (photoPreview) URL.revokeObjectURL(photoPreview);
    };
  }, [photoPreview]);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!isSuperAdmin) return;
    setSaving(true);
    setFeedback(null);
    try {
      const fd = new FormData();
      fd.append('displayName', displayName.trim());
      fd.append('email', email.trim());
      fd.append('mobileNumber', mobileNumber.trim());
      fd.append('designation', designation.trim());
      fd.append('department', department);
      fd.append('gender', gender);
      fd.append('officeAddress', officeAddress.trim());
      if (photoFile) {
        fd.append('photo', photoFile);
      }
      await updateSelfProfile(fd);
      setPhotoFile(null);
      setPhotoPreview(null);
      setFeedback({
        type: 'success',
        text: 'Super Admin profile details have been updated across the portal.',
      });
      onProfileUpdated?.();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Update failed.' });
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordReset = async () => {
    setFeedback(null);
    try {
      const res = await resetEmployeePasswordById(employee.uid);
      setResetResult(res);
      setFeedback({ type: 'success', text: res.message });
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    }
  };

  const permBadges = [
    { label: 'View Scoped Data', enabled: true },
    { label: 'Create & Edit', enabled: Boolean(roleDef?.canUpload) },
    { label: 'Direct Publish', enabled: Boolean(roleDef?.canDirectPublish || roleDef?.canPublish) },
    { label: 'Delete Scoped Records', enabled: Boolean(roleDef?.canDeleteAny) },
    { label: 'Verify Submissions', enabled: Boolean(roleDef?.canVerify) },
    { label: 'Approve Submissions', enabled: Boolean(roleDef?.canApprove) },
    { label: 'Export Reports', enabled: Boolean(roleDef?.canExportReports) },
    { label: 'Manage Employees & Transfers', enabled: Boolean(roleDef?.canManageEmployees) },
  ];

  const avatarSrc = photoPreview || employee?.photoUrl;

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xs">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E2E8F0] pb-5">
          <div className="flex items-start gap-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-emerald-200 bg-emerald-50 text-[#166534]">
              {avatarSrc ? (
                <img
                  src={avatarSrc}
                  alt={employee?.displayName || 'Profile'}
                  className="h-full w-full object-cover"
                />
              ) : (
                <UserCog className="h-7 w-7" />
              )}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-extrabold text-[#1E293B]">
                  {employee?.displayName || employee?.email}
                </h2>
                <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 font-mono text-xs font-extrabold text-[#166534]">
                  <BadgeCheck className="h-3.5 w-3.5" /> ID: {employee?.employeeId}
                </span>
              </div>
              <p className="mt-1 text-xs text-[#64748B]">
                {employee?.email}
                {employee?.mobileNumber ? ` • ${employee.mobileNumber}` : ''} &bull;{' '}
                {employee?.designation || employee?.roleLabel} &bull; Dept:{' '}
                {employee?.department || 'General'}
              </p>
              <p className="mt-1 text-[11px] text-[#64748B]">
                Scope:{' '}
                <strong className="text-[#1E293B]">
                  {[employee?.villageId, employee?.mandalId, employee?.districtId]
                    .filter(Boolean)
                    .join(' > ') || 'Andhra Pradesh (Statewide)'}
                </strong>{' '}
                &bull; Status: <strong className="uppercase">{employee?.status}</strong> (
                {employee?.officeStatus || 'posted'})
              </p>
              {employee?.officeAddress && (
                <p className="mt-0.5 text-[11px] text-[#64748B]">
                  Office: {employee.officeAddress}
                </p>
              )}
              <p className="mt-0.5 text-[10px] text-[#94A3B8]">
                Created:{' '}
                {employee?.createdAt ? new Date(employee.createdAt).toLocaleDateString() : '—'}{' '}
                &bull; Last Login:{' '}
                {employee?.lastLoginAt ? new Date(employee.lastLoginAt).toLocaleString() : 'Active'}
              </p>
            </div>
          </div>

          <Button
            variant="secondary"
            size="sm"
            leftIcon={KeyRound}
            onClick={handlePasswordReset}
          >
            Generate Password Reset Link
          </Button>
        </div>

        {/* Permission Matrix */}
        <div className="mt-5">
          <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#475569]">
            <Shield className="h-3.5 w-3.5 text-[#166534]" />
            <span>Assigned Role Permissions (Server-Enforced)</span>
          </p>
          <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {permBadges.map((p) => (
              <div
                key={p.label}
                className={`rounded-xl border px-3 py-2 text-[11px] font-semibold ${
                  p.enabled
                    ? 'border-emerald-200 bg-emerald-50/70 text-[#166534]'
                    : 'border-slate-200 bg-slate-50 text-slate-400 line-through'
                }`}
              >
                {p.label}
              </div>
            ))}
          </div>
        </div>
      </section>

      {feedback && (
        <div
          className={`flex items-start gap-2 rounded-xl border px-4 py-3 text-xs font-medium ${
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
          <div className="min-w-0 flex-1">
            <p>{feedback.text}</p>
            {resetResult?.resetLink && (
              <a
                href={resetResult.resetLink}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-1 inline-block break-all font-mono text-[11px] underline"
              >
                Open Firebase Password Reset Link
              </a>
            )}
          </div>
        </div>
      )}

      {isSuperAdmin ? (
        <form
          onSubmit={handleSave}
          className="rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xs space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] pb-4">
            <div>
              <h3 className="text-base font-bold text-[#1E293B]">
                Edit Super Admin Profile Details
              </h3>
              <p className="text-xs text-[#64748B]">
                Update your full name, designation, mobile number, department, office address, and
                photograph shown on the Employee Portal and audit logs.
              </p>
            </div>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs font-semibold text-[#166534] hover:border-[#166534] cursor-pointer"
            >
              <UploadCloud className="h-4 w-4" />
              <span>{photoFile ? 'Change Selected Photo' : 'Upload Profile Photo'}</span>
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) {
                  setPhotoFile(f);
                  setPhotoPreview(URL.createObjectURL(f));
                }
              }}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold text-[#1E293B]">Full Name *</label>
              <input
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Enter your full name"
                className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#1E293B]">Email Address *</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#1E293B]">Mobile Number</label>
              <input
                type="text"
                value={mobileNumber}
                onChange={(e) => setMobileNumber(e.target.value)}
                placeholder="e.g., 9876543210"
                className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#1E293B]">Designation</label>
              <input
                type="text"
                value={designation}
                onChange={(e) => setDesignation(e.target.value)}
                placeholder="e.g., State Super Administrator"
                className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#1E293B]">Department</label>
              <select
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs"
              >
                {DEPARTMENT_OPTIONS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#1E293B]">Gender</label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs"
              >
                <option value="">Prefer not to specify</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div className="sm:col-span-2 lg:col-span-3">
              <label className="block text-xs font-semibold text-[#1E293B]">
                Office / Secretariat Address
              </label>
              <input
                type="text"
                value={officeAddress}
                onChange={(e) => setOfficeAddress(e.target.value)}
                placeholder="e.g., AP Secretariat, Velagapudi, Amaravati"
                className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div className="flex justify-end border-t border-[#E2E8F0] pt-4">
            <Button type="submit" size="sm" disabled={saving}>
              {saving ? 'Saving Profile...' : 'Save Super Admin Profile'}
            </Button>
          </div>
        </form>
      ) : (
        <section className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-5 text-xs text-[#64748B] flex items-center gap-3">
          <Lock className="h-4 w-4 shrink-0 text-[#475569]" />
          <span>
            Self-service profile editing is enabled exclusively for the{' '}
            <strong className="text-[#1E293B]">Super Admin</strong> role. Contact your District /
            Mandal Manager or Panchayat Secretary to update your name, mobile, or designation.
          </span>
        </section>
      )}
    </div>
  );
}
