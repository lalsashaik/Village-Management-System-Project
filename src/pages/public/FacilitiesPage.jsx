import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { equalTo, orderByChild, query, ref } from 'firebase/database';
import { database } from '../../config/firebase';
import { useRealtimeSync } from '../../hooks/useRealtimeSync';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Building2,
  Bus,
  CheckCircle2,
  Compass,
  Droplets,
  ExternalLink,
  GraduationCap,
  HeartHandshake,
  Hospital,
  Landmark,
  MapPin,
  Navigation,
  Phone,
  Plane,
  RefreshCw,
  Search,
  Sprout,
  TrainFront,
  Trees,
  X,
} from 'lucide-react';
import { useOutletContext, useParams, useSearchParams } from 'react-router-dom';
import { Button } from '../../components/common/Button';
import { FacilityPhotoCarousel } from '../../components/common/FacilityPhotoCarousel';
import { Loading } from '../../components/common/Loading';
import { SectionHeaderBar } from '../../components/common/SectionHeaderBar';
import { SchoolsEducationPage } from './SchoolsEducationPage';
import { useAutoTranslate } from '../../hooks/useAutoTranslate';
import { fetchPublicFacilitiesDirectory } from '../../services/portalApiService';
import { FESTIVAL_THEMES } from '../../config/festivalThemes';

const FACILITY_CATEGORY_CARDS = [
  {
    key: 'education',
    title: 'Schools & Education',
    description: 'High schools, primary schools, anganwadis, reading rooms & nearby colleges.',
    icon: GraduationCap,
    accentBg: 'bg-emerald-50 text-[#166534] border-emerald-200',
  },
  {
    key: 'health',
    title: 'Health & Sanitation',
    description: 'Village Health Clinic / Sub-Center, sanitation network, SWPC & nearest PHC.',
    icon: Hospital,
    accentBg: 'bg-rose-50 text-rose-700 border-rose-200',
  },
  {
    key: 'water_resources',
    title: 'Water Resources',
    description: 'Village tanks (cheruvulu), ponds, lakes, rivers, OHSR drinking water tanks, CPWS/PWS & irrigation canals.',
    icon: Droplets,
    accentBg: 'bg-sky-50 text-sky-700 border-sky-200',
  },
  {
    key: 'banking',
    title: 'Banks & ATMs',
    description: 'Bank branches inside village, 24x7 ATMs, IFSC/MICR details & nearby banks.',
    icon: Landmark,
    accentBg: 'bg-teal-50 text-teal-800 border-teal-200',
  },
  {
    key: 'transportation',
    title: 'Transportation & Connectivity',
    description: 'Village bus stops plus nearest Bus Stands, Railway Stations & Domestic Airport.',
    icon: Bus,
    accentBg: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  },
  {
    key: 'agriculture',
    title: 'Agriculture',
    description: 'Rythu Bharosa Kendra (RBK), e-Crop desks, soil testing & nearest market yard.',
    icon: Sprout,
    accentBg: 'bg-lime-50 text-lime-800 border-lime-200',
  },
  {
    key: 'horticulture',
    title: 'Horticulture',
    description: 'Horticulture clusters, coconut & oil palm nurseries & micro-irrigation support.',
    icon: Trees,
    accentBg: 'bg-green-50 text-green-800 border-green-200',
  },
  {
    key: 'animal_husbandry',
    title: 'Animal Husbandry',
    description: 'Village Animal Husbandry Assistant (AHA), dairy units & area veterinary clinic.',
    icon: HeartHandshake,
    accentBg: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  {
    key: 'infrastructure',
    title: 'Infrastructure',
    description: 'Grama Sachivalayam building, CC & BT roads, LED street lighting & community halls.',
    icon: Building2,
    accentBg: 'bg-slate-100 text-slate-700 border-slate-300',
  },
  {
    key: 'other_facilities',
    title: 'Other Basic & Important Facilities',
    description: 'India Post Branch Office, Fair Price (Ration) Shop, broadband internet & civic utilities.',
    icon: Compass,
    accentBg: 'bg-cyan-50 text-cyan-800 border-cyan-200',
    fullWidth: true,
  },
];

function getTransportModeIcon(facilityType = '') {
  const txt = String(facilityType).toLowerCase();
  if (/airport|flight|air/.test(txt)) return Plane;
  if (/railway|train|rail/.test(txt)) return TrainFront;
  return Bus;
}

function getTransportGroupKey(facilityType = '') {
  const txt = String(facilityType).toLowerCase();
  if (/airport|air/.test(txt)) return 'airport';
  if (/railway|train|rail/.test(txt)) return 'railway';
  return 'bus';
}

function buildKeySpecs(item, isTransport) {
  const specs = [];
  if (item.ifscCode) specs.push({ label: 'IFSC Code', value: item.ifscCode, mono: true });
  if (item.micrCode) specs.push({ label: 'MICR Code', value: item.micrCode, mono: true });
  if (item.stationCode) {
    specs.push({
      label: isTransport ? 'Station / Airport Code' : 'Branch / Asset Code',
      value: item.stationCode,
      mono: true,
    });
  }
  if (item.schoolCode && !item.ifscCode) {
    specs.push({ label: 'Code / PIN', value: item.schoolCode, mono: true });
  }
  if (item.distanceKm) specs.push({ label: 'Distance', value: item.distanceKm });
  if (item.timings) specs.push({ label: 'Timings', value: item.timings });
  if (item.capacity) specs.push({ label: 'Coverage / Capacity', value: item.capacity });
  if (item.routeInfo) specs.push({ label: 'Routes', value: item.routeInfo });
  if (item.headName && !/^update/i.test(item.headName)) {
    specs.push({ label: 'In-Charge', value: item.headName });
  }
  if (item.officePhone) specs.push({ label: 'Contact', value: item.officePhone });
  return specs;
}

function FacilityCard({ item, categoryMeta, panchayatName, isTransport, onOpenDetails, t }) {
  const isWithin = item.isWithinVillage !== false;
  const photos = Array.isArray(item.photos) ? item.photos : [];
  const ModeIcon = isTransport ? getTransportModeIcon(item.facilityType) : categoryMeta?.icon;
  const cardSpecs = buildKeySpecs(item, isTransport).slice(0, 4);

  return (
    <article className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:border-[#166534]/45 hover:shadow-md">
      <div>
        {/* Slim Accent Strip */}
        <div className={`h-1.5 w-full ${isWithin ? 'bg-[#166534]' : 'bg-amber-500'}`} />

        {/* Only render photo carousel if real staff-uploaded ground photos exist */}
        {photos.length > 0 && (
          <FacilityPhotoCarousel
            photos={photos}
            title={item.title}
            heightClass="h-44"
            onOpenModal={() => onOpenDetails(item)}
          />
        )}

        <div className="space-y-3.5 p-5">
          {/* Top Type + Availability Pill */}
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-[#475569]">
              {ModeIcon && <ModeIcon className="h-3.5 w-3.5 text-[#166534]" aria-hidden="true" />}
              <span className="truncate">{t(item.facilityType || categoryMeta?.title)}</span>
            </span>

            {isWithin ? (
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-[#14532D]">
                <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                <span>{t('In Village')}</span>
              </span>
            ) : (
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[10px] font-bold text-amber-900">
                <Navigation className="h-3 w-3" aria-hidden="true" />
                <span>
                  {t('Nearest')}
                  {item.distanceKm ? ` • ${item.distanceKm}` : ''}
                </span>
              </span>
            )}
          </div>

          {/* Title & Authority */}
          <div>
            <h3 className="text-base font-extrabold leading-snug text-[#1E293B] group-hover:text-[#166534]">
              {t(item.title)}
            </h3>
            {item.managementType && (
              <p className="mt-0.5 text-xs font-semibold text-[#166534]">
                {t(item.managementType)}
                {item.establishedYear ? ` • ${t('Est.')} ${item.establishedYear}` : ''}
              </p>
            )}
          </div>

          {/* Clean Structured Specs Grid */}
          {cardSpecs.length > 0 && (
            <dl className="grid grid-cols-1 gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 sm:grid-cols-2">
              {cardSpecs.map((sp) => (
                <div key={sp.label} className="min-w-0">
                  <dt className="text-[10px] font-bold uppercase tracking-wide text-[#64748B]">
                    {t(sp.label)}
                  </dt>
                  <dd
                    className={`mt-0.5 truncate text-xs font-bold text-[#1E293B] ${
                      sp.mono ? 'font-mono text-[#14532D]' : ''
                    }`}
                    title={sp.value}
                  >
                    {t(sp.value)}
                  </dd>
                </div>
              ))}
            </dl>
          )}

          {/* Concise Description */}
          {item.description && (
            <p className="line-clamp-2 text-xs leading-relaxed text-[#475569]">
              {t(item.description)}
            </p>
          )}

          {/* Address */}
          {item.officeAddress && (
            <p className="flex items-start gap-1.5 text-xs text-[#64748B]">
              <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#F59E0B]" aria-hidden="true" />
              <span className="line-clamp-2">{t(item.officeAddress)}</span>
            </p>
          )}
        </div>
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between gap-2 border-t border-[#E2E8F0] bg-[#F8FAFC]/80 px-5 py-3">
        {item.officePhone ? (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#334155]">
            <Phone className="h-3.5 w-3.5 text-[#166534]" aria-hidden="true" />
            <span>{item.officePhone}</span>
          </span>
        ) : (
          <span className="text-[11px] font-semibold text-[#64748B]">
            {isWithin ? panchayatName : t('Nearby Connectivity')}
          </span>
        )}

        <button
          type="button"
          onClick={() => onOpenDetails(item)}
          className="text-xs font-bold text-[#166534] hover:underline cursor-pointer"
        >
          {t('Full Details')} &rarr;
        </button>
      </div>
    </article>
  );
}

function FacilityDetailModal({ item, categoryMeta, panchayatName, isTransport, onClose, t }) {
  if (!item) return null;
  const photos = Array.isArray(item.photos) ? item.photos : [];
  const isWithin = item.isWithinVillage !== false;
  const specs = buildKeySpecs(item, isTransport);

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/65 p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-[#E2E8F0] bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-[#E2E8F0] bg-gradient-to-r from-[#14532D] to-[#166534] px-6 py-4 text-white">
          <div className="min-w-0">
            <span className="inline-block rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#FCD34D]">
              {t(item.facilityType || categoryMeta?.title || 'Facility')}
            </span>
            <h3 className="mt-1 truncate text-lg font-extrabold">{t(item.title)}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close facility details"
            className="rounded-lg bg-white/10 p-1.5 text-emerald-50 hover:bg-white/20 cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto">
          {photos.length > 0 && (
            <FacilityPhotoCarousel photos={photos} title={item.title} heightClass="h-64 sm:h-72" />
          )}

          <div className="space-y-4 p-6">
            <div
              className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-4 py-2.5 text-xs font-semibold ${
                isWithin
                  ? 'border-emerald-200 bg-emerald-50 text-[#14532D]'
                  : 'border-amber-200 bg-amber-50 text-amber-950'
              }`}
            >
              <span>
                {isWithin
                  ? t(`Located inside ${panchayatName || 'this Village'}`)
                  : t(
                      `Outside ${panchayatName || 'this Village'} — Nearest Connecting Facility${
                        item.distanceKm ? ` (${item.distanceKm})` : ''
                      }`
                    )}
              </span>
              {item.managementType && (
                <span className="font-bold">{t(item.managementType)}</span>
              )}
            </div>

            {item.description && (
              <p className="text-sm leading-relaxed text-[#334155]">{t(item.description)}</p>
            )}

            {(specs.length > 0 || item.officeAddress) && (
              <dl className="grid grid-cols-1 gap-3 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 sm:grid-cols-2 text-xs">
                {specs.map((sp) => (
                  <div key={sp.label}>
                    <dt className="font-bold uppercase text-[#64748B]">{t(sp.label)}</dt>
                    <dd
                      className={`mt-0.5 font-bold text-[#1E293B] ${
                        sp.mono ? 'font-mono text-[#14532D]' : ''
                      }`}
                    >
                      {t(sp.value)}
                    </dd>
                  </div>
                ))}
                {item.officeAddress && (
                  <div className="sm:col-span-2">
                    <dt className="font-bold uppercase text-[#64748B]">{t('Address / Location')}</dt>
                    <dd className="mt-0.5 font-semibold text-[#1E293B]">{t(item.officeAddress)}</dd>
                  </div>
                )}
              </dl>
            )}

            {Array.isArray(item.amenities) && item.amenities.length > 0 && (
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
                  {t('Services & Amenities')}
                </h4>
                <div className="mt-2 flex flex-wrap gap-2">
                  {item.amenities.map((am) => (
                    <span
                      key={am}
                      className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-1 text-xs font-semibold text-[#14532D]"
                    >
                      {t(am)}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] bg-[#F8FAFC] px-6 py-3.5">
          {item.officialUrl ? (
            <a
              href={item.officialUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#166534] hover:underline"
            >
              <span>{t('Visit Official Website')}</span>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          ) : (
            <span className="text-[11px] font-semibold text-[#64748B]">
              {t('Mana Ooru • Public Village Facilities Directory')}
            </span>
          )}
          <Button variant="primary" size="sm" onClick={onClose}>
            {t('Close')}
          </Button>
        </div>
      </div>
    </div>,
    document.body
  );
}

export function FacilitiesPage() {
  const outlet = useOutletContext() || {};
  const params = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const { t } = useAutoTranslate();

  const districtId = params.districtId || outlet?.district?.districtId || '';
  const mandalId = params.mandalId || outlet?.mandal?.mandalId || '';
  const panchayatId = params.panchayatId || outlet?.panchayat?.panchayatId || '';
  const theme = outlet?.theme || FESTIVAL_THEMES.classic;
  const panchayatDisplayName = t(
    outlet?.panchayat?.panchayatName || panchayatId || 'Village',
    outlet?.panchayat?.panchayatNameTe
  );

  const initialCat = searchParams.get('category');
  const [selectedCategory, setSelectedCategory] = useState(
    FACILITY_CATEGORY_CARDS.some((c) => c.key === initialCat) ? initialCat : null
  );
  const [transportFilter, setTransportFilter] = useState('all'); // 'all' | 'within' | 'bus' | 'railway' | 'airport'
  const [scopeFilter, setScopeFilter] = useState('all'); // 'all' | 'within' | 'nearest'
  const [byCategory, setByCategory] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [detailItem, setDetailItem] = useState(null);

  useEffect(() => {
    const paramCat = searchParams.get('category');
    setSelectedCategory(
      FACILITY_CATEGORY_CARDS.some((c) => c.key === paramCat) ? paramCat : null
    );
    setTransportFilter('all');
    setScopeFilter('all');
    setSearchTerm('');
  }, [searchParams]);

  const loadFacilities = useCallback(
    async ({ silent = false } = {}) => {
      if (!silent) {
        setLoading(true);
        setError('');
      }
      try {
        const res = await fetchPublicFacilitiesDirectory({
          districtId,
          mandalId,
          panchayatId,
        });
        setByCategory(res?.byCategory || {});
      } catch (err) {
        if (!silent) {
          setError(err.message || 'Unable to load village facilities.');
        }
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [districtId, mandalId, panchayatId]
  );

  useEffect(() => {
    loadFacilities({ silent: false });
  }, [loadFacilities]);

  useRealtimeSync(
    () => [
      ...FACILITY_CATEGORY_CARDS.map((c) =>
        query(ref(database, `vms/modules/${c.key}`), orderByChild('visibility'), equalTo('public'))
      ),
      panchayatId
        ? query(
            ref(database, `vms/panchayatFacilities/${panchayatId}`),
            orderByChild('visibility'),
            equalTo('public')
          )
        : null,
    ],
    () => loadFacilities({ silent: true }),
    [districtId, mandalId, panchayatId]
  );

  const selectCategory = (key) => {
    setSelectedCategory(key);
    setTransportFilter('all');
    setScopeFilter('all');
    setSearchTerm('');
    const next = new URLSearchParams(searchParams);
    if (!key) next.delete('category');
    else next.set('category', key);
    // Push history entry so Mobile/Browser Back returns to previous scroll offset cleanly
    setSearchParams(next);
  };

  const activeCategoryMeta =
    FACILITY_CATEGORY_CARDS.find((c) => c.key === selectedCategory) || null;

  const totalFacilitiesCount = useMemo(
    () =>
      FACILITY_CATEGORY_CARDS.reduce(
        (sum, c) => sum + (Array.isArray(byCategory[c.key]) ? byCategory[c.key].length : 0),
        0
      ),
    [byCategory]
  );

  const rawCategoryItems = useMemo(() => {
    if (!selectedCategory) return [];
    return Array.isArray(byCategory[selectedCategory]) ? byCategory[selectedCategory] : [];
  }, [byCategory, selectedCategory]);

  const transportSummary = useMemo(() => {
    const items = Array.isArray(byCategory.transportation) ? byCategory.transportation : [];
    const evalMode = (modeKey) => {
      const matching = items.filter((it) => getTransportGroupKey(it.facilityType) === modeKey);
      const within = matching.filter((it) => it.isWithinVillage !== false);
      const nearest = matching.filter((it) => it.isWithinVillage === false);
      const hasBusStandWithin =
        modeKey === 'bus'
          ? within.some((it) => /bus stand|bus station|depot/i.test(it.facilityType || it.title || ''))
          : within.length > 0;
      return {
        within,
        nearest,
        hasWithin: within.length > 0,
        hasBusStandWithin,
        primaryHub: within[0] || nearest[0] || null,
      };
    };
    return {
      bus: evalMode('bus'),
      railway: evalMode('railway'),
      airport: evalMode('airport'),
    };
  }, [byCategory.transportation]);

  const filteredItems = useMemo(() => {
    let list = rawCategoryItems;
    if (selectedCategory === 'transportation') {
      if (transportFilter === 'within') {
        list = list.filter((it) => it.isWithinVillage !== false);
      } else if (transportFilter !== 'all') {
        list = list.filter((it) => getTransportGroupKey(it.facilityType) === transportFilter);
      }
    } else if (scopeFilter === 'within') {
      list = list.filter((it) => it.isWithinVillage !== false);
    } else if (scopeFilter === 'nearest') {
      list = list.filter((it) => it.isWithinVillage === false);
    }

    const q = searchTerm.trim().toLowerCase();
    if (!q) return list;
    return list.filter((item) =>
      `${item.title || ''} ${item.description || ''} ${item.facilityType || ''} ${
        item.ifscCode || ''
      } ${item.stationCode || ''} ${item.schoolCode || ''} ${item.officeAddress || ''} ${
        item.routeInfo || ''
      }`
        .toLowerCase()
        .includes(q)
    );
  }, [rawCategoryItems, selectedCategory, transportFilter, scopeFilter, searchTerm]);

  const insideItems = useMemo(
    () => filteredItems.filter((it) => it.isWithinVillage !== false),
    [filteredItems]
  );
  const nearestItems = useMemo(
    () => filteredItems.filter((it) => it.isWithinVillage === false),
    [filteredItems]
  );

  const rawInsideCount = rawCategoryItems.filter((it) => it.isWithinVillage !== false).length;
  const rawNearestCount = rawCategoryItems.filter((it) => it.isWithinVillage === false).length;

  if (selectedCategory === 'education') {
    return (
      <SchoolsEducationPage
        onBack={() => selectCategory(null)}
        backLabel="Back to Facilities"
      />
    );
  }

  return (
    <div className="mx-auto max-w-[1440px] space-y-6 px-3 py-6 sm:px-5 lg:px-6 lg:py-8">
      {/* Top Hero Banner (Overview Only — Theme-Synchronized Geometric Glow) */}
      {!selectedCategory && (
        <section
          className={`relative overflow-hidden rounded-3xl border border-white/25 p-5 text-white shadow-lg transition-colors duration-500 sm:p-8 ${
            theme?.navBgClass || 'bg-gradient-to-br from-[#14532D] via-[#166534] to-[#15803D]'
          }`}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-12 -top-12 h-56 w-56 rounded-full border border-dashed border-white/20 opacity-60 vms-fest-spin"
          />
          <div className="relative z-10 flex flex-col justify-between gap-4 lg:flex-row lg:items-center lg:gap-5">
            <div className="max-w-2xl space-y-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FCD34D]/40 bg-white/10 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#FCD34D] sm:text-[11px]">
                <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t('Village Civic & Public Amenities')}</span>
              </span>
              <h1 className="text-xl font-extrabold tracking-tight sm:text-3xl">
                {panchayatDisplayName} — {t('Facilities Directory')}
              </h1>
              <p className="text-xs leading-relaxed text-white/90 sm:text-sm">
                {t(
                  'Clear, category-wise directory distinguishing amenities inside the village from nearest connecting hubs (Banks & ATMs, Post Office, Schools, Bus Stands, Railway Stations, Airport, Health & Agriculture).'
                )}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:flex sm:items-center sm:gap-3">
              <div className="rounded-2xl border border-white/20 bg-white/12 px-4 py-2.5 text-center backdrop-blur-xs sm:px-5 sm:py-3">
                <p className="text-xl font-extrabold text-[#FCD34D] sm:text-2xl">
                  {FACILITY_CATEGORY_CARDS.length}
                </p>
                <p className="text-[10px] font-semibold uppercase tracking-wide text-white/90 sm:text-[11px]">
                  {t('Categories')}
                </p>
              </div>
              <div className="rounded-2xl border border-white/20 bg-white/12 px-4 py-2.5 text-center backdrop-blur-xs sm:px-5 sm:py-3">
                <p className="text-xl font-extrabold text-white sm:text-2xl">{totalFacilitiesCount}</p>
                <p className="text-[10px] font-semibold uppercase tracking-wide text-white/90 sm:text-[11px]">
                  {t('Facilities Listed')}
                </p>
              </div>
            </div>
          </div>
        </section>
      )}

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
        /* ==================== CATEGORY DIRECTORY CARDS ==================== */
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
          {FACILITY_CATEGORY_CARDS.map((card) => {
            const Icon = card.icon;
            const catList = Array.isArray(byCategory[card.key]) ? byCategory[card.key] : [];
            const inCount = catList.filter((x) => x.isWithinVillage !== false).length;
            const nearCount = catList.filter((x) => x.isWithinVillage === false).length;

            return (
              <button
                key={card.key}
                type="button"
                onClick={() => selectCategory(card.key)}
                className={`vms-card-pro group flex flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-white/95 p-3.5 text-left shadow-2xs backdrop-blur-xs hover:border-[#166534]/50 sm:p-5 cursor-pointer ${
                  card.fullWidth ? 'sm:col-span-2 lg:col-span-3' : ''
                }`}
              >
                <div className={card.fullWidth ? 'flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between' : 'flex items-center gap-3.5 sm:block'}>
                  <div className={card.fullWidth ? 'flex items-center gap-3.5 sm:items-start sm:gap-4' : 'flex min-w-0 flex-1 items-center gap-3.5 sm:block'}>
                    <div
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border transition-transform group-hover:scale-105 sm:h-12 sm:w-12 ${card.accentBg}`}
                    >
                      <Icon className="h-5 w-5 sm:h-6 sm:w-6" aria-hidden="true" />
                    </div>

                    <div className={card.fullWidth ? 'min-w-0 flex-1' : 'min-w-0 flex-1 sm:mt-4'}>
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="text-sm font-extrabold text-[#1E293B] group-hover:text-[#166534] sm:text-lg">
                          {t(card.title)}
                        </h2>
                        {!card.fullWidth && (
                          <span className="shrink-0 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-extrabold text-[#166534]">
                            {catList.length}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-[#64748B] sm:mt-1 sm:line-clamp-none sm:text-xs">
                        {t(card.description)}
                      </p>
                    </div>
                  </div>

                  {!card.fullWidth && (
                    <ArrowRight className="h-4 w-4 shrink-0 text-[#166534] sm:hidden" aria-hidden="true" />
                  )}

                  {card.fullWidth && (
                    <div className="hidden shrink-0 items-center gap-3 sm:flex">
                      <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-extrabold text-[#166534]">
                        {catList.length} {t(catList.length === 1 ? 'Facility' : 'Facilities')}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-[#166534]">
                        <span>{t('Explore')}</span>
                        <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                      </span>
                    </div>
                  )}
                </div>

                {!card.fullWidth && (
                  <div className="mt-5 hidden items-center justify-between border-t border-[#E2E8F0] pt-3 text-xs sm:flex">
                    <span className="font-semibold text-[#64748B]">
                      {inCount > 0 ? `${inCount} ${t('In Village')}` : ''}
                      {inCount > 0 && nearCount > 0 ? ' • ' : ''}
                      {nearCount > 0 ? `${nearCount} ${t('Nearest')}` : ''}
                      {inCount === 0 && nearCount === 0 ? t('No records yet') : ''}
                    </span>
                    <span className="inline-flex items-center gap-1 font-bold text-[#166534]">
                      <span>{t('View')}</span>
                      <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                    </span>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      ) : (
        /* ==================== CATEGORY DETAIL VIEW ==================== */
        <section className="space-y-5">
          <SectionHeaderBar
            onBack={() => selectCategory(null)}
            icon={activeCategoryMeta?.icon}
            title={t(activeCategoryMeta?.title || 'Facilities')}
            subtitle={panchayatDisplayName}
            badges={[
              ...(rawInsideCount > 0
                ? [{ label: `${rawInsideCount} ${t('In Village')}`, tone: 'emerald' }]
                : []),
              ...(rawNearestCount > 0
                ? [{ label: `${rawNearestCount} ${t('Nearest Nearby')}`, tone: 'amber' }]
                : []),
            ]}
            searchTerm={searchTerm}
            onSearchChange={setSearchTerm}
            searchPlaceholder="Search name, code, or address..."
            filterOptions={
              selectedCategory === 'transportation'
                ? [
                    { value: 'all', label: 'All Hubs' },
                    ...(rawInsideCount > 0
                      ? [{ value: 'within', label: `Inside ${panchayatDisplayName}` }]
                      : []),
                    { value: 'bus', label: 'Bus Stops & Stands' },
                    { value: 'railway', label: 'Nearest Railway Stations' },
                    { value: 'airport', label: 'Nearest Airport' },
                  ]
                : rawInsideCount > 0 && rawNearestCount > 0
                  ? [
                      { value: 'all', label: `All (${rawCategoryItems.length})` },
                      { value: 'within', label: `Inside ${panchayatDisplayName} (${rawInsideCount})` },
                      { value: 'nearest', label: `Nearest Nearby (${rawNearestCount})` },
                    ]
                  : null
            }
            selectedFilter={selectedCategory === 'transportation' ? transportFilter : scopeFilter}
            onFilterChange={(val) =>
              selectedCategory === 'transportation'
                ? setTransportFilter(val)
                : setScopeFilter(val)
            }
            filterLabel="Filter"
            translate={t}
          />

          {/* Dedicated Transportation Hub Status Summary */}
          {selectedCategory === 'transportation' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                {/* Bus Status */}
                <div
                  className={`rounded-2xl border p-4 shadow-2xs ${
                    transportSummary.bus.hasBusStandWithin
                      ? 'border-emerald-200 bg-emerald-50/70'
                      : 'border-amber-200 bg-amber-50/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#1E293B]">
                      <Bus className="h-4 w-4 text-[#166534]" aria-hidden="true" />
                      <span>{t('Bus Stop & Stand')}</span>
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        transportSummary.bus.hasBusStandWithin
                          ? 'bg-emerald-600 text-white'
                          : 'bg-amber-200 text-amber-950'
                      }`}
                    >
                      {transportSummary.bus.hasBusStandWithin
                        ? t('Stand In Village')
                        : transportSummary.bus.hasWithin
                          ? t('Stop In Village • Stand Nearest')
                          : t(`Not in ${panchayatDisplayName} • Nearest`)}
                    </span>
                  </div>
                  <p className="mt-2 text-xs font-semibold text-[#334155]">
                    {transportSummary.bus.hasBusStandWithin
                      ? transportSummary.bus.within[0]?.title
                      : transportSummary.bus.hasWithin
                        ? `${transportSummary.bus.within[0]?.title}. ${t('Nearest Bus Station')}: ${
                            transportSummary.bus.nearest[0]?.title || 'Gopalapuram APSRTC (5 km)'
                          }`
                        : `${t('Nearest')}: ${
                            transportSummary.bus.nearest[0]?.title || 'Gopalapuram APSRTC'
                          } (${transportSummary.bus.nearest[0]?.distanceKm || '5 km'})`}
                  </p>
                </div>

                {/* Railway Status */}
                <div
                  className={`rounded-2xl border p-4 shadow-2xs ${
                    transportSummary.railway.hasWithin
                      ? 'border-emerald-200 bg-emerald-50/70'
                      : 'border-amber-200 bg-amber-50/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#1E293B]">
                      <TrainFront className="h-4 w-4 text-[#166534]" aria-hidden="true" />
                      <span>{t('Railway Station')}</span>
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        transportSummary.railway.hasWithin
                          ? 'bg-emerald-600 text-white'
                          : 'bg-amber-200 text-amber-950'
                      }`}
                    >
                      {transportSummary.railway.hasWithin
                        ? t('In Village')
                        : t(`Not in ${panchayatDisplayName} • Nearest`)}
                    </span>
                  </div>
                  <p className="mt-2 text-xs font-semibold text-[#334155]">
                    {transportSummary.railway.hasWithin
                      ? transportSummary.railway.within[0]?.title
                      : `${t('Nearest')}: ${
                          transportSummary.railway.nearest[0]?.title || 'Pasivedala (PSDA)'
                        } (${transportSummary.railway.nearest[0]?.distanceKm || 'nearby'})`}
                  </p>
                </div>

                {/* Airport Status */}
                <div
                  className={`rounded-2xl border p-4 shadow-2xs ${
                    transportSummary.airport.hasWithin
                      ? 'border-emerald-200 bg-emerald-50/70'
                      : 'border-amber-200 bg-amber-50/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#1E293B]">
                      <Plane className="h-4 w-4 text-[#166534]" aria-hidden="true" />
                      <span>{t('Airport')}</span>
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        transportSummary.airport.hasWithin
                          ? 'bg-emerald-600 text-white'
                          : 'bg-amber-200 text-amber-950'
                      }`}
                    >
                      {transportSummary.airport.hasWithin
                        ? t('In Village')
                        : t(`Not in ${panchayatDisplayName} • Nearest`)}
                    </span>
                  </div>
                  <p className="mt-2 text-xs font-semibold text-[#334155]">
                    {transportSummary.airport.hasWithin
                      ? transportSummary.airport.within[0]?.title
                      : `${t('Nearest')}: ${
                          transportSummary.airport.nearest[0]?.title || 'Rajahmundry Airport (RJA)'
                        } (${transportSummary.airport.nearest[0]?.distanceKm || 'nearby'})`}
                  </p>
                </div>
              </div>
            </div>
          )}

          {filteredItems.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-white p-10 text-center">
              <h3 className="text-base font-bold text-[#1E293B]">
                {t('No Matching Facilities Found')}
              </h3>
              <p className="mx-auto mt-1.5 max-w-md text-xs text-[#64748B]">
                {t('Try clearing your search filter or switching tabs to view all available entries.')}
              </p>
            </div>
          ) : (
            <div className="space-y-7">
              {/* SECTION 1: AVAILABLE INSIDE VILLAGE */}
              {insideItems.length > 0 && (
                <div className="space-y-3.5">
                  <div className="flex items-center gap-2 border-b border-emerald-900/10 pb-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#166534]" />
                    <h3 className="text-sm font-extrabold uppercase tracking-wider text-[#14532D]">
                      {t('Available Inside')} {panchayatDisplayName} ({insideItems.length})
                    </h3>
                  </div>
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {insideItems.map((item) => (
                      <FacilityCard
                        key={item.recordId}
                        item={item}
                        categoryMeta={activeCategoryMeta}
                        panchayatName={panchayatDisplayName}
                        isTransport={selectedCategory === 'transportation'}
                        onOpenDetails={setDetailItem}
                        t={t}
                      />
                    ))}
                  </div>
                </div>
              )}

              {/* SECTION 2: NEAREST FACILITIES OUTSIDE VILLAGE */}
              {nearestItems.length > 0 && (
                <div className="space-y-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-900/10 pb-2">
                    <div className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
                      <h3 className="text-sm font-extrabold uppercase tracking-wider text-amber-900">
                        {t('Nearest Hubs & Facilities Outside')} {panchayatDisplayName} ({nearestItems.length})
                      </h3>
                    </div>
                    <span className="text-[11px] font-medium text-[#64748B]">
                      {t('Not inside village limits — closest connecting facilities nearby')}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {nearestItems.map((item) => (
                      <FacilityCard
                        key={item.recordId}
                        item={item}
                        categoryMeta={activeCategoryMeta}
                        panchayatName={panchayatDisplayName}
                        isTransport={selectedCategory === 'transportation'}
                        onOpenDetails={setDetailItem}
                        t={t}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      <FacilityDetailModal
        item={detailItem}
        categoryMeta={activeCategoryMeta}
        panchayatName={panchayatDisplayName}
        isTransport={selectedCategory === 'transportation'}
        onClose={() => setDetailItem(null)}
        t={t}
      />
    </div>
  );
}

export default FacilitiesPage;
