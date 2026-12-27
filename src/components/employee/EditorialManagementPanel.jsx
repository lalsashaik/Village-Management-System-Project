import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Archive,
  Calendar,
  CheckCircle2,
  Edit3,
  ExternalLink,
  FileText,
  Globe,
  Image as ImageIcon,
  MapPin,
  Megaphone,
  Plus,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  XCircle,
} from 'lucide-react';
import {
  ANNOUNCEMENT_CATEGORIES,
  deleteEmployeeEditorialRecord,
  EDITORIAL_STATUS_BADGES,
  fetchEmployeeEditorialRecords,
  NEWS_EVENT_CATEGORIES,
  transitionEditorialRecord,
} from '../../services/editorialService';
import { Button } from '../common/Button';
import { Loading } from '../common/Loading';
import { EditorialFormModal } from './EditorialFormModal';

const STATUS_TABS = [
  { key: 'All', label: 'All' },
  { key: 'draft', label: 'Draft' },
  { key: 'submitted', label: 'Submitted' },
  { key: 'verified', label: 'Verified' },
  { key: 'approved', label: 'Approved' },
  { key: 'published', label: 'Published' },
  { key: 'expired', label: 'Expired' },
  { key: 'rejected', label: 'Rejected' },
  { key: 'archived', label: 'Archived' },
];

const MODULE_META = {
  announcements: {
    title: 'Public Notifications',
    singular: 'Notification',
    driveFolder: 'Announcements',
    categories: ANNOUNCEMENT_CATEGORIES,
    subtitle:
      'All publicly published notifications within your scope. Broadcast notices with PDF (only) or Link (only) attachments; Secretary & Super Admin can edit or delete.',
  },
  events: {
    title: 'Event Management',
    singular: 'Event',
    driveFolder: 'Events',
    categories: NEWS_EVENT_CATEGORIES,
    subtitle:
      'Schedule Gram Sabha meetings, health camps, awareness drives, and public events with photos.',
  },
};

function formatDate(val) {
  if (!val) return '';
  const ts = Date.parse(val);
  if (Number.isNaN(ts)) return String(val);
  return new Date(ts).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function EditorialManagementPanel({
  moduleType,
  employee,
  driveConnected,
  initialStatusFilter,
  initialOpenCreate = false,
}) {
  const isNotification = moduleType === 'announcements';
  const isSecretaryOrSuperAdmin = ['secretary', 'super_admin'].includes(employee?.role);
  const meta = MODULE_META[moduleType] || MODULE_META.announcements;
  const roleDef = employee?.roleDef;

  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState(
    initialStatusFilter || (isNotification ? 'published' : 'All')
  );
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [searchTerm, setSearchTerm] = useState('');

  const [formOpen, setFormOpen] = useState(initialOpenCreate);
  const [editingRecord, setEditingRecord] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [bannerAlert, setBannerAlert] = useState(null);

  const loadRecords = useCallback(async () => {
    setLoading(true);
    try {
      const list = await fetchEmployeeEditorialRecords(moduleType, {
        status: statusFilter,
        category: categoryFilter,
        search: searchTerm,
      });
      setRecords(Array.isArray(list) ? list : []);
    } catch (err) {
      setBannerAlert({ type: 'error', text: err.message || 'Failed to load records.' });
    } finally {
      setLoading(false);
    }
  }, [moduleType, statusFilter, categoryFilter, searchTerm]);

  useEffect(() => {
    loadRecords();
  }, [loadRecords]);

  const handleTransition = async (record, action, remarks = '') => {
    setBusyId(record.recordId);
    setBannerAlert(null);
    try {
      const updatedRecord = await transitionEditorialRecord(
        moduleType,
        record.recordId,
        action,
        remarks
      );
      setRecords((prev) =>
        prev.map((item) => (item.recordId === record.recordId ? updatedRecord : item))
      );
      setBannerAlert({
        type: 'success',
        text: `${meta.singular} "${record.title}" transitioned (${action}).`,
      });
      setRejectTarget(null);
      setRejectReason('');
    } catch (err) {
      setBannerAlert({ type: 'error', text: err.message || `Action "${action}" failed.` });
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (record) => {
    setBusyId(record.recordId);
    setBannerAlert(null);
    try {
      await deleteEmployeeEditorialRecord(moduleType, record.recordId);
      setRecords((prev) => prev.filter((item) => item.recordId !== record.recordId));
      setConfirmDeleteId(null);
      setBannerAlert({
        type: 'success',
        text: `${meta.singular} "${record.title}" and its Drive attachments were deleted.`,
      });
    } catch (err) {
      setBannerAlert({ type: 'error', text: err.message || 'Delete failed.' });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="space-y-5">
      {/* Header Card */}
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xs">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-[#1E293B]">{meta.title}</h2>
            <p className="mt-1 text-xs text-[#64748B]">{meta.subtitle}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              leftIcon={RefreshCw}
              onClick={loadRecords}
              disabled={loading}
            >
              Refresh
            </Button>
            {roleDef?.canUpload && (
              <Button
                size="sm"
                leftIcon={isNotification ? Megaphone : Plus}
                onClick={() => {
                  setEditingRecord(null);
                  setFormOpen(true);
                }}
              >
                {isNotification ? 'Broadcast Notification' : `New ${meta.singular}`}
              </Button>
            )}
          </div>
        </div>

        {/* Status Tabs */}
        <div className="mt-5 flex flex-wrap gap-1.5 border-t border-[#E2E8F0] pt-4">
          {(isNotification
            ? [
                { key: 'published', label: 'Published Notifications' },
                { key: 'expired', label: 'Expired' },
                { key: 'archived', label: 'Archived' },
                { key: 'All', label: 'All' },
              ]
            : STATUS_TABS
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStatusFilter(tab.key)}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                statusFilter === tab.key
                  ? 'bg-[#166534] text-white'
                  : 'bg-[#F8FAFC] text-[#475569] hover:bg-emerald-50 hover:text-[#166534]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Search & Category */}
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="relative sm:col-span-2">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={`Search ${meta.singular.toLowerCase()} title, description, authority...`}
              className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] py-2 pl-9 pr-3 text-xs text-[#1E293B]"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs text-[#1E293B]"
          >
            {meta.categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat === 'All' ? 'All Categories' : cat}
              </option>
            ))}
          </select>
        </div>
      </div>

      {bannerAlert && (
        <div
          className={`flex items-center gap-2.5 rounded-xl border px-4 py-3 text-xs font-medium ${
            bannerAlert.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-[#166534]'
              : 'border-red-200 bg-red-50 text-red-700'
          }`}
        >
          {bannerAlert.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{bannerAlert.text}</span>
        </div>
      )}

      {/* Records List */}
      {loading ? (
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4">
          <Loading label={`Loading ${meta.title.toLowerCase()}...`} />
        </div>
      ) : records.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-white p-10 text-center">
          <p className="text-sm font-semibold text-[#1E293B]">
            No {meta.singular.toLowerCase()} records match the current filter.
          </p>
          <p className="mt-1 text-xs text-[#64748B]">
            {roleDef?.canUpload
              ? `Use "New ${meta.singular}" above to create a record in your authorized scope.`
              : 'Records submitted within your scope will appear here.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {records.map((rec) => {
            const stKey = rec.publicationStatus === 'published'
              ? 'published'
              : rec.publicationStatus === 'archived'
              ? 'archived'
              : rec.verificationStatus || 'draft';
            const badge = EDITORIAL_STATUS_BADGES[stKey] || EDITORIAL_STATUS_BADGES.draft;
            const imageCount = Array.isArray(rec.attachments?.images)
              ? rec.attachments.images.length
              : 0;
            const docCount = Array.isArray(rec.attachments?.documents)
              ? rec.attachments.documents.length
              : 0;
            const canEditRecord = isNotification
              ? isSecretaryOrSuperAdmin && stKey !== 'archived'
              : Boolean(roleDef?.canUpload && stKey !== 'archived');
            const canDeleteRecord = isNotification
              ? isSecretaryOrSuperAdmin
              : roleDef?.canDeleteAny ||
                (roleDef?.canDeleteDraft && ['draft', 'rejected'].includes(stKey));
            const isBusy = busyId === rec.recordId;
            const locText =
              [rec.villageName || rec.panchayatId, rec.mandalName || rec.mandalId, rec.districtName || rec.districtId]
                .filter(Boolean)
                .join(' • ') || 'Andhra Pradesh (Statewide)';

            return (
              <article
                key={rec.recordId}
                className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs transition-shadow hover:shadow-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${badge.className}`}
                      >
                        {badge.label}
                      </span>
                      <span className="rounded-full bg-[#F8FAFC] border border-[#E2E8F0] px-2.5 py-0.5 text-[11px] font-semibold text-[#475569]">
                        {rec.category}
                      </span>
                      {rec.isImportant && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                          <AlertTriangle className="h-3 w-3" />
                          Important
                        </span>
                      )}
                      {rec.isExpired && (
                        <span className="rounded-full bg-red-50 border border-red-200 px-2.5 py-0.5 text-[11px] font-bold text-red-700">
                          Expired
                        </span>
                      )}
                    </div>

                    <h3 className="text-base font-bold text-[#1E293B]">{rec.title}</h3>
                    <p className="line-clamp-2 text-xs leading-relaxed text-[#475569]">
                      {rec.description}
                    </p>
                  </div>

                  <span className="text-[11px] font-mono text-[#64748B]">
                    ID: {rec.recordId}
                  </span>
                </div>

                {/* Metadata row */}
                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-[#64748B]">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-[#166534]" />
                    {locText}
                  </span>
                  {rec.department && <span>Dept: {rec.department}</span>}
                  {!isNotification && (rec.issuingAuthority || rec.organizingAuthority) && (
                    <span>Authority: {rec.issuingAuthority || rec.organizingAuthority}</span>
                  )}
                  {rec.eventDate && (
                    <span className="inline-flex items-center gap-1 text-[#166534] font-semibold">
                      <Calendar className="h-3.5 w-3.5" />
                      Event: {formatDate(rec.eventDate)}
                    </span>
                  )}
                  {rec.publishedAt && <span>Published: {formatDate(rec.publishedAt)}</span>}
                  {rec.expiryAt && <span>Expires: {formatDate(rec.expiryAt)}</span>}
                  {!isNotification && (
                    <span className="inline-flex items-center gap-1">
                      <ImageIcon className="h-3.5 w-3.5" /> {imageCount} image(s)
                    </span>
                  )}
                  {docCount > 0 && (
                    <span className="inline-flex items-center gap-1 text-[#166534] font-semibold">
                      <FileText className="h-3.5 w-3.5" /> {docCount} PDF attached
                    </span>
                  )}
                  {rec.externalUrl && (
                    <a
                      href={rec.externalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[#0B4EA2] font-semibold hover:underline"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      <span>{rec.externalLinkLabel || 'Attached Link'}</span>
                    </a>
                  )}
                  {rec.uploadedByName && (
                    <span>
                      Posted by: <strong className="text-[#1E293B]">{rec.uploadedByName}</strong>
                      {rec.uploadedByEmployeeId ? ` (ID: ${rec.uploadedByEmployeeId})` : ''}
                    </span>
                  )}
                </div>

                {rec.rejectionReason && stKey === 'rejected' && (
                  <div className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                    <strong>Rejection Reason:</strong> {rec.rejectionReason}
                  </div>
                )}

                {/* Workflow & Edit Actions */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] pt-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {canEditRecord && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          setEditingRecord(rec);
                          setFormOpen(true);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#1E293B] hover:border-[#166534] hover:text-[#166534] cursor-pointer"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        <span>Edit</span>
                      </button>
                    )}

                    {!isNotification && roleDef?.canUpload && ['draft', 'rejected'].includes(stKey) && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleTransition(rec, 'submit')}
                        className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
                      >
                        <Send className="h-3.5 w-3.5" />
                        <span>Submit for Verification</span>
                      </button>
                    )}

                    {roleDef?.canVerify && ['submitted', 'draft'].includes(stKey) && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleTransition(rec, 'verify')}
                        className="inline-flex items-center gap-1 rounded-lg bg-sky-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-sky-700 cursor-pointer"
                      >
                        <ShieldCheck className="h-3.5 w-3.5" />
                        <span>Verify</span>
                      </button>
                    )}

                    {roleDef?.canApprove && stKey === 'verified' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleTransition(rec, 'approve')}
                        className="inline-flex items-center gap-1 rounded-lg bg-amber-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-amber-700 cursor-pointer"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Approve</span>
                      </button>
                    )}

                    {(roleDef?.canPublish || roleDef?.canDirectPublish) &&
                      ['draft', 'submitted', 'verified', 'approved'].includes(stKey) && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleTransition(rec, 'publish')}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#166534] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#14532D] cursor-pointer"
                        >
                          <Globe className="h-3.5 w-3.5" />
                          <span>Publish Now</span>
                        </button>
                      )}

                    {(roleDef?.canVerify || roleDef?.canApprove) &&
                      ['submitted', 'verified'].includes(stKey) && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => {
                            setRejectTarget(rec);
                            setRejectReason('');
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 cursor-pointer"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          <span>Reject</span>
                        </button>
                      )}

                    {(!isNotification
                      ? roleDef?.canPublish || roleDef?.canDeleteAny
                      : isSecretaryOrSuperAdmin) &&
                      stKey !== 'archived' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleTransition(rec, 'archive')}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] px-2.5 py-1.5 text-xs font-semibold text-[#64748B] hover:bg-slate-100 cursor-pointer"
                      >
                        <Archive className="h-3.5 w-3.5" />
                        <span>Archive</span>
                      </button>
                    )}
                  </div>

                  {canDeleteRecord && (
                    <div>
                      {confirmDeleteId === rec.recordId ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleDelete(rec)}
                            className="rounded-lg bg-red-600 px-2.5 py-1 text-xs font-bold text-white hover:bg-red-700 cursor-pointer"
                          >
                            Confirm Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="rounded-lg border border-[#E2E8F0] px-2 py-1 text-xs text-[#64748B] cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => setConfirmDeleteId(rec.recordId)}
                          className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Delete</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Inline Rejection Reason Prompt */}
                {rejectTarget?.recordId === rec.recordId && (
                  <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3">
                    <input
                      type="text"
                      value={rejectReason}
                      onChange={(e) => setRejectReason(e.target.value)}
                      placeholder="Enter required rejection reason..."
                      className="min-w-[220px] flex-1 rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs text-[#1E293B]"
                    />
                    <button
                      type="button"
                      disabled={isBusy || !rejectReason.trim()}
                      onClick={() => handleTransition(rec, 'reject', rejectReason.trim())}
                      className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white disabled:opacity-50 cursor-pointer"
                    >
                      Submit Rejection
                    </button>
                    <button
                      type="button"
                      onClick={() => setRejectTarget(null)}
                      className="rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs text-[#64748B] cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {formOpen && (
        <EditorialFormModal
          moduleType={moduleType}
          initialRecord={editingRecord}
          employee={employee}
          driveConnected={driveConnected}
          onClose={() => {
            setFormOpen(false);
            setEditingRecord(null);
          }}
          onSaved={(savedRecord, wasEdit) => {
            setFormOpen(false);
            setEditingRecord(null);
            if (wasEdit) {
              setRecords((prev) =>
                prev.map((item) => (item.recordId === savedRecord.recordId ? savedRecord : item))
              );
              setBannerAlert({
                type: 'success',
                text: `${meta.singular} "${savedRecord.title}" ${
                  savedRecord.publicationStatus === 'published'
                    ? 'updated and live on the Public Portal.'
                    : 'updated as Draft.'
                }`,
              });
            } else {
              setRecords((prev) => [savedRecord, ...prev]);
              setBannerAlert({
                type: 'success',
                text: `${meta.singular} "${savedRecord.title}" ${
                  savedRecord.publicationStatus === 'published'
                    ? 'published directly to Public Portal!'
                    : 'created as Draft.'
                }`,
              });
            }
          }}
        />
      )}
    </section>
  );
}
