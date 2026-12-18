import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Calendar,
  MapPin,
  Newspaper,
  Paperclip,
  RefreshCw,
  Search,
  Building2,
} from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { Loading } from '../../components/common/Loading';
import { Button } from '../../components/common/Button';
import { CategoryFilterButton } from '../../components/common/CategoryFilterButton';
import { PortalContextBanner } from '../../components/services/PortalContextBanner';
import { useOptionalPanchayatContext } from '../../hooks/useOptionalPanchayatContext';
import {
  NEWS_EVENT_CATEGORIES,
  fetchPublicNewsEvents,
} from '../../services/editorialService';

function formatEventDateBadge(iso) {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return {
    day: d.toLocaleDateString('en-IN', { day: '2-digit' }),
    month: d.toLocaleDateString('en-IN', { month: 'short' }),
    full: d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }),
  };
}

export function NewsEventsPage() {
  const ctx = useOptionalPanchayatContext();
  const [state, setState] = useState({ loading: true, items: [], error: null });
  const [typeFilter, setTypeFilter] = useState('All');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedDistrict, setSelectedDistrict] = useState('All');
  const [searchTerm, setSearchTerm] = useState('');

  const loadData = async () => {
    setState((prev) => ({ ...prev, loading: true, error: null }));
    try {
      const res = await fetchPublicNewsEvents(
        ctx.hasRouteContext
          ? {
              districtId: ctx.district?.districtId,
              mandalId: ctx.mandal?.mandalId,
              panchayatId: ctx.panchayat?.panchayatId,
            }
          : {}
      );
      setState({ loading: false, items: res.items || [], error: null });
    } catch {
      setState({
        loading: false,
        items: [],
        error: 'Unable to load News & Events right now.',
      });
    }
  };

  useEffect(() => {
    if (ctx.hasRouteContext && ctx.loading) return;
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    ctx.hasRouteContext,
    ctx.loading,
    ctx.district?.districtId,
    ctx.mandal?.mandalId,
    ctx.panchayat?.panchayatId,
  ]);

  const districtOptions = useMemo(() => {
    const set = new Set(state.items.map((i) => i.districtName).filter(Boolean));
    return ['All', ...Array.from(set)];
  }, [state.items]);

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return state.items.filter((item) => {
      if (typeFilter === 'News' && item.recordType !== 'news') return false;
      if (typeFilter === 'Events' && item.recordType !== 'event') return false;
      if (selectedCategory !== 'All' && item.category !== selectedCategory) return false;
      if (!ctx.hasRouteContext && selectedDistrict !== 'All' && item.districtName !== selectedDistrict) {
        return false;
      }
      if (!q) return true;
      const hay = `${item.title || ''} ${item.description || ''} ${item.eventLocation || ''} ${
        item.organizingAuthority || ''
      } ${item.villageName || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [state.items, typeFilter, selectedCategory, selectedDistrict, searchTerm, ctx.hasRouteContext]);

  const buildDetailPath = (recordId) =>
    ctx.portalBaseUrl
      ? `${ctx.portalBaseUrl}/news-events/${encodeURIComponent(recordId)}`
      : `/public/news-events/${encodeURIComponent(recordId)}`;

  return (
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
        eyebrow="Community Updates & Programmes"
        title="News & Events"
        description={
          ctx.panchayat?.panchayatName
            ? `Village development news, Gram Sabha meetings, health camps, and community programmes in ${ctx.panchayat.panchayatName}.`
            : 'Published village development news, government visits, Gram Sabha meetings, and community programmes across Andhra Pradesh.'
        }
      />

      <section className="py-5 sm:py-7">
        <div className="mx-auto max-w-7xl space-y-6 px-4 sm:px-6 lg:px-8">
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
                  placeholder="Search news articles, Gram Sabha events, venue, or organizer..."
                  aria-label="Search news and events"
                  className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] py-2.5 pl-10 pr-4 text-sm text-[#1E293B] focus:border-[#166534] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {!ctx.hasRouteContext && (
                  <CategoryFilterButton
                    label="District"
                    options={districtOptions}
                    selectedValue={selectedDistrict}
                    onChange={setSelectedDistrict}
                  />
                )}
                <CategoryFilterButton
                  label="Type"
                  options={['All', 'News', 'Events']}
                  selectedValue={typeFilter}
                  onChange={setTypeFilter}
                />
                <CategoryFilterButton
                  label="Filter"
                  options={NEWS_EVENT_CATEGORIES}
                  selectedValue={selectedCategory}
                  onChange={setSelectedCategory}
                />
              </div>
            </div>
          </div>

          {state.loading ? (
            <Loading label="Loading published News & Events..." />
          ) : state.error ? (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-8 text-center">
              <p className="text-sm font-semibold text-red-900">{state.error}</p>
              <div className="mt-4">
                <Button variant="secondary" size="sm" leftIcon={RefreshCw} onClick={loadData}>
                  Retry
                </Button>
              </div>
            </div>
          ) : filtered.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-white/95 p-10 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-[#64748B]">
                <Newspaper className="h-6 w-6" aria-hidden="true" />
              </div>
              <h2 className="mt-4 text-lg font-bold text-[#1E293B]">
                No Published News or Events Yet
              </h2>
              <p className="mx-auto mt-2 max-w-md text-sm text-[#64748B]">
                Approved and published news updates and village events will appear here automatically.
              </p>
              <div className="mt-5 flex justify-center gap-3">
                {(selectedCategory !== 'All' || typeFilter !== 'All' || searchTerm) && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setTypeFilter('All');
                      setSelectedCategory('All');
                      setSelectedDistrict('All');
                      setSearchTerm('');
                    }}
                  >
                    Reset Filters
                  </Button>
                )}
                <Button variant="primary" size="sm" leftIcon={RefreshCw} onClick={loadData}>
                  Refresh
                </Button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {filtered.map((item) => {
                const thumb = item.attachments?.images?.[0] || null;
                const eventBadge = formatEventDateBadge(item.eventDate);
                const docCount = item.attachments?.documents?.length || 0;

                return (
                  <article
                    key={item.recordId}
                    className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white/95 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-[#166534]/35 hover:shadow-md"
                  >
                    <div>
                      {/* Thumbnail / Date Banner */}
                      {thumb ? (
                        <div className="relative aspect-[16/9] overflow-hidden bg-emerald-50">
                          <img
                            src={
                              thumb.publicUrl ||
                              `/api/drive/public/media/${encodeURIComponent(thumb.fileId)}`
                            }
                            alt={item.title}
                            loading="lazy"
                            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                          />
                          {eventBadge && (
                            <div className="absolute left-3 top-3 rounded-xl bg-white/95 px-2.5 py-1 text-center shadow-sm">
                              <p className="text-sm font-black leading-none text-[#166534]">
                                {eventBadge.day}
                              </p>
                              <p className="text-[10px] font-bold uppercase text-[#D97706]">
                                {eventBadge.month}
                              </p>
                            </div>
                          )}
                        </div>
                      ) : eventBadge ? (
                        <div className="flex items-center justify-between bg-gradient-to-r from-[#14532D] to-[#166534] px-5 py-4 text-white">
                          <div className="flex items-center gap-3">
                            <div className="rounded-xl bg-white px-3 py-1.5 text-center text-[#14532D]">
                              <p className="text-base font-black leading-none">{eventBadge.day}</p>
                              <p className="text-[10px] font-bold uppercase text-[#D97706]">
                                {eventBadge.month}
                              </p>
                            </div>
                            <span className="text-xs font-semibold text-emerald-100">
                              Scheduled Event
                            </span>
                          </div>
                        </div>
                      ) : null}

                      <div className="p-5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-[#166534]">
                            {item.recordType === 'event' ? 'Event' : 'News'}
                          </span>
                          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-[#475569]">
                            {item.category}
                          </span>
                        </div>

                        <h2 className="mt-3 text-base font-bold text-[#1E293B] sm:text-lg">
                          {item.title}
                        </h2>

                        <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-[#64748B]">
                          {item.description}
                        </p>

                        <div className="mt-4 space-y-1.5 text-xs text-[#475569]">
                          {eventBadge && (
                            <p className="flex items-center gap-1.5">
                              <Calendar className="h-3.5 w-3.5 text-[#F59E0B]" aria-hidden="true" />
                              <span>Event Date: {eventBadge.full}</span>
                            </p>
                          )}
                          {item.eventLocation && (
                            <p className="flex items-center gap-1.5">
                              <MapPin className="h-3.5 w-3.5 text-[#166534]" aria-hidden="true" />
                              <span>{item.eventLocation}</span>
                            </p>
                          )}
                          {item.organizingAuthority && (
                            <p className="flex items-center gap-1.5">
                              <Building2 className="h-3.5 w-3.5 text-[#166534]" aria-hidden="true" />
                              <span>{item.organizingAuthority}</span>
                            </p>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between border-t border-[#E2E8F0] px-5 py-3.5">
                      {docCount > 0 ? (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-[#64748B]">
                          <Paperclip className="h-3.5 w-3.5" aria-hidden="true" />
                          {docCount} doc{docCount > 1 ? 's' : ''}
                        </span>
                      ) : (
                        <span className="text-[11px] text-[#64748B]">{item.villageName}</span>
                      )}

                      <Link
                        to={buildDetailPath(item.recordId)}
                        className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#166534] hover:text-[#14532D]"
                      >
                        <span>Read More</span>
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </>
  );
}

export default NewsEventsPage;
