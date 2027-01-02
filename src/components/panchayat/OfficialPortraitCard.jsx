import { Mail, MapPin, Phone } from 'lucide-react';
import { NameInitialsAvatar } from '../common/NameInitialsAvatar';

/**
 * Reusable portrait profile card for current public administration officials
 * and Panchayat / Village Secretariat staff:
 * Name first, Designation second, Contact below (no Term / lifespan).
 */
export function OfficialPortraitCard({ item, t }) {
  const name = t(item.fullName);
  const designation = t(item.designationTitle);
  const constituency = item.constituency ? t(item.constituency) : '';
  const wardText = item.assignedWard ? `${t('Ward')} ${item.assignedWard}` : '';
  const isWardMember = item.roleKey === 'ward_member' || /ward\s*member/i.test(item.designationTitle || '');

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white/95 p-5 shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:border-[#166534]/40 hover:shadow-md">
      <div className="flex items-start gap-4">
        <NameInitialsAvatar
          name={item.fullName || name}
          gender={item.gender}
          photoUrl={item.photoUrl}
          driveFileId={item.driveFileId}
          alt={name}
          className="h-20 w-20 rounded-2xl border-2 border-emerald-100 shadow-xs"
          textClassName="text-xl"
          imgClassName="h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-105"
        />

        <div className="min-w-0 flex-1">
          <h4 className="break-words text-base font-extrabold leading-snug text-[#1E293B]">
            {name}
          </h4>
          {designation && (
            <span className="mt-1 inline-block rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-[#166534]">
              {designation}
            </span>
          )}
          {isWardMember && wardText ? (
            <p className="mt-1.5 flex items-center gap-1 text-xs font-medium text-[#475569]">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-[#F59E0B]" aria-hidden="true" />
              <span className="break-words">
                {constituency && !constituency.toLowerCase().includes(wardText.toLowerCase())
                  ? `${wardText}, ${constituency}`
                  : wardText}
              </span>
            </p>
          ) : (
            <>
              {constituency && (
                <p className="mt-1.5 flex items-center gap-1 text-xs font-medium text-[#475569]">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-[#F59E0B]" aria-hidden="true" />
                  <span className="truncate">{constituency}</span>
                </p>
              )}
              {wardText && (
                <p className="mt-1 inline-block rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-900">
                  {wardText}
                </p>
              )}
            </>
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

      {(item.mobileNumber || item.emailId) && (
        <div className="mt-4 space-y-1.5 border-t border-[#E2E8F0] pt-3 text-xs text-[#64748B]">
          {item.mobileNumber && (
            <p className="flex items-center gap-1.5">
              <Phone className="h-3.5 w-3.5 shrink-0 text-[#166534]" aria-hidden="true" />
              <span className="font-semibold text-[#1E293B]">{item.mobileNumber}</span>
            </p>
          )}
          {item.emailId && (
            <p className="flex items-start gap-1.5">
              <Mail className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#166534]" aria-hidden="true" />
              <span className="break-words [overflow-wrap:anywhere]">{item.emailId}</span>
            </p>
          )}
        </div>
      )}
    </article>
  );
}
