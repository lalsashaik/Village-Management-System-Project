import { ArrowRight, ExternalLink, Building2 } from 'lucide-react';

export function CatalogCard({
  title,
  badge,
  subBadge,
  description,
  department,
  officialUrl,
  icon: Icon,
  onViewDetails,
}) {
  return (
    <article className="group flex flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-[#166534]/35 hover:shadow-md">
      <div>
        <div className="flex flex-wrap items-start justify-between gap-2">
          {Icon && (
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-[#166534] transition-colors group-hover:bg-[#166534] group-hover:text-white">
              <Icon className="h-5 w-5" aria-hidden="true" />
            </div>
          )}
          <div className="flex flex-wrap items-center gap-1.5">
            {badge && (
              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-[#166534]">
                {badge}
              </span>
            )}
            {subBadge && (
              <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
                {subBadge}
              </span>
            )}
          </div>
        </div>

        <h2 className="mt-4 text-lg font-bold text-[#1E293B] group-hover:text-[#166534]">
          {title}
        </h2>

        <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-[#64748B]">
          {description}
        </p>

        {department && (
          <p className="mt-3 flex items-start gap-1.5 text-xs font-medium text-[#64748B]">
            <Building2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#F59E0B]" aria-hidden="true" />
            <span>{department}</span>
          </p>
        )}
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0]/80 pt-4">
        <button
          type="button"
          onClick={onViewDetails}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#166534] hover:text-[#14532D] cursor-pointer"
        >
          <span>View Full Details</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>

        {officialUrl ? (
          <a
            href={officialUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#14532D] underline-offset-4 hover:underline"
          >
            <span>Official Portal</span>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        ) : (
          <span className="text-[11px] font-medium text-[#64748B]">
            Offline / Secretariat Apply
          </span>
        )}
      </div>
    </article>
  );
}

export default CatalogCard;
