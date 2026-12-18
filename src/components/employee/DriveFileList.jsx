import { useState } from 'react';
import {
  CheckCircle2,
  Eye,
  FileText,
  Globe,
  Image as ImageIcon,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  XCircle,
} from 'lucide-react';
import {
  DRIVE_CATEGORIES,
  formatFileSize,
  WORKFLOW_BADGES,
} from '../../config/rolesConfig';
import { Button } from '../common/Button';

export function DriveFileList({
  files = [],
  loading,
  employee,
  filters,
  onFiltersChange,
  onRefresh,
  onViewFile,
  onReplaceFile,
  onWorkflowAction,
  onDeleteFile,
  busyFileId,
}) {
  const roleDef = employee?.roleDef;
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  return (
    <section className="rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] pb-4">
        <div>
          <h2 className="text-lg font-bold text-[#1E293B]">
            Managed Google Drive Files ({files.length})
          </h2>
          <p className="mt-0.5 text-xs text-[#64748B]">
            Only files within your authorized location and department scope are displayed. Public Portal sync runs automatically on Approved &rarr; Published Images.
          </p>
        </div>

        <Button
          variant="secondary"
          size="sm"
          leftIcon={RefreshCw}
          onClick={onRefresh}
          disabled={loading}
        >
          Refresh Files
        </Button>
      </div>

      {/* Filters */}
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
            aria-hidden="true"
          />
          <input
            type="text"
            value={filters.search}
            onChange={(e) => onFiltersChange({ ...filters, search: e.target.value })}
            placeholder="Search filename, folder path, record ID..."
            className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] py-2 pl-9 pr-3 text-xs text-[#1E293B]"
          />
        </div>

        <select
          value={filters.category}
          onChange={(e) => onFiltersChange({ ...filters, category: e.target.value })}
          className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs text-[#1E293B]"
        >
          <option value="All">All Categories</option>
          {DRIVE_CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>

        <select
          value={filters.status}
          onChange={(e) => onFiltersChange({ ...filters, status: e.target.value })}
          className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs text-[#1E293B]"
        >
          <option value="All">All Workflow States</option>
          <option value="draft">Draft</option>
          <option value="verified">Verified</option>
          <option value="approved">Approved</option>
          <option value="published">Published</option>
          <option value="rejected">Rejected</option>
        </select>
      </div>

      {/* List */}
      {loading ? (
        <div className="mt-6 space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-xl bg-slate-100" />
          ))}
        </div>
      ) : files.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-10 text-center">
          <p className="text-sm font-bold text-[#1E293B]">No Drive Files Found</p>
          <p className="mt-1 text-xs text-[#64748B]">
            Upload files above or adjust your search and workflow filters.
          </p>
        </div>
      ) : (
        <div className="mt-5 space-y-3">
          {files.map((item) => {
            const badge = WORKFLOW_BADGES[item.status] || WORKFLOW_BADGES.draft;
            const isBusy = busyFileId === item.fileId;
            const isImg = item.mimeType?.startsWith('image/');

            const canReplace =
              roleDef?.canReplaceAny ||
              (roleDef?.canReplaceDraft && (item.status === 'draft' || item.status === 'rejected'));
            const canDelete =
              roleDef?.canDeleteAny ||
              (roleDef?.canDeleteDraft && (item.status === 'draft' || item.status === 'rejected'));
            const canVerify = roleDef?.canVerify && item.status === 'draft';
            const canApprove = roleDef?.canApprove && item.status === 'verified';
            const canPublish =
              (roleDef?.canPublish || roleDef?.canDirectPublish) &&
              ['draft', 'verified', 'approved'].includes(item.status);
            const canReject =
              roleDef?.canReject && item.status !== 'rejected';

            return (
              <article
                key={item.fileId}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC]/60 p-4 transition-colors hover:bg-white lg:flex-row lg:items-center"
              >
                <div className="flex min-w-0 items-start gap-3.5">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#E2E8F0] bg-white text-[#166534]">
                    {isImg ? (
                      <ImageIcon className="h-5 w-5" aria-hidden="true" />
                    ) : (
                      <FileText className="h-5 w-5" aria-hidden="true" />
                    )}
                  </div>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase ${badge.className}`}
                      >
                        {badge.label}
                      </span>
                      <span className="rounded-full border border-[#E2E8F0] bg-white px-2 py-0.5 text-[11px] font-semibold text-[#475569]">
                        {item.category}
                      </span>
                      {item.visibility === 'public' && item.status === 'published' && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-[#166534]">
                          <Globe className="h-3 w-3" /> Synced to Public Portal
                        </span>
                      )}
                    </div>

                    <h3 className="mt-1 truncate text-sm font-bold text-[#1E293B]">
                      {item.title || item.fileName}
                    </h3>
                    <p className="truncate text-xs text-[#64748B]">
                      {item.folderPath} &bull; {formatFileSize(item.fileSize)} &bull; Uploaded by{' '}
                      {item.uploadedByName}
                      {item.uploadedByEmployeeId ? ` (ID: ${item.uploadedByEmployeeId})` : ''}
                    </p>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onViewFile(item)}
                    className="inline-flex items-center gap-1 rounded-xl border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-[#1E293B] hover:border-[#166534]/40 hover:text-[#166534] cursor-pointer"
                  >
                    <Eye className="h-3.5 w-3.5" /> Details
                  </button>

                  {canVerify && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => onWorkflowAction(item.fileId, 'verify')}
                      className="inline-flex items-center gap-1 rounded-xl border border-sky-200 bg-sky-50 px-3 py-1.5 text-xs font-semibold text-sky-800 hover:bg-sky-100 disabled:opacity-50 cursor-pointer"
                    >
                      <ShieldCheck className="h-3.5 w-3.5" /> Verify
                    </button>
                  )}

                  {canApprove && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => onWorkflowAction(item.fileId, 'approve')}
                      className="inline-flex items-center gap-1 rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-50 cursor-pointer"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                    </button>
                  )}

                  {canPublish && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        onWorkflowAction(
                          item.fileId,
                          'publish',
                          item.category === 'Certificates' ? 'private' : 'public'
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-xl bg-[#166534] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#14532D] disabled:opacity-50 cursor-pointer"
                    >
                      <Globe className="h-3.5 w-3.5" />{' '}
                      {item.category === 'Certificates' ? 'Publish (Private)' : 'Publish Publicly'}
                    </button>
                  )}

                  {canReject && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => onWorkflowAction(item.fileId, 'reject')}
                      className="inline-flex items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50 cursor-pointer"
                    >
                      <XCircle className="h-3.5 w-3.5" /> Reject
                    </button>
                  )}

                  {canReplace && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => onReplaceFile(item)}
                      className="inline-flex items-center gap-1 rounded-xl border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-[#1E293B] hover:border-[#166534]/40 cursor-pointer"
                    >
                      <RefreshCw className="h-3.5 w-3.5" /> Replace
                    </button>
                  )}

                  {canDelete && (
                    confirmDeleteId === item.fileId ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => {
                            setConfirmDeleteId(null);
                            onDeleteFile(item.fileId);
                          }}
                          className="rounded-xl bg-red-600 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-red-700 cursor-pointer"
                        >
                          Confirm Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="rounded-xl border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#475569] cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setConfirmDeleteId(item.fileId)}
                        className="inline-flex items-center gap-1 rounded-xl border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Delete
                      </button>
                    )
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
