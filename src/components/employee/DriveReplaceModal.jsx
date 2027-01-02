import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { RefreshCw, UploadCloud, X, AlertCircle } from 'lucide-react';
import { formatFileSize, validateClientSelectedFile } from '../../config/rolesConfig';
import { replaceDriveFileWithProgress } from '../../services/driveApiService';
import { Button } from '../common/Button';

export function DriveReplaceModal({ fileRecord, onClose, onReplaced }) {
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [title, setTitle] = useState(fileRecord?.title || '');
  const [description, setDescription] = useState(fileRecord?.description || '');
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState(null);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  if (!fileRecord) return null;

  const handleSelect = (file) => {
    setError(null);
    if (!file) return;
    const err = validateClientSelectedFile(file, fileRecord.category);
    if (err) {
      setError(err);
      setSelectedFile(null);
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(file);
    setPreviewUrl(file.type.startsWith('image/') ? URL.createObjectURL(file) : null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedFile) {
      setError('Select a replacement file.');
      return;
    }
    setUploading(true);
    setProgress(0);
    setError(null);

    try {
      const updated = await replaceDriveFileWithProgress({
        fileId: fileRecord.fileId,
        file: selectedFile,
        title: title.trim(),
        description: description.trim(),
        onProgress: setProgress,
      });
      onReplaced?.(updated);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/60 p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-lg rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between border-b border-[#E2E8F0] pb-3">
          <div>
            <h3 className="text-lg font-extrabold text-[#1E293B]">
              Replace Existing Google Drive File
            </h3>
            <p className="mt-0.5 text-xs text-[#64748B]">
              Replacing resets status to Draft for fresh Verification &amp; Approval before public sync.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close replace modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs text-[#475569]">
            <p>
              Current File: <strong className="text-[#1E293B]">{fileRecord.fileName}</strong>
            </p>
            <p className="mt-0.5">
              Category: <strong>{fileRecord.category}</strong> &bull; Drive ID:{' '}
              <span className="font-mono">{fileRecord.driveFileId}</span>
            </p>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wide text-[#475569]">
              New Title
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm text-[#1E293B]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wide text-[#475569]">
              Updated Description
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm text-[#1E293B]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wide text-[#475569]">
              Select Replacement File *
            </label>
            <input
              type="file"
              onChange={(e) => handleSelect(e.target.files?.[0])}
              className="mt-1.5 block w-full text-xs text-[#475569] file:mr-3 file:rounded-lg file:border-0 file:bg-emerald-50 file:px-3 file:py-2 file:font-semibold file:text-[#166534] hover:file:bg-emerald-100"
            />
          </div>

          {selectedFile && (
            <div className="flex items-center gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-2.5 text-xs">
              {previewUrl && (
                <img
                  src={previewUrl}
                  alt={selectedFile.name}
                  className="h-12 w-12 rounded-lg object-cover border border-[#E2E8F0]"
                />
              )}
              <div>
                <p className="font-bold text-[#1E293B]">{selectedFile.name}</p>
                <p className="text-[#64748B]">
                  {formatFileSize(selectedFile.size)} &bull; {selectedFile.type}
                </p>
              </div>
            </div>
          )}

          {uploading && (
            <div className="space-y-1">
              <div className="flex justify-between text-xs font-semibold text-[#166534]">
                <span>Replacing in Google Drive...</span>
                <span>{progress}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-emerald-100">
                <div className="h-full bg-[#166534]" style={{ width: `${progress}%` }} />
              </div>
            </div>
          )}

          {error && (
            <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex justify-end gap-2.5 pt-2">
            <Button type="button" variant="secondary" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              leftIcon={uploading ? RefreshCw : UploadCloud}
              disabled={uploading || !selectedFile}
            >
              {uploading ? 'Replacing...' : 'Confirm Replacement'}
            </Button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
