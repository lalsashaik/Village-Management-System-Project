import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Menu, X, RefreshCw, Globe, Info } from 'lucide-react';
import apLogo from '../../assets/images/aplogo.png';
import userPlaceholder from '../../assets/images/user-placeholder.png';
import { Button } from '../common/Button';
import { LanguageSelector } from '../navigation/LanguageSelector';
import { useLanguage } from '../../context/LanguageContext';
import { useAutoTranslate } from '../../hooks/useAutoTranslate';
import { getHeaderOfficials } from '../../services/panchayatPortalService';
import { scrollToSection } from '../../utils/scrollUtils';

const PANCHAYAT_NAV_ITEMS = [
  { id: 'home', label: 'Home', targetSection: 'panchayat-hero', routeSuffix: '', implemented: true },
  { id: 'services', label: 'Services', routeSuffix: '/services', implemented: true },
  { id: 'schemes', label: 'Schemes', routeSuffix: '/schemes', implemented: true },
  { id: 'announcements', label: 'Announcements', routeSuffix: '/announcements', implemented: true },
  { id: 'administration', label: 'Administration', routeSuffix: '/administration', implemented: true },
  { id: 'staff', label: 'Staff Profiles', routeSuffix: '/staff', implemented: true },
  { id: 'about', label: 'About Panchayat', targetSection: 'panchayat-overview', implemented: true },
  { id: 'facilities', label: 'Facilities', targetSection: 'panchayat-quick-access', implemented: true },
  { id: 'gallery', label: 'Gallery', targetSection: 'panchayat-gallery', implemented: true },
  { id: 'contact', label: 'Contact', targetSection: 'panchayat-contacts', implemented: true },
];

export function PanchayatHeader({
  district,
  mandal,
  panchayat,
  portalBaseUrl,
  onChangeLocation,
  onSelectUpcomingSection,
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeNavId, setActiveNavId] = useState('home');
  const [officials, setOfficials] = useState({
    chiefMinister: null,
    deputyChiefMinister: null,
  });
  const { isPreviewNoticeActive } = useLanguage();
  const { t, isTelugu } = useAutoTranslate();
  const location = useLocation();
  const navigate = useNavigate();

  const resolvedBaseUrl =
    portalBaseUrl ||
    (district && mandal && panchayat
      ? `/public/portal/${encodeURIComponent(district.districtId)}/${encodeURIComponent(
        mandal.mandalId
      )}/${encodeURIComponent(panchayat.panchayatId)}`
      : null);

  useEffect(() => {
    if (
      location.pathname.endsWith('/services') ||
      location.pathname.endsWith('/certificates') ||
      location.pathname.endsWith('/grievances')
    )
      setActiveNavId('services');
    else if (location.pathname.endsWith('/schemes')) setActiveNavId('schemes');
    else if (
      location.pathname.includes('/announcements') ||
      location.pathname.includes('/news-events')
    )
      setActiveNavId('announcements');
    else if (location.pathname.includes('/administration')) setActiveNavId('administration');
    else if (location.pathname.includes('/staff')) setActiveNavId('staff');
    else setActiveNavId('home');
  }, [location.pathname]);

  useEffect(() => {
    if (!mobileMenuOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

  useEffect(() => {
    let active = true;
    getHeaderOfficials().then((data) => {
      if (active && data) {
        setOfficials(data);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const districtBase = t(district?.districtName, district?.districtNameTe);
  const mandalBase = t(mandal?.mandalName, mandal?.mandalNameTe);
  const villageBase = t(panchayat?.panchayatName, panchayat?.panchayatNameTe);

  const withSuffix = (name, suffix, altSuffix) => {
    const clean = String(name || '').trim();
    if (!clean) return '';
    if (clean.endsWith(suffix) || (altSuffix && clean.endsWith(altSuffix))) {
      return clean;
    }
    return `${clean} ${suffix}`;
  };

  const districtTe = withSuffix(districtBase || district?.districtNameTe || district?.districtName || '', 'జిల్లా');
  const mandalTe = withSuffix(mandalBase || mandal?.mandalNameTe || mandal?.mandalName || '', 'మండలం');
  const villageTe = withSuffix(villageBase || panchayat?.panchayatNameTe || panchayat?.panchayatName || '', 'గ్రామం', 'గ్రామం');
  const locationLine = isTelugu
    ? [districtTe, mandalTe, villageTe].filter(Boolean).join(' • ')
    : [district?.districtNameTe ? withSuffix(district.districtNameTe, 'జిల్లా') : district?.districtName, mandal?.mandalNameTe ? withSuffix(mandal.mandalNameTe, 'మండలం') : mandal?.mandalName, panchayat?.panchayatNameTe ? withSuffix(panchayat.panchayatNameTe, 'గ్రామం', 'గ్రామం') : panchayat?.panchayatName].filter(Boolean).join(' • ');

  const handleNavItem = (item) => {
    setActiveNavId(item.id);
    setMobileMenuOpen(false);

    if (item.routeSuffix !== undefined) {
      if (resolvedBaseUrl) {
        navigate(`${resolvedBaseUrl}${item.routeSuffix}`);
        return;
      }
      if (item.routeSuffix) {
        navigate(`/public${item.routeSuffix}`);
        return;
      }
    }

    if (!item.implemented && onSelectUpcomingSection) {
      onSelectUpcomingSection(item.label);
      return;
    }

    if (resolvedBaseUrl && location.pathname !== resolvedBaseUrl) {
      navigate(resolvedBaseUrl);
      setTimeout(() => scrollToSection(item.targetSection), 120);
      return;
    }

    scrollToSection(item.targetSection);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#E2E8F0] bg-white/90 shadow-sm backdrop-blur-md">
      {/* Subtle Top Emerald-Gold Accent Ribbon */}
      <div
        aria-hidden="true"
        className="h-1 w-full bg-gradient-to-r from-[#14532D] via-[#F59E0B] to-[#14532D]"
      />

      {/* Main Header Banner: Left Small Controls | Center [AP Logo + Title Stack] | Right CM & Deputy CM (Desktop Only) */}
      <div className="bg-white/85">
        <div className="mx-auto grid max-w-[1440px] grid-cols-[1fr_auto] items-center gap-3 px-4 py-2 sm:px-6 lg:grid-cols-[auto_1fr_auto] lg:px-6">
          {/* Left: Compact Small Change Location & Language Switch (Desktop Header) */}
          <div className="hidden flex-col items-start justify-center gap-1.5 lg:flex">
            <div className="flex items-center gap-1.5">
              <LanguageSelector compact />
              <button
                type="button"
                onClick={onChangeLocation}
                className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-[11px] font-semibold text-[#1E293B] transition-colors hover:border-[#166534]/40 hover:bg-emerald-50/70 hover:text-[#166534] whitespace-nowrap cursor-pointer"
              >
                <RefreshCw className="h-3 w-3 text-[#166534]" aria-hidden="true" />
                <span>{t('Change Location')}</span>
              </button>
            </div>
          </div>

          {/* Center: AP Logo sized to match the full header ribbon height */}
          <Link
            to={resolvedBaseUrl || '/public'}
            className="inline-flex min-w-0 items-center justify-center gap-3 rounded-xl px-2 py-0.5 transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-[#F59E0B] sm:gap-4"
          >
            <img
              src={apLogo}
              alt="Government of Andhra Pradesh Logo"
              className="h-14 w-14 shrink-0 object-contain sm:h-[4.75rem] sm:w-[4.75rem] lg:h-[5.5rem] lg:w-[5.5rem]"
            />
            <div className="min-w-0 text-center leading-tight">
              <h1 className="font-telugu-display text-3xl font-normal tracking-wide text-[#14532D] drop-shadow-2xs sm:text-4xl lg:text-[2.35rem]">
                మన ఊరు
              </h1>
              <p className="font-telugu mt-0.5 text-xs font-bold text-[#D97706] sm:text-sm">
                అన్ని సేవలు &bull; ఒకే చోట
              </p>
              {locationLine && (
                <p className="font-telugu mt-0.5 truncate text-xs font-semibold text-[#1E293B] sm:text-sm">
                  {locationLine}
                </p>
              )}
              <p className="mt-0.5 text-[10px] font-bold uppercase tracking-[0.18em] text-[#166534] sm:text-xs">
                {t('Government of Andhra Pradesh')}
              </p>
            </div>
          </Link>

          {/* Right: Equal-Height CM & Deputy CM Cards (Desktop Only) + Mobile Menu Toggle */}
          <div className="flex items-center justify-end gap-2">
            {(officials.chiefMinister || officials.deputyChiefMinister) && (
              <div className="hidden items-stretch justify-end gap-2 lg:flex">
                {[
                  officials.chiefMinister && {
                    ...officials.chiefMinister,
                    roleText: 'Chief Minister',
                    ringClass: 'ring-[#F59E0B]/75',
                  },
                  officials.deputyChiefMinister && {
                    ...officials.deputyChiefMinister,
                    roleText: 'Deputy Chief Minister',
                    ringClass: 'ring-[#166534]/50',
                  },
                ]
                  .filter(Boolean)
                  .map((person) => (
                    <div
                      key={person.roleText}
                      className="flex items-center gap-2 rounded-xl border border-[#E2E8F0] bg-white/95 px-2.5 py-1.5 shadow-2xs"
                    >
                      <img
                        src={person.photoUrl || userPlaceholder}
                        alt={person.fullName || person.roleText}
                        onError={(e) => {
                          e.currentTarget.src = userPlaceholder;
                        }}
                        className={`h-11 w-11 shrink-0 rounded-full object-cover ring-2 xl:h-12 xl:w-12 ${person.ringClass}`}
                      />
                      <div className="leading-snug">
                        <p className="max-w-[10.5rem] whitespace-normal break-words text-[11px] font-bold text-[#1E293B] xl:max-w-[12rem] xl:text-xs">
                          {t(person.fullName)}
                        </p>
                        <p className="mt-0.5 whitespace-nowrap text-[9.5px] font-bold uppercase tracking-wide text-[#166534] xl:text-[10px]">
                          {t(person.roleText)}
                        </p>
                      </div>
                    </div>
                  ))}
              </div>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="inline-flex shrink-0 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white p-2 text-[#1E293B] transition-colors hover:bg-slate-50 lg:hidden cursor-pointer"
              aria-expanded={mobileMenuOpen}
              aria-controls="panchayat-mobile-drawer"
              aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
            >
              {mobileMenuOpen ? (
                <X className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Menu className="h-5 w-5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Centered Desktop Menu Bar */}
      <nav
        aria-label="Village portal navigation"
        className="hidden bg-gradient-to-r from-[#14532D] via-[#166534] to-[#14532D] text-white lg:block"
      >
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-center gap-1 px-4 py-1.5 sm:px-6 lg:px-6">
          {PANCHAYAT_NAV_ITEMS.map((item) => {
            const isActive = activeNavId === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavItem(item)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all duration-200 whitespace-nowrap cursor-pointer ${isActive
                    ? 'bg-[#F59E0B] text-[#14532D] font-bold shadow-sm'
                    : 'text-emerald-50 hover:bg-white/15 hover:text-white'
                  }`}
              >
                {t(item.label)}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Telugu language mode banner */}
      {isPreviewNoticeActive && (
        <div className="border-t border-amber-200 bg-amber-50 px-4 py-1 text-center text-[11px] font-semibold text-amber-900">
          <span className="inline-flex items-center gap-1.5 font-telugu">
            <Info className="h-3.5 w-3.5 shrink-0 text-[#D97706]" aria-hidden="true" />
            తెలుగు భాష సక్రియం చేయబడింది — డేటాబేస్ వివరాలు తెలుగులో ప్రదర్శించబడుతున్నాయి.
          </span>
        </div>
      )}

      {/* Mobile / Tablet Navigation Drawer */}
      {mobileMenuOpen && (
        <div
          id="panchayat-mobile-drawer"
          className="border-t border-[#E2E8F0] bg-white px-4 pb-5 pt-3 shadow-lg lg:hidden"
        >
          <nav aria-label="Mobile portal navigation" className="grid grid-cols-1 gap-1 sm:grid-cols-2">
            {PANCHAYAT_NAV_ITEMS.map((item) => {
              const isActive = activeNavId === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavItem(item)}
                  className={`flex items-center justify-between rounded-xl px-3.5 py-2.5 text-left text-sm font-semibold transition-colors cursor-pointer ${isActive
                    ? 'bg-emerald-50 text-[#166534] ring-1 ring-[#166534]/20'
                    : 'text-[#1E293B] hover:bg-emerald-50/60 hover:text-[#166534]'
                    }`}
                >
                  <span>{t(item.label)}</span>
                </button>
              );
            })}
          </nav>

          <div className="mt-4 flex flex-col gap-3 border-t border-[#E2E8F0] pt-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <Globe className="h-4 w-4 text-[#64748B]" aria-hidden="true" />
              <LanguageSelector compact />
            </div>

            <Button
              variant="primary"
              size="sm"
              leftIcon={RefreshCw}
              onClick={() => {
                setMobileMenuOpen(false);
                onChangeLocation?.();
              }}
            >
              {t('Change Location')}
            </Button>
          </div>
        </div>
      )}
    </header>
  );
}

export default PanchayatHeader;
