import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ChevronDown, Info, Menu, RefreshCw, ShieldCheck } from 'lucide-react';
import apLogo from '../../assets/images/aplogo.png';
import userPlaceholder from '../../assets/images/user-placeholder.png';
import { LanguageSelector } from '../navigation/LanguageSelector';
import { useLanguage } from '../../context/LanguageContext';
import { useAutoTranslate } from '../../hooks/useAutoTranslate';
import { getHeaderOfficials } from '../../services/panchayatPortalService';
import { resolvePublicMediaUrl } from '../../utils/mediaUrl';
import { scrollToSection } from '../../utils/scrollUtils';
import { PANCHAYAT_NAV_ITEMS, resolvePanchayatNavId } from './PanchayatSidebar';

export function PanchayatHeader({
  district,
  mandal,
  panchayat,
  portalBaseUrl,
  onChangeLocation,
  onSelectUpcomingSection,
  onOpenSidebar,
}) {
  const [openDropdownId, setOpenDropdownId] = useState(null);
  const [officials, setOfficials] = useState({
    chiefMinister: null,
    deputyChiefMinister: null,
  });
  const dropdownRef = useRef(null);
  const { isPreviewNoticeActive } = useLanguage();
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
  }, [location.pathname]);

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
    <header className="sticky top-0 z-40 border-b border-[#E2E8F0] bg-white/95 shadow-sm backdrop-blur-md">
      {/* Subtle Top Emerald-Gold Accent Ribbon */}
      <div
        aria-hidden="true"
        className="h-1 w-full bg-gradient-to-r from-[#14532D] via-[#F59E0B] to-[#14532D]"
      />

      {/* Centered Header Banner */}
      <div className="bg-white/90">
        <div className="mx-auto grid max-w-[1440px] grid-cols-[2.5rem_1fr_2.5rem] items-center gap-2 px-3 py-2 sm:px-6 lg:grid-cols-[1fr_auto_1fr] lg:gap-4">
          {/* Left: Mobile Sidebar Toggle + Desktop Controls */}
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

            <div className="hidden flex-col items-start justify-center gap-1.5 lg:flex">
              <div className="flex items-center gap-1.5">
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
              <Link
                to="/portal"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#166534]/25 bg-emerald-50/75 px-2.5 py-1 text-[11px] font-semibold text-[#14532D] transition-colors hover:bg-[#166534] hover:text-white whitespace-nowrap"
              >
                <ShieldCheck className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>{t('Employee Portal')}</span>
              </Link>
            </div>
          </div>

          {/* Center: AP Logo + Centered Title & Location Stack */}
          <Link
            to={resolvedBaseUrl || '/public'}
            className="inline-flex min-w-0 items-center justify-center gap-2.5 rounded-xl px-1 py-0.5 transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-[#F59E0B] sm:gap-4 sm:px-2"
          >
            <img
              src={apLogo}
              alt="Government of Andhra Pradesh Logo"
              className="h-12 w-12 shrink-0 object-contain sm:h-[4.5rem] sm:w-[4.5rem] lg:h-[5.25rem] lg:w-[5.25rem]"
            />
            <div className="min-w-0 text-center leading-tight">
              <h1 className="font-telugu-display text-2xl font-normal tracking-wide text-[#14532D] drop-shadow-2xs sm:text-4xl lg:text-[2.35rem]">
                మన ఊరు
              </h1>
              <p className="font-telugu mt-0.5 text-[11px] font-bold text-[#D97706] sm:text-sm">
                అన్ని సేవలు &bull; ఒకే చోట
              </p>
              {locationLine && (
                <p className="font-telugu mt-0.5 whitespace-normal break-words text-[11px] font-semibold leading-snug text-[#1E293B] sm:text-sm sm:leading-tight">
                  <span className="sm:hidden">{mobileLocationTe || locationLine}</span>
                  <span className="hidden sm:inline">{locationLine}</span>
                </p>
              )}
              <p className="mt-0.5 hidden text-[10px] font-bold uppercase tracking-[0.18em] text-[#166534] sm:block sm:text-xs">
                {t('Government of Andhra Pradesh')}
              </p>
            </div>
          </Link>

          {/* Right: Symmetry Spacer on Mobile + CM & Deputy CM Cards on Desktop */}
          <div className="flex items-center justify-end gap-2">
            <span className="h-9 w-9 lg:hidden" aria-hidden="true" />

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
                        src={resolvePublicMediaUrl(person.photoUrl) || userPlaceholder}
                        alt={person.fullName || person.roleText}
                        onError={(e) => {
                          e.currentTarget.src = userPlaceholder;
                        }}
                        className={`h-11 w-11 shrink-0 rounded-full object-cover ring-2 xl:h-12 xl:w-12 ${person.ringClass}`}
                      />
                      <div className="leading-snug">
                        <p className="max-w-[10rem] whitespace-normal break-words text-[11px] font-bold text-[#1E293B] xl:max-w-[11.5rem] xl:text-xs">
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
          </div>
        </div>
      </div>

      {/* Centered Desktop Horizontal Menu Bar (Desktop lg+ only; Mobile uses Left Sidebar Drawer) */}
      <nav
        aria-label="Village portal navigation"
        className="hidden bg-gradient-to-r from-[#14532D] via-[#166534] to-[#14532D] text-white lg:block"
      >
        <div
          ref={dropdownRef}
          className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-center gap-1 px-4 py-1.5 sm:px-6 lg:px-6"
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
                        ? 'bg-[#F59E0B] text-[#14532D] font-bold shadow-sm'
                        : 'text-emerald-50 hover:bg-white/15 hover:text-white'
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
    </header>
  );
}

export default PanchayatHeader;
