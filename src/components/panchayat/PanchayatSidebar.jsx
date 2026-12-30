import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Award,
  Briefcase,
  Building2,
  ChevronDown,
  Download,
  Globe,
  Home,
  Images,
  Info,
  Landmark,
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
 * Mobile-only slide-in Left Sidebar Drawer (< lg).
 * Desktop & larger screens use the centered horizontal emerald menubar inside PanchayatHeader.
 */
export function PanchayatSidebar({
  portalBaseUrl,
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
        className="fixed inset-0 z-0 bg-slate-950/55 backdrop-blur-xs"
      />

      <aside
        aria-label="Mobile navigation sidebar"
        className="relative z-10 flex h-full w-72 max-w-[84vw] flex-col bg-white shadow-2xl"
      >
        {/* Top Brand Bar */}
        <div className="flex shrink-0 items-center justify-between border-b border-emerald-900/15 bg-gradient-to-r from-[#14532D] to-[#166534] px-4 py-3 text-white">
          <div className="flex min-w-0 items-center gap-2.5">
            <img src={apLogo} alt="AP Logo" className="h-7 w-7 shrink-0 object-contain" />
            <div className="min-w-0 leading-tight">
              <p className="font-telugu truncate text-sm font-bold text-white">మన ఊరు</p>
              <p className="truncate text-[10px] font-semibold uppercase tracking-wider text-[#FCD34D]">
                {t('Menu')}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onCloseMobile?.()}
            aria-label="Close navigation sidebar"
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg bg-white/10 text-emerald-50 transition-colors hover:bg-white/20"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav aria-label="Mobile village portal sidebar" className="flex-1 space-y-1 overflow-y-auto px-3 py-3">
          {PANCHAYAT_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeNavId === item.id;
            const hasChildren = Array.isArray(item.children) && item.children.length > 0;

            if (hasChildren) {
              return (
                <div key={item.id} className="space-y-1">
                  <button
                    type="button"
                    aria-expanded={aboutExpanded}
                    onClick={() => setAboutExpanded((prev) => !prev)}
                    className={`flex w-full cursor-pointer items-center justify-between gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors ${
                      isActive
                        ? 'bg-[#166534] text-white shadow-sm'
                        : 'text-[#1E293B] hover:bg-emerald-50/90 hover:text-[#14532D]'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <Icon
                        className={`h-4 w-4 shrink-0 ${isActive ? 'text-[#FCD34D]' : 'text-[#166534]'}`}
                        aria-hidden="true"
                      />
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
                    <div className="ml-4 space-y-1 border-l-2 border-emerald-200 pl-3">
                      {item.children.map((child) => {
                        const isChildActive = location.pathname.endsWith(child.routeSuffix);
                        return (
                          <button
                            key={child.id}
                            type="button"
                            onClick={() => handleNavClick(child)}
                            className={`flex w-full cursor-pointer items-center rounded-lg px-2.5 py-2 text-left text-xs font-semibold transition-colors ${
                              isChildActive
                                ? 'bg-amber-50 font-bold text-[#14532D] ring-1 ring-amber-300/70'
                                : 'text-[#475569] hover:bg-emerald-50/70 hover:text-[#14532D]'
                            }`}
                          >
                            {t(child.label)}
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
                className={`flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors ${
                  isActive
                    ? 'bg-[#166534] text-white shadow-sm'
                    : 'text-[#1E293B] hover:bg-emerald-50/90 hover:text-[#14532D]'
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${isActive ? 'text-[#FCD34D]' : 'text-[#166534]'}`}
                  aria-hidden="true"
                />
                <span className="truncate">{t(item.label)}</span>
              </button>
            );
          })}
        </nav>

        {/* Bottom Quick Controls */}
        <div className="shrink-0 space-y-2 border-t border-emerald-900/10 bg-emerald-50/40 p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#475569]">
              <Globe className="h-3.5 w-3.5 text-[#166534]" aria-hidden="true" />
              <span>{t('Language')}</span>
            </span>
            <LanguageSelector compact />
          </div>

          <button
            type="button"
            onClick={() => {
              onCloseMobile?.();
              onChangeLocation?.();
            }}
            className="flex w-full cursor-pointer items-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-bold text-[#1E293B] transition-colors hover:border-[#166534]/40 hover:bg-emerald-50 hover:text-[#166534]"
          >
            <RefreshCw className="h-3.5 w-3.5 shrink-0 text-[#166534]" aria-hidden="true" />
            <span className="truncate">{t('Change Location')}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onCloseMobile?.();
              navigate('/portal');
            }}
            className="flex w-full cursor-pointer items-center gap-2 rounded-xl border border-[#166534]/25 bg-emerald-50 px-3 py-2 text-xs font-bold text-[#14532D] transition-colors hover:bg-[#166534] hover:text-white"
          >
            <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{t('Employee Portal')}</span>
          </button>
        </div>
      </aside>
    </div>
  );
}

export default PanchayatSidebar;
