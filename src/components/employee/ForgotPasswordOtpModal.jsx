import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  confirmPasswordResetWithOtpApi,
  requestPasswordResetOtpApi,
  verifyPasswordResetOtpApi,
} from '../../services/employeeDirectoryApiService';
import { canUseApiBackend } from '../../services/employeeRtdbFallback';
import { useEmployeeAuth } from '../../context/EmployeeAuthContext';

export function ForgotPasswordOtpModal({ open, initialIdentifier = '', onClose, onCompleted }) {
  const { requestPasswordReset } = useEmployeeAuth();
  const [step, setStep] = useState('identifier'); // 'identifier' | 'otp' | 'password' | 'email_sent' | 'done'
  const [identifier, setIdentifier] = useState('');
  const [maskedEmail, setMaskedEmail] = useState('');
  const [senderEmail, setSenderEmail] = useState('lalsacomputers@gmail.com');
  const [otp, setOtp] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [accountMeta, setAccountMeta] = useState({ displayName: '', employeeId: '' });

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [showConfirmPass, setShowConfirmPass] = useState(false);

  const [cooldown, setCooldown] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  useEffect(() => {
    if (!open) return;
    setStep('identifier');
    setIdentifier(String(initialIdentifier || '').trim());
    setMaskedEmail('');
    setOtp('');
    setResetToken('');
    setAccountMeta({ displayName: '', employeeId: '' });
    setNewPassword('');
    setConfirmPassword('');
    setShowPass(false);
    setShowConfirmPass(false);
    setCooldown(0);
    setBusy(false);
    setError('');
    setStatusMsg('');
  }, [open, initialIdentifier]);

  useEffect(() => {
    if (!open || cooldown <= 0) return;
    const t = setInterval(() => {
      setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(t);
  }, [open, cooldown]);

  if (!open) return null;

  const handleRequestOtp = async (e) => {
    e?.preventDefault?.();
    setError('');
    setStatusMsg('');
    const cleanId = identifier.trim();
    if (!cleanId) {
      setError('Enter your Official Email ID or 9-digit User ID.');
      return;
    }

    setBusy(true);
    try {
      if (!canUseApiBackend()) {
        const res = await requestPasswordReset(cleanId);
        setMaskedEmail(res.email || '');
        setStatusMsg(res.message);
        setStep('email_sent');
        return;
      }
      const res = await requestPasswordResetOtpApi(cleanId);
      setMaskedEmail(res.maskedEmail || '');
      if (res.senderEmail) setSenderEmail(res.senderEmail);
      setCooldown(Number(res.resendCooldownSeconds || 45));
      setStatusMsg(res.message);
      setOtp('');
      setStep('otp');
    } catch (err) {
      const msg = String(err?.message || '').toLowerCase();
      if (msg.includes('not reachable') || msg.includes('failed to fetch') || msg.includes('unexpected token')) {
        try {
          const res = await requestPasswordReset(cleanId);
          setMaskedEmail(res.email || '');
          setStatusMsg(res.message);
          setStep('email_sent');
          return;
        } catch (fbErr) {
          setError(fbErr.message || 'Unable to send password reset email.');
          return;
        }
      }
      setError(err.message || 'Failed to send 6-digit OTP.');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setError('');
    setStatusMsg('');
    const cleanOtp = otp.replace(/\D/g, '').slice(0, 6);
    if (!/^\d{6}$/.test(cleanOtp)) {
      setError('Enter the exact 6-digit numeric OTP sent to your email.');
      return;
    }

    setBusy(true);
    try {
      const res = await verifyPasswordResetOtpApi(identifier.trim(), cleanOtp);
      setResetToken(res.resetToken || '');
      setAccountMeta({
        displayName: res.displayName || '',
        employeeId: res.employeeId || '',
      });
      setStatusMsg(res.message);
      setStep('password');
    } catch (err) {
      setError(err.message || 'Invalid or expired OTP.');
    } finally {
      setBusy(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setError('');
    setStatusMsg('');
    if (newPassword.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (!/[A-Za-z]/.test(newPassword) || !/[0-9!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(newPassword)) {
      setError('Include at least one letter and one number or special symbol.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('New Password and Confirm Password do not match.');
      return;
    }

    setBusy(true);
    try {
      const res = await confirmPasswordResetWithOtpApi({
        identifier: identifier.trim(),
        resetToken,
        newPassword,
      });
      setStatusMsg(res.message);
      setStep('done');
    } catch (err) {
      setError(err.message || 'Could not update password.');
    } finally {
      setBusy(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="otp-reset-title"
    >
      <div className="relative w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 bg-gradient-to-r from-[#04122B] via-[#0A2247] to-[#0D2E5E] px-5 py-4 text-white">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-amber-300 ring-1 ring-white/20">
              <KeyRound className="h-5 w-5" />
            </div>
            <div>
              <h3 id="otp-reset-title" className="text-base font-extrabold tracking-tight">
                Reset Password via 6-Digit OTP
              </h3>
              <p className="text-[11px] text-sky-200">
                OTP alerts sent from <span className="font-semibold text-white">{senderEmail}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close password reset modal"
            className="cursor-pointer rounded-lg p-1.5 text-slate-300 transition-colors hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Step Indicator */}
        <div className="grid grid-cols-3 border-b border-slate-100 bg-slate-50 px-5 py-2.5 text-[11px] font-bold">
          <span className={step === 'identifier' ? 'text-[#0B4EA2]' : 'text-emerald-700'}>
            1. User ID / Email
          </span>
          <span
            className={`text-center ${
              step === 'otp'
                ? 'text-[#0B4EA2]'
                : step === 'password' || step === 'done'
                ? 'text-emerald-700'
                : 'text-slate-400'
            }`}
          >
            2. 6-Digit OTP
          </span>
          <span
            className={`text-right ${
              step === 'password'
                ? 'text-[#0B4EA2]'
                : step === 'done'
                ? 'text-emerald-700'
                : 'text-slate-400'
            }`}
          >
            3. New Password
          </span>
        </div>

        <div className="p-5 sm:p-6">
          {error && (
            <div className="mb-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {statusMsg && step !== 'done' && (
            <div className="mb-4 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-[#166534]">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{statusMsg}</span>
            </div>
          )}

          {/* STEP 1: Ask Mail ID or User ID */}
          {step === 'identifier' && (
            <form onSubmit={handleRequestOtp} className="space-y-4">
              <p className="text-xs leading-relaxed text-slate-600">
                Enter your registered <strong>Official Email ID</strong> or{' '}
                <strong>9-digit Employee User ID</strong>. A 6-digit verification OTP will be sent
                to your registered mailbox.
              </p>

              <div>
                <label
                  htmlFor="otp-identifier-input"
                  className="block text-[11px] font-bold uppercase tracking-wider text-slate-600"
                >
                  Official Email ID or 9-Digit User ID *
                </label>
                <div className="relative mt-1.5">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="otp-identifier-input"
                    type="text"
                    autoFocus
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="e.g. 260150000 or name@gmail.com"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pl-10 pr-4 text-sm text-slate-900 focus:border-[#0B4EA2] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#0B4EA2]/10"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="cursor-pointer rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#0B4EA2] px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[#083D80] disabled:opacity-60"
                >
                  <span>{busy ? 'Sending 6-Digit OTP...' : 'Send 6-Digit OTP'}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </form>
          )}

          {/* STEP 2: Enter 6-Digit OTP */}
          {step === 'otp' && (
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              <div className="rounded-xl border border-sky-200 bg-sky-50/70 px-3.5 py-2.5 text-xs text-slate-700">
                Enter the 6-digit OTP sent to{' '}
                <strong className="text-[#0B4EA2]">{maskedEmail || identifier}</strong>. Valid for 10
                minutes.
              </div>

              <div>
                <label
                  htmlFor="otp-code-input"
                  className="block text-[11px] font-bold uppercase tracking-wider text-slate-600"
                >
                  6-Digit OTP Code *
                </label>
                <input
                  id="otp-code-input"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  autoFocus
                  maxLength={6}
                  required
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="• • • • • •"
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-center font-mono text-2xl font-extrabold tracking-[0.55em] text-[#0B4EA2] focus:border-[#0B4EA2] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#0B4EA2]/10"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setStep('identifier');
                    setError('');
                    setStatusMsg('');
                  }}
                  className="inline-flex cursor-pointer items-center gap-1 font-semibold text-slate-500 hover:text-slate-800"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Change Email / ID</span>
                </button>

                <button
                  type="button"
                  onClick={handleRequestOtp}
                  disabled={busy || cooldown > 0}
                  className="inline-flex cursor-pointer items-center gap-1.5 font-bold text-[#0B4EA2] hover:underline disabled:cursor-not-allowed disabled:text-slate-400"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>{cooldown > 0 ? `Resend OTP in ${cooldown}s` : 'Resend OTP'}</span>
                </button>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="submit"
                  disabled={busy || otp.length !== 6}
                  className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#0B4EA2] px-5 py-3 text-xs font-bold text-white shadow-sm hover:bg-[#083D80] disabled:opacity-60"
                >
                  <span>{busy ? 'Verifying OTP...' : 'Verify 6-Digit OTP'}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </form>
          )}

          {/* STEP 3: Change Password */}
          {step === 'password' && (
            <form onSubmit={handleChangePassword} className="space-y-4">
              {(accountMeta.displayName || accountMeta.employeeId) && (
                <div className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs text-[#166534]">
                  <ShieldCheck className="h-4 w-4 shrink-0" />
                  <span>
                    Verified: <strong>{accountMeta.displayName || 'Employee'}</strong>
                    {accountMeta.employeeId ? ` (ID: ${accountMeta.employeeId})` : ''}
                  </span>
                </div>
              )}

              <div>
                <label
                  htmlFor="otp-new-password"
                  className="block text-[11px] font-bold uppercase tracking-wider text-slate-600"
                >
                  New Password *
                </label>
                <div className="relative mt-1.5">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="otp-new-password"
                    type={showPass ? 'text' : 'password'}
                    autoFocus
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Minimum 8 chars (letter + number/symbol)"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-10 text-sm focus:border-[#0B4EA2] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#0B4EA2]/10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((v) => !v)}
                    aria-label={showPass ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer text-slate-500 hover:text-slate-800"
                  >
                    {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="otp-confirm-password"
                  className="block text-[11px] font-bold uppercase tracking-wider text-slate-600"
                >
                  Confirm New Password *
                </label>
                <div className="relative mt-1.5">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="otp-confirm-password"
                    type={showConfirmPass ? 'text' : 'password'}
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter new password"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-10 text-sm focus:border-[#0B4EA2] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#0B4EA2]/10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPass((v) => !v)}
                    aria-label={showConfirmPass ? 'Hide confirm password' : 'Show confirm password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer text-slate-500 hover:text-slate-800"
                  >
                    {showConfirmPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#166534] px-5 py-3 text-xs font-bold text-white shadow-sm hover:bg-[#14532D] disabled:opacity-60"
              >
                <span>{busy ? 'Updating Password...' : 'Change Password'}</span>
                <CheckCircle2 className="h-4 w-4" />
              </button>
            </form>
          )}

          {/* STEP 3B: Firebase Auth Password Reset Link Sent (Static Hosting) */}
          {step === 'email_sent' && (
            <div className="space-y-4 text-center py-2">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-sky-100 text-[#0B4EA2]">
                <Mail className="h-8 w-8" />
              </div>
              <div>
                <h4 className="text-base font-extrabold text-slate-900">
                  Official Reset Link Sent
                </h4>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  {statusMsg ||
                    `A secure Firebase password reset link has been sent to ${maskedEmail || 'your official email'}. Open the link in your inbox (or spam folder) to set your new password.`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onClose?.()}
                className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#0B4EA2] px-5 py-3 text-xs font-bold text-white shadow-sm hover:bg-[#083D80]"
              >
                <span>Return to Login</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* STEP 4: Completed */}
          {step === 'done' && (
            <div className="space-y-4 text-center py-2">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-[#166534]">
                <CheckCircle2 className="h-8 w-8" />
              </div>
              <div>
                <h4 className="text-base font-extrabold text-slate-900">
                  Password Changed Successfully
                </h4>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  {statusMsg ||
                    'Your Employee Portal password has been updated. Use your new password to sign in.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  onCompleted?.(identifier.trim());
                  onClose?.();
                }}
                className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#0B4EA2] px-5 py-3 text-xs font-bold text-white shadow-sm hover:bg-[#083D80]"
              >
                <span>Return to Login</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
