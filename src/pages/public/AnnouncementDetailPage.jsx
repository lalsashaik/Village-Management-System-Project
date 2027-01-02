import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { equalTo, orderByChild, query, ref } from 'firebase/database';
import { database } from '../../config/firebase';
import { useRealtimeSync } from '../../hooks/useRealtimeSync';
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  Calendar,
  Download,
  ExternalLink,
  FileText,
  MapPin,
} from 'lucide-react';
import { Loading } from '../../components/common/Loading';
import { Button } from '../../components/common/Button';
import { useOptionalPanchayatContext } from '../../hooks/useOptionalPanchayatContext';
import { useAutoTranslate } from '../../hooks/useAutoTranslate';
import { fetchPublicAnnouncements, fetchPublicNewsEvents } from '../../services/editorialService';
import { getDriveFallbackThumbnailUrl, resolvePublicMediaUrl } from '../../utils/mediaUrl';

function formatDateLabel(iso) {
  if (!iso) return '—';
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return String(iso);
  return new Date(ms).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

export function AnnouncementDetailPage() {
  const { recordId } = useParams();
  const navigate = useNavigate();
  const ctx = useOptionalPanchayatContext();
  const { t } = useAutoTranslate();

  const [state, setState] = useState({ loading: true, item: null });

  const backPath = ctx.portalBaseUrl
    ? `${ctx.portalBaseUrl}/announcements`
    : '/public/announcements';

  const loadDetail = useCallback(
    async ({ silent = false } = {}) => {
      try {
        const ctxItems = [
          ...(Array.isArray(ctx?.data?.notifications) ? ctx.data.notifications : []),
          ...(Array.isArray(ctx?.data?.newsEvents) ? ctx.data.newsEvents : []),
        ];
        const fromCtx = ctxItems.find(
          (i) => i.recordId === recordId || i.notificationId === recordId
        );
        if (fromCtx) {
          setState({ loading: false, item: fromCtx });
          return;
        }

        const [annRes, newsRes] = await Promise.all([
          fetchPublicAnnouncements(),
          fetchPublicNewsEvents(),
        ]);
        const merged = [...(annRes.items || []), ...(newsRes.items || [])];
        const found = merged.find(
          (i) => i.recordId === recordId || i.notificationId === recordId
        );
        setState({ loading: false, item: found || null });
      } catch {
        if (!silent) setState({ loading: false, item: null });
      }
    },
    [recordId, ctx?.data?.notifications, ctx?.data?.newsEvents]
  );

  useEffect(() => {
    loadDetail({ silent: false });
  }, [loadDetail]);

  useRealtimeSync(
    () => [
      query(ref(database, 'vms/notifications'), orderByChild('visibility'), equalTo('public')),
      query(ref(database, 'vms/newsEvents'), orderByChild('visibility'), equalTo('public')),
    ],
    () => loadDetail({ silent: true }),
    [recordId]
  );

  if (state.loading) {
    return <Loading fullScreen label="Loading announcement details..." />;
  }

  if (!state.item) {
    return (
      <section className="mx-auto max-w-3xl px-4 py-16 text-center">
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-8 shadow-sm">
          <h1 className="text-xl font-bold text-[#1E293B]">
            Announcement Not Found or Expired
          </h1>
          <p className="mt-2 text-sm text-[#64748B]">
            This announcement may have expired, been archived, or is awaiting publication.
          </p>
          <div className="mt-6">
            <Button variant="primary" size="sm" leftIcon={ArrowLeft} onClick={() => navigate(backPath)}>
              Back to Announcements
            </Button>
          </div>
        </div>
      </section>
    );
  }

  const item = state.item;
  const images = item.attachments?.images || [];
  const documents = item.attachments?.documents || [];
  const isImportant =
    item.isImportant ||
    item.category === 'Emergency Announcements' ||
    item.category === 'Important Administrative Notices';

  return (
    <article className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="rounded-3xl border border-[#E2E8F0] bg-white/95 p-6 shadow-sm sm:p-10">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold uppercase ${
              isImportant ? 'bg-amber-100 text-amber-900' : 'bg-emerald-50 text-[#166534]'
            }`}
          >
            {isImportant && <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />}
            {item.category}
          </span>
          <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold uppercase text-[#166534]">
            Published
          </span>
        </div>

        <div className="mt-4 flex items-start gap-3">
          <button
            type="button"
            onClick={() => navigate(backPath)}
            aria-label="Back"
            title="Back"
            className="mt-1 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-[#166534] hover:border-[#166534] hover:bg-emerald-50 cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#1E293B] sm:text-3xl">
            {t(item.title, item.titleTe)}
          </h1>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-xs sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex items-start gap-2">
            <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-[#F59E0B]" aria-hidden="true" />
            <div>
              <p className="font-bold text-[#475569]">Published Date</p>
              <p className="text-[#1E293B]">{formatDateLabel(item.publishedAt || item.createdAt)}</p>
            </div>
          </div>

          <div className="flex items-start gap-2">
            <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-[#166534]" aria-hidden="true" />
            <div>
              <p className="font-bold text-[#475569]">Expiry Date</p>
              <p className="text-[#1E293B]">{item.expiryAt ? formatDateLabel(item.expiryAt) : 'No Expiry'}</p>
            </div>
          </div>

          <div className="flex items-start gap-2">
            <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-[#166534]" aria-hidden="true" />
            <div>
              <p className="font-bold text-[#475569]">Issuing Authority</p>
              <p className="text-[#1E293B]">{item.issuingAuthority || 'Panchayat Secretariat'}</p>
            </div>
          </div>

          <div className="flex items-start gap-2">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#166534]" aria-hidden="true" />
            <div>
              <p className="font-bold text-[#475569]">Location</p>
              <p className="text-[#1E293B]">
                {[item.villageName, item.mandalName, item.districtName].filter(Boolean).join(', ')}
              </p>
            </div>
          </div>
        </div>

        {(item.description || item.descriptionTe) && (
          <div className="mt-6 whitespace-pre-line text-base leading-relaxed text-[#334155]">
            {t(item.description, item.descriptionTe)}
          </div>
        )}

        {/* Supporting Images */}
        {images.length > 0 && (
          <section className="mt-8 border-t border-[#E2E8F0] pt-6">
            <h2 className="text-base font-bold text-[#1E293B]">Supporting Images</h2>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              {images.map((img) => (
                <div
                  key={img.fileId}
                  className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC]"
                >
                  <img
                    src={resolvePublicMediaUrl(img.publicUrl, img.fileId)}
                    alt={img.fileName}
                    loading="lazy"
                    onError={(e) => {
                      const thumb = getDriveFallbackThumbnailUrl(img.publicUrl, img.fileId);
                      if (thumb && !e.currentTarget.dataset.thumbTried) {
                        e.currentTarget.dataset.thumbTried = '1';
                        e.currentTarget.src = thumb;
                      }
                    }}
                    className="max-h-80 w-full object-cover"
                  />
                  <p className="px-3 py-2 text-xs font-medium text-[#475569]">{img.fileName}</p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Official External Link Attachment */}
        {item.externalUrl && (
          <section className="mt-8 border-t border-[#E2E8F0] pt-6">
            <h2 className="text-base font-bold text-[#1E293B]">Official External Link</h2>
            <div className="mt-3">
              <a
                href={item.externalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-xl border border-[#0B4EA2]/30 bg-sky-50 px-4 py-3 text-sm font-semibold text-[#0B4EA2] transition-colors hover:bg-sky-100"
              >
                <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{item.externalLinkLabel || item.externalUrl}</span>
              </a>
            </div>
          </section>
        )}

        {/* Supporting PDFs & Documents */}
        {documents.length > 0 && (
          <section className="mt-8 border-t border-[#E2E8F0] pt-6">
            <h2 className="text-base font-bold text-[#1E293B]">Supporting Documents</h2>
            <div className="mt-3 space-y-2.5">
              {documents.map((doc) => (
                <a
                  key={doc.fileId}
                  href={resolvePublicMediaUrl(doc.publicUrl, doc.fileId)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3 text-sm font-semibold text-[#166534] transition-colors hover:border-[#166534]/40 hover:bg-emerald-50/60"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <FileText className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{doc.fileName}</span>
                  </span>
                  <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
                </a>
              ))}
            </div>
          </section>
        )}
      </div>
    </article>
  );
}

export default AnnouncementDetailPage;
