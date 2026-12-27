import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  Building2,
  Clock,
  ExternalLink,
  GraduationCap,
  MapPin,
  Phone,
  RefreshCw,
  Search,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useOutletContext, useParams } from 'react-router-dom';
import { Button } from '../../components/common/Button';
import { CategoryFilterButton } from '../../components/common/CategoryFilterButton';
import { FacilityPhotoCarousel } from '../../components/common/FacilityPhotoCarousel';
import { Loading } from '../../components/common/Loading';
import { useAutoTranslate } from '../../hooks/useAutoTranslate';
import { fetchPublicEducationDirectory } from '../../services/portalApiService';

const EDUCATION_CATEGORIES = [
  'All',
  'School',
  'Library',
  'Anganwadi',
  'College',
  'Other Education Facility',
];

function EducationFacilityCard({ item, onOpenDetails, t }) {
  const photos = Array.isArray(item.photos) ? item.photos : [];
  const isLibrary = /library/i.test(item.facilityType || '');

  return (
    <article className="flex flex-col justify-between overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white/95 shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:border-[#166534]/40 hover:shadow-md">
      <div>
        <FacilityPhotoCarousel
          photos={photos}
          title={item.title}
          heightClass="h-48"
          onOpenModal={() => onOpenDetails(item)}
        />

        <div className="p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide ${
                isLibrary
                  ? 'bg-amber-50 text-amber-900 border border-amber-200'
                  : 'bg-emerald-50 text-[#166534] border border-emerald-200'
              }`}
            >
              {isLibrary ? (
                <BookOpen className="h-3 w-3" aria-hidden="true" />
              ) : (
                <GraduationCap className="h-3 w-3" aria-hidden="true" />
              )}
              <span>{t(item.facilityType || 'School')}</span>
            </span>

            {item.schoolCode && (
              <span className="font-mono text-[11px] font-semibold text-[#64748B]">
                {t('Code')}: {item.schoolCode}
              </span>
            )}
          </div>

          <div>
            <h3 className="text-base font-extrabold text-[#1E293B]">{t(item.title)}</h3>
            {item.managementType && (
              <p className="mt-0.5 text-xs font-semibold text-[#166534]">
                {t(item.managementType)}
                {item.medium ? ` • ${t(item.medium)}` : ''}
              </p>
            )}
          </div>

          {item.description && (
            <p className="line-clamp-3 text-xs leading-relaxed text-[#475569]">
              {t(item.description)}
            </p>
          )}

          <div className="space-y-1.5 text-xs text-[#475569]">
            {item.classesOffered && (
              <p className="flex items-center gap-1.5">
                <Building2 className="h-3.5 w-3.5 shrink-0 text-[#166534]" aria-hidden="true" />
                <span>{t(item.classesOffered)}</span>
              </p>
            )}
            {item.studentStrength && (
              <p className="flex items-center gap-1.5">
                <Users className="h-3.5 w-3.5 shrink-0 text-[#F59E0B]" aria-hidden="true" />
                <span>{t(item.studentStrength)}</span>
              </p>
            )}
            {item.timings && (
              <p className="flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 shrink-0 text-[#166534]" aria-hidden="true" />
                <span>{item.timings}</span>
              </p>
            )}
            {item.officeAddress && (
              <p className="flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-[#F59E0B]" aria-hidden="true" />
                <span className="truncate">{t(item.officeAddress)}</span>
              </p>
            )}
          </div>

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
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-[#E2E8F0] px-5 py-3">
        {item.officePhone ? (
          <span className="inline-flex items-center gap-1 text-xs font-medium text-[#475569]">
            <Phone className="h-3.5 w-3.5 text-[#166534]" aria-hidden="true" />
            <span>{item.officePhone}</span>
          </span>
        ) : (
          <span className="text-[11px] font-semibold text-[#64748B]">
            {item.establishedYear ? `${t('Est.')} ${item.establishedYear}` : ''}
          </span>
        )}

        <button
          type="button"
          onClick={() => onOpenDetails(item)}
          className="text-xs font-bold text-[#166534] hover:underline cursor-pointer"
        >
          {t('View Full Details')} →
        </button>
      </div>
    </article>
  );
}

export function SchoolsEducationPage({ onBack = null, backLabel = 'Back to Facilities' } = {}) {
  const outlet = useOutletContext() || {};
  const params = useParams();
  const { t } = useAutoTranslate();

  const districtId = params.districtId || outlet?.district?.districtId || '';
  const mandalId = params.mandalId || outlet?.mandal?.mandalId || '';
  const panchayatId = params.panchayatId || outlet?.panchayat?.panchayatId || '';

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [searchTerm, setSearchTerm] = useState('');
  const [activeDetail, setActiveDetail] = useState(null);

  const loadEducation = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetchPublicEducationDirectory({
        districtId,
        mandalId,
        panchayatId,
      });
      setItems(Array.isArray(res.items) ? res.items : []);
    } catch (err) {
      setError(err.message || 'Unable to load Schools & Education records.');
    } finally {
      setLoading(false);
    }
  }, [districtId, mandalId, panchayatId]);

  useEffect(() => {
    loadEducation();
  }, [loadEducation]);

  const filteredItems = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return items.filter((item) => {
      if (selectedCategory !== 'All' && item.facilityType !== selectedCategory) return false;
      if (!q) return true;
      const hay = `${item.title || ''} ${item.description || ''} ${item.facilityType || ''} ${
        item.schoolCode || ''
      } ${item.managementType || ''} ${item.medium || ''} ${item.officeAddress || ''} ${(
        item.amenities || []
      ).join(' ')}`.toLowerCase();
      return hay.includes(q);
    });
  }, [items, selectedCategory, searchTerm]);

  const schoolsList = filteredItems.filter((i) => /school/i.test(i.facilityType || ''));
  const librariesList = filteredItems.filter((i) => /library/i.test(i.facilityType || ''));
  const otherList = filteredItems.filter(
    (i) => !/school/i.test(i.facilityType || '') && !/library/i.test(i.facilityType || '')
  );

  return (
    <div className="mx-auto max-w-[1440px] space-y-6 px-3 py-6 sm:px-5 lg:px-6 lg:py-8">
      {onBack && (
        <div className="flex flex-wrap items-center gap-3 border-b border-emerald-900/10 pb-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2 text-xs font-bold text-[#166534] hover:border-[#166534] cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t(backLabel)}</span>
          </button>
          <h2 className="text-xl font-extrabold text-[#1E293B]">{t('Schools & Education')}</h2>
        </div>
      )}

      {/* Compact Search & Filter Button Bar */}
      <div className="rounded-2xl border border-[#E2E8F0] bg-white/95 p-4 shadow-xs backdrop-blur-xs sm:p-5">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={t('Search schools, UDISE code, libraries, anganwadis, or facilities...')}
              className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] py-2.5 pl-10 pr-4 text-sm text-[#1E293B] focus:border-[#166534] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-between gap-3">
            <CategoryFilterButton
              label="Filter"
              options={EDUCATION_CATEGORIES}
              selectedValue={selectedCategory}
              onChange={setSelectedCategory}
              translate={t}
            />
            <span className="shrink-0 text-xs font-semibold text-[#64748B]">
              {filteredItems.length} {t('Facilities')}
            </span>
          </div>
        </div>
      </div>

      {loading ? (
        <Loading label={t('Loading Schools & Education...')} />
      ) : error ? (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
          <Button variant="secondary" size="sm" leftIcon={RefreshCw} onClick={loadEducation}>
            {t('Retry')}
          </Button>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-white/95 p-10 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-[#166534]">
            <GraduationCap className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="mt-4 text-lg font-bold text-[#1E293B]">
            {t('No Schools or Education Facilities Published Yet')}
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-[#64748B]">
            {t(
              'Verified schools, libraries, anganwadis, and educational infrastructure added by village officials will appear here automatically.'
            )}
          </p>
        </div>
      ) : selectedCategory === 'All' ? (
        <div className="space-y-8">
          {/* 1. SCHOOLS */}
          {schoolsList.length > 0 && (
            <section className="space-y-4">
              <h2 className="text-xl font-extrabold text-[#14532D]">{t('Schools')}</h2>
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
                {schoolsList.map((item) => (
                  <EducationFacilityCard
                    key={item.recordId}
                    item={item}
                    onOpenDetails={setActiveDetail}
                    t={t}
                  />
                ))}
              </div>
            </section>
          )}

          {/* 2. LIBRARIES */}
          {librariesList.length > 0 && (
            <section className="space-y-4">
              <h2 className="text-xl font-extrabold text-[#14532D]">{t('Libraries')}</h2>
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
                {librariesList.map((item) => (
                  <EducationFacilityCard
                    key={item.recordId}
                    item={item}
                    onOpenDetails={setActiveDetail}
                    t={t}
                  />
                ))}
              </div>
            </section>
          )}

          {/* 3. OTHER EDUCATION FACILITIES */}
          {otherList.length > 0 && (
            <section className="space-y-4">
              <h2 className="text-xl font-extrabold text-[#14532D]">
                {t('Other Education Facilities')}
              </h2>
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
                {otherList.map((item) => (
                  <EducationFacilityCard
                    key={item.recordId}
                    item={item}
                    onOpenDetails={setActiveDetail}
                    t={t}
                  />
                ))}
              </div>
            </section>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {filteredItems.map((item) => (
            <EducationFacilityCard
              key={item.recordId}
              item={item}
              onOpenDetails={setActiveDetail}
              t={t}
            />
          ))}
        </div>
      )}

      {/* Full Details Modal with Large Photo Carousel */}
      {activeDetail && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/65 p-4 backdrop-blur-xs"
          onClick={() => setActiveDetail(null)}
        >
          <div
            className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-[#E2E8F0] bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-[#F8FAFC] px-6 py-4">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#166534]">
                  {t(activeDetail.facilityType || 'Education Facility')}
                </span>
                <h3 className="text-lg font-extrabold text-[#1E293B]">
                  {t(activeDetail.title)}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveDetail(null)}
                aria-label="Close"
                className="rounded-lg p-1.5 text-[#64748B] hover:bg-slate-200 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="overflow-y-auto">
              <FacilityPhotoCarousel
                photos={activeDetail.photos || []}
                title={activeDetail.title}
                heightClass="h-64 sm:h-72"
              />

              <div className="space-y-4 p-6 text-sm text-[#334155]">
                {activeDetail.description && (
                  <p className="leading-relaxed">{t(activeDetail.description)}</p>
                )}

                <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
                  {activeDetail.schoolCode && (
                    <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                      <dt className="font-bold text-[#64748B]">{t('UDISE / Code')}</dt>
                      <dd className="mt-0.5 font-mono font-bold text-[#1E293B]">
                        {activeDetail.schoolCode}
                      </dd>
                    </div>
                  )}
                  {activeDetail.managementType && (
                    <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                      <dt className="font-bold text-[#64748B]">{t('Management')}</dt>
                      <dd className="mt-0.5 font-bold text-[#1E293B]">
                        {t(activeDetail.managementType)}
                      </dd>
                    </div>
                  )}
                  {activeDetail.medium && (
                    <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                      <dt className="font-bold text-[#64748B]">{t('Medium')}</dt>
                      <dd className="mt-0.5 font-bold text-[#1E293B]">{t(activeDetail.medium)}</dd>
                    </div>
                  )}
                  {activeDetail.classesOffered && (
                    <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                      <dt className="font-bold text-[#64748B]">{t('Classes / Services')}</dt>
                      <dd className="mt-0.5 font-bold text-[#1E293B]">
                        {t(activeDetail.classesOffered)}
                      </dd>
                    </div>
                  )}
                  {activeDetail.studentStrength && (
                    <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                      <dt className="font-bold text-[#64748B]">{t('Strength / Capacity')}</dt>
                      <dd className="mt-0.5 font-bold text-[#1E293B]">
                        {t(activeDetail.studentStrength)}
                      </dd>
                    </div>
                  )}
                  {activeDetail.establishedYear && (
                    <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                      <dt className="font-bold text-[#64748B]">{t('Established')}</dt>
                      <dd className="mt-0.5 font-bold text-[#1E293B]">
                        {activeDetail.establishedYear}
                      </dd>
                    </div>
                  )}
                  {activeDetail.headName && (
                    <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                      <dt className="flex items-center gap-1 font-bold text-[#64748B]">
                        <UserCheck className="h-3.5 w-3.5 text-[#166534]" />
                        <span>{t('Head / Librarian')}</span>
                      </dt>
                      <dd className="mt-0.5 font-bold text-[#1E293B]">
                        {t(activeDetail.headName)}
                      </dd>
                    </div>
                  )}
                  {activeDetail.timings && (
                    <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                      <dt className="font-bold text-[#64748B]">{t('Timings')}</dt>
                      <dd className="mt-0.5 font-bold text-[#1E293B]">{activeDetail.timings}</dd>
                    </div>
                  )}
                </dl>

                {Array.isArray(activeDetail.amenities) && activeDetail.amenities.length > 0 && (
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
                      {t('Available Facilities')}
                    </h4>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {activeDetail.amenities.map((am) => (
                        <span
                          key={am}
                          className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-[#166534]"
                        >
                          {t(am)}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {(activeDetail.officeAddress || activeDetail.officePhone || activeDetail.officialUrl) && (
                  <div className="space-y-1.5 border-t border-[#E2E8F0] pt-3 text-xs text-[#475569]">
                    {activeDetail.officeAddress && (
                      <p className="flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-[#F59E0B]" />
                        <span>{t(activeDetail.officeAddress)}</span>
                      </p>
                    )}
                    {activeDetail.officePhone && (
                      <p className="flex items-center gap-1.5">
                        <Phone className="h-3.5 w-3.5 shrink-0 text-[#166534]" />
                        <span>{activeDetail.officePhone}</span>
                      </p>
                    )}
                    {activeDetail.officialUrl && (
                      <a
                        href={activeDetail.officialUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-bold text-[#166534] hover:underline"
                      >
                        <span>{t('Visit Official Portal')}</span>
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                  </div>
                )}
              </div>
            </div>

            <div className="flex justify-end border-t border-[#E2E8F0] bg-[#F8FAFC] px-6 py-3">
              <Button variant="secondary" size="sm" onClick={() => setActiveDetail(null)}>
                {t('Close')}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default SchoolsEducationPage;
