import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { equalTo, orderByChild, query, ref } from 'firebase/database';
import { database } from '../../config/firebase';
import { useRealtimeSync } from '../../hooks/useRealtimeSync';
import { Award, Info, AlertCircle, RefreshCw, Compass } from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { Loading } from '../../components/common/Loading';
import { Button } from '../../components/common/Button';
import { PanchayatHeader } from '../../components/panchayat/PanchayatHeader';
import { PublicFooter } from '../../components/layout/PublicFooter';
import { CatalogFilterBar } from '../../components/services/CatalogFilterBar';
import { CatalogCard } from '../../components/services/CatalogCard';
import { CatalogDetailModal } from '../../components/services/CatalogDetailModal';
import { PortalContextBanner } from '../../components/services/PortalContextBanner';
import { useOptionalPanchayatContext } from '../../hooks/useOptionalPanchayatContext';
import { clearSavedLocationStorage } from '../../hooks/useLocationSelection';
import {
  getGovernmentSchemes,
  filterSchemes,
  SCHEME_CATEGORIES,
} from '../../services/citizenServicesService';

export function GovernmentSchemesPage() {
  const navigate = useNavigate();
  const ctx = useOptionalPanchayatContext();

  const [schemesState, setSchemesState] = useState({
    loading: true,
    items: [],
    notice: null,
    error: null,
  });
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [searchTerm, setSearchTerm] = useState('');
  const [activeScheme, setActiveScheme] = useState(null);

  const loadSchemes = useCallback(async (panchayatId = null, { silent = false } = {}) => {
    if (!silent) {
      setSchemesState((prev) => ({ ...prev, loading: true, error: null }));
    }
    try {
      const res = await getGovernmentSchemes(panchayatId);
      setSchemesState({
        loading: false,
        items: res.items,
        notice: res.notice,
        error: null,
      });
    } catch {
      if (!silent) {
        setSchemesState({
          loading: false,
          items: [],
          notice: null,
          error: 'Unable to load government schemes right now. Please try again.',
        });
      }
    }
  }, []);

  useEffect(() => {
    if (ctx.hasRouteContext && ctx.loading) return;
    loadSchemes(ctx.panchayat?.panchayatId || null, { silent: false });
  }, [ctx.hasRouteContext, ctx.loading, ctx.panchayat?.panchayatId, loadSchemes]);

  useRealtimeSync(
    () => [
      query(ref(database, 'governmentSchemes'), orderByChild('visibility'), equalTo('public')),
    ],
    () => loadSchemes(ctx.panchayat?.panchayatId || null, { silent: true }),
    [ctx.panchayat?.panchayatId],
    { enabled: !(ctx.hasRouteContext && ctx.loading) }
  );

  const filteredItems = useMemo(
    () =>
      filterSchemes(schemesState.items, {
        category: selectedCategory,
        searchTerm,
      }),
    [schemesState.items, selectedCategory, searchTerm]
  );

  const handleChangeLocation = () => {
    clearSavedLocationStorage();
    navigate('/public');
  };

  const mainBody = (
    <>
      {ctx.hasRouteContext && (
        <PortalContextBanner
          district={ctx.district}
          mandal={ctx.mandal}
          panchayat={ctx.panchayat}
          portalBackUrl={ctx.portalBaseUrl}
        />
      )}

      <PageHeader
        eyebrow="Welfare & Development"
        title="Government Schemes"
        description="Explore verified Central and Andhra Pradesh Government welfare schemes across Agriculture, Housing, Education, Women & Child Welfare, and Social Security."
      />

      <section className="py-5 sm:py-7">
        <div className="mx-auto max-w-7xl space-y-6 px-4 sm:px-6 lg:px-8">
          {schemesState.notice && (
            <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-950 sm:text-sm">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#D97706]" aria-hidden="true" />
              <span>{schemesState.notice}</span>
            </div>
          )}

          <CatalogFilterBar
            categories={SCHEME_CATEGORIES}
            selectedCategory={selectedCategory}
            onSelectCategory={setSelectedCategory}
            searchTerm={searchTerm}
            onSearchChange={setSearchTerm}
            searchPlaceholder="Search PM-KISAN, Annadata Sukhibhava, Thalliki Vandanam, NTR Bharosa, PMAY-G..."
            totalCount={schemesState.items.length}
            filteredCount={filteredItems.length}
          />

          {schemesState.loading ? (
            <Loading label="Loading government schemes..." />
          ) : schemesState.error ? (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-8 text-center">
              <AlertCircle className="mx-auto h-8 w-8 text-red-600" aria-hidden="true" />
              <p className="mt-3 text-sm font-semibold text-red-900">
                {schemesState.error}
              </p>
              <div className="mt-4">
                <Button
                  variant="secondary"
                  size="sm"
                  leftIcon={RefreshCw}
                  onClick={() => loadSchemes(ctx.panchayat?.panchayatId || null)}
                >
                  Retry
                </Button>
              </div>
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-white p-10 text-center">
              <p className="text-base font-bold text-[#1E293B]">
                No matching schemes found
              </p>
              <p className="mt-1 text-sm text-[#64748B]">
                Try clearing your search or choosing another scheme category.
              </p>
              <div className="mt-4">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setSelectedCategory('All');
                    setSearchTerm('');
                  }}
                >
                  Reset Filters
                </Button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {filteredItems.map((sch) => (
                <CatalogCard
                  key={sch.schemeId}
                  title={sch.schemeName}
                  badge={sch.category}
                  subBadge={sch.governmentLevel}
                  description={sch.description}
                  department={sch.department}
                  officialUrl={sch.officialUrl}
                  icon={Award}
                  onViewDetails={() => setActiveScheme(sch)}
                />
              ))}
            </div>
          )}
        </div>
      </section>

      <CatalogDetailModal
        item={activeScheme}
        type="scheme"
        onClose={() => setActiveScheme(null)}
      />
    </>
  );

  if (!ctx.hasRouteContext || ctx.insidePortalLayout) {
    return mainBody;
  }

  if (ctx.error) {
    return (
      <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
        <PanchayatHeader onChangeLocation={handleChangeLocation} />
        <main className="flex flex-1 items-center justify-center px-4 py-16">
          <div className="max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-8 text-center shadow-sm">
            <AlertCircle className="mx-auto h-10 w-10 text-[#F59E0B]" aria-hidden="true" />
            <h1 className="mt-4 text-xl font-bold text-[#1E293B]">
              Invalid Panchayat Context
            </h1>
            <p className="mt-2 text-sm text-[#64748B]">{ctx.error}</p>
            <div className="mt-6">
              <Button variant="primary" size="sm" leftIcon={Compass} onClick={handleChangeLocation}>
                Change Location
              </Button>
            </div>
          </div>
        </main>
        <PublicFooter />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
      <PanchayatHeader
        district={ctx.district}
        mandal={ctx.mandal}
        panchayat={ctx.panchayat}
        portalBaseUrl={ctx.portalBaseUrl}
        onChangeLocation={handleChangeLocation}
      />
      <main className="flex-1">{mainBody}</main>
      <PublicFooter />
    </div>
  );
}

export default GovernmentSchemesPage;
