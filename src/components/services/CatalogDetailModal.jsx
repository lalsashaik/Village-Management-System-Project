import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  ExternalLink,
  CheckCircle2,
  FileText,
  ListOrdered,
  Building2,
  Gift,
  AlertCircle,
} from 'lucide-react';
import { Button } from '../common/Button';

export function CatalogDetailModal({ item, type = 'service', onClose }) {
  useEffect(() => {
    if (!item) return undefined;
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [item, onClose]);

  if (!item) return null;

  const title = type === 'scheme' ? item.schemeName : item.serviceName;
  const department = type === 'scheme' ? item.department : item.responsibleDepartment;
  const eligibilityList = Array.isArray(item.eligibilityCriteria)
    ? item.eligibilityCriteria
    : item.eligibility
    ? [item.eligibility]
    : [];
  const documentsList = Array.isArray(item.requiredDocuments) ? item.requiredDocuments : [];
  const stepsList =
    type === 'scheme'
      ? Array.isArray(item.applicationProcess)
        ? item.applicationProcess
        : item.applicationProcess
        ? [item.applicationProcess]
        : []
      : Array.isArray(item.applicationProcedure)
      ? item.applicationProcedure
      : item.applicationProcedure
      ? [item.applicationProcedure]
      : [];

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="catalog-detail-modal-title"
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/60 p-4"
    >
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#E2E8F0] bg-[#F8FAFC] px-6 py-5">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-[#166534]">
                {item.category}
              </span>
              {item.governmentLevel && (
                <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
                  {item.governmentLevel}
                </span>
              )}
            </div>
            <h3
              id="catalog-detail-modal-title"
              className="mt-2 text-xl font-extrabold text-[#1E293B]"
            >
              {title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close details modal"
            className="rounded-lg p-1.5 text-[#64748B] hover:bg-slate-200/70 hover:text-[#1E293B] cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5 text-sm">
          <p className="leading-relaxed text-[#64748B]">{item.description}</p>

          {/* Benefits (Schemes) */}
          {type === 'scheme' && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
              <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#166534]">
                <Gift className="h-4 w-4" aria-hidden="true" />
                <span>Key Benefits</span>
              </h4>
              <p className="mt-1.5 leading-relaxed text-[#14532D]">
                {item.benefits || 'Official benefit details not yet available.'}
              </p>
            </div>
          )}

          {/* Responsible Department */}
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
            <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#64748B]">
              <Building2 className="h-4 w-4 text-[#F59E0B]" aria-hidden="true" />
              <span>Responsible Department</span>
            </h4>
            <p className="mt-1.5 font-semibold text-[#1E293B]">
              {department || 'Department information unavailable'}
            </p>
          </div>

          {/* Eligibility */}
          <div>
            <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#1E293B]">
              <CheckCircle2 className="h-4 w-4 text-[#166534]" aria-hidden="true" />
              <span>Eligibility Criteria</span>
            </h4>
            {eligibilityList.length > 0 ? (
              <ul className="mt-2 list-disc space-y-1.5 pl-5 text-[#64748B]">
                {eligibilityList.map((el, idx) => (
                  <li key={idx}>{el}</li>
                ))}
              </ul>
            ) : (
              <p className="mt-1.5 text-xs text-[#64748B]">
                Eligibility details currently unavailable.
              </p>
            )}
          </div>

          {/* Required Documents */}
          <div>
            <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#1E293B]">
              <FileText className="h-4 w-4 text-[#166534]" aria-hidden="true" />
              <span>Required Documents</span>
            </h4>
            {documentsList.length > 0 ? (
              <ul className="mt-2 list-disc space-y-1.5 pl-5 text-[#64748B]">
                {documentsList.map((doc, idx) => (
                  <li key={idx}>{doc}</li>
                ))}
              </ul>
            ) : (
              <p className="mt-1.5 text-xs text-[#64748B]">
                Document list currently unavailable.
              </p>
            )}
          </div>

          {/* Application Procedure */}
          <div>
            <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#1E293B]">
              <ListOrdered className="h-4 w-4 text-[#166534]" aria-hidden="true" />
              <span>Application Procedure</span>
            </h4>
            {stepsList.length > 0 ? (
              <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-[#64748B]">
                {stepsList.map((step, idx) => (
                  <li key={idx}>{step}</li>
                ))}
              </ol>
            ) : (
              <p className="mt-1.5 text-xs text-[#64748B]">
                Application instructions currently unavailable.
              </p>
            )}
          </div>

          {/* Official Source Metadata */}
          {item.source && (
            <p className="border-t border-[#E2E8F0] pt-3 text-xs text-[#64748B]">
              Verified Source: <strong className="text-[#1E293B]">{item.source}</strong>
              {item.lastVerified ? ` • Last verified: ${item.lastVerified}` : ''}
            </p>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] bg-[#F8FAFC] px-6 py-4">
          {item.officialUrl ? (
            <a
              href={item.officialUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-xl bg-[#166534] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#15803D]"
            >
              <span>Visit Official Portal</span>
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
            </a>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#64748B]">
              <AlertCircle className="h-4 w-4 text-[#F59E0B]" aria-hidden="true" />
              Official online application URL currently unavailable
            </span>
          )}

          <Button variant="secondary" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </div>,
    document.body
  );
}

export default CatalogDetailModal;
