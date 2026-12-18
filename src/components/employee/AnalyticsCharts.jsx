/**
 * Reusable pure-SVG responsive charts for Milestone 11 Analytics & Monitoring.
 * Displays real Firebase statistics and graceful empty states when no records exist.
 */

export function HorizontalBarChart({
  title,
  subtitle,
  items = [],
  valueKey = 'count',
  labelKey = 'label',
  secondaryKey = null,
  color = '#166534',
  secondaryColor = '#F59E0B',
  emptyText = 'No records found for the current filters.',
}) {
  const maxVal = items.reduce(
    (max, item) => Math.max(max, Number(item?.[valueKey] || 0)),
    0
  );

  return (
    <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs">
      <div className="border-b border-[#E2E8F0] pb-3">
        <h3 className="text-sm font-bold text-[#1E293B]">{title}</h3>
        {subtitle && <p className="mt-0.5 text-[11px] text-[#64748B]">{subtitle}</p>}
      </div>

      {!items.length || maxVal === 0 ? (
        <div className="flex h-40 items-center justify-center text-center text-xs text-[#64748B]">
          {emptyText}
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          {items.map((item, idx) => {
            const val = Number(item?.[valueKey] || 0);
            const sec = secondaryKey ? Number(item?.[secondaryKey] || 0) : 0;
            const pct = maxVal > 0 ? Math.max(4, Math.round((val / maxVal) * 100)) : 0;
            const secPct = val > 0 ? Math.round((sec / val) * 100) : 0;

            return (
              <div key={`${item[labelKey] || idx}`} className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="truncate font-semibold text-[#1E293B]">{item[labelKey]}</span>
                  <span className="shrink-0 font-mono text-[11px] font-bold text-[#475569]">
                    {val}
                    {secondaryKey ? ` (${sec} published)` : ''}
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="relative h-full rounded-full transition-all duration-300"
                    style={{ width: `${pct}%`, backgroundColor: color }}
                  >
                    {secondaryKey && secPct > 0 && (
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${secPct}%`, backgroundColor: secondaryColor }}
                      />
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

export function DonutStatusChart({
  title,
  subtitle,
  segments = [],
  emptyText = 'No status records available.',
}) {
  const total = segments.reduce((acc, s) => acc + Number(s.count || 0), 0);
  const radius = 42;
  const circumference = 2 * Math.PI * radius;

  let cumulativeOffset = 0;

  return (
    <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs">
      <div className="border-b border-[#E2E8F0] pb-3">
        <h3 className="text-sm font-bold text-[#1E293B]">{title}</h3>
        {subtitle && <p className="mt-0.5 text-[11px] text-[#64748B]">{subtitle}</p>}
      </div>

      {total === 0 ? (
        <div className="flex h-44 items-center justify-center text-center text-xs text-[#64748B]">
          {emptyText}
        </div>
      ) : (
        <div className="mt-4 flex flex-col items-center gap-5 sm:flex-row">
          <div className="relative h-32 w-32 shrink-0">
            <svg viewBox="0 0 110 110" className="h-full w-full -rotate-90">
              <circle
                cx="55"
                cy="55"
                r={radius}
                fill="transparent"
                stroke="#F1F5F9"
                strokeWidth="14"
              />
              {segments.map((seg) => {
                const count = Number(seg.count || 0);
                if (count <= 0) return null;
                const arc = (count / total) * circumference;
                const dashOffset = -cumulativeOffset;
                cumulativeOffset += arc;
                return (
                  <circle
                    key={seg.label}
                    cx="55"
                    cy="55"
                    r={radius}
                    fill="transparent"
                    stroke={seg.color || '#166534'}
                    strokeWidth="14"
                    strokeDasharray={`${arc} ${circumference}`}
                    strokeDashoffset={dashOffset}
                  />
                );
              })}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="text-lg font-extrabold text-[#1E293B]">{total}</span>
              <span className="text-[10px] font-semibold text-[#64748B]">Total</span>
            </div>
          </div>

          <ul className="w-full flex-1 space-y-2 text-xs">
            {segments.map((seg) => {
              const pct = Math.round((Number(seg.count || 0) / total) * 100);
              return (
                <li key={seg.label} className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 font-medium text-[#1E293B]">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: seg.color || '#166534' }}
                    />
                    <span>{seg.label}</span>
                  </span>
                  <span className="font-mono font-bold text-[#475569]">
                    {seg.count} ({pct}%)
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}

export function MonthlyTrendChart({
  title,
  subtitle,
  points = [],
  emptyText = 'Insufficient dated records to plot monthly creation and publication trends.',
}) {
  const maxVal = points.reduce(
    (max, p) => Math.max(max, Number(p.created || 0), Number(p.published || 0)),
    0
  );

  return (
    <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-3">
        <div>
          <h3 className="text-sm font-bold text-[#1E293B]">{title}</h3>
          {subtitle && <p className="mt-0.5 text-[11px] text-[#64748B]">{subtitle}</p>}
        </div>
        {points.length > 0 && (
          <div className="flex items-center gap-3 text-[11px] font-semibold">
            <span className="flex items-center gap-1.5 text-[#166534]">
              <span className="h-2.5 w-2.5 rounded-xs bg-[#166534]" /> Created
            </span>
            <span className="flex items-center gap-1.5 text-[#F59E0B]">
              <span className="h-2.5 w-2.5 rounded-xs bg-[#F59E0B]" /> Published
            </span>
          </div>
        )}
      </div>

      {points.length === 0 || maxVal === 0 ? (
        <div className="flex h-44 items-center justify-center text-center text-xs text-[#64748B]">
          {emptyText}
        </div>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <div className="flex min-w-[340px] items-end gap-4 border-b border-[#E2E8F0] px-2 pb-2 pt-4 h-44">
            {points.map((pt) => {
              const createdH = Math.max(6, Math.round((pt.created / maxVal) * 110));
              const pubH = Math.max(pt.published > 0 ? 6 : 0, Math.round((pt.published / maxVal) * 110));
              return (
                <div key={pt.month} className="flex flex-1 flex-col items-center gap-1.5">
                  <div className="flex items-end gap-1.5 h-28">
                    <div
                      className="w-4 rounded-t-md bg-[#166534] transition-all"
                      style={{ height: `${createdH}px` }}
                      title={`${pt.month} Created: ${pt.created}`}
                    />
                    <div
                      className="w-4 rounded-t-md bg-[#F59E0B] transition-all"
                      style={{ height: `${pubH}px` }}
                      title={`${pt.month} Published: ${pt.published}`}
                    />
                  </div>
                  <span className="text-[10px] font-mono font-semibold text-[#475569]">
                    {pt.month}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
