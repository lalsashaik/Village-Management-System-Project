import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Award,
  Briefcase,
  Building2,
  ChevronDown,
  ChevronRight,
  Download,
  Globe,
  Home,
  Images,
  Info,
  Landmark,
  MapPin,
  Megaphone,
  RefreshCw,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import apLogo from '../../assets/images/aplogo.png';
import { LanguageSelector } from '../navigation/LanguageSelector';
import { useAutoTranslate } from '../../hooks/useAutoTranslate';
import { scrollToSection } from '../../utils/scrollUtils';
import { FESTIVAL_THEMES } from '../../config/festivalThemes';
import { FestivalThemeDecor } from './FestivalThemeDecor';

export const PANCHAYAT_NAV_ITEMS = [
  { id: 'home', label: 'Home', targetSection: 'panchayat-hero', routeSuffix: '', icon: Home, implemented: true },
  { id: 'services', label: 'Services', routeSuffix: '/services', icon: Briefcase, implemented: true },
  { id: 'schemes', label: 'Schemes', routeSuffix: '/schemes', icon: Award, implemented: true },
  { id: 'downloads', label: 'Downloads', routeSuffix: '/downloads', icon: Download, implemented: true },
  { id: 'announcements', label: 'Announcements', routeSuffix: '/announcements', icon: Megaphone, implemented: true },
  { id: 'administration', label: 'Administration', routeSuffix: '/administration', icon: Landmark, implemented: true },
  { id: 'staff', label: 'Staff Profiles', routeSuffix: '/staff', icon: Users, implemented: true },
  { id: 'facilities', label: 'Facilities', routeSuffix: '/facilities', icon: Building2, implemented: true },
  { id: 'gallery', label: 'Gallery', routeSuffix: '/gallery', icon: Images, implemented: true },
  {
    id: 'about',
    label: 'About',
    icon: Info,
    implemented: true,
    children: [
      { id: 'about-panchayat', label: 'About Panchayat', routeSuffix: '/about-panchayat' },
      { id: 'about-portal', label: 'About Mana Ooru Portal', routeSuffix: '/about-portal' },
      { id: 'about-web-team', label: 'About Web Team', routeSuffix: '/web-team' },
    ],
  },
];

export function resolvePanchayatNavId(pathname = '') {
  if (
    pathname.endsWith('/services') ||
    pathname.endsWith('/certificates') ||
    pathname.endsWith('/grievances')
  ) {
    return 'services';
  }
  if (pathname.endsWith('/schemes')) return 'schemes';
  if (pathname.endsWith('/downloads')) return 'downloads';
  if (pathname.includes('/announcements') || pathname.includes('/news-events')) return 'announcements';
  if (pathname.includes('/administration')) return 'administration';
  if (pathname.includes('/staff')) return 'staff';
  if (pathname.includes('/facilities') || pathname.includes('/education')) return 'facilities';
  if (pathname.endsWith('/gallery')) return 'gallery';
  if (
    pathname.endsWith('/about-panchayat') ||
    pathname.endsWith('/about-portal') ||
    pathname.endsWith('/web-team') ||
    pathname.endsWith('/about')
  ) {
    return 'about';
  }
  return 'home';
}

/**
 * Modern Mobile Navigation Drawer (< lg).
 * Desktop & larger screens use the centered horizontal emerald menubar inside PanchayatHeader.
 */
export function PanchayatSidebar({
  district,
  mandal,
  panchayat,
  portalBaseUrl,
  theme = FESTIVAL_THEMES.classic,
  onChangeLocation,
  onSelectUpcomingSection,
  mobileOpen = false,
  onCloseMobile,
}) {
  const { t } = useAutoTranslate();
  const location = useLocation();
  const navigate = useNavigate();

  const activeNavId = resolvePanchayatNavId(location.pathname);
  const [aboutExpanded, setAboutExpanded] = useState(activeNavId === 'about');

  useEffect(() => {
    if (activeNavId === 'about') {
      setAboutExpanded(true);
    }
  }, [activeNavId]);

  useEffect(() => {
    if (!mobileOpen) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e) => {
      if (e.key === 'Escape') onCloseMobile?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [mobileOpen, onCloseMobile]);

  if (!mobileOpen) return null;

  const panchayatName = t(panchayat?.panchayatName, panchayat?.panchayatNameTe);
  const mandalName = t(mandal?.mandalName, mandal?.mandalNameTe);
  const districtName = t(district?.districtName, district?.districtNameTe);
  const locationSummary = [panchayatName, mandalName, districtName].filter(Boolean).join(' • ');

  const handleNavClick = (item) => {
    onCloseMobile?.();

    if (item.routeSuffix !== undefined) {
      const targetUrl = portalBaseUrl
        ? `${portalBaseUrl}${item.routeSuffix}`
        : item.routeSuffix
          ? `/public${item.routeSuffix}`
          : '/public';

      if (location.pathname === targetUrl) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      navigate(targetUrl);
      return;
    }

    if (!item.implemented && onSelectUpcomingSection) {
      onSelectUpcomingSection(item.label);
      return;
    }

    if (portalBaseUrl && location.pathname !== portalBaseUrl) {
      navigate(portalBaseUrl);
      setTimeout(() => scrollToSection(item.targetSection), 120);
      return;
    }

    scrollToSection(item.targetSection);
  };

  return (
    <div id="panchayat-mobile-sidebar" className="fixed inset-0 z-50 flex lg:hidden">
      <div
        aria-hidden="true"
        onClick={() => onCloseMobile?.()}
        className="fixed inset-0 z-0 bg-slate-950/60"
      />

      <aside
        aria-label="Mobile navigation sidebar"
        className="relative z-10 flex h-full w-[19rem] max-w-[85vw] flex-col overflow-hidden rounded-r-3xl bg-[#F8FAFC] shadow-2xl"
      >
        {/* Modern Hero Brand Header */}
        <div className={`relative shrink-0 overflow-hidden px-4 pb-4 pt-4 text-white transition-colors duration-500 ${theme?.navBgClass || 'bg-gradient-to-br from-[#0F3D21] via-[#14532D] to-[#166534]'}`}>
          <FestivalThemeDecor theme={theme} variant="header" />
          <div className="relative z-10 flex items-start justify-between gap-2">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/95 p-1 shadow-sm">
                <img src={apLogo} alt="AP Logo" className="h-full w-full object-contain" />
              </div>
              <div className="min-w-0 leading-tight">
                <p className="font-telugu-display truncate text-lg tracking-wide text-white">
                  మన ఊరు
                </p>
                <p className="font-telugu truncate text-[11px] font-bold text-[#FCD34D]">
                  అన్ని సేవలు • ఒకే చోట
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onCloseMobile?.()}
              aria-label="Close navigation sidebar"
              className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-white/15 text-emerald-50 transition-colors hover:bg-white/25"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {locationSummary && (
            <div className="mt-3 flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-50 backdrop-blur-xs">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-[#FCD34D]" aria-hidden="true" />
              <span className="truncate">{locationSummary}</span>
            </div>
          )}
        </div>

        {/* Quick Language & Location Strip */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#E2E8F0] bg-white px-4 py-2.5">
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#475569]">
            <Globe className="h-3.5 w-3.5 text-[#166534]" aria-hidden="true" />
            <LanguageSelector compact />
          </div>

          <button
            type="button"
            onClick={() => {
              onCloseMobile?.();
              onChangeLocation?.();
            }}
            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 text-[11px] font-bold text-[#14532D] transition-colors hover:border-[#166534]/40 hover:bg-emerald-50"
          >
            <RefreshCw className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span>{t('Change')}</span>
          </button>
        </div>

        {/* Scrollable Modern Navigation List */}
        <nav aria-label="Mobile village portal sidebar" className="flex-1 space-y-1.5 overflow-y-auto px-3 py-3">
          {PANCHAYAT_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeNavId === item.id;
            const hasChildren = Array.isArray(item.children) && item.children.length > 0;

            if (hasChildren) {
              return (
                <div
                  key={item.id}
                  className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white/90"
                >
                  <button
                    type="button"
                    aria-expanded={aboutExpanded}
                    onClick={() => setAboutExpanded((prev) => !prev)}
                    className={`flex w-full cursor-pointer items-center justify-between gap-2.5 px-3 py-2.5 text-sm font-bold transition-colors ${
                      isActive
                        ? 'bg-gradient-to-r from-[#14532D] to-[#166534] text-white'
                        : 'text-[#1E293B] hover:bg-emerald-50/80 hover:text-[#14532D]'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <span
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                          isActive
                            ? 'bg-white/15 text-[#FCD34D]'
                            : 'bg-emerald-50 text-[#166534]'
                        }`}
                      >
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <span className="truncate">{t(item.label)}</span>
                    </span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 transition-transform duration-200 ${
                        aboutExpanded ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>

                  {aboutExpanded && (
                    <div className="space-y-1 border-t border-[#E2E8F0] bg-[#F8FAFC] p-2">
                      {item.children.map((child) => {
                        const isChildActive = location.pathname.endsWith(child.routeSuffix);
                        return (
                          <button
                            key={child.id}
                            type="button"
                            onClick={() => handleNavClick(child)}
                            className={`flex w-full cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-bold transition-colors ${
                              isChildActive
                                ? 'bg-emerald-100/90 text-[#14532D]'
                                : 'text-[#475569] hover:bg-white hover:text-[#166534]'
                            }`}
                          >
                            <span>{t(child.label)}</span>
                            <ChevronRight className="h-3.5 w-3.5 opacity-60" aria-hidden="true" />
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            }

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item)}
                className={`group flex w-full cursor-pointer items-center justify-between gap-2.5 rounded-2xl border px-3 py-2 text-sm font-bold transition-all ${
                  isActive
                    ? 'border-[#14532D] bg-gradient-to-r from-[#14532D] to-[#166534] text-white shadow-sm'
                    : 'border-[#E2E8F0] bg-white text-[#1E293B] hover:border-[#166534]/35 hover:bg-emerald-50/70'
                }`}
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl transition-colors ${
                      isActive
                        ? 'bg-white/15 text-[#FCD34D]'
                        : 'bg-emerald-50 text-[#166534] group-hover:bg-[#166534] group-hover:text-white'
                    }`}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="truncate">{t(item.label)}</span>
                </span>
                {isActive ? (
                  <span className="h-2 w-2 shrink-0 rounded-full bg-[#F59E0B]" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#94A3B8] group-hover:text-[#166534]" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Sticky Bottom Official Action Bar */}
        <div className="shrink-0 border-t border-[#E2E8F0] bg-white p-3">
          <button
            type="button"
            onClick={() => {
              onCloseMobile?.();
              navigate('/portal');
            }}
            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#14532D] to-[#166534] px-4 py-2.5 text-xs font-extrabold text-white shadow-sm transition-opacity hover:opacity-95"
          >
            <ShieldCheck className="h-4 w-4 text-[#FCD34D]" aria-hidden="true" />
            <span>{t('Employee Portal Login')}</span>
          </button>
        </div>
      </aside>
    </div>
  );
}

export default PanchayatSidebar;
