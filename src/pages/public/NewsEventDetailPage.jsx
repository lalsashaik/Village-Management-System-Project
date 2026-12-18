import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Building2,
  Calendar,
  Download,
  FileText,
  Layers,
  MapPin,
} from 'lucide-react';
import { Loading } from '../../components/common/Loading';
import { Button } from '../../components/common/Button';
import { useOptionalPanchayatContext } from '../../hooks/useOptionalPanchayatContext';
import { fetchPublicNewsEvents } from '../../services/editorialService';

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

export function NewsEventDetailPage() {
  const { recordId } = useParams();
  const navigate = useNavigate();
  const ctx = useOptionalPanchayatContext();

  const [state, setState] = useState({ loading: true, item: null });

  const backPath = ctx.portalBaseUrl
    ? `${ctx.portalBaseUrl}/news-events`
    : '/public/news-events';

  useEffect(() => {
    let active = true;
    fetchPublicNewsEvents()
      .then((res) => {
        if (!active) return;
        const found = (res.items || []).find((i) => i.recordId === recordId);
        setState({ loading: false, item: found || null });
      })
      .catch(() => {
        if (active) setState({ loading: false, item: null });
      });
    return () => {
      active = false;
    };
  }, [recordId]);

  if (state.loading) {
    return <Loading fullScreen label="Loading article details..." />;
  }

  if (!state.item) {
    return (
      <section className="mx-auto max-w-3xl px-4 py-16 text-center">
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-8 shadow-sm">
          <h1 className="text-xl font-bold text-[#1E293B]">News or Event Not Found</h1>
          <p className="mt-2 text-sm text-[#64748B]">
            This record may be archived or awaiting approval and publication.
          </p>
          <div className="mt-6">
            <Button variant="primary" size="sm" leftIcon={ArrowLeft} onClick={() => navigate(backPath)}>
              Back to News &amp; Events
            </Button>
          </div>
        </div>
      </section>
    );
  }

  const item = state.item;
  const images = item.attachments?.images || [];
  const documents = item.attachments?.documents || [];

  return (
    <article className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-6">
        <Button variant="secondary" size="sm" leftIcon={ArrowLeft} onClick={() => navigate(backPath)}>
          Back to News &amp; Events
        </Button>
      </div>

      <div className="rounded-3xl border border-[#E2E8F0] bg-white/95 p-6 shadow-sm sm:p-10">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold uppercase text-[#166534]">
            {item.recordType === 'event' ? 'Event' : 'News'}
          </span>
          <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-900">
            {item.category}
          </span>
        </div>

        <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-[#1E293B] sm:text-3xl">
          {item.title}
        </h1>

        <div className="mt-5 grid grid-cols-1 gap-3 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-xs sm:grid-cols-2 lg:grid-cols-4">
          {item.eventDate && (
            <div className="flex items-start gap-2">
              <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-[#F59E0B]" aria-hidden="true" />
              <div>
                <p className="font-bold text-[#475569]">Event Date</p>
                <p className="text-[#1E293B]">{formatDateLabel(item.eventDate)}</p>
              </div>
            </div>
          )}

          <div className="flex items-start gap-2">
            <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-[#166534]" aria-hidden="true" />
            <div>
              <p className="font-bold text-[#475569]">Published Date</p>
              <p className="text-[#1E293B]">{formatDateLabel(item.publishedAt || item.createdAt)}</p>
            </div>
          </div>

          <div className="flex items-start gap-2">
            <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-[#166534]" aria-hidden="true" />
            <div>
              <p className="font-bold text-[#475569]">Organizing Authority</p>
              <p className="text-[#1E293B]">
                {item.organizingAuthority || item.issuingAuthority || 'Gram Secretariat'}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-2">
            <Layers className="mt-0.5 h-4 w-4 shrink-0 text-[#166534]" aria-hidden="true" />
            <div>
              <p className="font-bold text-[#475569]">Department</p>
              <p className="text-[#1E293B]">{item.relatedDepartment || item.department || 'General'}</p>
            </div>
          </div>

          <div className="flex items-start gap-2 sm:col-span-2 lg:col-span-4">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#F59E0B]" aria-hidden="true" />
            <div>
              <p className="font-bold text-[#475569]">Venue &amp; Location</p>
              <p className="text-[#1E293B]">
                {[item.eventLocation, item.villageName, item.mandalName, item.districtName]
                  .filter(Boolean)
                  .join(' • ')}
              </p>
            </div>
          </div>
        </div>

        <div className="mt-6 whitespace-pre-line text-base leading-relaxed text-[#334155]">
          {item.description}
        </div>

        {images.length > 0 && (
          <section className="mt-8 border-t border-[#E2E8F0] pt-6">
            <h2 className="text-base font-bold text-[#1E293B]">Photo Gallery</h2>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              {images.map((img) => (
                <div
                  key={img.fileId}
                  className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC]"
                >
                  <img
                    src={img.publicUrl || `/api/drive/public/media/${encodeURIComponent(img.fileId)}`}
                    alt={img.fileName}
                    loading="lazy"
                    className="max-h-80 w-full object-cover"
                  />
                  <p className="px-3 py-2 text-xs font-medium text-[#475569]">{img.fileName}</p>
                </div>
              ))}
            </div>
          </section>
        )}

        {documents.length > 0 && (
          <section className="mt-8 border-t border-[#E2E8F0] pt-6">
            <h2 className="text-base font-bold text-[#1E293B]">Documents &amp; Circulars</h2>
            <div className="mt-3 space-y-2.5">
              {documents.map((doc) => (
                <a
                  key={doc.fileId}
                  href={doc.publicUrl || `/api/drive/public/media/${encodeURIComponent(doc.fileId)}`}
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

        {(item.publishedByName || item.uploadedByName) && (
          <div className="mt-8 flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] pt-4 text-xs text-[#64748B]">
            <span>
              Published by:{' '}
              <strong className="text-[#1E293B]">
                {item.publishedByName || item.uploadedByName}
              </strong>
              {(item.publishedByEmployeeId || item.uploadedByEmployeeId) && (
                <span className="ml-1.5 font-mono text-[#166534]">
                  (ID: {item.publishedByEmployeeId || item.uploadedByEmployeeId})
                </span>
              )}
            </span>
          </div>
        )}
      </div>
    </article>
  );
}

export default NewsEventDetailPage;
