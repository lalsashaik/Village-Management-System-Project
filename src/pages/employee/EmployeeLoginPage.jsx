import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  ExternalLink,
  Lock,
  Mail,
  ShieldCheck,
} from 'lucide-react';
import apLogo from '../../assets/images/aplogo.png';
import apMapImg from '../../assets/images/ap-map-2.png';
import { NameInitialsAvatar } from '../../components/common/NameInitialsAvatar';
import { useEmployeeAuth } from '../../context/EmployeeAuthContext';
import { useFeedback } from '../../context/FeedbackContext';
import { getHeaderOfficials } from '../../services/panchayatPortalService';
import { Button } from '../../components/common/Button';
import { ForgotPasswordOtpModal } from '../../components/employee/ForgotPasswordOtpModal';

export function EmployeeLoginPage() {
  const {
    authUser,
    employee,
    loading,
    profileError,
    sessionExpiredNotice,
    clearSessionExpiredNotice,
    signIn,
    signOut,
  } = useEmployeeAuth();
  const { beginAction, endAction, showSuccess } = useFeedback();
  const navigate = useNavigate();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [loginPhase, setLoginPhase] = useState(null);
  const [forgotModalOpen, setForgotModalOpen] = useState(false);
  const [error, setError] = useState(null);
  const [infoMsg, setInfoMsg] = useState(null);
  const activeLoginActionRef = useRef(null);

  const [officials, setOfficials] = useState({
    chiefMinister: null,
    deputyChiefMinister: null,
  });

  useEffect(() => {
    if (!loading && authUser && employee?.roleDef) {
      if (activeLoginActionRef.current) {
        endAction(activeLoginActionRef.current);
        activeLoginActionRef.current = null;
      }
      navigate('/portal/dashboard', { replace: true });
    }
  }, [loading, authUser, employee, navigate, endAction]);

  useEffect(() => {
    if (profileError && activeLoginActionRef.current) {
      endAction(activeLoginActionRef.current);
      activeLoginActionRef.current = null;
      setLoginPhase(null);
      setSubmitting(false);
    }
  }, [profileError, endAction]);

  useEffect(() => {
    return () => {
      if (activeLoginActionRef.current) {
        endAction(activeLoginActionRef.current);
        activeLoginActionRef.current = null;
      }
    };
  }, [endAction]);

  useEffect(() => {
    let active = true;
    getHeaderOfficials()
      .then((data) => {
        if (active && data) setOfficials(data);
      })
      .catch(() => null);
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setInfoMsg(null);
    if (!identifier.trim() || !password) {
      setError('Enter your 9-digit User ID or Official Email and password.');
      return;
    }

    setSubmitting(true);
    setLoginPhase('verifying');
    const waitId = beginAction('Please wait...');
    activeLoginActionRef.current = waitId;
    try {
      await signIn(identifier, password);
      endAction(waitId);
      setLoginPhase('signing_in');
      const signingInId = beginAction('Signing in...');
      activeLoginActionRef.current = signingInId;
      // Ensure loader cannot remain stuck if auth state is delayed or blocked
      setTimeout(() => {
        if (activeLoginActionRef.current === signingInId) {
          endAction(signingInId);
          activeLoginActionRef.current = null;
        }
      }, 4500);
    } catch (err) {
      endAction(waitId);
      if (activeLoginActionRef.current === waitId) {
        activeLoginActionRef.current = null;
      }
      setLoginPhase(null);
      setSubmitting(false);
      const msg = String(err?.code || err?.message || '');
      if (msg.includes('invalid-credential') || msg.includes('wrong-password')) {
        setError('Invalid credentials. Please verify your User ID/Email and password.');
      } else if (msg.includes('too-many-requests')) {
        setError('Too many failed sign-in attempts. Please wait a moment and try again.');
      } else {
        setError(err?.message || 'Unable to sign in with Firebase Authentication.');
      }
    }
  };

  const handleForgotPassword = () => {
    setError(null);
    setInfoMsg(null);
    setForgotModalOpen(true);
  };

  const cm = officials?.chiefMinister || {
    fullName: 'Sri N. Chandrababu Naidu',
    photoUrl: null,
  };
  const dyCm = officials?.deputyChiefMinister || {
    fullName: 'Sri K. Pawan Kalyan',
    photoUrl: null,
  };

  return (
    <div className="relative grid min-h-screen grid-cols-1 overflow-x-clip bg-[#F8FAFC] lg:grid-cols-12">
      {/* Desktop Left Deep Navy Brand & AP 28-District Animated Showcase Panel */}
      <section className="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-br from-[#04122B] via-[#0A2247] to-[#0D2E5E] px-6 py-7 text-white sm:px-10 lg:col-span-6 lg:flex lg:px-12 lg:py-9">
        {/* Animated Geometric Grid + Multi-Layer Aurora Glows + Floating Particles */}
        <div className="vms-login-grid pointer-events-none absolute inset-0 opacity-60" aria-hidden="true" />
        <div
          className="vms-animate-aurora pointer-events-none absolute -left-24 -top-24 h-80 w-80 rounded-full bg-sky-500/20 blur-3xl"
          aria-hidden="true"
        />
        <div
          className="vms-animate-aurora vms-delay-300 pointer-events-none absolute -bottom-24 right-[-4rem] h-96 w-96 rounded-full bg-emerald-500/18 blur-3xl"
          aria-hidden="true"
        />
        <div
          className="vms-animate-orb pointer-events-none absolute left-1/2 top-1/2 h-64 w-64 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#F59E0B]/10 blur-3xl"
          aria-hidden="true"
        />
        <span
          className="vms-animate-particle pointer-events-none absolute left-[14%] top-[24%] h-2 w-2 rounded-full bg-sky-300/60"
          aria-hidden="true"
        />
        <span
          className="vms-animate-particle vms-delay-150 pointer-events-none absolute right-[18%] top-[18%] h-1.5 w-1.5 rounded-full bg-[#F59E0B]/70"
          aria-hidden="true"
        />
        <span
          className="vms-animate-particle vms-delay-300 pointer-events-none absolute left-[22%] bottom-[26%] h-1.5 w-1.5 rounded-full bg-emerald-300/60"
          aria-hidden="true"
        />
        <span
          className="vms-animate-particle vms-delay-225 pointer-events-none absolute right-[12%] bottom-[32%] h-2 w-2 rounded-full bg-sky-200/50"
          aria-hidden="true"
        />

        {/* Top Emblem + Telugu Heading */}
        <div className="vms-animate-fade-up relative z-10 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="relative flex h-13 w-13 shrink-0 items-center justify-center rounded-full bg-white p-1.5 shadow-[0_0_24px_rgba(245,158,11,0.3)] ring-2 ring-white/25">
              <img src={apLogo} alt="Andhra Pradesh Emblem" className="h-full w-full object-contain" />
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-sky-200/90">
                Government of Andhra Pradesh
              </p>
              <h1 className="font-telugu-display text-3xl font-normal tracking-wide text-white drop-shadow-sm sm:text-4xl">
                మన ఊరు
              </h1>
            </div>
          </div>

          <span className="hidden items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-3 py-1 text-[11px] font-semibold text-emerald-200 backdrop-blur-md sm:inline-flex">
            <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
            28 Districts Live
          </span>
        </div>

        {/* Center AP Districts Map with Orbital Connectivity Rings */}
        <div className="relative z-10 my-7 flex flex-col items-center justify-center">
          <div className="relative flex items-center justify-center px-6 py-4">
            {/* Outer Orbital Ring */}
            <div
              className="vms-animate-orbit pointer-events-none absolute h-72 w-72 rounded-full border border-dashed border-sky-300/20 sm:h-96 sm:w-96"
              aria-hidden="true"
            >
              <span className="absolute -top-1 left-1/2 h-2.5 w-2.5 -translate-x-1/2 rounded-full bg-[#F59E0B] shadow-[0_0_12px_#F59E0B]" />
            </div>

            {/* Inner Counter-Rotating Ring */}
            <div
              className="vms-animate-orbit-reverse pointer-events-none absolute h-56 w-56 rounded-full border border-white/10 sm:h-72 sm:w-72"
              aria-hidden="true"
            >
              <span className="absolute -bottom-1 left-1/2 h-2 w-2 -translate-x-1/2 rounded-full bg-sky-400 shadow-[0_0_10px_#38bdf8]" />
            </div>

            {/* Ambient Halo Behind Map */}
            <div
              className="vms-animate-halo pointer-events-none absolute h-52 w-52 rounded-full bg-gradient-to-tr from-sky-400/20 via-emerald-400/15 to-[#F59E0B]/15 blur-2xl sm:h-64 sm:w-64"
              aria-hidden="true"
            />

            {/* Animated Floating Map */}
            <div className="vms-animate-map-float relative">
              <img
                src={apMapImg}
                alt="Andhra Pradesh Districts Map"
                className="relative max-h-64 w-auto object-contain drop-shadow-[0_18px_36px_rgba(0,0,0,0.55)] sm:max-h-88"
              />
              {/* Pulsing Amaravati / Central Hub Beacon */}
              <span
                className="pointer-events-none absolute left-[52%] top-[44%] flex h-3 w-3 -translate-x-1/2 -translate-y-1/2 items-center justify-center"
                aria-hidden="true"
              >
                <span className="vms-animate-node-pulse absolute h-full w-full rounded-full bg-[#F59E0B]" />
                <span className="relative h-2 w-2 rounded-full bg-[#F59E0B] ring-2 ring-white/80" />
              </span>
            </div>
          </div>

          <div className="mt-2 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/8 px-4 py-1.5 text-[11px] font-medium tracking-wide text-slate-200 backdrop-blur-md">
            <span className="h-1.5 w-1.5 rounded-full bg-[#F59E0B]" />
            <span>Panchayat Raj &amp; Rural Development Digital Gateway</span>
          </div>
        </div>

        {/* Bottom CM & Deputy CM Cards */}
        <div className="vms-animate-fade-up vms-delay-150 relative z-10 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="flex items-center gap-3 rounded-2xl border border-white/15 bg-white/10 p-3 backdrop-blur-md transition-all duration-300 hover:border-[#F59E0B]/50 hover:bg-white/15">
            <NameInitialsAvatar
              name={cm.fullName}
              gender="Male"
              photoUrl={cm.photoUrl}
              alt={cm.fullName}
              className="h-12 w-12 rounded-full border-2 border-[#F59E0B] shadow-md"
              textClassName="text-sm"
            />
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#F59E0B]">
                Hon&apos;ble Chief Minister
              </p>
              <p className="text-xs font-bold leading-snug text-white sm:text-sm">{cm.fullName}</p>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-2xl border border-white/15 bg-white/10 p-3 backdrop-blur-md transition-all duration-300 hover:border-[#F59E0B]/50 hover:bg-white/15">
            <NameInitialsAvatar
              name={dyCm.fullName}
              gender="Male"
              photoUrl={dyCm.photoUrl}
              alt={dyCm.fullName}
              className="h-12 w-12 rounded-full border-2 border-[#F59E0B] shadow-md"
              textClassName="text-sm"
            />
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#F59E0B]">
                Hon&apos;ble Deputy Chief Minister
              </p>
              <p className="text-xs font-bold leading-snug text-white sm:text-sm">{dyCm.fullName}</p>
            </div>
          </div>
        </div>
      </section>

      {/* Right Animated Light & Glass User Login Panel */}
      <section className="relative flex flex-col justify-between overflow-hidden bg-gradient-to-br from-[#F8FAFC] via-white to-[#F1F5F9] px-4 py-5 sm:px-10 sm:py-7 lg:col-span-6 lg:px-16 lg:py-9">
        {/* Subtle Animated Ambient Grid & Glows */}
        <div className="vms-bg-grid pointer-events-none absolute inset-0 opacity-75" aria-hidden="true" />
        <div
          className="vms-animate-aurora pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-sky-200/35 blur-3xl"
          aria-hidden="true"
        />
        <div
          className="vms-animate-orb pointer-events-none absolute -bottom-24 -left-20 h-72 w-72 rounded-full bg-emerald-200/30 blur-3xl"
          aria-hidden="true"
        />

        {/* Compact Mobile Brand Banner (< lg) so Login Card stays above the fold */}
        <div className="relative z-10 mb-3 overflow-hidden rounded-2xl bg-gradient-to-r from-[#04122B] via-[#0A2247] to-[#14532D] px-4 py-3.5 text-white shadow-md lg:hidden">
          <div className="flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white p-1 shadow-sm">
                <img src={apLogo} alt="Andhra Pradesh Emblem" className="h-full w-full object-contain" />
              </div>
              <div className="min-w-0 leading-tight">
                <p className="truncate text-[9px] font-bold uppercase tracking-[0.14em] text-sky-200">
                  Govt. of Andhra Pradesh
                </p>
                <p className="font-telugu-display text-lg text-white">మన ఊరు</p>
              </div>
            </div>
            <Link
              to="/public"
              className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-white/25 bg-white/10 px-2.5 py-1.5 text-[11px] font-semibold text-white backdrop-blur-sm hover:bg-white/20"
            >
              <span>Public</span>
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </Link>
          </div>
          <div className="mt-2.5 grid grid-cols-2 gap-2 border-t border-white/15 pt-2.5 text-[10px]">
            <div className="flex items-center gap-2 min-w-0">
              <NameInitialsAvatar
                name={cm.fullName}
                gender="Male"
                photoUrl={cm.photoUrl}
                alt={cm.fullName}
                className="h-7 w-7 rounded-full border border-[#F59E0B]"
                textClassName="text-[10px]"
              />
              <div className="min-w-0 leading-tight">
                <p className="text-[8px] font-bold uppercase text-[#FCD34D]">Chief Minister</p>
                <p className="font-semibold text-white leading-snug">{cm.fullName}</p>
              </div>
            </div>
            <div className="flex items-center gap-2 min-w-0">
              <NameInitialsAvatar
                name={dyCm.fullName}
                gender="Male"
                photoUrl={dyCm.photoUrl}
                alt={dyCm.fullName}
                className="h-7 w-7 rounded-full border border-[#F59E0B]"
                textClassName="text-[10px]"
              />
              <div className="min-w-0 leading-tight">
                <p className="text-[8px] font-bold uppercase text-[#FCD34D]">Dy. Chief Minister</p>
                <p className="font-semibold text-white leading-snug">{dyCm.fullName}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Desktop Top Bar with Public Portal Link */}
        <div className="relative z-10 hidden items-center justify-end lg:flex">
          <Link
            to="/public"
            className="group inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white/85 px-4 py-2 text-xs font-semibold text-[#1E293B] shadow-xs backdrop-blur-sm transition-all duration-200 hover:border-[#166534] hover:bg-white hover:text-[#166534] hover:shadow-sm"
          >
            <span>Public Portal</span>
            <ExternalLink
              className="h-3.5 w-3.5 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </Link>
        </div>

        {/* Center Elevated Login Card Form */}
        <div className="vms-animate-scale-in relative z-10 mx-auto my-2 w-full max-w-md overflow-hidden rounded-3xl border border-slate-200/90 bg-white/95 p-5 shadow-[0_24px_60px_-15px_rgba(11,35,74,0.12)] backdrop-blur-xl sm:my-6 sm:p-9">
          <div
            className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-[#0B4EA2] via-[#166534] to-[#F59E0B]"
            aria-hidden="true"
          />

          <div className="inline-flex items-center gap-1.5 rounded-full border border-sky-200 bg-sky-50/90 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#0B4EA2]">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Employee Portal</span>
          </div>

          <h2 className="mt-4 text-3xl font-extrabold tracking-tight text-[#0F172A]">
            User Login
          </h2>
          <p className="mt-1.5 text-sm text-[#64748B]">
            Enter your official credentials (9-digit User ID or Email) to access the portal.
          </p>

          {authUser && profileError && (
            <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
              <p className="font-bold">Signed in as {authUser.email}, but access is blocked:</p>
              <p className="mt-1">{profileError}</p>
              <div className="mt-3">
                <Button variant="secondary" size="sm" onClick={signOut}>
                  Sign Out &amp; Switch Account
                </Button>
              </div>
            </div>
          )}

          {sessionExpiredNotice && !error && (
            <div
              role="status"
              className="mt-5 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{sessionExpiredNotice}</span>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mt-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {infoMsg && (
            <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-[#166534]">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{infoMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} autoComplete="off" className="mt-6 space-y-5">
            <div>
              <label
                htmlFor="employee-identifier"
                className="block text-[11px] font-bold uppercase tracking-wider text-[#475569]"
              >
                User ID / Official Email
              </label>
              <div className="relative mt-1.5">
                <Mail
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]"
                  aria-hidden="true"
                />
                <input
                  id="employee-identifier"
                  name="vms_emp_identifier"
                  type="text"
                  autoComplete="off"
                  required
                  value={identifier}
                  onChange={(e) => {
                    clearSessionExpiredNotice?.();
                    setIdentifier(e.target.value);
                  }}
                  placeholder="Enter 9-digit User ID (e.g. 260150000) or Email"
                  className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] py-3 pl-10 pr-4 text-sm text-[#1E293B] transition-all duration-200 focus:border-[#0B4EA2] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#0B4EA2]/10"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="employee-password"
                className="block text-[11px] font-bold uppercase tracking-wider text-[#475569]"
              >
                Password
              </label>
              <div className="relative mt-1.5">
                <Lock
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]"
                  aria-hidden="true"
                />
                <input
                  id="employee-password"
                  name="vms_emp_password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] py-3 pl-10 pr-11 text-sm text-[#1E293B] transition-all duration-200 focus:border-[#0B4EA2] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#0B4EA2]/10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer p-1 text-[#64748B] transition-colors hover:text-[#1E293B]"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleForgotPassword}
                className="cursor-pointer text-xs font-bold text-[#0B4EA2] transition-colors hover:text-[#083D80] hover:underline"
              >
                Forgot Password?
              </button>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="group flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0B4EA2] via-[#0E59B5] to-[#083D80] px-5 py-3.5 text-sm font-bold text-white shadow-lg shadow-sky-900/20 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-xl hover:shadow-sky-900/30 active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <span>
                {loginPhase === 'signing_in'
                  ? 'Signing in...'
                  : submitting
                    ? 'Please wait...'
                    : 'Login'}
              </span>
              <ArrowRight
                className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1"
                aria-hidden="true"
              />
            </button>
          </form>
        </div>

        {/* Footer Attribution */}
        <footer className="relative z-10 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 pt-4 text-[11px] text-[#64748B]">
          <span>&copy; {new Date().getFullYear()} Panchayat Raj &amp; Rural Development, Govt. of Andhra Pradesh.</span>
          <span className="font-bold text-[#334155]">Developed By LALSA SHAIK</span>
        </footer>
      </section>

      <ForgotPasswordOtpModal
        open={forgotModalOpen}
        initialIdentifier={identifier}
        onClose={() => setForgotModalOpen(false)}
        onCompleted={(usedIdentifier) => {
          if (usedIdentifier) setIdentifier(usedIdentifier);
          setPassword('');
          setInfoMsg('Password updated via 6-digit OTP. Sign in with your new password.');
          showSuccess('Password Changed', 'Your password has been updated. Sign in below.');
        }}
      />
    </div>
  );
}

export default EmployeeLoginPage;
