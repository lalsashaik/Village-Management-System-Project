import { Calendar, Tag, ArrowRight } from 'lucide-react';

export function NotificationCard({ notification, onViewDetails }) {
  const isEmergency = notification.category === 'Emergency';

  return (
    <article className="flex flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xs transition-all duration-200 hover:border-[#166534]/35 hover:shadow-md">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide ${
              isEmergency
                ? 'bg-red-50 text-red-700 ring-1 ring-red-200'
                : 'bg-emerald-50 text-[#166534] ring-1 ring-[#166534]/20'
            }`}
          >
            <Tag className="h-3 w-3" aria-hidden="true" />
            {notification.category}
          </span>

          {notification.isSample && (
            <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-amber-900">
              Sample Format
            </span>
          )}
        </div>

        <h2 className="mt-4 text-lg font-bold text-[#1E293B]">
          {notification.title}
        </h2>

        <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-[#64748B]">
          <Calendar className="h-3.5 w-3.5 text-[#F59E0B]" aria-hidden="true" />
          {notification.date}
        </p>

        <p className="mt-3 text-sm leading-relaxed text-[#64748B]">
          {notification.shortDescription}
        </p>
      </div>

      <div className="mt-5 border-t border-[#E2E8F0]/80 pt-4">
        <button
          type="button"
          onClick={() => onViewDetails?.(notification)}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#166534] transition-colors hover:text-[#14532D] cursor-pointer"
        >
          <span>View Details</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </article>
  );
}

export default NotificationCard;
