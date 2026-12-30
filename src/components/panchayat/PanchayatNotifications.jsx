import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BellOff,
  FileText,
  Megaphone,
  Pin,
  Sparkles,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import newBadgeGif from '../../assets/images/new-badge.gif';
import { Button } from '../common/Button';
import { useAutoTranslate } from '../../hooks/useAutoTranslate';
import { resolvePublicMediaUrl } from '../../utils/mediaUrl';

function formatDateLabel(dateValue) {
  if (!dateValue) return 'Published';
  const parsed = Date.parse(dateValue);
  if (Number.isNaN(parsed)) return String(dateValue);
  return new Date(parsed).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function parseCalendarParts(dateValue) {
  const ts = dateValue ? Date.parse(dateValue) : Number.NaN;
  if (Number.isNaN(ts)) {
    return { month: 'NOTICE', day: '—', year: '2026', dateKey: '', ts: 0 };
  }
  const d = new Date(ts);
  const day = String(d.getDate()).padStart(2, '0');
  const month = d.toLocaleDateString('en-IN', { month: 'short' }).toUpperCase();
  const year = String(d.getFullYear());
  const dateKey = `${year}-${String(d.getMonth() + 1).padStart(2, '0')}-${day}`;
  return { month, day, year, dateKey, ts };
}

export function PanchayatNotifications({
  notifications = [],
  newsEvents = [],
  aboutHighlights = '',
  panchayatName,
  portalBaseUrl = '',
  isLoading = false,
}) {
  const [pauseAutoScroll, setPauseAutoScroll] = useState(false);
  const [scrollMetrics, setScrollMetrics] = useState({ boxHeight: 290, duration: 15 });
  const viewportRef = useRef(null);
  const trackRef = useRef(null);
  const navigate = useNavigate();
  const { t } = useAutoTranslate();

  const resolvePdfUrl = (item) => {
    const firstDoc = item?.attachments?.documents?.[0];
    if (firstDoc?.publicUrl) return resolvePublicMediaUrl(firstDoc.publicUrl, firstDoc.fileId);
    if (firstDoc?.fileId) return resolvePublicMediaUrl('', firstDoc.fileId);
    if (Array.isArray(item?.attachments)) {
      const legacyDoc = item.attachments.find((a) => a?.publicUrl || a?.fileId);
      if (legacyDoc?.publicUrl) return resolvePublicMediaUrl(legacyDoc.publicUrl, legacyDoc.fileId);
      if (legacyDoc?.fileId) return resolvePublicMediaUrl('', legacyDoc.fileId);
    }
    return item?.attachmentUrl ? resolvePublicMediaUrl(item.attachmentUrl) : null;
  };

  const handleHomepageAnnouncementClick = (item) => {
    const linkUrl = String(item?.externalUrl || '').trim();
    const pdfUrl = resolvePdfUrl(item);
    const hasDescription = Boolean(String(item?.description || '').trim());
    const recId = item?.recordId || item?.notificationId;

    // Text-only announcement with no description, no link, and no PDF -> do not respond
    if (!hasDescription && !linkUrl && !pdfUrl) {
      return;
    }

    if (pdfUrl) {
      window.open(pdfUrl, '_blank', 'noopener,noreferrer');
    }

    if (linkUrl) {
      window.open(linkUrl, '_blank', 'noopener,noreferrer');
    }

    if (hasDescription && recId) {
      const targetUrl = portalBaseUrl
        ? `${portalBaseUrl}/announcements/${encodeURIComponent(recId)}`
        : `/public/announcements/${encodeURIComponent(recId)}`;
      navigate(targetUrl);
    }
  };

  const sortedAnnouncements = useMemo(() => {
    return [...notifications].sort(
      (a, b) =>
        (Date.parse(b.publishedAt || b.createdAt || 0) || 0) -
        (Date.parse(a.publishedAt || a.createdAt || 0) || 0)
    );
  }, [notifications]);

  // Display ONLY latest 6 unique announcements (no duplicated rows)
  const latestSixAnnouncements = sortedAnnouncements.slice(0, 6);

  const newestParts = useMemo(
    () =>
      latestSixAnnouncements.length > 0
        ? parseCalendarParts(
            latestSixAnnouncements[0].publishedAt || latestSixAnnouncements[0].createdAt
          )
        : { dateKey: '', ts: 0 },
    [latestSixAnnouncements]
  );

  // Measure viewport and track heights so announcements scroll cleanly from bottom until 100% leaves top
  useEffect(() => {
    const viewport = viewportRef.current;
    const track = trackRef.current;
    if (!viewport || !track) return undefined;

    const updateMetrics = () => {
      const boxHeight = Math.max(200, Math.round(viewport.clientHeight || 290));
      const trackHeight = Math.max(80, Math.round(track.scrollHeight || 160));
      const duration = Math.max(10, Number(((boxHeight + trackHeight) / 34).toFixed(1)));
      setScrollMetrics({ boxHeight, duration });
    };

    updateMetrics();

    if (typeof ResizeObserver === 'function') {
      const observer = new ResizeObserver(updateMetrics);
      observer.observe(viewport);
      observer.observe(track);
      return () => observer.disconnect();
    }

    window.addEventListener('resize', updateMetrics);
    return () => window.removeEventListener('resize', updateMetrics);
  }, [latestSixAnnouncements.length, isLoading]);

  // Right column: Village Spotlight & Important Reminders (Meeting highlights, Gram Sabha, Emergency & Important Notices)
  const highlightsList = useMemo(() => {
    const list = [];
    const seen = new Set();

    const pushHighlight = (item, badge) => {
      const id = item.recordId || item.notificationId || item.title;
      if (!item?.title || seen.has(id)) return;
      seen.add(id);
      list.push({ ...item, _highlightBadge: badge });
    };

    // 1. Important / Emergency / Meeting announcements first
    notifications
      .filter(
        (n) =>
          n?.isImportant ||
          /emergency|meeting|gram sabha|important/i.test(
            `${n?.category || ''} ${n?.title || ''}`
          )
      )
      .forEach((n) => pushHighlight(n, n.category || 'Important Notice'));

    // 2. Latest published News & Events (Gram Sabha, Public Meetings, Programmes)
    (Array.isArray(newsEvents) ? newsEvents : []).slice(0, 6).forEach((ev) => {
      pushHighlight(ev, ev.category || 'Meeting & Event');
    });

    // 3. Optional About Panchayat Highlights note if configured
    if (aboutHighlights && String(aboutHighlights).trim()) {
      pushHighlight(
        {
          notificationId: 'panchayat-about-highlight',
          title: `${panchayatName || 'Panchayat'} Key Highlights`,
          description: String(aboutHighlights).trim(),
          publishedAt: null,
        },
        'Village Highlight'
      );
    }

    return list.slice(0, 6);
  }, [notifications, newsEvents, aboutHighlights, panchayatName]);

  const announcementsRoute = portalBaseUrl
    ? `${portalBaseUrl}/announcements`
    : '/public/announcements';

  return (
    <section
      id="panchayat-notifications"
      className="scroll-mt-24 border-b border-emerald-900/10 bg-transparent py-6 sm:py-8"
    >
      <div className="mx-auto max-w-[1440px] px-3 sm:px-5 lg:px-6">
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* LEFT COLUMN: Latest Announcements (Fixed Height + Left Calendar Date Tile + Vertical Scroll) */}
          <div className="flex flex-col rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm h-[360px] lg:col-span-7 lg:h-[420px]">
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3.5">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-emerald-100 bg-emerald-50 text-[#166534]">
                  <Megaphone className="h-4.5 w-4.5" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-lg font-extrabold tracking-tight text-slate-900 sm:text-xl">
                    {t('Announcements')}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {t(`Latest 6 official announcements & notices for ${panchayatName || 'this Panchayat'}.`)}
                  </p>
                </div>
              </div>

              <div className="hidden items-center gap-2 sm:flex">
                <Button
                  variant="primary"
                  size="sm"
                  rightIcon={ArrowRight}
                  onClick={() => navigate(announcementsRoute)}
                >
                  {t('View All')}
                </Button>
              </div>
            </div>

            {isLoading ? (
              <div className="mt-4 flex-1 min-h-0 space-y-2.5 overflow-hidden">
                {[1, 2, 3].map((n) => (
                  <div
                    key={n}
                    className="h-20 animate-pulse rounded-xl border border-slate-200 bg-slate-50"
                  />
                ))}
              </div>
            ) : latestSixAnnouncements.length === 0 ? (
              <div className="mt-4 flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-8 text-center">
                <BellOff className="h-8 w-8 text-slate-400" aria-hidden="true" />
                <h3 className="mt-3 text-sm font-bold text-slate-800">
                  {t('No Published Announcements Yet')}
                </h3>
                <p className="mt-1 max-w-sm text-xs text-slate-500">
                  {t('Published official announcements and circulars will appear here automatically.')}
                </p>
              </div>
            ) : (
              <div
                ref={viewportRef}
                onMouseEnter={() => setPauseAutoScroll(true)}
                onMouseLeave={() => setPauseAutoScroll(false)}
                onTouchStart={() => setPauseAutoScroll(true)}
                onTouchEnd={() => setPauseAutoScroll(false)}
                className="relative mt-3.5 flex-1 min-h-0 overflow-hidden"
                style={{
                  '--vms-box-h': `${scrollMetrics.boxHeight}px`,
                  '--vms-scroll-duration': `${scrollMetrics.duration}s`,
                  maskImage:
                    'linear-gradient(to bottom, transparent 0%, #000 4%, #000 96%, transparent 100%)',
                  WebkitMaskImage:
                    'linear-gradient(to bottom, transparent 0%, #000 4%, #000 96%, transparent 100%)',
                }}
              >
                <div
                  ref={trackRef}
                  className="vms-vertical-cycle-track space-y-2.5 py-0.5"
                  style={{
                    animationPlayState: pauseAutoScroll ? 'paused' : 'running',
                  }}
                >
                  {latestSixAnnouncements.map((item, idx) => {
                  const linkUrl = String(item?.externalUrl || '').trim();
                  const linkLabel = String(item?.externalLinkLabel || '').trim();
                  const pdfUrl = resolvePdfUrl(item);
                  const hasDescription = Boolean(String(item?.description || '').trim());
                  const recId = item?.recordId || item?.notificationId;
                  const detailUrl =
                    hasDescription && recId
                      ? portalBaseUrl
                        ? `${portalBaseUrl}/announcements/${encodeURIComponent(recId)}`
                        : `/public/announcements/${encodeURIComponent(recId)}`
                      : null;

                  const dateParts = parseCalendarParts(item.publishedAt || item.createdAt);
                  const isNewNotification =
                    idx < 2 ||
                    (newestParts.dateKey && dateParts.dateKey === newestParts.dateKey) ||
                    (newestParts.ts > 0 &&
                      dateParts.ts > 0 &&
                      Math.abs(dateParts.ts - newestParts.ts) < 60_000);

                  const handleCardClick = () => {
                    if (pdfUrl) {
                      window.open(pdfUrl, '_blank', 'noopener,noreferrer');
                    }
                    if (detailUrl) {
                      navigate(detailUrl);
                    }
                  };

                  const cardInteractive = Boolean(pdfUrl || detailUrl);

                  return (
                    <article
                      key={item.notificationId || item.recordId || idx}
                      onClick={cardInteractive ? handleCardClick : undefined}
                      className={`group flex min-h-[48px] items-center gap-3 rounded-xl border border-slate-200/90 bg-white px-3 py-2 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-all duration-200 ${
                        cardInteractive
                          ? 'cursor-pointer hover:border-emerald-300 hover:bg-emerald-50/25 hover:shadow-sm'
                          : 'cursor-default hover:border-slate-300/90'
                      }`}
                    >
                      {/* Left Side Compact 3-Tier Calendar Badge: Month Top, Date Middle, Year Bottom */}
                      <div
                        className="flex w-[46px] shrink-0 flex-col overflow-hidden rounded-lg border border-slate-200/90 bg-white text-center shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
                        aria-label={`Published ${dateParts.day} ${dateParts.month} ${dateParts.year}`}
                      >
                        <div className="border-b border-emerald-100/90 bg-emerald-50 py-[2px] text-[8.5px] font-extrabold uppercase tracking-[0.12em] text-[#166534]">
                          {dateParts.month}
                        </div>
                        <div className="bg-white py-[3px] text-[15px] font-extrabold leading-none tracking-tight text-slate-900">
                          {dateParts.day}
                        </div>
                        <div className="border-t border-slate-100 bg-slate-50 py-[1.5px] text-[8.5px] font-semibold tracking-wider text-slate-500">
                          {dateParts.year}
                        </div>
                      </div>

                      {/* Right Side Notification Title + Inline "NEW" GIF immediately after text + Optional Link Label / PDF Cue */}
                      <div className="min-w-0 flex-1">
                        <div>
                          {linkUrl && !linkLabel ? (
                            <a
                              href={linkUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="text-[14px] font-semibold leading-snug text-red-600 transition-colors hover:text-red-700 hover:underline"
                            >
                              {t(item.title, item.titleTe)}
                              {isNewNotification && (
                                <img
                                  src={newBadgeGif}
                                  alt="NEW"
                                  className="ml-1.5 inline-block h-4.5 w-auto align-middle select-none"
                                />
                              )}
                            </a>
                          ) : (
                            <h3
                              className={`text-[14px] font-semibold leading-snug text-slate-800 transition-colors ${
                                cardInteractive ? 'group-hover:text-[#166534]' : ''
                              }`}
                            >
                              {t(item.title, item.titleTe)}
                              {isNewNotification && (
                                <img
                                  src={newBadgeGif}
                                  alt="NEW"
                                  className="ml-1.5 inline-block h-4.5 w-auto align-middle select-none"
                                />
                              )}
                            </h3>
                          )}
                        </div>

                        {(pdfUrl || (linkUrl && linkLabel)) && (
                          <div className="mt-1 flex flex-wrap items-center gap-2">
                            {pdfUrl && (
                              <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200/80 bg-emerald-50/70 px-2 py-0.5 text-[10px] font-semibold text-[#166534]">
                                <FileText className="h-3 w-3" aria-hidden="true" />
                                PDF Notice
                              </span>
                            )}
                            {linkUrl && linkLabel && (
                              <a
                                href={linkUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                className="text-[11px] font-semibold text-red-600 transition-colors hover:text-red-700 hover:underline"
                              >
                                {linkLabel}
                              </a>
                            )}
                          </div>
                        )}
                      </div>
                    </article>
                  );
                })}
                </div>
              </div>
            )}
          </div>

          {/* RIGHT COLUMN: Key Highlights & Important Reminders (Desktop equals Announcements height; Mobile auto-sizes to content) */}
          <div className="flex flex-col rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm h-auto lg:col-span-5 lg:h-[420px]">
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3.5">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-amber-200/80 bg-amber-50 text-[#D97706]">
                  <Sparkles className="h-4.5 w-4.5" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-lg font-extrabold tracking-tight text-slate-900 sm:text-xl">
                    {t('Key Highlights & Reminders')}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {t('Meeting highlights, Gram Sabha dates & important notices to remember.')}
                  </p>
                </div>
              </div>
            </div>

            {isLoading ? (
              <div className="mt-4 space-y-2.5">
                {[1, 2].map((n) => (
                  <div
                    key={n}
                    className="h-24 animate-pulse rounded-xl border border-amber-200/60 bg-slate-50"
                  />
                ))}
              </div>
            ) : highlightsList.length === 0 ? (
              <div className="mt-4 flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-amber-300/80 bg-amber-50/25 p-8 text-center">
                <Pin className="h-7 w-7 text-[#D97706]" aria-hidden="true" />
                <h3 className="mt-3 text-sm font-bold text-slate-800">
                  {t('No Highlights Pinned Yet')}
                </h3>
                <p className="mt-1 max-w-xs text-xs text-slate-500">
                  {t('Gram Sabha meeting highlights and key citizen reminders published by staff will appear here.')}
                </p>
              </div>
            ) : (
              <div className="mt-3.5 flex-1 min-h-0 space-y-2.5 overflow-y-auto pr-1">
                {highlightsList.map((item, idx) => {
                  const linkUrl = String(item?.externalUrl || '').trim();
                  const pdfUrl = resolvePdfUrl(item);
                  const hasDescription = Boolean(String(item?.description || '').trim());
                  const isInteractive = hasDescription || Boolean(linkUrl) || Boolean(pdfUrl);

                  return (
                    <article
                      key={item.recordId || item.notificationId || idx}
                      onClick={isInteractive ? () => handleHomepageAnnouncementClick(item) : undefined}
                      className={`group rounded-xl border border-amber-200/80 bg-amber-50/25 px-3.5 py-3 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-all duration-200 ${
                        isInteractive
                          ? 'cursor-pointer hover:border-amber-300 hover:bg-amber-50/50 hover:shadow-sm'
                          : 'cursor-default'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1 rounded-md border border-amber-200/80 bg-amber-100/80 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-900">
                          <Pin className="h-3 w-3 text-[#D97706]" aria-hidden="true" />
                          {t(item._highlightBadge || 'Highlight')}
                        </span>
                        {(item.eventDate || item.publishedAt) && (
                          <span className="text-[11px] font-semibold text-slate-500">
                            {formatDateLabel(item.eventDate || item.publishedAt)}
                          </span>
                        )}
                      </div>

                      <h3 className="mt-2 text-[14px] font-semibold leading-snug text-slate-800 group-hover:text-[#166534]">
                        {t(item.title, item.titleTe)}
                      </h3>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

export default PanchayatNotifications;
