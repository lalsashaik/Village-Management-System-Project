import { Calendar, Mail, MapPin, Phone } from 'lucide-react';
import userPlaceholder from '../../assets/images/user-placeholder.png';

/**
 * Reusable portrait profile card for current public administration officials
 * and Panchayat / Village Secretariat staff.
 */
export function OfficialPortraitCard({ item, t }) {
  const name = t(item.fullName);
  const designation = t(item.designationTitle);
  const constituency = item.constituency ? t(item.constituency) : '';
  const termText = [item.termStarted, item.termEnded].filter(Boolean).join(' → ');

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white/95 p-5 shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:border-[#166534]/40 hover:shadow-md">
      <div className="flex items-start gap-4">
        <div className="h-20 w-20 shrink-0 overflow-hidden rounded-2xl border-2 border-emerald-100 bg-slate-50 shadow-xs">
          <img
            src={item.photoUrl || userPlaceholder}
            alt={name}
            onError={(e) => {
              e.currentTarget.onerror = null;
              e.currentTarget.src = userPlaceholder;
            }}
            className="h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-105"
          />
        </div>

        <div className="min-w-0 flex-1">
          <span className="inline-block rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#166534]">
            {designation}
          </span>
          <h4 className="mt-1.5 text-base font-extrabold leading-snug text-[#1E293B]">
            {name}
          </h4>
          {constituency && (
            <p className="mt-1 flex items-center gap-1 text-xs font-medium text-[#475569]">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-[#F59E0B]" aria-hidden="true" />
              <span className="truncate">{constituency}</span>
            </p>
          )}
          {item.assignedWard && (
            <p className="mt-1 inline-block rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-900">
              {t('Ward')} {item.assignedWard}
            </p>
          )}
        </div>
      </div>

      {item.additionalPortfolios && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {item.additionalPortfolios
            .split(',')
            .map((p) => p.trim())
            .filter(Boolean)
            .map((portfolio) => (
              <span
                key={portfolio}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-[#475569]"
              >
                {t(portfolio)}
              </span>
            ))}
        </div>
      )}

      {(item.mobileNumber || item.emailId || termText) && (
        <div className="mt-4 space-y-1.5 border-t border-[#E2E8F0] pt-3 text-xs text-[#64748B]">
          {item.mobileNumber && (
            <p className="flex items-center gap-1.5">
              <Phone className="h-3.5 w-3.5 shrink-0 text-[#166534]" aria-hidden="true" />
              <span>{item.mobileNumber}</span>
            </p>
          )}
          {item.emailId && (
            <p className="flex items-center gap-1.5 truncate">
              <Mail className="h-3.5 w-3.5 shrink-0 text-[#166534]" aria-hidden="true" />
              <span className="truncate">{item.emailId}</span>
            </p>
          )}
          {termText && (
            <p className="flex items-center gap-1.5 text-[11px] font-medium text-[#475569]">
              <Calendar className="h-3.5 w-3.5 shrink-0 text-[#F59E0B]" aria-hidden="true" />
              <span>
                {t('Term')}: {termText}
              </span>
            </p>
          )}
        </div>
      )}
    </article>
  );
}
