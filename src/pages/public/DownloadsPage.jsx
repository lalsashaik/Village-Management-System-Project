import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Download,
  ExternalLink,
  FileCheck2,
  FileText,
  FolderOpen,
  Megaphone,
  RefreshCw,
  Search,
} from 'lucide-react';
import { useNavigate, useOutletContext, useParams } from 'react-router-dom';
import { ref, get, query, orderByChild, equalTo } from 'firebase/database';
import { database } from '../../config/firebase';
import { Button } from '../../components/common/Button';
import { Loading } from '../../components/common/Loading';
import { useAutoTranslate } from '../../hooks/useAutoTranslate';
import {
  fetchPublicAnnouncements,
  fetchPublicNewsEvents,
} from '../../services/editorialService';

const DOWNLOAD_CATEGORIES = [
  'All',
  'Application Forms',
  'Announcements & Notices',
  'News & Event Documents',
  'Public Documents',
];

function extractDriveHref(att) {
  if (!att) return null;
  if (att.webContentLink) return att.webContentLink;
  if (att.downloadUrl) return att.downloadUrl;
  if (att.fileUrl || att.url) return att.fileUrl || att.url;
  if (att.driveFileId) {
    return `https://drive.google.com/file/d/${encodeURIComponent(att.driveFileId)}/view`;
  }
  return null;
}

export function DownloadsPage() {
  const outlet = useOutletContext() || {};
  const params = useParams();
  const navigate = useNavigate();
  const { t } = useAutoTranslate();

  const districtId = outlet.district?.districtId || params.districtId || '';
  const mandalId = outlet.mandal?.mandalId || params.mandalId || '';
  const panchayatId = outlet.panchayat?.panchayatId || params.panchayatId || '';
  const portalBaseUrl = outlet.portalBaseUrl || '';

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');

  const loadDownloads = useCallback(async () => {
    setLoading(true);
    const collected = [];
    const seenKeys = new Set();

    const pushDoc = (doc) => {
      if (!doc || !doc.href || seenKeys.has(doc.key)) return;
      seenKeys.add(doc.key);
      collected.push(doc);
    };

    // 1. Official Citizen Forms from Firebase RTDB `forms-applications/common`
    try {
      const formsSnap = await get(ref(database, 'forms-applications/common'));
      if (formsSnap.exists()) {
        Object.entries(formsSnap.val()).forEach(([formId, form]) => {
          if (!form || !form.title || !form.fileUrl) return;
          pushDoc({
            key: `form-${formId}`,
            title: form.title,
            category: 'Application Forms',
            description:
              form.description || 'Official government citizen application form.',
            department: form.department || 'Grama Sachivalayam / Revenue',
            date: form.updatedAt || form.createdAt || null,
            href: form.fileUrl,
            fileType: form.fileType || 'PDF / Form',
          });
        });
      }
    } catch {
      // Rules may restrict direct read if not published
    }

    // 2. Public Downloadable Documents from Firebase RTDB `vms/downloads`
    try {
      const q = query(
        ref(database, 'vms/downloads'),
        orderByChild('visibility'),
        equalTo('public')
      );
      const dlSnap = await get(q);
      if (dlSnap.exists()) {
        Object.entries(dlSnap.val()).forEach(([dlId, entry]) => {
          if (!entry) return;
          const status = String(entry.status || '').toLowerCase();
          if (!['published', 'approved', 'active'].includes(status)) return;
          if (
            panchayatId &&
            entry.panchayatId &&
            entry.panchayatId !== panchayatId &&
            entry.scopeLevel === 'village'
          ) {
            return;
          }
          const href = extractDriveHref(entry);
          if (!href) return;
          pushDoc({
            key: `dl-${dlId}`,
            title: entry.title || entry.fileName || 'Public Document',
            titleTe: entry.titleTe || '',
            category: entry.category || 'Public Documents',
            description: entry.description || '',
            department: entry.department || entry.issuingAuthority || 'Gram Panchayat',
            date: entry.publishedAt || entry.updatedAt || null,
            href,
            fileType: entry.mimeType?.includes('pdf') ? 'PDF' : entry.fileType || 'Document',
          });
        });
      }
    } catch {
      // Optional RTDB node
    }

    // 3. Public Document Attachments from Published Announcements & News/Events
    try {
      const [annRes, newsRes] = await Promise.all([
        fetchPublicAnnouncements({ districtId, mandalId, panchayatId }),
        fetchPublicNewsEvents({ districtId, mandalId, panchayatId }),
      ]);

      (annRes.items || []).forEach((ann) => {
        const docs = Array.isArray(ann.documents)
          ? ann.documents
          : Array.isArray(ann.attachments)
            ? ann.attachments
            : [];
        docs.forEach((doc, idx) => {
          const href = extractDriveHref(doc);
          if (!href) return;
          pushDoc({
            key: `ann-${ann.recordId || ann.notificationId}-${doc.driveFileId || idx}`,
            title: doc.name || doc.fileName || `${ann.title || 'Announcement'} — Document`,
            category: 'Announcements & Notices',
            description: ann.title || '',
            department: ann.issuingAuthority || ann.category || 'Panchayat Notice',
            date: ann.publishedAt || null,
            href,
            fileType: doc.mimeType?.includes('pdf') ? 'PDF' : 'Document',
          });
        });
      });

      (newsRes.items || []).forEach((item) => {
        const docs = Array.isArray(item.documents)
          ? item.documents
          : Array.isArray(item.attachments)
            ? item.attachments
            : [];
        docs.forEach((doc, idx) => {
          const href = extractDriveHref(doc);
          if (!href) return;
          pushDoc({
            key: `news-${item.recordId}-${doc.driveFileId || idx}`,
            title: doc.name || doc.fileName || `${item.title || 'Event'} — Document`,
            category: 'News & Event Documents',
            description: item.title || '',
            department: item.department || item.organizingAuthority || 'Gram Panchayat',
            date: item.eventDate || item.publishedAt || null,
            href,
            fileType: doc.mimeType?.includes('pdf') ? 'PDF' : 'Document',
          });
        });
      });
    } catch {
      // Public editorial endpoint unavailable
    }

    setItems(collected);
    setLoading(false);
  }, [districtId, mandalId, panchayatId]);

  useEffect(() => {
    loadDownloads();
  }, [loadDownloads]);

  const filteredItems = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return items.filter((item) => {
      if (selectedCategory !== 'All' && item.category !== selectedCategory) {
        return false;
      }
      if (!q) return true;
      return [item.title, item.description, item.department, item.category]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [items, selectedCategory, searchTerm]);

  return (
    <div className="mx-auto max-w-[1440px] space-y-6 px-3 py-6 sm:px-5 lg:px-6">
      {/* Header & Citizen Certificate Download Shortcut */}
      <div className="flex flex-col gap-4 rounded-2xl border border-[#E2E8F0] bg-white/95 p-5 shadow-xs sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div>
          <h2 className="text-2xl font-extrabold tracking-tight text-[#1E293B] sm:text-3xl">
            {t('Downloads')}
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-[#64748B]">
            {t(
              'Access published citizen application forms, public circulars, notice attachments, and download approved certificates.'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="secondary"
            size="sm"
            leftIcon={RefreshCw}
            onClick={loadDownloads}
            disabled={loading}
          >
            {t('Refresh')}
          </Button>
          <Button
            variant="primary"
            size="sm"
            leftIcon={FileCheck2}
            onClick={() =>
              navigate(
                portalBaseUrl
                  ? `${portalBaseUrl}/services?tab=track`
                  : '/public/services?tab=track'
              )
            }
          >
            {t('Track & Download Certificate')}
          </Button>
        </div>
      </div>

      {/* Search & Category Filter Pills */}
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={t('Search forms, notices, documents...')}
              className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] py-2.5 pl-10 pr-4 text-sm text-[#1E293B] focus:border-[#166534] focus:bg-white focus:outline-none"
            />
          </div>

          <p className="text-xs font-semibold text-[#64748B]">
            {t('Showing')} <span className="font-bold text-[#166534]">{filteredItems.length}</span>{' '}
            {t('of')} {items.length}
          </p>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {DOWNLOAD_CATEGORIES.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                  active
                    ? 'border-[#166534] bg-[#166534] text-white shadow-xs'
                    : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:border-[#166534]/40 hover:text-[#166534]'
                }`}
              >
                {t(cat)}
              </button>
            );
          })}
        </div>
      </div>

      {/* Downloads Grid / States */}
      {loading ? (
        <Loading label={t('Loading published documents...')} />
      ) : filteredItems.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-white/90 p-10 text-center shadow-2xs">
          <FolderOpen className="mx-auto h-10 w-10 text-[#94A3B8]" aria-hidden="true" />
          <h3 className="mt-3 text-base font-bold text-[#1E293B]">
            {t('No Published Downloads Available Yet')}
          </h3>
          <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-[#64748B]">
            {searchTerm || selectedCategory !== 'All'
              ? t('No documents match your selected filter criteria.')
              : t(
                  'Public forms and circular documents published for this Panchayat will appear here automatically. To download an approved citizen certificate or acknowledgement, use Track & Download Certificate above.'
                )}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredItems.map((doc) => (
            <article
              key={doc.key}
              className="flex flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs transition-all hover:border-[#166534]/40 hover:shadow-md"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-[#166534]">
                    {doc.category === 'Announcements & Notices' ? (
                      <Megaphone className="h-5 w-5" aria-hidden="true" />
                    ) : (
                      <FileText className="h-5 w-5" aria-hidden="true" />
                    )}
                  </div>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-[#475569]">
                    {doc.fileType || 'PDF'}
                  </span>
                </div>

                <h3 className="mt-3 text-base font-bold leading-snug text-[#1E293B]">
                  {t(doc.title, doc.titleTe)}
                </h3>

                {doc.description && (
                  <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#64748B]">
                    {t(doc.description)}
                  </p>
                )}

                <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] text-[#64748B]">
                  <span className="rounded-md bg-emerald-50 px-2 py-0.5 font-semibold text-[#166534]">
                    {t(doc.category)}
                  </span>
                  {doc.department && <span>&bull; {t(doc.department)}</span>}
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#F1F5F9] pt-3">
                <span className="text-[11px] text-[#94A3B8]">
                  {doc.date ? new Date(doc.date).toLocaleDateString() : t('Public Document')}
                </span>
                <a
                  href={doc.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#166534] px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-[#14532D]"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t('Download')}</span>
                  <ExternalLink className="h-3 w-3 opacity-80" aria-hidden="true" />
                </a>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

export default DownloadsPage;
