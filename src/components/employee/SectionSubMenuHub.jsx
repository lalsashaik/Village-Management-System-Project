import { ArrowLeft, ArrowRight } from 'lucide-react';

export function SectionSubMenuHub({ title, subtitle, icon: HeaderIcon, cards = [], onSelectCard }) {
  return (
    <section className="space-y-6">
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xs">
        <div className="flex items-start gap-3">
          {HeaderIcon && (
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-[#166534]">
              <HeaderIcon className="h-5 w-5" aria-hidden="true" />
            </div>
          )}
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#166534]">
              Select an Action Card to View &amp; Edit
            </p>
            <h1 className="mt-0.5 text-xl font-extrabold text-[#1E293B]">{title}</h1>
            {subtitle && <p className="mt-1 text-xs text-[#64748B]">{subtitle}</p>}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((card) => {
          const CardIcon = card.icon;
          return (
            <button
              key={card.key}
              type="button"
              onClick={() => onSelectCard(card)}
              className="group flex flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-white p-5 text-left shadow-2xs transition-all hover:-translate-y-0.5 hover:border-[#166534]/50 hover:shadow-md cursor-pointer"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-[#166534] transition-colors group-hover:bg-[#166534] group-hover:text-white">
                    {CardIcon && <CardIcon className="h-5 w-5" aria-hidden="true" />}
                  </div>
                  {card.badge && (
                    <span className="rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#475569]">
                      {card.badge}
                    </span>
                  )}
                </div>

                <h2 className="mt-4 text-sm font-extrabold text-[#1E293B] group-hover:text-[#166534]">
                  {card.title}
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-[#64748B]">
                  {card.description}
                </p>
              </div>

              <div className="mt-5 flex items-center gap-1.5 border-t border-[#E2E8F0] pt-3 text-xs font-bold text-[#166534]">
                <span>{card.cta || 'Open & Edit'}</span>
                <ArrowRight
                  className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1"
                  aria-hidden="true"
                />
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}

export function SubMenuBackBar({ sectionTitle, activeCardTitle, onBack }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-white px-4 py-2.5 shadow-2xs">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-xs font-bold text-[#1E293B] transition-colors hover:border-[#166534] hover:bg-emerald-50 hover:text-[#166534] cursor-pointer"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Back to {sectionTitle} Cards</span>
      </button>

      {activeCardTitle && (
        <span className="text-xs font-bold text-[#166534]">{activeCardTitle}</span>
      )}
    </div>
  );
}
