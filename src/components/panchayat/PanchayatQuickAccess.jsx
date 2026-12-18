import {
  Info,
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
  Network,
  BellRing,
  Newspaper,
  Images,
  ArrowRight,
  Clock,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { SectionTitle } from '../common/SectionTitle';
import { Reveal } from '../common/Reveal';
import { useAutoTranslate } from '../../hooks/useAutoTranslate';
import { scrollToSection } from '../../utils/scrollUtils';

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
    id: 'panchayat-information',
    title: 'Panchayat Information',
    description: 'Overview, location details, office address, and verified metadata.',
    icon: Info,
    actionType: 'scroll',
    target: 'panchayat-overview',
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
    description: 'Local schools, anganwadi centers, and public learning facilities.',
    icon: GraduationCap,
    actionType: 'coming-soon',
    available: false,
  },
  {
    id: 'infrastructure',
    title: 'Infrastructure',
    description: 'Public roads, community halls, street lights, and civic works.',
    icon: Building2,
    actionType: 'facilities',
    available: true,
  },
  {
    id: 'water-resources',
    title: 'Water Resources',
    description: 'Drinking water supply, tanks, canals, and local water projects.',
    icon: Droplets,
    actionType: 'coming-soon',
    available: false,
  },
  {
    id: 'agriculture',
    title: 'Agriculture',
    description: 'Crop advisories, Rythu Bharosa Kendra info, and seasonal updates.',
    icon: Sprout,
    actionType: 'coming-soon',
    available: false,
  },
  {
    id: 'horticulture',
    title: 'Horticulture',
    description: 'Plantation support, nurseries, and micro-irrigation guidance.',
    icon: Trees,
    actionType: 'coming-soon',
    available: false,
  },
  {
    id: 'animal-husbandry',
    title: 'Animal Husbandry',
    description: 'Veterinary services, livestock support, and vaccination drives.',
    icon: HeartHandshake,
    actionType: 'coming-soon',
    available: false,
  },
  {
    id: 'government-departments',
    title: 'Government Departments',
    description: 'Directory of Andhra Pradesh public service departments.',
    icon: Network,
    actionType: 'route',
    target: '/public/departments',
    available: true,
  },
  {
    id: 'notifications',
    title: 'Announcements & News',
    description: 'Official announcements, village development news, Gram Sabha updates, and emergency notices.',
    icon: BellRing,
    actionType: 'portal-subroute',
    subRoute: '/announcements',
    available: true,
  },
  {
    id: 'photo-gallery',
    title: 'Photo Gallery',
    description: 'Approved Panchayat photographs and community highlights.',
    icon: Images,
    actionType: 'scroll',
    target: 'panchayat-gallery',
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
      className="scroll-mt-24 border-b border-emerald-900/10 bg-transparent py-6 sm:py-8"
    >
      <div className="mx-auto max-w-[1440px] px-3 sm:px-5 lg:px-6">
        <SectionTitle
          eyebrow={t('Quick Access Services')}
          title={t('Explore Your Panchayat')}
          description={t(
            'Access citizen services, government schemes, grievance channels, public facilities, announcements, and community information.'
          )}
        />

        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {QUICK_ACCESS_CARDS.map((card, idx) => {
            const IconComp = card.icon;
            const isFacilitiesWithoutData =
              card.actionType === 'facilities' && facilities.length === 0;
            const showComingSoonBadge = !card.available || isFacilitiesWithoutData;

            return (
              <Reveal key={card.id} delay={(idx % 4) * 65} variant="scale">
              <article
                className="group flex h-full flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs transition-all duration-300 hover:-translate-y-1 hover:border-[#166534]/35 hover:shadow-lg"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-[#166534] transition-colors group-hover:bg-[#166534] group-hover:text-white">
                      <IconComp className="h-5 w-5" aria-hidden="true" />
                    </div>
                    {showComingSoonBadge && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-900">
                        <Clock className="h-3 w-3 text-[#F59E0B]" aria-hidden="true" />
                        {t('Coming Soon')}
                      </span>
                    )}
                  </div>

                  <h3 className="mt-4 text-base font-bold text-[#1E293B] group-hover:text-[#166534]">
                    {t(card.title)}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#64748B] sm:text-sm">
                    {t(card.description)}
                  </p>
                </div>

                <div className="mt-4 border-t border-[#E2E8F0]/80 pt-3">
                  <button
                    type="button"
                    onClick={() => handleCardAction(card)}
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
