import {
  ArrowRight,
  Award,
  BellRing,
  Building2,
  CheckCircle2,
  Compass,
  Eye,
  FileBadge2,
  Globe2,
  Languages,
  Landmark,
  Lightbulb,
  Network,
  ShieldCheck,
  Sparkles,
  Target,
  Users,
} from 'lucide-react';
import { useOutletContext } from 'react-router-dom';
import { Button } from '../../components/common/Button';
import { Reveal } from '../../components/common/Reveal';
import { useAutoTranslate } from '../../hooks/useAutoTranslate';

const VISION_MISSION = [
  {
    icon: Eye,
    badge: 'OUR VISION',
    title: 'Empowered Villages Through One Digital Gateway',
    description:
      'Every citizen across Andhra Pradesh — from remote hamlets to growing Gram Panchayats — should be able to view verified village records, discover welfare schemes, track citizen requests, and read official notices within seconds from any phone or computer.',
    accent: 'from-[#14532D] to-[#166534]',
    ring: 'border-emerald-200 bg-emerald-50/50',
  },
  {
    icon: Target,
    badge: 'OUR MISSION',
    title: 'Transparent, Paperless & Bilingual Last-Mile Governance',
    description:
      'Eliminate fragmented portals and unnecessary office visits by unifying Panchayat profiles, Ward & Secretariat staff directories, real-time public notifications, certificate workflows, and official AP Government links in both English and తెలుగు.',
    accent: 'from-[#D97706] to-[#F59E0B]',
    ring: 'border-amber-200 bg-amber-50/50',
  },
];

const WHY_NEEDED_PROBLEMS = [
  {
    problem: 'Scattered Information Across Dozens of Sites',
    solution:
      'Unifies Panchayat details, schemes, downloads, notices, and direct AP/Central department portals into one organized hub.',
  },
  {
    problem: 'Missed Paper Notice Boards & Delayed Circulars',
    solution:
      'Broadcasts real-time PDF notices, official links, and Gram Sabha schedules directly onto every village homepage with expiry controls.',
  },
  {
    problem: 'Lack of Local Staff & Representative Contact Visibility',
    solution:
      'Provides an up-to-date directory of Sarpanch, Ward Members, Panchayat Staff, Sachivalayam officers, and MLA/MP/District tiers.',
  },
  {
    problem: 'Complex Application & Grievance Follow-ups',
    solution:
      'Lets citizens raise service requests, register village complaints, book appointments, and verify QR certificates online.',
  },
];

const PORTAL_CAPABILITIES = [
  {
    icon: Globe2,
    title: 'Dedicated Portal for Every Gram Panchayat',
    description:
      'Smart District → Mandal → Gram Panchayat gateway generating tailored pages with census demographics, secretariats, habitations, and local maps.',
  },
  {
    icon: FileBadge2,
    title: 'Citizen Services, Complaints & QR Certificates',
    description:
      'Submit service requests and grievances with instant tracking reference numbers (SR...), book appointments, and verify issued QR certificates.',
  },
  {
    icon: BellRing,
    title: 'Direct Verified Public Notifications',
    description:
      'Village officials broadcast important alerts with optional PDF circulars or direct external links, highlighted automatically on the homepage.',
  },
  {
    icon: Building2,
    title: 'Comprehensive Village Facilities Directory',
    description:
      'Inspect Schools & Libraries with photo carousels, Drinking Water resources, Rythu Bharosa Agriculture hubs, Health clinics, and civic infrastructure.',
  },
  {
    icon: Users,
    title: 'Administration, Staff & Leadership History',
    description:
      'Explore State, Constituency, District, Mandal, and Village leadership alongside Panchayat & Sachivalayam staff and historical timelines.',
  },
  {
    icon: Languages,
    title: 'Seamless Bilingual Experience (English / తెలుగు)',
    description:
      'Instant header language toggle translates navigation, headings, records, and labels cleanly for rural families and officers alike.',
  },
  {
    icon: ShieldCheck,
    title: 'Role-Based Employee Portal (VMS Admin)',
    description:
      'Structured 11-role RBAC console for Verifiers, Secretaries, Digital Assistants, Operators, and Managers with two-stage certificate approvals.',
  },
  {
    icon: Network,
    title: 'Direct Bridge to AP State & Central Portals',
    description:
      'Instant verified access to APEPDCL, Swarna Panchayat, Seva Portal, Meebhoomi, Voter Portal, PGRS, and welfare scholarship sites.',
  },
];

const JOURNEY_STEPS = [
  {
    step: '01',
    title: 'Select District, Mandal & Village',
    detail:
      'Start from the Mana Ooru Gateway to enter the dedicated portal tailored for your exact Gram Panchayat in Andhra Pradesh.',
  },
  {
    step: '02',
    title: 'Explore Local Profile, Staff & Facilities',
    detail:
      'Check verified office contacts, Sarpanch & Ward Members, Secretariat staff, school/health/water facilities, and village photo highlights.',
  },
  {
    step: '03',
    title: 'Use Services, Schemes & Downloads',
    detail:
      'Browse AP & Central welfare schemes, raise citizen requests or complaints, download application forms, or open external govt portals.',
  },
  {
    step: '04',
    title: 'Two-Level Verified Village Governance',
    detail:
      'In VMS Admin, Operators & Verifiers process village data and certificates cleanly, with Panchayat Secretary holding final approval.',
  },
];

export function AboutPage() {
  const outlet = useOutletContext() || {};
  const portalBaseUrl = outlet.portalBaseUrl || '';
  const { t } = useAutoTranslate();

  return (
    <div className="mx-auto max-w-[1440px] space-y-8 px-3 py-6 sm:px-5 lg:px-6 lg:py-8">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0F3D22] via-[#166534] to-[#14532D] px-6 py-8 text-white shadow-lg sm:px-10 sm:py-12">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-20 -top-20 h-72 w-72 rounded-full bg-[#F59E0B]/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 left-12 h-64 w-64 rounded-full bg-emerald-300/15 blur-3xl"
        />

        <div className="relative z-10 max-w-4xl space-y-4">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-1 text-[11px] font-bold uppercase tracking-wider text-amber-300 ring-1 ring-white/25">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t('About Mana Ooru Portal')}</span>
          </span>

          <h1 className="text-2xl font-black tracking-tight sm:text-4xl">
            <span className="font-telugu text-amber-300">మన ఊరు</span> &mdash;{' '}
            {t('All Village Services, Governance & Information in One Place')}
          </h1>

          <p className="text-sm leading-relaxed text-emerald-50 sm:text-base">
            {t(
              'Mana Ooru (VMS-AP — Village Management System for Andhra Pradesh) is a unified digital governance and citizen-connect platform designed to bring complete transparency, real-time public notices, Panchayat administration profiles, civic infrastructure data, and essential citizen services right to every household.'
            )}
          </p>

          <div className="flex flex-wrap gap-3 pt-2 text-xs font-bold">
            <span className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-3 py-1.5 ring-1 ring-white/20">
              <CheckCircle2 className="h-4 w-4 text-amber-300" aria-hidden="true" />
              {t('District → Mandal → Panchayat Precision')}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-3 py-1.5 ring-1 ring-white/20">
              <CheckCircle2 className="h-4 w-4 text-amber-300" aria-hidden="true" />
              {t('Live Firebase & Drive Document Sync')}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-3 py-1.5 ring-1 ring-white/20">
              <CheckCircle2 className="h-4 w-4 text-amber-300" aria-hidden="true" />
              {t('Bilingual English & తెలుగు Interface')}
            </span>
          </div>
        </div>
      </section>

      {/* Core Idea */}
      <Reveal>
        <section className="rounded-3xl border border-[#E2E8F0] bg-white/95 p-6 shadow-xs sm:p-8">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-3xl space-y-3">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#B45309] ring-1 ring-amber-200">
                <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t('The Core Idea Behind Mana Ooru')}</span>
              </span>
              <h2 className="text-xl font-extrabold tracking-tight text-[#1E293B] sm:text-2xl">
                {t('Connecting Rural Communities Directly With Their Gram Panchayat')}
              </h2>
              <p className="text-sm leading-relaxed text-[#475569] sm:text-base">
                {t(
                  'In rural Andhra Pradesh, vital civic knowledge — who your Ward Member is, when Gram Sabha meets, which welfare schemes fit your family, where local schools or PHCs stand, and how to submit a grievance or certificate request — is often locked in physical registers or scattered websites. Mana Ooru transforms every Gram Panchayat into a living digital office where verified staff publish directly and every citizen accesses accurate local truth in seconds.'
                )}
              </p>
            </div>

            <div className="grid shrink-0 grid-cols-2 gap-3 sm:w-80">
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 text-center">
                <Landmark className="mx-auto h-6 w-6 text-[#166534]" aria-hidden="true" />
                <p className="mt-2 text-lg font-black text-[#14532D]">{t('1 Gateway')}</p>
                <p className="text-[11px] font-semibold text-[#475569]">
                  {t('For Citizens & Officials')}
                </p>
              </div>
              <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 text-center">
                <Award className="mx-auto h-6 w-6 text-[#D97706]" aria-hidden="true" />
                <p className="mt-2 text-lg font-black text-[#92400E]">{t('2 Languages')}</p>
                <p className="text-[11px] font-semibold text-[#475569]">
                  {t('English & తెలుగు')}
                </p>
              </div>
            </div>
          </div>
        </section>
      </Reveal>

      {/* Vision & Mission */}
      <section className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {VISION_MISSION.map((item) => {
          const IconComp = item.icon;
          return (
            <article
              key={item.badge}
              className={`rounded-3xl border p-6 shadow-xs sm:p-7 ${item.ring}`}
            >
              <div className="flex items-center gap-3">
                <div
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br text-white shadow-sm ${item.accent}`}
                >
                  <IconComp className="h-6 w-6" aria-hidden="true" />
                </div>
                <div>
                  <span className="text-[10px] font-extrabold uppercase tracking-widest text-[#475569]">
                    {t(item.badge)}
                  </span>
                  <h2 className="text-lg font-extrabold text-[#1E293B] sm:text-xl">
                    {t(item.title)}
                  </h2>
                </div>
              </div>
              <p className="mt-4 text-sm leading-relaxed text-[#334155]">
                {t(item.description)}
              </p>
            </article>
          );
        })}
      </section>

      {/* Why This Portal Is Needed */}
      <section className="rounded-3xl border border-[#E2E8F0] bg-white/95 p-6 shadow-xs sm:p-8">
        <div className="max-w-2xl">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#166534]">
            {t('Purpose & Real-World Impact')}
          </span>
          <h2 className="mt-1 text-xl font-extrabold text-[#1E293B] sm:text-2xl">
            {t('Why Mana Ooru Is Needed')}
          </h2>
          <p className="mt-1.5 text-sm text-[#64748B]">
            {t('How this platform solves everyday challenges faced by citizens and Panchayat staff.')}
          </p>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
          {WHY_NEEDED_PROBLEMS.map((row, idx) => (
            <div
              key={idx}
              className="flex flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-5"
            >
              <div>
                <span className="inline-block rounded-full bg-red-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-red-700 ring-1 ring-red-200">
                  {t('Challenge')}
                </span>
                <h3 className="mt-2 text-sm font-extrabold text-[#1E293B]">
                  {t(row.problem)}
                </h3>
              </div>

              <div className="mt-4 rounded-xl border border-emerald-200 bg-white p-3.5">
                <span className="inline-block text-[10px] font-extrabold uppercase tracking-wider text-[#166534]">
                  {t('Mana Ooru Solution')}
                </span>
                <p className="mt-1 text-xs leading-relaxed text-[#475569]">
                  {t(row.solution)}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* What Mana Ooru Offers */}
      <section className="space-y-5">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#166534]">
            {t('Platform Capabilities')}
          </span>
          <h2 className="mt-1 text-xl font-extrabold text-[#1E293B] sm:text-2xl">
            {t('Everything Built Into One Portal')}
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {PORTAL_CAPABILITIES.map((cap) => {
            const IconComp = cap.icon;
            return (
              <article
                key={cap.title}
                className="flex flex-col rounded-2xl border border-[#E2E8F0] bg-white/95 p-5 shadow-2xs transition-all hover:-translate-y-0.5 hover:border-[#166534]/40 hover:shadow-md"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-[#166534]">
                  <IconComp className="h-5 w-5" aria-hidden="true" />
                </div>
                <h3 className="mt-3.5 text-sm font-extrabold text-[#1E293B]">
                  {t(cap.title)}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#64748B]">
                  {t(cap.description)}
                </p>
              </article>
            );
          })}
        </div>
      </section>

      {/* How It Works */}
      <section className="rounded-3xl border border-[#E2E8F0] bg-white/95 p-6 shadow-xs sm:p-8">
        <span className="text-[11px] font-bold uppercase tracking-wider text-[#166534]">
          {t('Citizen & Governance Workflow')}
        </span>
        <h2 className="mt-1 text-xl font-extrabold text-[#1E293B] sm:text-2xl">
          {t('How Mana Ooru Works')}
        </h2>

        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
          {JOURNEY_STEPS.map((item) => (
            <div
              key={item.step}
              className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-5"
            >
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#166534] font-mono text-xs font-extrabold text-white shadow-xs">
                {item.step}
              </span>
              <h3 className="mt-3.5 text-sm font-extrabold text-[#1E293B]">
                {t(item.title)}
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[#64748B]">
                {t(item.detail)}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Action Footer Card */}
      <section className="rounded-3xl border border-emerald-200 bg-gradient-to-r from-emerald-50/70 via-white to-amber-50/60 p-6 shadow-xs sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="max-w-2xl">
            <h2 className="text-lg font-extrabold text-[#1E293B] sm:text-xl">
              {t('Explore Your Gram Panchayat Portal')}
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[#475569] sm:text-sm">
              {t(
                'Return to your village homepage, access citizen services and official AP portals, or meet the developer behind Mana Ooru.'
              )}
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Button
              variant="primary"
              size="md"
              to={portalBaseUrl || '/public'}
              leftIcon={Compass}
            >
              {portalBaseUrl ? t('Back to Village Portal') : t('Explore Your Village')}
            </Button>
            {portalBaseUrl && (
              <Button
                variant="secondary"
                size="md"
                to={`${portalBaseUrl}/services`}
                rightIcon={ArrowRight}
              >
                {t('Citizen Services')}
              </Button>
            )}
            <Button
              variant="secondary"
              size="md"
              to={portalBaseUrl ? `${portalBaseUrl}/web-team` : '/public/web-team'}
              rightIcon={ArrowRight}
            >
              {t('About Web Team')}
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}

export default AboutPage;
