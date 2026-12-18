import {
  Globe2,
  Users,
  Landmark,
  Network,
  Compass,
  ShieldCheck,
  ArrowRight,
  CheckCircle2,
} from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { SectionTitle } from '../../components/common/SectionTitle';
import { Button } from '../../components/common/Button';
import { appConfig } from '../../config/appConfig';

const PURPOSE_CARDS = [
  {
    icon: Globe2,
    title: 'What Mana Ooru Is',
    description:
      'Mana Ooru is a centralized public information portal built for citizens across Andhra Pradesh to discover village, town, and city resources from one place.',
  },
  {
    icon: Landmark,
    title: 'Why It Is Being Developed',
    description:
      'Public notices, facility records, and department portals are often spread across many separate websites. Mana Ooru brings structured local information together so citizens can find what they need quickly.',
  },
  {
    icon: Users,
    title: 'How Citizens Can Use It',
    description:
      'Residents, students, farmers, and families can browse by District, Mandal, and Village / Town / City to view local facilities, Panchayat details, notifications, and department references.',
  },
  {
    icon: Network,
    title: 'Connecting to Department Portals',
    description:
      'Instead of replacing existing department websites, Mana Ooru serves as a clear citizen-friendly directory pointing residents toward relevant Andhra Pradesh government department portals.',
  },
];

const HOW_IT_WORKS_STEPS = [
  {
    step: '01',
    title: 'Choose Your Location in Andhra Pradesh',
    detail:
      'Navigate cleanly through District → Mandal → Village / Town / City to reach your local community page.',
  },
  {
    step: '02',
    title: 'Discover Local Information & Facilities',
    detail:
      'Explore structured profiles covering Gram Panchayat contacts, schools, health centers, agriculture hubs, and local infrastructure.',
  },
  {
    step: '03',
    title: 'Stay Informed & Connect Faster',
    detail:
      'Filter community notifications, public tenders, and department directory links through one clean, accessible interface.',
  },
];

export function AboutPage() {
  return (
    <>
      <PageHeader
        eyebrow={`About ${appConfig.brand.title}`}
        title="Connecting Communities Through Digital Information"
        description="Learn how Mana Ooru simplifies access to village information, public facilities, and department links across Andhra Pradesh."
      />

      {/* Core Vision & Purpose */}
      <section className="py-6 sm:py-8">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {PURPOSE_CARDS.map((card) => {
              const IconComp = card.icon;
              return (
                <article
                  key={card.title}
                  className="rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xs sm:p-7"
                >
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 text-[#166534]">
                    <IconComp className="h-6 w-6" aria-hidden="true" />
                  </div>
                  <h2 className="mt-4 text-xl font-bold text-[#1E293B]">{card.title}</h2>
                  <p className="mt-2 text-sm leading-relaxed text-[#64748B] sm:text-base">
                    {card.description}
                  </p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* How Citizens Benefit / Workflow */}
      <section className="border-y border-[#E2E8F0] bg-white py-12 sm:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionTitle
            eyebrow="Citizen Experience"
            title="Designed for Clarity, Accessibility & Local Access"
            description="Every village, town, and city in Andhra Pradesh deserves an easy-to-navigate digital information gateway."
          />

          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
            {HOW_IT_WORKS_STEPS.map((item) => (
              <div
                key={item.step}
                className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-6"
              >
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#166534] text-sm font-extrabold text-white">
                  {item.step}
                </span>
                <h3 className="mt-4 text-lg font-bold text-[#1E293B]">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#64748B]">{item.detail}</p>
              </div>
            ))}
          </div>

          <div className="mt-10 grid grid-cols-1 gap-4 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-6 sm:grid-cols-3">
            <div className="flex items-center gap-2.5 text-sm font-semibold text-[#1E293B]">
              <CheckCircle2 className="h-5 w-5 shrink-0 text-[#166534]" aria-hidden="true" />
              <span>Centralized Public Information</span>
            </div>
            <div className="flex items-center gap-2.5 text-sm font-semibold text-[#1E293B]">
              <CheckCircle2 className="h-5 w-5 shrink-0 text-[#166534]" aria-hidden="true" />
              <span>Mobile-First Citizen Design</span>
            </div>
            <div className="flex items-center gap-2.5 text-sm font-semibold text-[#1E293B]">
              <CheckCircle2 className="h-5 w-5 shrink-0 text-[#166534]" aria-hidden="true" />
              <span>Transparent Directory Structure</span>
            </div>
          </div>
        </div>
      </section>

      {/* Transparency Notice */}
      <section className="py-6 sm:py-8">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <div className="rounded-2xl border border-[#166534]/20 bg-white p-6 shadow-xs sm:p-8">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-[#D97706]">
                <ShieldCheck className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-[#1E293B]">
                  Platform Information &amp; Scope
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[#64748B]">
                  {appConfig.brand.title} is an independent citizen information platform focused
                  exclusively on {appConfig.region.stateName}. It organizes public village
                  resources and links to official department websites without claiming direct
                  government ownership or live database integration at this stage.
                </p>
                <div className="mt-6 flex flex-wrap gap-3">
                  <Button variant="primary" size="md" to="/public/explore" leftIcon={Compass}>
                    Explore Your Village
                  </Button>
                  <Button
                    variant="secondary"
                    size="md"
                    to="/public/departments"
                    rightIcon={ArrowRight}
                  >
                    View Department Directory
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

export default AboutPage;
