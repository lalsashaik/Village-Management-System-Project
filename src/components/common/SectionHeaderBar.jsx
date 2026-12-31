import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Search, X } from 'lucide-react';
import { CategoryFilterButton } from './CategoryFilterButton';

const TONE_CLASSES = {
  emerald: 'border-emerald-200 bg-emerald-50/90 text-[#14532D]',
  amber: 'border-amber-200 bg-amber-50/90 text-amber-900',
  slate: 'border-[#E2E8F0] bg-white/90 text-[#475569]',
};

/**
 * Clean, responsive section header without a boxy white full-width wrapper.
 * Displays [Back Arrow] + optional Icon + Title + crisp metadata pills on the left,
 * and Search / Filter icon buttons on the right (expanding a sleek search row on click).
 */
export function SectionHeaderBar({
  onBack = null,
  icon: Icon = null,
  title,
  badges = [],
  subtitle = '',
  searchTerm = '',
  onSearchChange,
  searchPlaceholder = 'Search...',
  filterOptions = null,
  selectedFilter = 'All',
  onFilterChange,
  filterLabel = 'Filter',
  secondaryFilter = null,
  translate = (v) => v,
}) {
  const showSearch = typeof onSearchChange === 'function';
  const showFilter = Array.isArray(filterOptions) && filterOptions.length > 0;
  const [searchOpen, setSearchOpen] = useState(Boolean(searchTerm));
  const desktopInputRef = useRef(null);
  const mobileInputRef = useRef(null);

  useEffect(() => {
    if (searchTerm) setSearchOpen(true);
  }, [searchTerm]);

  const handleToggleSearch = () => {
    if (searchOpen && !searchTerm) {
      setSearchOpen(false);
      return;
    }
    setSearchOpen(true);
    window.requestAnimationFrame(() => {
      if (window.innerWidth >= 768) {
        desktopInputRef.current?.focus();
      } else {
        mobileInputRef.current?.focus();
      }
    });
  };

  const handleClearOrClose = () => {
    if (searchTerm) {
      onSearchChange?.('');
      desktopInputRef.current?.focus();
      mobileInputRef.current?.focus();
    } else {
      setSearchOpen(false);
    }
  };

  return (
    <div className="space-y-2.5 border-b border-emerald-900/15 pb-3.5">
      <div className="flex items-start justify-between gap-3 sm:items-center">
        {/* Left: Back Arrow + Optional Category Icon + Title & Badges */}
        <div className="flex min-w-0 flex-1 items-start gap-2.5 sm:items-center sm:gap-3">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              aria-label={translate('Back')}
              title={translate('Back')}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-emerald-900/15 bg-white text-[#14532D] shadow-2xs transition-colors hover:border-[#166534] hover:bg-[#166534] hover:text-white cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            </button>
          )}

          {Icon && (
            <div className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-[#14532D] sm:flex">
              <Icon className="h-4.5 w-4.5" aria-hidden="true" />
            </div>
          )}

          <div className="min-w-0 flex-1">
            <h2 className="break-words text-lg font-extrabold leading-snug tracking-tight text-[#14532D] sm:text-2xl">
              {title}
            </h2>

            {(badges.length > 0 || subtitle) && (
              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                {subtitle && (
                  <span className="text-xs font-semibold text-[#475569]">{subtitle}</span>
                )}
                {badges.map((b) => (
                  <span
                    key={b.label}
                    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                      TONE_CLASSES[b.tone] || TONE_CLASSES.slate
                    }`}
                  >
                    {b.label}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: Search & Filter Action Buttons */}
        {(showSearch || showFilter || secondaryFilter?.options?.length > 0) && (
          <div className="flex shrink-0 items-center gap-2">
            {showSearch && searchOpen && (
              <div className="relative hidden w-60 items-center md:flex lg:w-72">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#166534]"
                  aria-hidden="true"
                />
                <input
                  ref={desktopInputRef}
                  type="text"
                  value={searchTerm}
                  onChange={(e) => onSearchChange?.(e.target.value)}
                  placeholder={translate(searchPlaceholder)}
                  aria-label={translate(searchPlaceholder)}
                  className="h-9 w-full rounded-xl border border-[#166534]/50 bg-white pl-8 pr-8 text-xs text-[#1E293B] shadow-2xs focus:border-[#166534] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleClearOrClose}
                  aria-label={searchTerm ? 'Clear search' : 'Close search'}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-[#64748B] hover:bg-slate-100 hover:text-[#1E293B] cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            )}

            {showSearch && (
              <button
                type="button"
                onClick={handleToggleSearch}
                aria-label={translate('Search')}
                aria-expanded={searchOpen}
                title={translate('Search')}
                className={`${
                  searchOpen ? 'inline-flex md:hidden' : 'inline-flex'
                } h-9 w-9 shrink-0 items-center justify-center rounded-xl border shadow-2xs transition-colors cursor-pointer ${
                  searchOpen || searchTerm
                    ? 'border-[#166534] bg-emerald-50 text-[#166534]'
                    : 'border-emerald-900/15 bg-white text-[#1E293B] hover:border-[#166534]/50 hover:text-[#166534]'
                }`}
              >
                <Search className="h-4 w-4" aria-hidden="true" />
              </button>
            )}

            {secondaryFilter?.options?.length > 0 && (
              <CategoryFilterButton
                label={secondaryFilter.label || 'Filter'}
                options={secondaryFilter.options}
                selectedValue={secondaryFilter.selectedValue}
                onChange={secondaryFilter.onChange}
                translate={translate}
                iconOnly
              />
            )}

            {showFilter && (
              <CategoryFilterButton
                label={filterLabel}
                options={filterOptions}
                selectedValue={selectedFilter}
                onChange={onFilterChange}
                translate={translate}
                iconOnly
              />
            )}
          </div>
        )}
      </div>

      {/* Full-width mobile search bar cleanly below header row when Search icon is toggled */}
      {showSearch && searchOpen && (
        <div className="relative w-full md:hidden">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#166534]"
            aria-hidden="true"
          />
          <input
            ref={mobileInputRef}
            type="text"
            value={searchTerm}
            onChange={(e) => onSearchChange?.(e.target.value)}
            placeholder={translate(searchPlaceholder)}
            aria-label={translate(searchPlaceholder)}
            className="h-9 w-full rounded-xl border border-[#166534]/50 bg-white pl-8 pr-8 text-xs text-[#1E293B] shadow-2xs focus:border-[#166534] focus:outline-none"
          />
          <button
            type="button"
            onClick={handleClearOrClose}
            aria-label={searchTerm ? 'Clear search' : 'Close search'}
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-[#64748B] hover:bg-slate-100 hover:text-[#1E293B] cursor-pointer"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}

export default SectionHeaderBar;
