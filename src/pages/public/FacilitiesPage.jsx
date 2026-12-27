import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Building2,
  Clock,
  Droplets,
  ExternalLink,
  GraduationCap,
  HeartHandshake,
  Hospital,
  Landmark,
  MapPin,
  Phone,
  RefreshCw,
  Search,
  Sprout,
  Trees,
} from 'lucide-react';
import { useOutletContext, useParams, useSearchParams } from 'react-router-dom';
import { Button } from '../../components/common/Button';
import { FacilityPhotoCarousel } from '../../components/common/FacilityPhotoCarousel';
import { Loading } from '../../components/common/Loading';
import { SchoolsEducationPage } from './SchoolsEducationPage';
import { useAutoTranslate } from '../../hooks/useAutoTranslate';
import { fetchPublicFacilitiesDirectory } from '../../services/portalApiService';

const FACILITY_CATEGORY_CARDS = [
  {
    key: 'education',
    title: 'Schools & Education',
    description:
      'Schools (with photos & carousel), public libraries, anganwadi centers, colleges, and learning facilities.',
    icon: GraduationCap,
  },
  {
    key: 'water_resources',
    title: 'Water Resources',
    description:
      'Drinking water supply schemes, overhead storage tanks, ponds, canals, and borewells in the village.',
    icon: Droplets,
  },
  {
    key: 'agriculture',
    title: 'Agriculture',
    description:
      'Rythu Bharosa Kendras (RBK), crop advisories, soil testing centers, and seed & fertilizer depots.',
    icon: Sprout,
  },
  {
    key: 'horticulture',
    title: 'Horticulture',
    description:
      'Plant nurseries, orchard support, micro-irrigation centers, and horticulture plantation resources.',
    icon: Trees,
  },
  {
    key: 'animal_husbandry',
    title: 'Animal Husbandry',
    description:
      'Veterinary hospitals, livestock clinics, dairy support centers, and animal vaccination desks.',
    icon: HeartHandshake,
  },
  {
    key: 'health',
    title: 'Health & Sanitation',
    description:
      'Primary Health Centers (PHC), Village Clinics, sub-centers, medical shops, and sanitation facilities.',
    icon: Hospital,
  },
  {
    key: 'infrastructure',
    title: 'Infrastructure',
    description:
      'Roads, street lighting, community halls, Rythu Bazars, playgrounds, bus stops & civic works.',
    icon: Building2,
  },
  {
    key: 'other_facilities',
    title: 'Other Basic & Important Facilities',
    description:
      'Post offices, fair price / ration shops, banks/ATMs, Anganwadi services & essential village amenities.',
    icon: Landmark,
  },
];

export function FacilitiesPage() {
  const outlet = useOutletContext() || {};
  const params = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const { t } = useAutoTranslate();

  const districtId = params.districtId || outlet?.district?.districtId || '';
  const mandalId = params.mandalId || outlet?.mandal?.mandalId || '';
  const panchayatId = params.panchayatId || outlet?.panchayat?.panchayatId || '';

  const initialCat = searchParams.get('category');
  const [selectedCategory, setSelectedCategory] = useState(
    FACILITY_CATEGORY_CARDS.some((c) => c.key === initialCat) ? initialCat : null
  );
  const [byCategory, setByCategory] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    const paramCat = searchParams.get('category');
    setSelectedCategory(
      FACILITY_CATEGORY_CARDS.some((c) => c.key === paramCat) ? paramCat : null
    );
    setSearchTerm('');
  }, [searchParams]);

  const loadFacilities = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetchPublicFacilitiesDirectory({
        districtId,
        mandalId,
        panchayatId,
      });
      setByCategory(res?.byCategory || {});
    } catch (err) {
      setError(err.message || 'Unable to load village facilities.');
    } finally {
      setLoading(false);
    }
  }, [districtId, mandalId, panchayatId]);

  useEffect(() => {
    loadFacilities();
  }, [loadFacilities]);

  const selectCategory = (key) => {
    setSelectedCategory(key);
    setSearchTerm('');
    const next = new URLSearchParams(searchParams);
    if (!key) next.delete('category');
    else next.set('category', key);
    setSearchParams(next, { replace: true });
  };

  const activeCategoryMeta =
    FACILITY_CATEGORY_CARDS.find((c) => c.key === selectedCategory) || null;

  const activeItems = useMemo(() => {
    if (!selectedCategory) return [];
    const list = Array.isArray(byCategory[selectedCategory]) ? byCategory[selectedCategory] : [];
    const q = searchTerm.trim().toLowerCase();
    if (!q) return list;
    return list.filter((item) =>
      `${item.title || ''} ${item.description || ''} ${item.facilityType || ''} ${
        item.officeAddress || ''
      }`
        .toLowerCase()
        .includes(q)
    );
  }, [byCategory, selectedCategory, searchTerm]);

  if (selectedCategory === 'education') {
    return (
      <SchoolsEducationPage
        onBack={() => selectCategory(null)}
        backLabel="Back to Facilities"
      />
    );
  }

  return (
    <div className="mx-auto max-w-[1440px] px-3 py-6 sm:px-5 lg:px-6 lg:py-8">
      {loading ? (
        <Loading label={t('Loading Village Facilities...')} />
      ) : error ? (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
          <Button variant="secondary" size="sm" leftIcon={RefreshCw} onClick={loadFacilities}>
            {t('Retry')}
          </Button>
        </div>
      ) : !selectedCategory ? (
        /* ==================== FACILITY CATEGORY CARDS GRID ==================== */
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {FACILITY_CATEGORY_CARDS.map((card) => {
            const Icon = card.icon;
            const count = Array.isArray(byCategory[card.key]) ? byCategory[card.key].length : 0;
            return (
              <button
                key={card.key}
                type="button"
                onClick={() => selectCategory(card.key)}
                className="group flex flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-white/95 p-5 text-left shadow-2xs transition-all duration-200 hover:-translate-y-1 hover:border-[#166534]/50 hover:shadow-lg cursor-pointer"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-[#166534] transition-colors group-hover:bg-[#166534] group-hover:text-white">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <span className="text-xs font-bold text-[#166534]">
                      {count} {t('Records')}
                    </span>
                  </div>

                  <h2 className="mt-4 text-lg font-extrabold text-[#1E293B] group-hover:text-[#166534]">
                    {t(card.title)}
                  </h2>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#64748B]">
                    {t(card.description)}
                  </p>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-[#E2E8F0] pt-3 text-xs font-bold text-[#166534]">
                  <span>{t('Explore')}</span>
                  <ArrowRight
                    className="h-4 w-4 transition-transform group-hover:translate-x-1"
                    aria-hidden="true"
                  />
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        /* ==================== SELECTED FACILITY CATEGORY DETAIL ==================== */
        <section className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-emerald-900/10 pb-3">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => selectCategory(null)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2 text-xs font-bold text-[#166534] hover:border-[#166534] cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t('Back to Facilities')}</span>
              </button>
              <h2 className="text-xl font-extrabold text-[#1E293B]">
                {t(activeCategoryMeta?.title || 'Facilities')}
              </h2>
            </div>

            <div className="relative w-full sm:w-72">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder={t('Search facilities...')}
                className="w-full rounded-xl border border-[#E2E8F0] bg-white py-2 pl-9 pr-3 text-xs text-[#1E293B] focus:border-[#166534] focus:outline-none"
              />
            </div>
          </div>

          {activeItems.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-white/95 p-10 text-center">
              <h3 className="text-base font-bold text-[#1E293B]">
                {t('No Records Published Yet')}
              </h3>
              <p className="mx-auto mt-1.5 max-w-md text-xs text-[#64748B]">
                {t(
                  `Verified ${activeCategoryMeta?.title || 'facility'} entries published by village officials through the Employee Portal will appear here.`
                )}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
              {activeItems.map((item) => (
                <article
                  key={item.recordId}
                  className="flex flex-col justify-between overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white/95 shadow-2xs transition-all hover:-translate-y-0.5 hover:border-[#166534]/40 hover:shadow-md"
                >
                  <div>
                    <FacilityPhotoCarousel
                      photos={item.photos || []}
                      title={item.title}
                      heightClass="h-48"
                    />
                    <div className="p-5 space-y-2.5">
                      <span className="inline-block rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#166534]">
                        {t(item.facilityType || activeCategoryMeta?.title)}
                      </span>
                      <h3 className="text-base font-extrabold text-[#1E293B]">
                        {t(item.title)}
                      </h3>
                      {item.managementType && (
                        <p className="text-xs font-semibold text-[#166534]">
                          {t(item.managementType)}
                          {item.establishedYear ? ` • ${t('Est.')} ${item.establishedYear}` : ''}
                        </p>
                      )}
                      {item.description && (
                        <p className="text-xs leading-relaxed text-[#475569]">
                          {t(item.description)}
                        </p>
                      )}
                      {Array.isArray(item.amenities) && item.amenities.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {item.amenities.slice(0, 4).map((am) => (
                            <span
                              key={am}
                              className="rounded-lg border border-slate-200 bg-[#F8FAFC] px-2 py-0.5 text-[10px] font-semibold text-[#475569]"
                            >
                              {t(am)}
                            </span>
                          ))}
                        </div>
                      )}
                      <div className="space-y-1 pt-1 text-xs text-[#475569]">
                        {item.headName && (
                          <p className="font-medium text-[#334155]">{t(item.headName)}</p>
                        )}
                        {item.capacity && (
                          <p className="font-medium text-[#334155]">{t(item.capacity)}</p>
                        )}
                        {item.timings && (
                          <p className="flex items-center gap-1.5">
                            <Clock className="h-3.5 w-3.5 shrink-0 text-[#166534]" />
                            <span>{item.timings}</span>
                          </p>
                        )}
                        {item.officeAddress && (
                          <p className="flex items-center gap-1.5">
                            <MapPin className="h-3.5 w-3.5 shrink-0 text-[#F59E0B]" />
                            <span>{t(item.officeAddress)}</span>
                          </p>
                        )}
                        {item.officePhone && (
                          <p className="flex items-center gap-1.5">
                            <Phone className="h-3.5 w-3.5 shrink-0 text-[#166534]" />
                            <span>{item.officePhone}</span>
                          </p>
                        )}
                        {item.officialUrl && (
                          <a
                            href={item.officialUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-bold text-[#166534] hover:underline"
                          >
                            <span>{t('Visit Official Portal')}</span>
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}

export default FacilitiesPage;
