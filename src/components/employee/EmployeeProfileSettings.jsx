import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  BadgeCheck,
  Building2,
  CheckCircle2,
  Clock3,
  KeyRound,
  Lock,
  Mail,
  MapPin,
  PencilLine,
  Send,
  Shield,
  UploadCloud,
  User,
  UserCog,
  X,
} from 'lucide-react';
import { DEPARTMENT_OPTIONS } from '../../config/rolesConfig';
import {
  fetchMailServerStatus,
  resetEmployeePasswordById,
  sendMailServerTest,
  updateMailServerSettings,
  updateSelfProfile,
} from '../../services/employeeDirectoryApiService';
import { Button } from '../common/Button';
import { NameInitialsAvatar } from '../common/NameInitialsAvatar';
import { resolvePublicMediaUrl } from '../../utils/mediaUrl';

export function EmployeeProfileSettings({ employee, onProfileUpdated }) {
  const roleDef = employee?.roleDef;
  const isSuperAdmin = employee?.role === 'super_admin';

  const [isEditing, setIsEditing] = useState(false);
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

  // Official Mail & OTP Settings (Super Admin only)
  const [mailStatus, setMailStatus] = useState(null);
  const [mailSenderEmail, setMailSenderEmail] = useState('lalsacomputers@gmail.com');
  const [mailSenderName, setMailSenderName] = useState('Mana Ooru • VMS-AP Official Alerts');
  const [mailAppPassword, setMailAppPassword] = useState('');
  const [mailTestRecipient, setMailTestRecipient] = useState('');
  const [mailBusy, setMailBusy] = useState(false);

  useEffect(() => {
    if (!isSuperAdmin) return;
    let active = true;
    fetchMailServerStatus()
      .then((status) => {
        if (!active || !status) return;
        setMailStatus(status);
        if (status.senderEmail) setMailSenderEmail(status.senderEmail);
        if (status.senderName) setMailSenderName(status.senderName);
      })
      .catch(() => null);
    return () => {
      active = false;
    };
  }, [isSuperAdmin]);

  const handleSaveMailConfig = async (e) => {
    e.preventDefault();
    if (!isSuperAdmin) return;
    setMailBusy(true);
    setFeedback(null);
    try {
      const res = await updateMailServerSettings({
        senderEmail: mailSenderEmail.trim() || 'lalsacomputers@gmail.com',
        smtpUser: mailSenderEmail.trim() || 'lalsacomputers@gmail.com',
        senderName: mailSenderName.trim(),
        smtpPass: mailAppPassword.trim(),
      });
      setMailStatus(res.status || res);
      setMailAppPassword('');
      setFeedback({
        type: 'success',
        text: res.message || 'Official Gmail SMTP settings verified and saved.',
      });
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Failed to verify Gmail SMTP credentials.' });
    } finally {
      setMailBusy(false);
    }
  };

  const handleSendTestMail = async () => {
    if (!isSuperAdmin) return;
    setMailBusy(true);
    setFeedback(null);
    try {
      const target = mailTestRecipient.trim() || employee?.email || mailSenderEmail;
      const res = await sendMailServerTest(target);
      setFeedback({ type: 'success', text: res.message });
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Failed to send test alert email.' });
    } finally {
      setMailBusy(false);
    }
  };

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
      setIsEditing(false);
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

  const avatarSrc = photoPreview || resolvePublicMediaUrl(employee?.photoUrl, employee?.driveFileId);
  const scopeText =
    [employee?.villageId, employee?.mandalId, employee?.districtId].filter(Boolean).join(' › ') ||
    'Andhra Pradesh (Statewide)';

  const profileGroups = [
    {
      title: 'Identity & Contact Information',
      icon: User,
      items: [
        { label: 'Full Name', value: employee?.displayName || '—' },
        { label: 'Employee / User ID', value: employee?.employeeId || '—', mono: true },
        { label: 'Official Email ID', value: employee?.email || '—' },
        { label: 'Mobile Number', value: employee?.mobileNumber || 'Not provided' },
        { label: 'Gender', value: employee?.gender || 'Not specified' },
      ],
    },
    {
      title: 'Official Role & Office Jurisdiction',
      icon: Building2,
      items: [
        { label: 'Assigned Role', value: employee?.roleLabel || employee?.role || '—' },
        { label: 'Designation', value: employee?.designation || employee?.roleLabel || '—' },
        { label: 'Department', value: employee?.department || 'General' },
        { label: 'District', value: employee?.districtId || 'Statewide (All Districts)' },
        { label: 'Mandal', value: employee?.mandalId || 'All Mandals' },
        { label: 'Village / Gram Panchayat', value: employee?.villageId || employee?.panchayatId || 'All Villages' },
      ],
    },
  ];

  return (
    <div className="space-y-6">
      {/* Read-Only Clean Employee Profile Overview */}
      <section className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E2E8F0] bg-gradient-to-r from-[#F8FAFC] via-white to-[#F0FDF4] px-6 py-5">
          <div className="flex items-center gap-4">
            {photoPreview ? (
              <div className="flex h-18 w-18 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-2 border-emerald-200 bg-emerald-50 shadow-xs">
                <img
                  src={photoPreview}
                  alt={employee?.displayName || 'Profile'}
                  className="h-full w-full object-cover"
                />
              </div>
            ) : (
              <NameInitialsAvatar
                name={employee?.displayName || employee?.email}
                gender={employee?.gender}
                photoUrl={employee?.photoUrl}
                driveFileId={employee?.driveFileId}
                alt={employee?.displayName || 'Profile'}
                className="h-18 w-18 rounded-2xl border-2 border-emerald-200 shadow-xs"
                textClassName="text-xl"
              />
            )}
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-extrabold tracking-tight text-[#0F172A]">
                  {employee?.displayName || employee?.email}
                </h2>
                <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 font-mono text-xs font-extrabold text-[#166534]">
                  <BadgeCheck className="h-3.5 w-3.5" /> ID: {employee?.employeeId || '—'}
                </span>
                <span
                  className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                    employee?.status === 'active'
                      ? 'bg-emerald-100 text-[#166534]'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {employee?.status || 'active'} • {employee?.officeStatus || 'posted'}
                </span>
              </div>
              <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-[#475569]">
                <span>{employee?.designation || employee?.roleLabel}</span>
                <span className="text-[#CBD5E1]">&bull;</span>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-[#166534]" />
                  {scopeText}
                </span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isSuperAdmin && (
              <Button
                variant={isEditing ? 'secondary' : 'primary'}
                size="sm"
                leftIcon={isEditing ? X : PencilLine}
                onClick={() => setIsEditing((prev) => !prev)}
              >
                {isEditing ? 'Close Edit Form' : 'Edit Profile'}
              </Button>
            )}
            <Button
              variant="secondary"
              size="sm"
              leftIcon={KeyRound}
              onClick={handlePasswordReset}
            >
              Generate Password Reset Link
            </Button>
          </div>
        </div>

        {/* Clean Structured Read-Only Details Grid */}
        <div className="divide-y divide-[#E2E8F0] p-6 space-y-6">
          {profileGroups.map((group) => {
            const GroupIcon = group.icon;
            return (
              <div key={group.title} className="pt-5 first:pt-0">
                <h3 className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#475569]">
                  <GroupIcon className="h-4 w-4 text-[#166534]" />
                  <span>{group.title}</span>
                </h3>
                <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {group.items.map((item) => (
                    <div
                      key={item.label}
                      className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]/80 px-4 py-3"
                    >
                      <dt className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                        {item.label}
                      </dt>
                      <dd
                        className={`mt-1 text-sm font-semibold text-[#0F172A] break-words ${
                          item.mono ? 'font-mono text-[#166534]' : ''
                        }`}
                      >
                        {item.value}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            );
          })}

          {/* Office Address & Account Activity Row */}
          <div className="pt-5">
            <h3 className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#475569]">
              <Clock3 className="h-4 w-4 text-[#166534]" />
              <span>Office Location &amp; Account Activity</span>
            </h3>
            <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="sm:col-span-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]/80 px-4 py-3">
                <dt className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                  Office / Secretariat Address
                </dt>
                <dd className="mt-1 text-sm font-semibold text-[#0F172A]">
                  {employee?.officeAddress || 'Not specified'}
                </dd>
              </div>
              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]/80 px-4 py-3">
                <dt className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                  Account Created
                </dt>
                <dd className="mt-1 text-sm font-semibold text-[#0F172A]">
                  {employee?.createdAt
                    ? new Date(employee.createdAt).toLocaleDateString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })
                    : '—'}
                </dd>
              </div>
              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]/80 px-4 py-3">
                <dt className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                  Last Login
                </dt>
                <dd className="mt-1 text-sm font-semibold text-[#0F172A]">
                  {employee?.lastLoginAt
                    ? new Date(employee.lastLoginAt).toLocaleString('en-IN')
                    : 'Current Session'}
                </dd>
              </div>
            </dl>
          </div>

          {/* Assigned Role Permissions */}
          <div className="pt-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#475569]">
                <Shield className="h-4 w-4 text-[#166534]" />
                <span>Assigned Role Permissions (Server-Enforced)</span>
              </p>
              {!isSuperAdmin && (
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#64748B]">
                  <Lock className="h-3 w-3" /> Read-only profile — contact an authorized administrator to request updates.
                </span>
              )}
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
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

      {isSuperAdmin && isEditing && (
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
                photograph shown on the Employee Portal.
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

          <div className="flex justify-end gap-2 border-t border-[#E2E8F0] pt-4">
            <Button type="button" variant="secondary" size="sm" onClick={() => setIsEditing(false)}>
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={saving}>
              {saving ? 'Saving Profile...' : 'Save Super Admin Profile'}
            </Button>
          </div>
        </form>
      )}

      {isSuperAdmin && (
        <section className="rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] pb-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-[#0B4EA2]">
                <Mail className="h-5 w-5" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-bold text-[#1E293B]">
                    Official Mail Server &amp; Employee Alerts
                  </h3>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                      mailStatus?.configured
                        ? 'border-emerald-200 bg-emerald-50 text-[#166534]'
                        : 'border-amber-200 bg-amber-50 text-amber-800'
                    }`}
                  >
                    {mailStatus?.configured ? 'SMTP Connected' : 'App Password Needed'}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-[#64748B]">
                  Sends 6-digit password reset OTPs and staff/workflow alerts from{' '}
                  <strong className="text-[#1E293B]">
                    {mailStatus?.senderEmail || 'lalsacomputers@gmail.com'}
                  </strong>
                  .
                </p>
              </div>
            </div>
          </div>

          <form onSubmit={handleSaveMailConfig} className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold text-[#1E293B]">
                Sender Gmail Address *
              </label>
              <input
                type="email"
                required
                value={mailSenderEmail}
                onChange={(e) => setMailSenderEmail(e.target.value)}
                placeholder="lalsacomputers@gmail.com"
                className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#1E293B]">
                Display Sender Name
              </label>
              <input
                type="text"
                value={mailSenderName}
                onChange={(e) => setMailSenderName(e.target.value)}
                placeholder="Mana Ooru • VMS-AP Official Alerts"
                className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#1E293B]">
                Gmail 16-Digit App Password {mailStatus?.hasAppPassword ? '(Leave blank to keep existing)' : '*'}
              </label>
              <input
                type="password"
                autoComplete="new-password"
                value={mailAppPassword}
                onChange={(e) => setMailAppPassword(e.target.value)}
                placeholder={mailStatus?.hasAppPassword ? '•••••••••••••••• (Configured)' : 'xxxx xxxx xxxx xxxx'}
                className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs font-mono"
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-3 flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] pt-4">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="email"
                  value={mailTestRecipient}
                  onChange={(e) => setMailTestRecipient(e.target.value)}
                  placeholder={`Test email recipient (default: ${employee?.email || 'lalsacomputers@gmail.com'})`}
                  className="w-64 rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs"
                />
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  leftIcon={Send}
                  onClick={handleSendTestMail}
                  disabled={mailBusy || !mailStatus?.configured}
                >
                  Send Test Alert
                </Button>
              </div>

              <Button type="submit" size="sm" disabled={mailBusy}>
                {mailBusy ? 'Verifying & Saving...' : 'Verify & Save Mail Config'}
              </Button>
            </div>
          </form>
        </section>
      )}
    </div>
  );
}
