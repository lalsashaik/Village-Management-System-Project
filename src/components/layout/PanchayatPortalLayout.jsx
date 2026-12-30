import { useEffect, useRef, useState } from 'react';
import { Outlet, useLocation, useNavigate, useParams } from 'react-router-dom';
import { AlertCircle, Compass, RefreshCw, X } from 'lucide-react';
import { AndhraVillageBackdrop } from '../gateway/AndhraVillageBackdrop';
import { PanchayatHeader } from '../panchayat/PanchayatHeader';
import { PanchayatSidebar } from '../panchayat/PanchayatSidebar';
import { PublicFooter } from './PublicFooter';
import { Loading } from '../common/Loading';
import { Button } from '../common/Button';
import { ScrollToTopButton } from '../common/ScrollToTopButton';
import { usePanchayatPortal } from '../../hooks/usePanchayatPortal';
import { useAutoTranslate } from '../../hooks/useAutoTranslate';
import { clearSavedLocationStorage } from '../../hooks/useLocationSelection';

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
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [headerHeight, setHeaderHeight] = useState(106);
  const headerRef = useRef(null);
  const prevPathRef = useRef(location.pathname);
  const { t } = useAutoTranslate();

  useEffect(() => {
    const el = headerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const measure = () => {
      const h = Math.round(el.getBoundingClientRect().height || 106);
      if (h > 0) setHeaderHeight(h);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
    if (prevPathRef.current !== location.pathname) {
      prevPathRef.current = location.pathname;
      setRouteTransitioning(true);
      const timer = setTimeout(() => setRouteTransitioning(false), 240);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [location.pathname]);

  const { loading, error, isInvalidLocation, data, reload } = usePanchayatPortal(
    districtId,
    mandalId,
    panchayatId
  );

  const portalBaseUrl = `/public/${encodeURIComponent(
    districtId || ''
  )}/${encodeURIComponent(mandalId || '')}/${encodeURIComponent(panchayatId || '')}`;

  const handleChangeLocation = () => {
    clearSavedLocationStorage();
    navigate('/public');
  };

  const locationContext = data?.locationContext || {};

  return (
    <div className="relative flex min-h-screen flex-col text-[#1E293B]">
      <AndhraVillageBackdrop />

      <a
        href="#panchayat-main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-[#166534] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        Skip to Panchayat content
      </a>

      <div ref={headerRef} className="sticky top-0 z-40">
        <PanchayatHeader
          district={locationContext.district}
          mandal={locationContext.mandal}
          panchayat={locationContext.panchayat}
          portalBaseUrl={portalBaseUrl}
          onChangeLocation={handleChangeLocation}
          onOpenSidebar={() => setMobileSidebarOpen(true)}
        />
      </div>

      <div className="relative z-10 flex flex-1 items-start">
        <PanchayatSidebar
          portalBaseUrl={portalBaseUrl}
          onChangeLocation={handleChangeLocation}
          onSelectUpcomingSection={(title) =>
            setModuleModal({
              title,
              message: `The dedicated "${title}" module is scheduled for an upcoming milestone and is not yet available.`,
            })
          }
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed((v) => !v)}
          mobileOpen={mobileSidebarOpen}
          onCloseMobile={() => setMobileSidebarOpen(false)}
          stickyTopOffset={headerHeight}
        />

        <main id="panchayat-main-content" className="min-w-0 flex-1">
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
                reload,
                handleChangeLocation,
                openUpcomingModal: setModuleModal,
              }}
            />
          </div>
        )}
        </main>
      </div>

      <div className="relative z-10">
        <PublicFooter />
      </div>

      <ScrollToTopButton />

      {moduleModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="upcoming-module-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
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
        </div>
      )}
    </div>
  );
}

export default PanchayatPortalLayout;
