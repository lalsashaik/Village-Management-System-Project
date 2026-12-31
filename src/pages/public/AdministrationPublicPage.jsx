import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useOutletContext, useParams, useSearchParams } from 'react-router-dom';
import { ref } from 'firebase/database';
import { database } from '../../config/firebase';
import { useRealtimeSync } from '../../hooks/useRealtimeSync';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Award,
  Building2,
  Crown,
  History,
  Landmark,
  MapPin,
  RefreshCw,
  Search,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { Button } from '../../components/common/Button';
import { Loading } from '../../components/common/Loading';
import { OfficialPortraitCard } from '../../components/panchayat/OfficialPortraitCard';
import { fetchPublicAdministrationDirectory } from '../../services/administrationApiService';
import { useAutoTranslate } from '../../hooks/useAutoTranslate';

const ADMIN_CARDS = [
  {
    key: 'higher',
    title: 'Higher Administration',
    description:
      'Chief Minister, Deputy Chief Minister / Minister for Panchayat Raj & RD, Member of Parliament (MP), and Member of Legislative Assembly (MLA).',
    group: 'current',
    icon: Crown,
  },
  {
    key: 'district',
    title: 'District Level Administration',
    description:
      'District Collector & Magistrate, Joint Collector, Zilla Parishad, and District Administrative Officers.',
    group: 'current',
    icon: Building2,
  },
  {
    key: 'mandal',
    title: 'Mandal Level Administration',
    description:
      'Tahsildar (MRO), Mandal Parishad Development Officer (MPDO), MPP President, and Mandal supervisory team.',
    group: 'current',
    icon: ShieldCheck,
  },
  {
    key: 'village',
    title: 'Village Level Administration',
    description:
      'Sarpanch, Upa-Sarpanch, Panchayat Secretary, and Elected Ward Members serving this Gram Panchayat.',
    group: 'current',
    icon: Users,
  },
  {
    key: 'chief-ministers',
    title: 'List of Chief Ministers',
    description:
      'Chronological tenure list of former and present Chief Ministers across Andhra State, United AP, and Andhra Pradesh.',
    group: 'history',
    icon: History,
  },
  {
    key: 'panchayat-raj-ministers',
    title: 'List of Panchayat Raj Ministers',
    description:
      'Chronological register of former and incumbent Ministers for Panchayat Raj & Rural Development of Andhra Pradesh.',
    group: 'history',
    icon: Award,
  },
  {
    key: 'village-sarpanchs',
    title: 'List of Village Sarpanchs',
    description:
      'Chronological record of former and current Village Sarpanchs who served this Gram Panchayat.',
    group: 'history',
    icon: Landmark,
  },
];

const normalizeSectionKey = (val) => {
  if (!val) return null;
  const clean = val === 'panchayat' ? 'village' : val;
  return ADMIN_CARDS.some((c) => c.key === clean) ? clean : null;
};

/**
 * Clean Chronological List Table rendered ONLY for Historical Lists (Sub-sections 5–7).
 * Strictly contains NO photos or avatar images.
 */
function HistoricalTenureTable({
  rows,
  emptyMessage,
  primaryColLabel = 'Name',
  secondaryColLabel = 'Era / Ministry',
  tertiaryColLabel = 'Party / Remarks',
  showDuration = false,
  t,
}) {
  const [searchTerm, setSearchTerm] = useState('');

  const filteredRows = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) =>
      [r.fullName, r.era, r.designationTitle, r.party, r.remarks, r.termStarted, r.termEnded]
        .filter(Boolean)
        .some((field) => String(field).toLowerCase().includes(q))
    );
  }, [rows, searchTerm]);

  if (!rows || rows.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-white/90 p-8 text-center text-sm text-[#64748B]">
        {emptyMessage}
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white/95 shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3">
        <span className="text-xs font-semibold text-[#475569]">
          {t('Showing')} {filteredRows.length} {t('of')} {rows.length} {t('records')}
        </span>
        <div className="relative w-full sm:w-64">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder={t('Filter by name, era or year...')}
            className="w-full rounded-xl border border-[#E2E8F0] bg-white py-1.5 pl-8 pr-3 text-xs text-[#1E293B] focus:border-[#166534] focus:outline-none"
          />
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-[#E2E8F0] text-left text-xs sm:text-sm">
          <thead className="bg-emerald-50/70 text-[11px] font-bold uppercase tracking-wider text-[#14532D]">
            <tr>
              <th className="w-14 px-4 py-3">{t('S.No')}</th>
              <th className="px-4 py-3">{t(primaryColLabel)}</th>
              <th className="px-4 py-3">{t(secondaryColLabel)}</th>
              <th className="px-4 py-3">{t(tertiaryColLabel)}</th>
              <th className="px-4 py-3">{t('Tenure Period')}</th>
              {showDuration && <th className="px-4 py-3">{t('Duration')}</th>}
              <th className="px-4 py-3 text-right">{t('Status')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0] bg-white">
            {filteredRows.length === 0 ? (
              <tr>
                <td colSpan={showDuration ? 7 : 6} className="px-4 py-8 text-center text-xs text-[#64748B]">
                  {t('No matching records found.')}
                </td>
              </tr>
            ) : (
              filteredRows.map((row, idx) => (
                <tr
                  key={row.recordId || idx}
                  className={row.isCurrent ? 'bg-emerald-50/40' : 'hover:bg-slate-50/80'}
                >
                  <td className="px-4 py-3 font-bold text-[#64748B]">{row.serialNo || idx + 1}</td>
                  <td className="px-4 py-3 font-bold text-[#1E293B]">{t(row.fullName)}</td>
                  <td className="px-4 py-3 text-xs text-[#475569]">
                    {t(row.era || row.designationTitle || '—')}
                  </td>
                  <td className="px-4 py-3 text-xs text-[#475569]">
                    {t(row.party || row.remarks || '—')}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-xs font-medium text-[#1E293B]">
                    {[row.termStarted, row.termEnded].filter(Boolean).join(' → ') || '—'}
                  </td>
                  {showDuration && (
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-[#64748B]">
                      {row.duration ? t(row.duration) : '—'}
                    </td>
                  )}
                  <td className="whitespace-nowrap px-4 py-3 text-right">
                    {row.isCurrent ? (
                      <span className="inline-flex rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#166534]">
                        {t('Present')}
                      </span>
                    ) : (
                      <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-semibold uppercase text-[#64748B]">
                        {t('Former')}
                      </span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function AdministrationPublicPage() {
  const outlet = useOutletContext() || {};
  const params = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const { t } = useAutoTranslate();

  const districtId = params.districtId || outlet?.district?.districtId || '';
  const mandalId = params.mandalId || outlet?.mandal?.mandalId || '';
  const panchayatId = params.panchayatId || outlet?.panchayat?.panchayatId || '';
  const hasLocationScope = Boolean(districtId && mandalId && panchayatId);

  const [selectedCard, setSelectedCard] = useState(() =>
    normalizeSectionKey(searchParams.get('section'))
  );
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setSelectedCard(normalizeSectionKey(searchParams.get('section')));
  }, [searchParams]);

  const loadDirectory = useCallback(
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
        if (!silent) setError(err.message || 'Unable to load administration directory.');
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [districtId, mandalId, panchayatId]
  );

  useEffect(() => {
    loadDirectory({ silent: false });
  }, [loadDirectory]);

  useRealtimeSync(
    () => [
      ref(database, 'vms/administration'),
      ref(database, 'admin-data/cheif-roles'),
      ref(database, 'admin-data/history'),
    ],
    () => loadDirectory({ silent: true }),
    [districtId, mandalId, panchayatId]
  );

  const openCard = (key) => {
    const normalized = normalizeSectionKey(key);
    setSelectedCard(normalized);
    const next = new URLSearchParams(searchParams);
    if (!normalized) next.delete('section');
    else next.set('section', normalized);
    setSearchParams(next);
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  };

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  }, [selectedCard]);

  const districtDisplay = t(
    outlet?.district?.districtName || data?.location?.districtName || districtId,
    outlet?.district?.districtNameTe
  );
  const mandalDisplay = t(
    outlet?.mandal?.mandalName || data?.location?.mandalName || mandalId,
    outlet?.mandal?.mandalNameTe
  );
  const panchayatDisplay = t(
    outlet?.panchayat?.panchayatName || data?.location?.panchayatName || panchayatId,
    outlet?.panchayat?.panchayatNameTe
  );

  const higherOfficials = data?.higherAdministration?.officials || [];
  const districtOfficials = data?.districtAdministration || [];
  const mandalOfficials = data?.mandalAdministration || [];
  const governingBody = data?.panchayatAdministration?.governingBody || [];
  const wardMembers = data?.panchayatAdministration?.wardMembers || [];
  const chiefMinistersList = data?.chiefMinistersList || [];
  const prMinistersList = data?.panchayatRajMinistersList || [];
  const villageSarpanchsList = data?.villageSarpanchsList || [];

  const cardCounts = {
    higher: higherOfficials.length,
    district: districtOfficials.length,
    mandal: mandalOfficials.length,
    village: governingBody.length + wardMembers.length,
    'chief-ministers': chiefMinistersList.length,
    'panchayat-raj-ministers': prMinistersList.length,
    'village-sarpanchs': villageSarpanchsList.length,
  };

  const currentAdminCards = ADMIN_CARDS.filter((card) => {
    if (card.group !== 'current') return false;
    if (card.key === 'district' && districtOfficials.length === 0) return false;
    if (card.key === 'mandal' && mandalOfficials.length === 0) return false;
    return true;
  });
  const historyListCards = ADMIN_CARDS.filter((c) => c.group === 'history');

  return (
    <div className="mx-auto max-w-[1440px] px-3 py-6 sm:px-5 lg:px-6 lg:py-8 space-y-6">
      {!hasLocationScope && !selectedCard && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/90 px-4 py-2.5 text-xs text-amber-950">
          <span>
            {t('Select your village to view District, Mandal, and Village level administration records.')}
          </span>
          <Link
            to="/public/explore"
            className="inline-flex items-center gap-1 rounded-lg bg-[#166534] px-3 py-1 font-bold text-white hover:bg-[#14532D]"
          >
            <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t('Select Your Village')}</span>
          </Link>
        </div>
      )}

      {loading ? (
        <Loading label={t('Loading Administration Directory...')} />
      ) : error ? (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
          <Button variant="secondary" size="sm" leftIcon={RefreshCw} onClick={loadDirectory}>
            {t('Retry')}
          </Button>
        </div>
      ) : !selectedCard ? (
        /* ==================== DIRECT CARDS HUB VIEW ==================== */
        <div className="space-y-8">
          <section className="space-y-4">
            <h2 className="text-lg font-extrabold text-[#14532D] sm:text-xl">
              {t('Current Administration')}
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {currentAdminCards.map((card) => {
                const Icon = card.icon;
                const count = cardCounts[card.key] || 0;
                return (
                  <button
                    key={card.key}
                    type="button"
                    onClick={() => openCard(card.key)}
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
                      <h3 className="mt-4 text-lg font-extrabold text-[#1E293B] group-hover:text-[#166534]">
                        {t(card.title)}
                      </h3>
                      <p className="mt-1.5 text-xs leading-relaxed text-[#64748B]">
                        {t(card.description)}
                      </p>
                    </div>

                    <div className="mt-5 flex items-center justify-between border-t border-[#E2E8F0] pt-3 text-xs font-bold text-[#166534]">
                      <span>{t('View Officials')}</span>
                      <ArrowRight
                        className="h-4 w-4 transition-transform group-hover:translate-x-1"
                        aria-hidden="true"
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="space-y-4">
            <h2 className="text-lg font-extrabold text-[#14532D] sm:text-xl">
              {t('Historical Tenure Lists')}
            </h2>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {historyListCards.map((card) => {
                const Icon = card.icon;
                const count = cardCounts[card.key] || 0;
                return (
                  <button
                    key={card.key}
                    type="button"
                    onClick={() => openCard(card.key)}
                    className="group flex flex-col justify-between rounded-2xl border border-amber-200/80 bg-white/95 p-5 text-left shadow-2xs transition-all duration-200 hover:-translate-y-1 hover:border-[#F59E0B] hover:shadow-lg cursor-pointer"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-[#D97706] transition-colors group-hover:bg-[#F59E0B] group-hover:text-white">
                          <Icon className="h-5 w-5" aria-hidden="true" />
                        </div>
                        <span className="text-xs font-bold text-[#B45309]">
                          {count} {t('Entries')}
                        </span>
                      </div>
                      <h3 className="mt-4 text-lg font-extrabold text-[#1E293B] group-hover:text-[#166534]">
                        {t(card.title)}
                      </h3>
                      <p className="mt-1.5 text-xs leading-relaxed text-[#64748B]">
                        {t(card.description)}
                      </p>
                    </div>

                    <div className="mt-5 flex items-center justify-between border-t border-[#E2E8F0] pt-3 text-xs font-bold text-[#B45309]">
                      <span>{t('Open List')}</span>
                      <ArrowRight
                        className="h-4 w-4 transition-transform group-hover:translate-x-1"
                        aria-hidden="true"
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      ) : (
        /* ==================== SELECTED CARD DETAIL VIEW ==================== */
        <div className="space-y-5">
          {/* Clean Back Arrow left of title */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-emerald-900/10 pb-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => openCard(null)}
                aria-label={t('Back')}
                title={t('Back')}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#E2E8F0] bg-white text-[#166534] hover:border-[#166534] hover:bg-emerald-50 cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <h2 className="truncate text-lg font-extrabold text-[#1E293B] sm:text-xl">
                {selectedCard === 'district' && districtDisplay
                  ? `${t('District Level Administration')} — ${districtDisplay}`
                  : selectedCard === 'mandal' && mandalDisplay
                    ? `${t('Mandal Level Administration')} — ${mandalDisplay}`
                    : selectedCard === 'village' && panchayatDisplay
                      ? `${t('Village Level Administration')} — ${panchayatDisplay}`
                      : selectedCard === 'village-sarpanchs' && panchayatDisplay
                        ? `${t('List of Village Sarpanchs')} — ${panchayatDisplay}`
                        : t(ADMIN_CARDS.find((c) => c.key === selectedCard)?.title || 'Administration')}
              </h2>
            </div>
          </div>

          {/* 1. HIGHER ADMINISTRATION (CURRENT - WITH PHOTOS) */}
          {selectedCard === 'higher' && (
            <section className="space-y-4">
              {higherOfficials.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-white/90 p-8 text-center text-sm text-[#64748B]">
                  {t('Higher Administration records have not been published yet.')}
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {higherOfficials.map((item) => (
                    <OfficialPortraitCard key={item.recordId || item.fullName} item={item} t={t} />
                  ))}
                </div>
              )}
            </section>
          )}

          {/* 2. DISTRICT LEVEL ADMINISTRATION (CURRENT - WITH PHOTOS) */}
          {selectedCard === 'district' && (
            <section className="space-y-4">
              {!districtId ? (
                <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-white/90 p-8 text-center text-sm text-[#64748B]">
                  {t('Please select a District and Village to view District Level Administration.')}
                </div>
              ) : districtOfficials.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-white/90 p-8 text-center text-sm text-[#64748B]">
                  {t('District-level officials for this district have not been added yet.')}
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {districtOfficials.map((item) => (
                    <OfficialPortraitCard key={item.recordId || item.fullName} item={item} t={t} />
                  ))}
                </div>
              )}
            </section>
          )}

          {/* 3. MANDAL LEVEL ADMINISTRATION (CURRENT - WITH PHOTOS) */}
          {selectedCard === 'mandal' && (
            <section className="space-y-4">
              {!mandalId ? (
                <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-white/90 p-8 text-center text-sm text-[#64748B]">
                  {t('Please select a Mandal and Village to view Mandal Level Administration.')}
                </div>
              ) : mandalOfficials.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-white/90 p-8 text-center text-sm text-[#64748B]">
                  {t('Mandal-level officials for this mandal have not been added yet.')}
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {mandalOfficials.map((item) => (
                    <OfficialPortraitCard key={item.recordId || item.fullName} item={item} t={t} />
                  ))}
                </div>
              )}
            </section>
          )}

          {/* 4. VILLAGE LEVEL ADMINISTRATION (GOVERNING BODY & WARDS ONLY - NO STAFF) */}
          {selectedCard === 'village' && (
            <section className="space-y-6">
              {!hasLocationScope ? (
                <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-white/90 p-8 text-center text-sm text-[#64748B]">
                  {t('Please select a Gram Panchayat to view Village Level Administration.')}
                </div>
              ) : (
                <div className="space-y-6">
                  <div className="space-y-3">
                    <h3 className="text-base font-extrabold text-[#14532D]">
                      {t('Gram Panchayat Governing Body')}
                    </h3>
                    {governingBody.length === 0 ? (
                      <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-white/85 p-6 text-center text-xs text-[#64748B]">
                        {t('Governing Body records have not been published for this Panchayat yet.')}
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {governingBody.map((item) => (
                          <OfficialPortraitCard
                            key={item.recordId || item.fullName}
                            item={item}
                            t={t}
                          />
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="space-y-3">
                    <h3 className="text-base font-extrabold text-[#14532D]">
                      {t('Ward Members Committee')}
                    </h3>
                    {wardMembers.length === 0 ? (
                      <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-white/85 p-6 text-center text-xs text-[#64748B]">
                        {t('Ward Member records have not been published for this Panchayat yet.')}
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {wardMembers.map((item) => (
                          <OfficialPortraitCard
                            key={item.recordId || item.fullName}
                            item={item}
                            t={t}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </section>
          )}

          {/* 5. LIST OF CHIEF MINISTERS (HISTORICAL LIST - NO PHOTOS) */}
          {selectedCard === 'chief-ministers' && (
            <section className="space-y-4">
              <HistoricalTenureTable
                rows={chiefMinistersList}
                primaryColLabel="Chief Minister Name"
                secondaryColLabel="Administrative Era"
                tertiaryColLabel="Political Party"
                showDuration
                emptyMessage={t('Chief Ministers list is not available right now.')}
                t={t}
              />
            </section>
          )}

          {/* 6. LIST OF PANCHAYAT RAJ MINISTERS (HISTORICAL LIST - NO PHOTOS) */}
          {selectedCard === 'panchayat-raj-ministers' && (
            <section className="space-y-4">
              <HistoricalTenureTable
                rows={prMinistersList}
                primaryColLabel="Minister Name"
                secondaryColLabel="Era / Portfolio"
                tertiaryColLabel="Party & Ministry"
                emptyMessage={t('Panchayat Raj Ministers list is not available right now.')}
                t={t}
              />
            </section>
          )}

          {/* 7. LIST OF VILLAGE SARPANCHS (HISTORICAL LIST - NO PHOTOS) */}
          {selectedCard === 'village-sarpanchs' && (
            <section className="space-y-4">
              {!hasLocationScope ? (
                <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-white/90 p-8 text-center text-sm text-[#64748B]">
                  {t('Please select a Village / Gram Panchayat to view its List of Village Sarpanchs.')}
                </div>
              ) : (
                <HistoricalTenureTable
                  rows={villageSarpanchsList}
                  primaryColLabel="Sarpanch Name"
                  secondaryColLabel="Era / Designation"
                  tertiaryColLabel="Remarks"
                  emptyMessage={t(
                    'Historical Sarpanch tenure records for this Gram Panchayat have not been recorded yet.'
                  )}
                  t={t}
                />
              )}
            </section>
          )}
        </div>
      )}
    </div>
  );
}

export default AdministrationPublicPage;
