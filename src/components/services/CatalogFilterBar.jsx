import { CompactSearchFilterBar } from '../common/CompactSearchFilterBar';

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
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E2E8F0] bg-white px-4 py-3 shadow-2xs">
      <p className="text-xs font-semibold text-[#64748B]">
        Showing <span className="font-bold text-[#166534]">{filteredCount}</span> of {totalCount}
      </p>

      <CompactSearchFilterBar
        searchTerm={searchTerm}
        onSearchChange={onSearchChange}
        searchPlaceholder={searchPlaceholder}
        filterOptions={categories}
        selectedFilter={selectedCategory}
        onFilterChange={onSelectCategory}
        filterLabel="Filter"
      />
    </div>
  );
}

export default CatalogFilterBar;
