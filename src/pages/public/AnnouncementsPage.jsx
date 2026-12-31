import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { equalTo, orderByChild, query, ref } from 'firebase/database';
import { database } from '../../config/firebase';
import { useRealtimeSync } from '../../hooks/useRealtimeSync';
import {
  AlertTriangle,
  ArrowRight,
  BellOff,
  Calendar,
  ExternalLink,
  MapPin,
  Paperclip,
  RefreshCw,
  Search,
  Building2,
} from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { Loading } from '../../components/common/Loading';
import { Button } from '../../components/common/Button';
import { CompactSearchFilterBar } from '../../components/common/CompactSearchFilterBar';
import { PortalContextBanner } from '../../components/services/PortalContextBanner';
import { useOptionalPanchayatContext } from '../../hooks/useOptionalPanchayatContext';
import {
  ANNOUNCEMENT_CATEGORIES,
  fetchPublicAnnouncements,
} from '../../services/editorialService';
import { resolvePublicMediaUrl } from '../../utils/mediaUrl';

function formatShortDate(iso) {
  if (!iso) return 'Published';
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return String(iso);
  return new Date(ms).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function AnnouncementsPage() {
  const ctx = useOptionalPanchayatContext();
  const [state, setState] = useState({ loading: true, items: [], error: null });
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedDistrict, setSelectedDistrict] = useState('All');
  const [searchTerm, setSearchTerm] = useState('');

  const loadData = useCallback(
    async ({ silent = false } = {}) => {
      if (!silent) {
        setState((prev) => ({ ...prev, loading: true, error: null }));
      }
      try {
        const scopeParams = ctx.hasRouteContext
          ? {
              districtId: ctx.district?.districtId,
              mandalId: ctx.mandal?.mandalId,
              panchayatId: ctx.panchayat?.panchayatId,
            }
          : {};
        const annRes = await fetchPublicAnnouncements(scopeParams);
        const merged = (annRes.items || [])
          .map((item) => ({ ...item, itemKind: 'announcement' }))
          .sort(
            (a, b) =>
              Date.parse(b.publishedAt || b.createdAt || 0) -
              Date.parse(a.publishedAt || a.createdAt || 0)
          );
        setState({ loading: false, items: merged, error: null });
      } catch {
        if (!silent) {
          setState({
            loading: false,
            items: [],
            error: 'Unable to load announcements right now. Please try again.',
          });
        }
      }
    },
    [ctx.hasRouteContext, ctx.district?.districtId, ctx.mandal?.mandalId, ctx.panchayat?.panchayatId]
  );

  useEffect(() => {
    if (ctx.hasRouteContext && ctx.loading) return;
    loadData({ silent: false });
  }, [ctx.hasRouteContext, ctx.loading, loadData]);

  useRealtimeSync(
    () => [
      query(ref(database, 'vms/notifications'), orderByChild('visibility'), equalTo('public')),
      query(ref(database, 'vms/newsEvents'), orderByChild('visibility'), equalTo('public')),
    ],
    () => loadData({ silent: true }),
    [ctx.district?.districtId, ctx.mandal?.mandalId, ctx.panchayat?.panchayatId],
    { enabled: !(ctx.hasRouteContext && ctx.loading) }
  );

  const districtOptions = useMemo(() => {
    const set = new Set(state.items.map((i) => i.districtName).filter(Boolean));
    return ['All', ...Array.from(set)];
  }, [state.items]);

  const categoryOptions = useMemo(() => ANNOUNCEMENT_CATEGORIES, []);

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return state.items.filter((item) => {
      if (selectedCategory !== 'All' && item.category !== selectedCategory) return false;
      if (!ctx.hasRouteContext && selectedDistrict !== 'All' && item.districtName !== selectedDistrict) {
        return false;
      }
      if (!q) return true;
      const hay = `${item.title || ''} ${item.description || ''} ${item.issuingAuthority || ''} ${
        item.villageName || ''
      } ${item.mandalName || ''} ${item.districtName || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [state.items, selectedCategory, selectedDistrict, searchTerm, ctx.hasRouteContext]);

  const buildDetailPath = (item) => {
    return ctx.portalBaseUrl
      ? `${ctx.portalBaseUrl}/announcements/${encodeURIComponent(item.recordId)}`
      : `/public/announcements/${encodeURIComponent(item.recordId)}`;
  };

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
        eyebrow="Public Notices & Circulars"
        title="Announcements"
        description={
          ctx.panchayat?.panchayatName
            ? `Published government, Panchayat, and emergency announcements for ${ctx.panchayat.panchayatName}.`
            : 'Published government announcements, scheme updates, emergency alerts, and village notices across Andhra Pradesh.'
        }
      />

      <section className="py-5 sm:py-7">
        <div className="mx-auto max-w-7xl space-y-6 px-4 sm:px-6 lg:px-8">
          {/* Compact Search Icon + Filter Icon Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E2E8F0] bg-white px-4 py-3 shadow-2xs">
            <p className="text-xs font-semibold text-[#64748B]">
              Showing <span className="font-bold text-[#166534]">{filtered.length}</span> of {state.items.length}
            </p>

            <CompactSearchFilterBar
              searchTerm={searchTerm}
              onSearchChange={setSearchTerm}
              searchPlaceholder="Search announcements by title, keyword, or authority..."
              secondaryFilter={
                !ctx.hasRouteContext
                  ? {
                      label: 'District',
                      options: districtOptions,
                      selectedValue: selectedDistrict,
                      onChange: setSelectedDistrict,
                    }
                  : null
              }
              filterOptions={categoryOptions}
              selectedFilter={selectedCategory}
              onFilterChange={setSelectedCategory}
              filterLabel="Filter"
            />
          </div>

          {/* Content */}
          {state.loading ? (
            <Loading label="Loading published announcements..." />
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
                <BellOff className="h-6 w-6" aria-hidden="true" />
              </div>
              <h2 className="mt-4 text-lg font-bold text-[#1E293B]">
                No Active Announcements Published
              </h2>
              <p className="mx-auto mt-2 max-w-md text-sm text-[#64748B]">
                Verified and published non-expired announcements for this filter will appear here automatically.
              </p>
              <div className="mt-5 flex justify-center gap-3">
                {(selectedCategory !== 'All' || searchTerm) && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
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
                const isImportant =
                  item.isImportant ||
                  item.category === 'Emergency Announcements' ||
                  item.category === 'Important Administrative Notices';
                const attachmentCount =
                  (item.attachments?.images?.length || 0) +
                  (item.attachments?.documents?.length || 0);
                const coverImage = item.attachments?.images?.[0]?.publicImageUrl || item.imageUrl || null;
                const authority = item.issuingAuthority || item.organizingAuthority;

                return (
                  <article
                    key={`${item.itemKind}_${item.recordId}`}
                    className={`flex flex-col justify-between overflow-hidden rounded-2xl border bg-white/95 p-6 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${
                      isImportant
                        ? 'border-amber-300 ring-1 ring-amber-200'
                        : 'border-[#E2E8F0] hover:border-[#166534]/35'
                    }`}
                  >
                    <div>
                      {coverImage && (
                        <img
                          src={coverImage}
                          alt={item.title}
                          className="mb-4 h-40 w-full rounded-xl object-cover border border-[#E2E8F0]"
                        />
                      )}
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide ${
                            isImportant
                              ? 'bg-amber-100 text-amber-900'
                              : 'bg-emerald-50 text-[#166534]'
                          }`}
                        >
                          {isImportant && <AlertTriangle className="h-3 w-3" aria-hidden="true" />}
                          {item.category || (item.itemKind === 'news' ? 'News & Events' : 'Announcement')}
                        </span>

                        {isImportant && (
                          <span className="rounded-full bg-red-50 px-2 py-0.5 text-[10px] font-bold uppercase text-red-700 ring-1 ring-red-200">
                            Important
                          </span>
                        )}
                      </div>

                      {item.externalUrl && !String(item.externalLinkLabel || '').trim() ? (
                        <h2 className="mt-4 text-base font-bold sm:text-lg">
                          <a
                            href={item.externalUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 text-[#0B4EA2] hover:text-[#083D80] hover:underline"
                          >
                            <span>{item.title}</span>
                            <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
                          </a>
                        </h2>
                      ) : (
                        <h2 className="mt-4 text-base font-bold text-[#1E293B] sm:text-lg">
                          {item.title}
                        </h2>
                      )}

                      {item.description && (
                        <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-[#64748B]">
                          {item.description}
                        </p>
                      )}

                      <div className="mt-4 space-y-1.5 text-xs text-[#475569]">
                        <p className="flex items-center gap-1.5">
                          <Calendar className="h-3.5 w-3.5 text-[#F59E0B]" aria-hidden="true" />
                          <span>
                            {item.eventDate
                              ? `Event: ${formatShortDate(item.eventDate)}`
                              : `Published: ${formatShortDate(item.publishedAt || item.createdAt)}`}
                            {item.expiryAt ? ` • Valid until ${formatShortDate(item.expiryAt)}` : ''}
                          </span>
                        </p>
                        {authority && (
                          <p className="flex items-center gap-1.5">
                            <Building2 className="h-3.5 w-3.5 text-[#166534]" aria-hidden="true" />
                            <span>{authority}</span>
                          </p>
                        )}
                        <p className="flex items-center gap-1.5">
                          <MapPin className="h-3.5 w-3.5 text-[#166534]" aria-hidden="true" />
                          <span>
                            {item.eventLocation ? `${item.eventLocation} • ` : ''}
                            {[item.villageName, item.mandalName, item.districtName]
                              .filter(Boolean)
                              .join(', ')}
                          </span>
                        </p>
                      </div>
                    </div>

                    <div className="mt-5 flex items-center justify-between border-t border-[#E2E8F0] pt-4">
                      {item.externalUrl && String(item.externalLinkLabel || '').trim() ? (
                        <a
                          href={item.externalUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#0B4EA2] hover:underline"
                        >
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{item.externalLinkLabel}</span>
                        </a>
                      ) : attachmentCount > 0 ? (
                        <a
                          href={resolvePublicMediaUrl(
                            item.attachments?.documents?.[0]?.publicUrl,
                            item.attachments?.documents?.[0]?.fileId
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#166534] hover:underline"
                        >
                          <Paperclip className="h-3.5 w-3.5" aria-hidden="true" />
                          Open PDF ({attachmentCount})
                        </a>
                      ) : (
                        <span className="text-[11px] font-semibold uppercase text-[#166534]">
                          Notice
                        </span>
                      )}

                      {Boolean(String(item.description || '').trim()) && (
                        <Link
                          to={buildDetailPath(item)}
                          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#166534] hover:text-[#14532D]"
                        >
                          <span>View Details</span>
                          <ArrowRight className="h-4 w-4" aria-hidden="true" />
                        </Link>
                      )}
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

export default AnnouncementsPage;
