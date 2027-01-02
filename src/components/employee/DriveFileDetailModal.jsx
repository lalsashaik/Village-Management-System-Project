import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, ExternalLink, FileText, X } from 'lucide-react';
import { formatFileSize, WORKFLOW_BADGES } from '../../config/rolesConfig';
import { fetchEmployeePreviewBlobUrl } from '../../services/driveApiService';
import { Button } from '../common/Button';

export function DriveFileDetailModal({ fileRecord, onClose }) {
  const [previewUrl, setPreviewUrl] = useState(null);
  const [previewError, setPreviewError] = useState(null);
  const [loadingPreview, setLoadingPreview] = useState(false);

  const isImage = fileRecord?.mimeType?.startsWith('image/');
  const isPdf = fileRecord?.mimeType === 'application/pdf';

  useEffect(() => {
    if (!fileRecord?.fileId || (!isImage && !isPdf)) {
      setPreviewUrl(null);
      return undefined;
    }

    let revoked = false;
    let objectUrl = null;
    setLoadingPreview(true);
    setPreviewError(null);

    fetchEmployeePreviewBlobUrl(fileRecord.fileId, false)
      .then((url) => {
        if (revoked) {
          URL.revokeObjectURL(url);
          return;
        }
        objectUrl = url;
        setPreviewUrl(url);
      })
      .catch((err) => {
        if (!revoked) setPreviewError(err.message);
      })
      .finally(() => {
        if (!revoked) setLoadingPreview(false);
      });

    return () => {
      revoked = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [fileRecord?.fileId, isImage, isPdf]);

  if (!fileRecord) return null;

  const badge = WORKFLOW_BADGES[fileRecord.status] || WORKFLOW_BADGES.draft;

  const handleDownload = async () => {
    try {
      const url = await fetchEmployeePreviewBlobUrl(fileRecord.fileId, true);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileRecord.fileName || 'file';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    } catch (err) {
      setPreviewError(err.message);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="drive-detail-modal-title"
    >
      <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-[#E2E8F0] pb-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase ${badge.className}`}
              >
                {badge.label}
              </span>
              <span className="rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-0.5 text-[11px] font-semibold text-[#475569]">
                {fileRecord.category} &bull; {fileRecord.department}
              </span>
              <span className="rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-0.5 text-[11px] font-semibold text-[#475569]">
                Visibility: {fileRecord.visibility || 'private'}
              </span>
            </div>
            <h3 id="drive-detail-modal-title" className="mt-2 text-lg font-extrabold text-[#1E293B]">
              {fileRecord.title || fileRecord.fileName}
            </h3>
            <p className="text-xs text-[#64748B]">{fileRecord.folderPath}</p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close file details"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Secure Preview */}
        <div className="mt-5">
          {loadingPreview ? (
            <div className="h-60 animate-pulse rounded-xl bg-slate-100" />
          ) : previewError ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-800">
              Preview unavailable: {previewError}
            </div>
          ) : previewUrl && isImage ? (
            <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-slate-900">
              <img
                src={previewUrl}
                alt={fileRecord.fileName}
                className="mx-auto max-h-80 object-contain"
              />
            </div>
          ) : previewUrl && isPdf ? (
            <iframe
              title={fileRecord.fileName}
              src={previewUrl}
              className="h-80 w-full rounded-xl border border-[#E2E8F0]"
            />
          ) : (
            <div className="flex items-center gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-xs text-[#475569]">
              <FileText className="h-6 w-6 text-[#166534]" />
              <span>
                In-browser preview is available for Images and PDFs. Use Download to inspect{' '}
                <strong>{fileRecord.fileName}</strong>.
              </span>
            </div>
          )}
        </div>

        {/* Structured Metadata Grid */}
        <dl className="mt-5 grid grid-cols-1 gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-xs sm:grid-cols-2">
          <div>
            <dt className="font-bold text-[#475569]">File Name</dt>
            <dd className="mt-0.5 break-all text-[#1E293B]">{fileRecord.fileName}</dd>
          </div>
          <div>
            <dt className="font-bold text-[#475569]">File Size &amp; MIME Type</dt>
            <dd className="mt-0.5 text-[#1E293B]">
              {formatFileSize(fileRecord.fileSize)} &bull; {fileRecord.mimeType}
            </dd>
          </div>
          <div>
            <dt className="font-bold text-[#475569]">Google Drive File ID</dt>
            <dd className="mt-0.5 break-all font-mono text-[11px] text-[#1E293B]">
              {fileRecord.driveFileId}
            </dd>
          </div>
          <div>
            <dt className="font-bold text-[#475569]">Google Drive Folder ID</dt>
            <dd className="mt-0.5 break-all font-mono text-[11px] text-[#1E293B]">
              {fileRecord.driveFolderId}
            </dd>
          </div>
          <div>
            <dt className="font-bold text-[#475569]">Location Hierarchy</dt>
            <dd className="mt-0.5 text-[#1E293B]">
              {fileRecord.districtName} &rarr; {fileRecord.mandalName} &rarr;{' '}
              {fileRecord.villageName} &rarr; {fileRecord.partName || 'General'}
            </dd>
          </div>
          <div>
            <dt className="font-bold text-[#475569]">Uploaded By</dt>
            <dd className="mt-0.5 text-[#1E293B]">
              {fileRecord.uploadedByName} ({fileRecord.uploadedByRole})
            </dd>
          </div>
          <div>
            <dt className="font-bold text-[#475569]">Uploaded Timestamp</dt>
            <dd className="mt-0.5 text-[#1E293B]">
              {fileRecord.uploadTimestamp
                ? new Date(fileRecord.uploadTimestamp).toLocaleString()
                : '—'}
            </dd>
          </div>
          <div>
            <dt className="font-bold text-[#475569]">Related Record ID</dt>
            <dd className="mt-0.5 text-[#1E293B]">{fileRecord.relatedRecordId || 'None'}</dd>
          </div>
          {fileRecord.publicImageUrl && (
            <div className="sm:col-span-2">
              <dt className="font-bold text-[#475569]">Public Portal Media Endpoint</dt>
              <dd className="mt-0.5 flex items-center gap-2 text-[#166534]">
                <span className="break-all font-mono text-[11px]">{fileRecord.publicImageUrl}</span>
                <a
                  href={fileRecord.publicImageUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold underline"
                >
                  Open <ExternalLink className="h-3 w-3" />
                </a>
              </dd>
            </div>
          )}
        </dl>

        <div className="mt-6 flex justify-end gap-3">
          <Button variant="secondary" size="sm" leftIcon={Download} onClick={handleDownload}>
            Download Copy
          </Button>
          <Button variant="primary" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </div>,
    document.body
  );
}
