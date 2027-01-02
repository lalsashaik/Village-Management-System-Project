import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ChevronDown, Menu, RefreshCw, ShieldCheck } from 'lucide-react';
import apLogo from '../../assets/images/aplogo.png';
import { NameInitialsAvatar } from '../common/NameInitialsAvatar';
import { LanguageSelector } from '../navigation/LanguageSelector';
import { useAutoTranslate } from '../../hooks/useAutoTranslate';
import { getHeaderOfficials } from '../../services/panchayatPortalService';
import { resolvePublicMediaUrl } from '../../utils/mediaUrl';
import { scrollToSection } from '../../utils/scrollUtils';
import { PANCHAYAT_NAV_ITEMS, resolvePanchayatNavId } from './PanchayatSidebar';
import { resolveFestivalTheme } from '../../config/festivalThemes';
import { FestivalGreetingBanner, FestivalThemeDecor } from './FestivalThemeDecor';

export function PanchayatHeader({
  district,
  mandal,
  panchayat,
  portalBaseUrl,
  siteAppearance,
  onChangeLocation,
  onSelectUpcomingSection,
  onOpenSidebar,
}) {
  const theme = resolveFestivalTheme(siteAppearance);
  const [openDropdownId, setOpenDropdownId] = useState(null);
  const [officials, setOfficials] = useState({
    chiefMinister: null,
    deputyChiefMinister: null,
  });
  const dropdownRef = useRef(null);
  const { t, isTelugu } = useAutoTranslate();
  const location = useLocation();
  const navigate = useNavigate();

  const resolvedBaseUrl =
    portalBaseUrl ||
    (district && mandal && panchayat
      ? `/public/${encodeURIComponent(district.districtId)}/${encodeURIComponent(
          mandal.mandalId
        )}/${encodeURIComponent(panchayat.panchayatId)}`
      : null);

  const activeNavId = resolvePanchayatNavId(location.pathname);

  useEffect(() => {
    setOpenDropdownId(null);
  }, [location.pathname, location.search]);

  useEffect(() => {
    const onPointerDown = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setOpenDropdownId(null);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setOpenDropdownId(null);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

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

  const districtTe = withSuffix(
    district?.districtNameTe || districtBase || district?.districtName || '',
    'జిల్లా'
  );
  const mandalTe = withSuffix(
    mandal?.mandalNameTe || mandalBase || mandal?.mandalName || '',
    'మండలం'
  );
  const villageTe = withSuffix(
    panchayat?.panchayatNameTe || villageBase || panchayat?.panchayatName || '',
    'గ్రామం',
    'గ్రామం'
  );
  const mobileLocationTe = [districtTe, mandalTe, villageTe].filter(Boolean).join(' • ');
  const locationLine = isTelugu
    ? mobileLocationTe
    : [
        district?.districtNameTe
          ? withSuffix(district.districtNameTe, 'జిల్లా')
          : district?.districtName,
        mandal?.mandalNameTe ? withSuffix(mandal.mandalNameTe, 'మండలం') : mandal?.mandalName,
        panchayat?.panchayatNameTe
          ? withSuffix(panchayat.panchayatNameTe, 'గ్రామం', 'గ్రామం')
          : panchayat?.panchayatName,
      ]
        .filter(Boolean)
        .join(' • ');

  const handleDesktopNavItem = (item) => {
    setOpenDropdownId(null);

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
    <>
      {/* Branding Header: Always sticky at top on mobile (< lg); static on lg+ desktop so the menu bar sticks at top */}
      <header
        className={`relative sticky top-0 z-40 border-b border-[#E2E8F0] shadow-2xs backdrop-blur-md transition-colors duration-500 lg:static lg:border-b-0 ${theme.headerBgClass}`}
      >
        <div
          aria-hidden="true"
          className={`h-1.5 w-full ${theme.topStripeClass}`}
        />

        {/* Full-Width Compact Header Banner */}
        <div className="relative w-full px-3 py-1.5 sm:px-5 lg:px-6 lg:py-2">
          <FestivalThemeDecor theme={theme} isTelugu={isTelugu} />
          <div className="relative z-10 grid w-full grid-cols-[auto_1fr_auto] items-center gap-2 lg:grid-cols-[1fr_auto_1fr] lg:gap-4">
            {/* Left: Mobile Sidebar Toggle + Full-width Compact Desktop Actions */}
            <div className="flex items-center justify-start">
              <button
                type="button"
                onClick={() => onOpenSidebar?.()}
                aria-label="Open navigation sidebar"
                aria-controls="panchayat-mobile-sidebar"
                className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-[#E2E8F0] bg-white text-[#14532D] shadow-2xs transition-colors hover:bg-emerald-50 lg:hidden"
              >
                <Menu className="h-5 w-5" aria-hidden="true" />
              </button>

              <div className="hidden flex-wrap items-center gap-1.5 lg:flex">
                <LanguageSelector compact />
                <button
                  type="button"
                  onClick={onChangeLocation}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-[11px] font-semibold text-[#1E293B] transition-colors hover:border-[#166534]/40 hover:bg-emerald-50/70 hover:text-[#166534] whitespace-nowrap"
                >
                  <RefreshCw className="h-3 w-3 text-[#166534]" aria-hidden="true" />
                  <span>{t('Change Location')}</span>
                </button>
              </div>
            </div>

            {/* Center: AP Logo + Compact Title & Location */}
            <Link
              to={resolvedBaseUrl || '/public'}
              className="inline-flex min-w-0 items-center justify-center gap-2 rounded-xl px-1 transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-[#F59E0B] sm:gap-3 sm:px-2"
            >
              <img
                src={apLogo}
                alt="Government of Andhra Pradesh Logo"
                className="h-10 w-10 shrink-0 object-contain sm:h-12 sm:w-12 lg:h-14 lg:w-14"
              />
              <div className="min-w-0 text-center leading-tight">
                <h1
                  className={`font-telugu-display text-xl font-normal tracking-wide drop-shadow-2xs sm:text-3xl lg:text-[1.9rem] ${theme.titleColorClass}`}
                >
                  మన ఊరు
                </h1>
                <p
                  className={`font-telugu mt-0.5 hidden text-xs font-bold sm:block sm:text-[13px] ${theme.subtitleColorClass}`}
                >
                  అన్ని సేవలు &bull; ఒకే చోట
                </p>
                {locationLine && (
                  <p className="font-telugu mt-0.5 whitespace-normal break-words text-[10.5px] font-semibold leading-tight text-[#1E293B] sm:text-xs">
                    {mobileLocationTe || locationLine}
                  </p>
                )}
              </div>
            </Link>

            {/* Right: Instant Mobile Language Toggle + Compact CM & Deputy CM Chips on Desktop */}
            <div className="flex items-center justify-end gap-2">
              <div className="lg:hidden">
                <LanguageSelector compact />
              </div>

              {(officials.chiefMinister || officials.deputyChiefMinister) && (
                <div className="hidden items-center justify-end gap-2 lg:flex">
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
                        className="flex items-center gap-2 rounded-xl border border-[#E2E8F0] bg-white/95 px-2.5 py-1 shadow-2xs"
                      >
                        <NameInitialsAvatar
                          name={person.fullName || person.roleText}
                          gender={person.gender}
                          photoUrl={person.photoUrl}
                          alt={person.fullName || person.roleText}
                          className="h-9 w-9 rounded-full xl:h-10 xl:w-10"
                          ringClassName={`ring-2 ${person.ringClass}`}
                          textClassName="text-xs"
                        />
                        <div className="leading-tight">
                          <p className="max-w-[9.5rem] whitespace-normal break-words text-[11px] font-bold text-[#1E293B] xl:max-w-[11rem]">
                            {t(person.fullName)}
                          </p>
                          <p className="mt-0.5 whitespace-nowrap text-[9px] font-bold uppercase tracking-wide text-[#166534]">
                            {t(person.roleText)}
                          </p>
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </div>
          </div>
        </div>
        <FestivalGreetingBanner theme={theme} isTelugu={isTelugu} />
      </header>

      {/* Desktop Sticky Horizontal Menu Bar (Full-Width, Sticks Alone at Top on lg+ screens) */}
      <nav
        aria-label="Village portal navigation"
        className={`hidden sticky top-0 z-40 border-b text-white shadow-sm transition-colors duration-500 lg:block ${theme.navBgClass}`}
      >
        <div
          ref={dropdownRef}
          className="flex w-full flex-wrap items-center justify-center gap-1 px-4 py-1.5 lg:px-6"
        >
          {PANCHAYAT_NAV_ITEMS.map((item) => {
            const isActive = activeNavId === item.id;
            const hasChildren = Array.isArray(item.children) && item.children.length > 0;
            const isDropdownOpen = openDropdownId === item.id;

            if (hasChildren) {
              return (
                <div
                  key={item.id}
                  className="relative"
                  onMouseEnter={() => setOpenDropdownId(item.id)}
                  onMouseLeave={() => setOpenDropdownId(null)}
                >
                  <button
                    type="button"
                    aria-haspopup="menu"
                    aria-expanded={isDropdownOpen}
                    onClick={() =>
                      setOpenDropdownId((prev) => (prev === item.id ? null : item.id))
                    }
                    className={`inline-flex cursor-pointer items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all duration-200 whitespace-nowrap ${
                      isActive || isDropdownOpen
                        ? theme.navActiveClass
                        : theme.navTextClass
                    }`}
                  >
                    <span>{t(item.label)}</span>
                    <ChevronDown
                      className={`h-3.5 w-3.5 transition-transform duration-200 ${
                        isDropdownOpen ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>

                  {isDropdownOpen && (
                    <div
                      role="menu"
                      aria-label={t(item.label)}
                      className="absolute right-0 top-full z-50 w-56 pt-1.5"
                    >
                      <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white p-1.5 shadow-xl ring-1 ring-black/5">
                        {item.children.map((child) => {
                          const isChildActive = location.pathname.endsWith(child.routeSuffix);
                          return (
                            <button
                              key={child.id}
                              type="button"
                              role="menuitem"
                              onClick={() => handleDesktopNavItem(child)}
                              className={`flex w-full cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-semibold transition-colors ${
                                isChildActive
                                  ? 'bg-emerald-50 font-bold text-[#14532D]'
                                  : 'text-[#1E293B] hover:bg-emerald-50/70 hover:text-[#166534]'
                              }`}
                            >
                              <span>{t(child.label)}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            }

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleDesktopNavItem(item)}
                className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition-all duration-200 whitespace-nowrap ${
                  isActive
                    ? theme.navActiveClass
                    : theme.navTextClass
                }`}
              >
                {t(item.label)}
              </button>
            );
          })}

          <Link
            to="/portal"
            className="ml-1 inline-flex items-center gap-1.5 rounded-lg border border-[#FCD34D]/45 bg-white/10 px-3 py-1.5 text-xs font-bold text-[#FCD34D] transition-colors hover:bg-[#F59E0B] hover:text-[#14532D] whitespace-nowrap"
          >
            <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{t('Employee Portal')}</span>
          </Link>
        </div>
      </nav>
    </>
  );
}

export default PanchayatHeader;
