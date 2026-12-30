import {
  FileCheck2,
  Award,
  Megaphone,
  Landmark,
  Users,
  GraduationCap,
  Building2,
  Droplets,
  Sprout,
  Trees,
  HeartHandshake,
  ArrowRight,
  Clock,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { SectionTitle } from '../common/SectionTitle';
import { Reveal } from '../common/Reveal';
import { useAutoTranslate } from '../../hooks/useAutoTranslate';
import { scrollToSection } from '../../utils/scrollUtils';

function BannerDisplayIllustration({ className = 'h-5 w-5' }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <rect x="3" y="4" width="18" height="11" rx="2" />
      <path d="M7 8h6" />
      <path d="M7 11.5h4" />
      <circle cx="16.5" cy="9.5" r="1.5" />
      <path d="M7 15v5" />
      <path d="M17 15v5" />
      <path d="M5 20h4" />
      <path d="M15 20h4" />
    </svg>
  );
}

const QUICK_ACCESS_CARDS = [
  {
    id: 'citizen-services',
    title: 'Citizen Services & Requests',
    description:
      'Service Request, Track Application, Register Complaint, Verify Certificate QR, Book Appointment, Feedback & Departmental Services.',
    icon: FileCheck2,
    actionType: 'portal-subroute',
    subRoute: '/services',
    available: true,
  },
  {
    id: 'government-schemes',
    title: 'Government Schemes',
    description:
      'Central & Andhra Pradesh welfare schemes across Agriculture, Housing, Education & Welfare.',
    icon: Award,
    actionType: 'portal-subroute',
    subRoute: '/schemes',
    available: true,
  },
  {
    id: 'public-grievances',
    title: 'Public Grievances',
    description:
      'Register village complaints or access official PGRS citizen grievance channels.',
    icon: Megaphone,
    actionType: 'portal-subroute',
    subRoute: '/services?tab=complaint',
    available: true,
  },
  {
    id: 'panchayat-administration',
    title: 'Panchayat Administration',
    description: 'Higher, District, Mandal & Village Administration plus historical lists.',
    icon: Landmark,
    actionType: 'portal-subroute',
    subRoute: '/administration?section=village',
    available: true,
  },
  {
    id: 'secretariat-staff',
    title: 'Staff Profiles',
    description: 'Panchayat Staff and Village Secretariat (Sachivalayam) staff profiles.',
    icon: Users,
    actionType: 'portal-subroute',
    subRoute: '/staff',
    available: true,
  },
  {
    id: 'schools-education',
    title: 'Schools & Education',
    description: 'Village schools with photo gallery, public libraries, anganwadis & education facilities.',
    icon: GraduationCap,
    actionType: 'portal-subroute',
    subRoute: '/facilities?category=education',
    available: true,
  },
  {
    id: 'infrastructure',
    title: 'Infrastructure',
    description: 'Public roads, community halls, street lights, and civic works.',
    icon: Building2,
    actionType: 'portal-subroute',
    subRoute: '/facilities?category=infrastructure',
    available: true,
  },
  {
    id: 'water-resources',
    title: 'Water Resources',
    description: 'Drinking water supply, tanks, canals, and local water projects.',
    icon: Droplets,
    actionType: 'portal-subroute',
    subRoute: '/facilities?category=water_resources',
    available: true,
  },
  {
    id: 'agriculture',
    title: 'Agriculture',
    description: 'Crop advisories, Rythu Bharosa Kendra info, and seasonal updates.',
    icon: Sprout,
    actionType: 'portal-subroute',
    subRoute: '/facilities?category=agriculture',
    available: true,
  },
  {
    id: 'horticulture',
    title: 'Horticulture',
    description: 'Plantation support, nurseries, and micro-irrigation guidance.',
    icon: Trees,
    actionType: 'portal-subroute',
    subRoute: '/facilities?category=horticulture',
    available: true,
  },
  {
    id: 'animal-husbandry',
    title: 'Animal Husbandry',
    description: 'Veterinary services, livestock support, and vaccination drives.',
    icon: HeartHandshake,
    actionType: 'portal-subroute',
    subRoute: '/facilities?category=animal_husbandry',
    available: true,
  },
  {
    id: 'banner-display-request',
    title: 'Banner Display Request',
    description:
      'Apply for cloth or bio-degradable banner & advertisement display permission in village main centers.',
    icon: BannerDisplayIllustration,
    actionType: 'portal-subroute',
    subRoute: '/services?tab=advertisement_permission',
    available: true,
  },
];

export function PanchayatQuickAccess({
  facilities = [],
  portalBaseUrl,
  onSelectComingSoon,
  onOpenFacilities,
}) {
  const navigate = useNavigate();
  const { t } = useAutoTranslate();

  const handleCardAction = (card) => {
    if (card.actionType === 'portal-subroute') {
      if (portalBaseUrl) {
        navigate(`${portalBaseUrl}${card.subRoute}`);
      } else {
        navigate(`/public${card.subRoute}`);
      }
      return;
    }
    if (card.actionType === 'scroll') {
      scrollToSection(card.target);
      return;
    }
    if (card.actionType === 'route') {
      navigate(card.target);
      return;
    }
    if (card.actionType === 'facilities') {
      if (facilities.length > 0 && onOpenFacilities) {
        onOpenFacilities();
      } else {
        onSelectComingSoon?.(
          card.title,
          'No public facilities records have been published for this Panchayat yet.'
        );
      }
      return;
    }
    onSelectComingSoon?.(card.title);
  };

  return (
    <section
      id="panchayat-quick-access"
      className="scroll-mt-24 border-b border-emerald-900/10 bg-transparent py-5 sm:py-8"
    >
      <div className="mx-auto max-w-[1440px] px-3 sm:px-5 lg:px-6">
        <SectionTitle
          eyebrow={t('Quick Access Services')}
          title={t('Explore Your Panchayat')}
          description={t(
            'Access citizen services, government schemes, grievance channels, public facilities, announcements, and community information.'
          )}
        />

        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:mt-6 sm:gap-4 lg:grid-cols-4">
          {QUICK_ACCESS_CARDS.map((card, idx) => {
            const IconComp = card.icon;
            const isFacilitiesWithoutData =
              card.actionType === 'facilities' && facilities.length === 0;
            const showComingSoonBadge = !card.available || isFacilitiesWithoutData;

            return (
              <Reveal key={card.id} delay={(idx % 4) * 65} variant="scale">
              <article
                role="button"
                tabIndex={0}
                onClick={() => handleCardAction(card)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleCardAction(card);
                  }
                }}
                className="group flex h-full flex-col items-center justify-center rounded-2xl border border-[#E2E8F0] bg-white p-3.5 text-center shadow-xs transition-all duration-300 hover:-translate-y-1 hover:border-[#166534]/35 hover:shadow-lg sm:items-stretch sm:justify-between sm:p-5 sm:text-left cursor-pointer"
              >
                <div className="flex flex-col items-center sm:block">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-[#166534] transition-colors group-hover:bg-[#166534] group-hover:text-white sm:h-11 sm:w-11">
                      <IconComp className="h-5 w-5" aria-hidden="true" />
                    </div>
                    {showComingSoonBadge && (
                      <span className="hidden items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-900 sm:inline-flex">
                        <Clock className="h-3 w-3 text-[#F59E0B]" aria-hidden="true" />
                        {t('Coming Soon')}
                      </span>
                    )}
                  </div>

                  <h3 className="mt-2.5 text-xs font-bold leading-snug text-[#1E293B] group-hover:text-[#166534] sm:mt-4 sm:text-base">
                    {t(card.title)}
                  </h3>
                  <p className="mt-1.5 hidden text-xs leading-relaxed text-[#64748B] sm:block sm:text-sm">
                    {t(card.description)}
                  </p>
                </div>

                <div className="mt-4 hidden border-t border-[#E2E8F0]/80 pt-3 sm:block">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleCardAction(card);
                    }}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#166534] transition-colors hover:text-[#14532D] sm:text-sm cursor-pointer"
                  >
                    <span>
                      {showComingSoonBadge ? t('Module Status') : t('Explore')}
                    </span>
                    <ArrowRight
                      className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </button>
                </div>
              </article>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export default PanchayatQuickAccess;
