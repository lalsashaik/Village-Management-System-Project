import { Search, X } from 'lucide-react';
import { CategoryFilterButton } from '../common/CategoryFilterButton';

export function CatalogFilterBar({
  categories = [],
  selectedCategory = 'All',
  onSelectCategory,
  searchTerm = '',
  onSearchChange,
  searchPlaceholder = 'Search...',
  totalCount = 0,
  filteredCount = 0,
}) {
  return (
    <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs sm:p-5">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        {/* Search Input */}
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
            aria-hidden="true"
          />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => onSearchChange?.(e.target.value)}
            placeholder={searchPlaceholder}
            aria-label={searchPlaceholder}
            className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] py-2.5 pl-10 pr-10 text-sm text-[#1E293B] placeholder:text-[#94A3B8] focus:border-[#166534] focus:bg-white focus:outline-none"
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => onSearchChange?.('')}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-[#64748B] hover:bg-slate-200/70 hover:text-[#1E293B] cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          {categories.length > 0 && (
            <CategoryFilterButton
              label="Filter"
              options={categories}
              selectedValue={selectedCategory}
              onChange={onSelectCategory}
            />
          )}

          <p className="shrink-0 text-xs font-semibold text-[#64748B]">
            Showing <span className="text-[#166534]">{filteredCount}</span> of {totalCount}
          </p>
        </div>
      </div>
    </div>
  );
}

export default CatalogFilterBar;
