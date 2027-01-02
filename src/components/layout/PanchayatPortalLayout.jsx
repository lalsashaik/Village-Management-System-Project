import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Outlet, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  Briefcase,
  Building2,
  Compass,
  Home,
  Megaphone,
  Menu,
  RefreshCw,
  X,
} from 'lucide-react';
import { AndhraVillageBackdrop } from '../gateway/AndhraVillageBackdrop';
import { PanchayatHeader } from '../panchayat/PanchayatHeader';
import { PanchayatSidebar, resolvePanchayatNavId } from '../panchayat/PanchayatSidebar';
import { PopupOverlayNotice } from '../panchayat/PopupOverlayNotice';
import { PublicFooter } from './PublicFooter';
import { Loading } from '../common/Loading';
import { Button } from '../common/Button';
import { ScrollToTopButton } from '../common/ScrollToTopButton';
import { usePanchayatPortal } from '../../hooks/usePanchayatPortal';
import { useAutoTranslate } from '../../hooks/useAutoTranslate';
import { clearSavedLocationStorage } from '../../hooks/useLocationSelection';
import { useHistoryScrollRestoration } from '../../utils/scrollHistory';
import { useSiteAppearance } from '../../hooks/useSiteAppearance';

/**
 * Persistent shell for all Village/Panchayat portal subroutes:
 *   /public/portal/:districtId/:mandalId/:panchayatId/*
 *
 * Keeps Header, Backdrop, and Footer mounted across tab transitions
 * (`Home`, `Services`, `Schemes`, `Grievances`) so only `<main>` swaps & loads.
 */
export function PanchayatPortalLayout() {
  const { districtId, mandalId, panchayatId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [moduleModal, setModuleModal] = useState(null);
  const [routeTransitioning, setRouteTransitioning] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const prevPathRef = useRef(location.pathname);
  const routeTimerRef = useRef(null);
  const { t } = useAutoTranslate();

  const { loading, error, isInvalidLocation, data, reload } = usePanchayatPortal(
    districtId,
    mandalId,
    panchayatId
  );

  const { theme, siteAppearance: liveAppearance, popupBanner } = useSiteAppearance({
    districtId,
    mandalId,
    panchayatId,
  });

  useHistoryScrollRestoration({ isBusy: loading || routeTransitioning });

  useEffect(() => {
    setMobileSidebarOpen(false);
    if (prevPathRef.current !== location.pathname) {
      prevPathRef.current = location.pathname;
      if (routeTimerRef.current) clearTimeout(routeTimerRef.current);
      setRouteTransitioning(true);
      routeTimerRef.current = setTimeout(() => {
        setRouteTransitioning(false);
        routeTimerRef.current = null;
      }, 200);
    }
  }, [location.pathname, location.search]);

  useEffect(() => {
    return () => {
      if (routeTimerRef.current) clearTimeout(routeTimerRef.current);
    };
  }, []);

  const portalBaseUrl = `/public/${encodeURIComponent(
    districtId || ''
  )}/${encodeURIComponent(mandalId || '')}/${encodeURIComponent(panchayatId || '')}`;

  const handleChangeLocation = () => {
    clearSavedLocationStorage();
    navigate('/public');
  };

  const locationContext = data?.locationContext || {};

  const resolvedSiteAppearance = liveAppearance || data?.siteAppearance;

  return (
    <div className="relative flex min-h-screen flex-col text-[#1E293B]">
      <AndhraVillageBackdrop theme={theme} />

      <a
        href="#panchayat-main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-[#166534] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        Skip to Panchayat content
      </a>

      <PanchayatHeader
        district={locationContext.district}
        mandal={locationContext.mandal}
        panchayat={locationContext.panchayat}
        portalBaseUrl={portalBaseUrl}
        siteAppearance={resolvedSiteAppearance}
        onChangeLocation={handleChangeLocation}
        onSelectUpcomingSection={(title) =>
          setModuleModal({
            title,
            message: `The dedicated "${title}" module is scheduled for an upcoming milestone and is not yet available.`,
          })
        }
        onOpenSidebar={() => setMobileSidebarOpen(true)}
      />

      <PanchayatSidebar
        district={locationContext.district}
        mandal={locationContext.mandal}
        panchayat={locationContext.panchayat}
        portalBaseUrl={portalBaseUrl}
        theme={theme}
        onChangeLocation={handleChangeLocation}
        onSelectUpcomingSection={(title) =>
          setModuleModal({
            title,
            message: `The dedicated "${title}" module is scheduled for an upcoming milestone and is not yet available.`,
          })
        }
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
      />

      <main id="panchayat-main-content" className="relative z-10 flex-1">
        {loading ? (
          <Loading fullScreen label={t('Loading Panchayat Portal...')} />
        ) : routeTransitioning ? (
          <Loading fullScreen label={t('Loading Page...')} />
        ) : error || !data ? (
          <div className="flex flex-1 items-center justify-center px-4 py-16 sm:px-6 lg:px-8">
            <div className="w-full max-w-lg rounded-2xl border border-[#E2E8F0] bg-white/95 p-8 text-center shadow-sm backdrop-blur-sm sm:p-10">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 text-[#F59E0B]">
                <AlertCircle className="h-8 w-8" aria-hidden="true" />
              </div>
              <p className="mt-5 text-xs font-bold uppercase tracking-widest text-[#166534]">
                {isInvalidLocation ? 'Location Unavailable' : 'Connection Issue'}
              </p>
              <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-[#1E293B]">
                {isInvalidLocation
                  ? 'Panchayat Not Found or Inactive'
                  : 'Unable to Load Panchayat Portal'}
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-[#64748B]">{error}</p>
              <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
                {!isInvalidLocation && (
                  <Button
                    variant="secondary"
                    size="md"
                    leftIcon={RefreshCw}
                    onClick={reload}
                  >
                    Retry
                  </Button>
                )}
                <Button
                  variant="primary"
                  size="md"
                  leftIcon={Compass}
                  onClick={handleChangeLocation}
                >
                  Change Location
                </Button>
              </div>
            </div>
          </div>
        ) : (
          <div key={location.pathname} className="vms-page-enter">
            <Outlet
              context={{
                data,
                district: locationContext.district,
                mandal: locationContext.mandal,
                panchayat: locationContext.panchayat,
                portalBaseUrl,
                theme,
                reload,
                handleChangeLocation,
                openUpcomingModal: setModuleModal,
              }}
            />
          </div>
        )}
      </main>

      <div className="relative z-10 pb-16 lg:pb-0">
        <PublicFooter portalBaseUrl={portalBaseUrl} theme={theme} />
      </div>

      {/* Flagship Mobile Bottom Quick Navigation Dock (< lg) */}
      <nav
        aria-label="Mobile quick actions"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200/85 bg-white/92 backdrop-blur-xl shadow-[0_-6px_24px_rgba(15,23,42,0.08)] lg:hidden"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <div className="grid grid-cols-5 items-stretch px-1 py-1">
          {[
            { id: 'home', label: t('Home'), icon: Home, suffix: '' },
            { id: 'services', label: t('Services'), icon: Briefcase, suffix: '/services' },
            { id: 'announcements', label: t('Notices'), icon: Megaphone, suffix: '/announcements' },
            { id: 'facilities', label: t('Facilities'), icon: Building2, suffix: '/facilities' },
          ].map((dockItem) => {
            const DockIcon = dockItem.icon;
            const currentId = resolvePanchayatNavId(location.pathname);
            const isDockActive = !mobileSidebarOpen && currentId === dockItem.id;
            return (
              <button
                key={dockItem.id}
                type="button"
                onClick={() => navigate(`${portalBaseUrl}${dockItem.suffix}`)}
                className={`relative flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1.5 text-[10px] font-bold transition-colors cursor-pointer ${
                  isDockActive ? 'text-[#14532D]' : 'text-[#64748B] hover:text-[#1E293B]'
                }`}
                style={isDockActive ? { color: theme?.primaryHex || '#166534' } : undefined}
              >
                {isDockActive && (
                  <span
                    className="absolute top-0.5 h-0.5 w-7 rounded-full"
                    style={{ backgroundColor: theme?.accentHex || '#F59E0B' }}
                  />
                )}
                <DockIcon className="h-[18px] w-[18px]" aria-hidden="true" />
                <span className="truncate max-w-full">{dockItem.label}</span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setMobileSidebarOpen(true)}
            aria-controls="panchayat-mobile-sidebar"
            className={`relative flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1.5 text-[10px] font-bold transition-colors cursor-pointer ${
              mobileSidebarOpen ? 'text-[#14532D]' : 'text-[#64748B] hover:text-[#1E293B]'
            }`}
          >
            <Menu className="h-[18px] w-[18px]" aria-hidden="true" />
            <span>{t('Menu')}</span>
          </button>
        </div>
      </nav>

      <ScrollToTopButton bottomOffsetClass="bottom-20 lg:bottom-6" />

      <PopupOverlayNotice banner={popupBanner} />

      {moduleModal &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="upcoming-module-title"
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/60 p-4"
          >
          <div className="w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <span className="inline-block rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-amber-900">
                  Coming Soon
                </span>
                <h3 id="upcoming-module-title" className="mt-2 text-lg font-bold text-[#1E293B]">
                  {moduleModal.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setModuleModal(null)}
                className="rounded-lg p-1.5 text-[#64748B] hover:bg-slate-100 hover:text-[#1E293B] cursor-pointer"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-[#64748B]">{moduleModal.message}</p>
            <div className="mt-6 flex justify-end">
              <Button variant="primary" size="sm" onClick={() => setModuleModal(null)}>
                Got It
              </Button>
            </div>
          </div>
        </div>,
          document.body
        )}
    </div>
  );
}

export default PanchayatPortalLayout;
