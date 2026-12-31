import { useCallback, useEffect, useState } from 'react';
import { Link, useOutletContext, useParams, useSearchParams } from 'react-router-dom';
import { ref } from 'firebase/database';
import { database } from '../../config/firebase';
import { useRealtimeSync } from '../../hooks/useRealtimeSync';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Building2,
  MapPin,
  RefreshCw,
  Users,
} from 'lucide-react';
import { Button } from '../../components/common/Button';
import { Loading } from '../../components/common/Loading';
import { OfficialPortraitCard } from '../../components/panchayat/OfficialPortraitCard';
import { fetchPublicAdministrationDirectory } from '../../services/administrationApiService';
import { useAutoTranslate } from '../../hooks/useAutoTranslate';

const STAFF_CATEGORIES = [
  {
    key: 'panchayat',
    title: 'Panchayat Staff',
    description:
      'Data Entry Operators, Green Ambassadors, Bill Collectors, and Gram Panchayat operational workers.',
    icon: Users,
  },
  {
    key: 'sachivalayam',
    title: 'Sachivalayam Staff',
    description:
      'Gram Sachivalayam / Village Secretariat functionaries delivering citizen services.',
    icon: Building2,
  },
];

export function StaffProfilesPage() {
  const outlet = useOutletContext() || {};
  const params = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const { t } = useAutoTranslate();

  const districtId = params.districtId || outlet?.district?.districtId || '';
  const mandalId = params.mandalId || outlet?.mandal?.mandalId || '';
  const panchayatId = params.panchayatId || outlet?.panchayat?.panchayatId || '';
  const hasLocationScope = Boolean(districtId && mandalId && panchayatId);

  const initialCat = searchParams.get('category');
  const [selectedCategory, setSelectedCategory] = useState(
    STAFF_CATEGORIES.some((c) => c.key === initialCat) ? initialCat : null
  );

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const paramCat = searchParams.get('category');
    if (paramCat && STAFF_CATEGORIES.some((c) => c.key === paramCat)) {
      setSelectedCategory(paramCat);
    } else if (!paramCat) {
      setSelectedCategory(null);
    }
  }, [searchParams]);

  const loadStaff = useCallback(
    async ({ silent = false } = {}) => {
      if (!silent) {
        setLoading(true);
        setError('');
      }
      try {
        const payload = await fetchPublicAdministrationDirectory({
          districtId,
          mandalId,
          panchayatId,
        });
        setData(payload);
      } catch (err) {
        if (!silent) setError(err.message || 'Unable to load staff profiles.');
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [districtId, mandalId, panchayatId]
  );

  useEffect(() => {
    loadStaff({ silent: false });
  }, [loadStaff]);

  useRealtimeSync(
    () => [
      ref(database, 'vms/administration'),
      ref(database, 'panchayat-staff'),
      ref(database, 'sachivalayam-staff'),
    ],
    () => loadStaff({ silent: true }),
    [districtId, mandalId, panchayatId]
  );

  const selectCategory = (key) => {
    setSelectedCategory(key);
    const next = new URLSearchParams(searchParams);
    if (!key) next.delete('category');
    else next.set('category', key);
    setSearchParams(next);
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  };

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  }, [selectedCategory]);

  const panchayatDisplay = t(
    outlet?.panchayat?.panchayatName || data?.location?.panchayatName || panchayatId,
    outlet?.panchayat?.panchayatNameTe
  );

  const panchayatStaff = data?.panchayatAdministration?.panchayatStaff || [];
  const sachivalayamStaff = data?.panchayatAdministration?.sachivalayamStaff || [];

  const counts = {
    panchayat: panchayatStaff.length,
    sachivalayam: sachivalayamStaff.length,
  };

  const activeCategoryMeta = STAFF_CATEGORIES.find((c) => c.key === selectedCategory) || null;
  const activeRows =
    selectedCategory === 'panchayat'
      ? panchayatStaff
      : selectedCategory === 'sachivalayam'
      ? sachivalayamStaff
      : [];

  return (
    <div className="mx-auto max-w-[1440px] px-3 py-6 sm:px-5 lg:px-6 lg:py-8 space-y-5">
      {!hasLocationScope ? (
        <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-white/90 p-10 text-center space-y-4">
          <p className="text-sm text-[#64748B]">
            {t('Please select a District, Mandal, and Gram Panchayat to view Staff Profiles.')}
          </p>
          <Link
            to="/public/explore"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#166534] px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-[#14532D]"
          >
            <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t('Select Your Village')}</span>
          </Link>
        </div>
      ) : loading ? (
        <Loading label={t('Loading Staff Profiles...')} />
      ) : error ? (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
          <Button variant="secondary" size="sm" leftIcon={RefreshCw} onClick={loadStaff}>
            {t('Retry')}
          </Button>
        </div>
      ) : !selectedCategory ? (
        /* ================= DIRECT STAFF CATEGORY CARDS ================= */
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {STAFF_CATEGORIES.map((cat) => {
            const Icon = cat.icon;
            const total = counts[cat.key] || 0;
            return (
              <button
                key={cat.key}
                type="button"
                onClick={() => selectCategory(cat.key)}
                className="group flex flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-white/95 p-6 text-left shadow-2xs transition-all duration-200 hover:-translate-y-1 hover:border-[#166534]/50 hover:shadow-lg cursor-pointer"
              >
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-[#166534] transition-colors group-hover:bg-[#166534] group-hover:text-white">
                      <Icon className="h-6 w-6" aria-hidden="true" />
                    </div>
                    <span className="text-xs font-bold text-[#166534]">
                      {total} {t('Staff Members')}
                    </span>
                  </div>

                  <h2 className="mt-4 text-xl font-extrabold text-[#1E293B] group-hover:text-[#166534]">
                    {t(cat.title)}
                  </h2>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#64748B]">
                    {t(cat.description)}
                  </p>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-[#E2E8F0] pt-4 text-xs font-bold text-[#166534]">
                  <span>{t('View Staff Directory')}</span>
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
        /* ================= SELECTED STAFF DETAIL VIEW ================= */
        <section className="space-y-5">
          <div className="flex items-center gap-3 border-b border-emerald-900/10 pb-3">
            <button
              type="button"
              onClick={() => selectCategory(null)}
              aria-label={t('Back')}
              title={t('Back')}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#E2E8F0] bg-white text-[#166534] hover:border-[#166534] hover:bg-emerald-50 cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <h2 className="text-lg font-extrabold text-[#1E293B] sm:text-xl">
              {t(activeCategoryMeta?.title || 'Staff')} — {panchayatDisplay}
            </h2>
          </div>

          {activeRows.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-white/90 p-10 text-center text-sm text-[#64748B]">
              {t('No active staff records have been published for this category yet.')}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {activeRows.map((item) => (
                <OfficialPortraitCard key={item.recordId || item.fullName} item={item} t={t} />
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}

export default StaffProfilesPage;
