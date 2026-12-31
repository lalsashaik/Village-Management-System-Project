import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, RotateCcw, SlidersHorizontal } from 'lucide-react';

/**
 * Compact popover Filter button with clean icon-only or labeled modes.
 * Case-insensitively treats "All" / "all" as unfiltered.
 */
export function CategoryFilterButton({
  label = 'Filter',
  options = [],
  selectedValue = 'All',
  onChange,
  translate = (v) => v,
  align = 'right',
  iconOnly = false,
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (!options || options.length === 0) return null;

  const normalizedOptions = options.map((opt) =>
    typeof opt === 'string' ? { value: opt, label: opt } : opt
  );
  const activeOption =
    normalizedOptions.find((o) => o.value === selectedValue) || normalizedOptions[0];
  const defaultValue = normalizedOptions[0]?.value ?? 'All';
  const isFiltered =
    Boolean(selectedValue) && String(selectedValue).toLowerCase() !== 'all';

  return (
    <div ref={containerRef} className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-label={translate(label)}
        title={
          isFiltered
            ? `${translate(label)}: ${translate(activeOption?.label || selectedValue)}`
            : translate(label)
        }
        className={`relative inline-flex items-center justify-center gap-2 rounded-xl border transition-colors whitespace-nowrap cursor-pointer ${
          iconOnly ? 'h-9 w-9 p-0' : 'px-3.5 py-2 text-xs font-bold'
        } ${
          isFiltered || open
            ? 'border-[#166534] bg-emerald-50 text-[#166534]'
            : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#1E293B] hover:border-[#166534]/50 hover:bg-white'
        }`}
      >
        <SlidersHorizontal className="h-4 w-4 shrink-0 text-[#166534]" aria-hidden="true" />
        {!iconOnly && (
          <>
            <span>{translate(label)}</span>
            {isFiltered && (
              <span className="max-w-[10rem] truncate rounded-full bg-[#166534] px-2 py-0.5 text-[10px] font-bold text-white">
                {translate(activeOption?.label || selectedValue)}
              </span>
            )}
            <ChevronDown
              className={`h-3.5 w-3.5 shrink-0 text-[#64748B] transition-transform ${
                open ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
          </>
        )}
        {iconOnly && isFiltered && (
          <span
            aria-hidden="true"
            className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-[#F59E0B] ring-2 ring-white"
          />
        )}
      </button>

      {open && (
        <div
          role="listbox"
          aria-label={label}
          className={`absolute top-full z-50 mt-2 w-60 max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-2xl ring-1 ring-black/5 ${
            align === 'left' ? 'left-0' : 'right-0'
          }`}
        >
          <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#475569]">
              {translate(label)}
            </span>
            {isFiltered && (
              <button
                type="button"
                onClick={() => {
                  onChange?.(defaultValue);
                  setOpen(false);
                }}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-[#166534] hover:underline cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                <span>{translate('Reset')}</span>
              </button>
            )}
          </div>

          <div className="max-h-64 space-y-0.5 overflow-y-auto p-1.5">
            {normalizedOptions.map((opt) => {
              const isSelected = opt.value === selectedValue;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => {
                    onChange?.(opt.value);
                    setOpen(false);
                  }}
                  className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-emerald-50 font-bold text-[#166534]'
                      : 'text-[#334155] hover:bg-slate-50 hover:text-[#166534]'
                  }`}
                >
                  <span className="truncate">{translate(opt.label)}</span>
                  {isSelected && <Check className="h-3.5 w-3.5 shrink-0 text-[#166534]" />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export default CategoryFilterButton;
