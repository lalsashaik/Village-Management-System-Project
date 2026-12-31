import { useEffect, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import { CategoryFilterButton } from './CategoryFilterButton';

/**
 * Space-saving Search & Filter icon bar.
 * On click of Search icon, expands the search input cleanly without cramping adjacent headings.
 */
export function CompactSearchFilterBar({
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
  const [searchOpen, setSearchOpen] = useState(Boolean(searchTerm));
  const inputRef = useRef(null);

  useEffect(() => {
    if (searchTerm) setSearchOpen(true);
  }, [searchTerm]);

  const handleToggleSearch = () => {
    if (searchOpen && !searchTerm) {
      setSearchOpen(false);
      return;
    }
    setSearchOpen(true);
    window.requestAnimationFrame(() => inputRef.current?.focus());
  };

  const handleClearOrClose = () => {
    if (searchTerm) {
      onSearchChange?.('');
      inputRef.current?.focus();
    } else {
      setSearchOpen(false);
    }
  };

  return (
    <div className="flex flex-col items-end gap-2">
      <div className="flex items-center gap-2">
        {searchOpen && (
          <div className="relative hidden w-60 items-center md:flex lg:w-72">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#166534]"
              aria-hidden="true"
            />
            <input
              ref={inputRef}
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

        <button
          type="button"
          onClick={handleToggleSearch}
          aria-label={translate('Search')}
          aria-expanded={searchOpen}
          title={translate('Search')}
          className={`${
            searchOpen ? 'inline-flex md:hidden' : 'inline-flex'
          } h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition-colors cursor-pointer ${
            searchOpen || searchTerm
              ? 'border-[#166534] bg-emerald-50 text-[#166534]'
              : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#1E293B] hover:border-[#166534]/50 hover:bg-white hover:text-[#166534]'
          }`}
        >
          <Search className="h-4 w-4" aria-hidden="true" />
        </button>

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

        {Array.isArray(filterOptions) && filterOptions.length > 0 && (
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

      {/* Mobile full-row expandable input so the page heading never wraps awkwardly */}
      {searchOpen && (
        <div className="relative w-full min-w-[14rem] md:hidden">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#166534]"
            aria-hidden="true"
          />
          <input
            type="text"
            autoFocus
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

export default CompactSearchFilterBar;
