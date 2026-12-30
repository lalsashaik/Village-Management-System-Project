import {
  Award,
  Code2,
  Cpu,
  ExternalLink,
  Globe2,
  GraduationCap,
  Layers,
  Mail,
  MapPin,
  Server,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import apLogo from '../../assets/images/aplogo.png';
import lalsaProfilePhoto from '../../assets/images/Lalsa_Profile.jpeg';
import userPlaceholder from '../../assets/images/user-placeholder.png';
import { Button } from '../../components/common/Button';
import { useAutoTranslate } from '../../hooks/useAutoTranslate';

const STACK_HIGHLIGHTS = [
  {
    icon: Globe2,
    title: 'Citizen-First Web Interface',
    detail:
      'Responsive React & Tailwind portal engineered for effortless access on low-bandwidth rural mobile connections and Gram Sachivalayam desktops alike.',
  },
  {
    icon: Server,
    title: 'Real-Time Cloud Architecture',
    detail:
      'Firebase Realtime Database paired with an Express & Google Drive API layer enables instant village updates, approvals, and zero-cost document storage.',
  },
  {
    icon: ShieldCheck,
    title: 'Role-Based Governance & RBAC',
    detail:
      'Scoped permissions across District, Mandal, and Gram Panchayat levels ensure only verified information and approved certificates reach citizens.',
  },
  {
    icon: Layers,
    title: 'Bilingual Access (English & తెలుగు)',
    detail:
      'Seamless language switching with built-in Telugu display and automatic translation so every resident can read local services comfortably.',
  },
];

function TwitterXIcon({ className }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}

function LinkedInIcon({ className }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z" />
    </svg>
  );
}

export function WebTeamPage() {
  const outlet = useOutletContext() || {};
  const portalBaseUrl = outlet.portalBaseUrl || '';
  const navigate = useNavigate();
  const { t } = useAutoTranslate();

  return (
    <div className="mx-auto max-w-[1440px] space-y-6 px-3 py-6 sm:px-5 lg:px-6">
      {/* Main Fixed Lead Developer Showcase Card */}
      <section className="overflow-hidden rounded-3xl border border-emerald-900/15 bg-white/95 shadow-sm backdrop-blur-sm">
        <div className="border-b border-[#E2E8F0] bg-gradient-to-r from-[#14532D] via-[#166534] to-[#14532D] px-6 py-5 text-white sm:px-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/95 p-1 shadow-xs">
                <img
                  src={apLogo}
                  alt="Andhra Pradesh Emblem"
                  className="h-full w-full object-contain"
                />
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#FCD34D]">
                  {t('Mana Ooru • VMS-AP Portal')}
                </p>
                <h1 className="text-xl font-extrabold tracking-tight sm:text-2xl">
                  {t('About Web Team')}
                </h1>
              </div>
            </div>

            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-emerald-50 ring-1 ring-white/25">
              <Code2 className="h-3.5 w-3.5 text-[#FCD34D]" aria-hidden="true" />
              <span>{t('Portal Design & Engineering')}</span>
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-8 p-6 sm:p-8 lg:grid-cols-12">
          {/* Left Identity Column */}
          <div className="flex flex-col items-center rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-6 text-center lg:col-span-4">
            <div className="relative h-56 w-52 sm:h-64 sm:w-60">
              <img
                src={lalsaProfilePhoto}
                alt="SHAIK LALSA"
                onError={(e) => {
                  e.currentTarget.src = userPlaceholder;
                }}
                className="h-full w-full rounded-2xl object-cover object-top shadow-lg ring-4 ring-[#F59E0B]/45"
              />
              <span
                title="Lead Web Developer"
                className="absolute -bottom-2 -right-2 flex h-10 w-10 items-center justify-center rounded-full bg-[#F59E0B] text-[#14532D] shadow-md ring-2 ring-white"
              >
                <Code2 className="h-5 w-5" aria-hidden="true" />
              </span>
            </div>

            <span className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#14532D]">
              <Sparkles className="h-3.5 w-3.5 text-[#D97706]" aria-hidden="true" />
              <span>{t('Lead Web Developer & Architect')}</span>
            </span>

            <h2 className="mt-3 text-2xl font-black tracking-tight text-[#1E293B]">
              SHAIK LALSA
            </h2>

            <p className="mt-1 text-xs font-bold uppercase tracking-wider text-[#166534]">
              NIT Andhra Pradesh &bull; B.Tech (ECE) Student
            </p>

            {/* Quick Facts Badges */}
            <div className="mt-5 w-full space-y-2.5 text-left">
              <div className="flex items-start gap-2.5 rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5">
                <GraduationCap className="mt-0.5 h-4 w-4 shrink-0 text-[#166534]" aria-hidden="true" />
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                    {t('Institution & Degree')}
                  </p>
                  <p className="text-xs font-bold text-[#1E293B]">
                    B.Tech Student, NIT Andhra Pradesh
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5 rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5">
                <Cpu className="mt-0.5 h-4 w-4 shrink-0 text-[#D97706]" aria-hidden="true" />
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                    {t('Academic Background')}
                  </p>
                  <p className="text-xs font-bold text-[#1E293B]">
                    Electronics &amp; Communication Engineering (ECE)
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5 rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#166534]" aria-hidden="true" />
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                    {t('Native Place')}
                  </p>
                  <p className="text-xs font-bold text-[#1E293B]">
                    Vadalakunta Village, Gopalapuram Mandal, East Godavari District
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Right Context, Vision & Contact Column */}
          <div className="flex flex-col justify-between space-y-6 lg:col-span-8">
            <div className="space-y-4">
              <div className="inline-flex items-center gap-2 rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-900">
                <Award className="h-3.5 w-3.5 text-[#D97706]" aria-hidden="true" />
                <span>{t('Developer Story & Vision')}</span>
              </div>

              <h3 className="text-xl font-extrabold text-[#1E293B] sm:text-2xl">
                {t('Bridging Engineering Passion with Rural Digital Empowerment')}
              </h3>

              <div className="space-y-3 text-sm leading-relaxed text-[#475569] sm:text-[15px]">
                <p>
                  <strong className="text-[#1E293B]">SHAIK LALSA</strong> is a B.Tech student
                  at the <strong className="text-[#1E293B]">National Institute of Technology (NIT) Andhra Pradesh</strong> in the{' '}
                  <strong className="text-[#1E293B]">Electronics and Communication Engineering (ECE)</strong> department, hailing from{' '}
                  <strong className="text-[#1E293B]">
                    Vadalakunta Village, Gopalapuram Mandal, East Godavari District, Andhra Pradesh
                  </strong>.
                </p>
                <p>
                  Although formally pursuing ECE, his deep curiosity and enthusiasm for{' '}
                  <strong className="text-[#166534]">Web Development</strong> inspired him to
                  design and engineer the <strong className="text-[#1E293B]">మన ఊరు (Mana Ooru) — Village Management System</strong>.
                  Growing up in Vadalakunta, he experienced firsthand how difficult it can be for
                  villagers, farmers, students, and senior citizens to locate scattered Panchayat
                  notices, citizen service forms, welfare scheme eligibility, and secretariat
                  office contacts.
                </p>
                <p>
                  What began as a personal initiative to serve his own village has been crafted into
                  a unified, scalable statewide platform for all districts, mandals, and Gram
                  Panchayats across Andhra Pradesh — combining clean modern web UX, bilingual
                  English &amp; Telugu accessibility, and structured Gram Sachivalayam workflows.
                </p>
              </div>
            </div>

            {/* Connect / Social Cards */}
            <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-5">
              <p className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
                {t('Connect with the Developer')}
              </p>

              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                <a
                  href="mailto:lalsacomputers@gmail.com"
                  className="group flex items-center gap-3 rounded-xl border border-[#E2E8F0] bg-white p-3.5 shadow-2xs transition-all hover:border-[#166534] hover:shadow-sm"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-[#166534] transition-colors group-hover:bg-[#166534] group-hover:text-white">
                    <Mail className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                      Email
                    </p>
                    <p className="truncate text-xs font-bold text-[#1E293B]">
                      lalsacomputers@gmail.com
                    </p>
                  </div>
                </a>

                <a
                  href="https://twitter.com/lalsashaik"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex items-center gap-3 rounded-xl border border-[#E2E8F0] bg-white p-3.5 shadow-2xs transition-all hover:border-slate-900 hover:shadow-sm"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-800 transition-colors group-hover:bg-slate-900 group-hover:text-white">
                    <TwitterXIcon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                      Twitter / X
                    </p>
                    <p className="flex items-center gap-1 truncate text-xs font-bold text-[#1E293B]">
                      <span>@lalsashaik</span>
                      <ExternalLink className="h-3 w-3 shrink-0 opacity-60" aria-hidden="true" />
                    </p>
                  </div>
                </a>

                <a
                  href="https://www.linkedin.com/in/lalsashaik"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex items-center gap-3 rounded-xl border border-[#E2E8F0] bg-white p-3.5 shadow-2xs transition-all hover:border-[#0A66C2] hover:shadow-sm"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-sky-50 text-[#0A66C2] transition-colors group-hover:bg-[#0A66C2] group-hover:text-white">
                    <LinkedInIcon className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                      LinkedIn
                    </p>
                    <p className="flex items-center gap-1 truncate text-xs font-bold text-[#1E293B]">
                      <span>lalsashaik</span>
                      <ExternalLink className="h-3 w-3 shrink-0 opacity-60" aria-hidden="true" />
                    </p>
                  </div>
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Portal Architecture & Engineering Highlights */}
      <section className="rounded-2xl border border-[#E2E8F0] bg-white/95 p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-[#1E293B] sm:text-xl">
              {t('Platform Architecture & Highlights')}
            </h2>
            <p className="mt-1 text-xs text-[#64748B] sm:text-sm">
              {t('Core engineering pillars powering Mana Ooru across Andhra Pradesh.')}
            </p>
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() =>
              navigate(portalBaseUrl ? `${portalBaseUrl}/about-portal` : '/public/about')
            }
          >
            {t('About Mana Ooru Portal')}
          </Button>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
          {STACK_HIGHLIGHTS.map((item) => {
            const IconComp = item.icon;
            return (
              <div
                key={item.title}
                className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 transition-colors hover:border-[#166534]/35 hover:bg-emerald-50/30"
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-100 text-[#166534]">
                  <IconComp className="h-4 w-4" aria-hidden="true" />
                </div>
                <h3 className="mt-3 text-sm font-bold text-[#1E293B]">{t(item.title)}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#64748B]">
                  {t(item.detail)}
                </p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

export default WebTeamPage;
