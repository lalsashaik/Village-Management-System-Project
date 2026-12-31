import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Search, X, Check, Loader2 } from 'lucide-react';

/**
 * Accessible, keyboard-navigable searchable dropdown shared across
 * DistrictDropdown, MandalDropdown, and VillageDropdown.
 */
export function SearchableDropdown({
  id,
  label,
  stepNumber,
  options = [],
  value = '',
  onChange,
  placeholder = 'Select an option',
  searchPlaceholder = 'Type to search...',
  emptyMessage = 'No records available yet for this selection.',
  noResultsMessage = 'No matching locations found.',
  disabled = false,
  isLoading = false,
  helperText,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState(0);

  const containerRef = useRef(null);
  const triggerRef = useRef(null);
  const panelRef = useRef(null);
  const searchInputRef = useRef(null);
  const [dropdownPos, setDropdownPos] = useState(null);

  const updateDropdownPosition = useCallback(() => {
    const el = triggerRef.current;
    if (!el || typeof window === 'undefined') return;
    const rect = el.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const spaceBelow = vh - rect.bottom - 14;
    const spaceAbove = rect.top - 14;
    const openUpward = spaceBelow < 240 && spaceAbove > spaceBelow;
    const availableSpace = Math.max(150, openUpward ? spaceAbove : spaceBelow);
    const listMaxHeight = Math.min(240, Math.max(110, availableSpace - 64));
    const width = Math.min(rect.width, vw - 16);
    const left = Math.max(8, Math.min(rect.left, vw - width - 8));

    setDropdownPos({
      left,
      width,
      openUpward,
      top: openUpward ? undefined : rect.bottom + 6,
      bottom: openUpward ? vh - rect.top + 6 : undefined,
      listMaxHeight,
    });
  }, []);

  const selectedOption = useMemo(
    () => options.find((opt) => opt.id === value) || null,
    [options, value]
  );

  const filteredOptions = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return options;
    return options.filter((opt) => {
      const primary = (opt.label || '').toLowerCase();
      const secondary = (opt.secondaryLabel || '').toLowerCase();
      const meta = (opt.meta || '').toLowerCase();
      return (
        primary.includes(query) ||
        secondary.includes(query) ||
        meta.includes(query)
      );
    });
  }, [options, searchQuery]);

  // Close when clicking outside
  useEffect(() => {
    if (!isOpen) return undefined;
    const handleClickOutside = (event) => {
      const inContainer = containerRef.current && containerRef.current.contains(event.target);
      const inPanel = panelRef.current && panelRef.current.contains(event.target);
      if (!inContainer && !inPanel) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside, { passive: true });
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
    };
  }, [isOpen]);

  // Measure position when opened (only focus search box when user taps search input)
  useEffect(() => {
    if (!isOpen) {
      setSearchQuery('');
      setDropdownPos(null);
      return undefined;
    }

    setHighlightedIndex(0);
    updateDropdownPosition();

    window.addEventListener('resize', updateDropdownPosition);
    window.addEventListener('scroll', updateDropdownPosition, true);

    return () => {
      window.removeEventListener('resize', updateDropdownPosition);
      window.removeEventListener('scroll', updateDropdownPosition, true);
    };
  }, [isOpen, updateDropdownPosition]);

  const handleSelectOption = (optionId) => {
    onChange?.(optionId);
    setIsOpen(false);
    setSearchQuery('');
  };

  const handleClear = (e) => {
    e.stopPropagation();
    onChange?.('');
    setSearchQuery('');
  };

  const handleKeyDown = (e) => {
    if (disabled) return;

    if (!isOpen && (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown')) {
      e.preventDefault();
      setIsOpen(true);
      return;
    }

    if (!isOpen) return;

    if (e.key === 'Escape') {
      e.preventDefault();
      setIsOpen(false);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex((prev) =>
        filteredOptions.length > 0 ? (prev + 1) % filteredOptions.length : 0
      );
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex((prev) =>
        filteredOptions.length > 0
          ? (prev - 1 + filteredOptions.length) % filteredOptions.length
          : 0
      );
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const option = filteredOptions[highlightedIndex];
      if (option) {
        handleSelectOption(option.id);
      }
    }
  };

  const listboxId = `${id}-listbox`;

  return (
    <div ref={containerRef} className="relative" onKeyDown={handleKeyDown}>
      <label
        htmlFor={id}
        className="mb-1.5 flex items-center justify-between gap-2 text-sm font-semibold text-[#1E293B]"
      >
        <span>
          {stepNumber ? `${stepNumber}. ` : ''}
          {label}
        </span>
        {selectedOption && (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-[#166534]">
            <Check className="h-3 w-3" aria-hidden="true" />
            Selected
          </span>
        )}
      </label>

      <div className="relative">
        <button
          ref={triggerRef}
          id={id}
          type="button"
          disabled={disabled}
          onClick={() => !disabled && setIsOpen((prev) => !prev)}
          aria-haspopup="listbox"
          aria-expanded={isOpen}
          aria-controls={listboxId}
          className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left text-sm transition-colors ${
            disabled
              ? 'cursor-not-allowed border-[#E2E8F0] bg-slate-100 text-[#64748B]'
              : isOpen
              ? 'border-[#166534] bg-white ring-2 ring-[#166534]/15 cursor-pointer'
              : 'border-[#E2E8F0] bg-white text-[#1E293B] hover:border-[#166534]/50 cursor-pointer'
          }`}
        >
          <span className="min-w-0 flex-1 truncate">
            {selectedOption ? (
              <span className="font-semibold text-[#1E293B]">
                {selectedOption.label}
                {selectedOption.secondaryLabel &&
                  selectedOption.secondaryLabel !== selectedOption.label && (
                    <span className="ml-1.5 text-xs font-normal text-[#64748B]">
                      ({selectedOption.secondaryLabel})
                    </span>
                  )}
              </span>
            ) : (
              <span className="text-[#64748B]">{placeholder}</span>
            )}
          </span>

          <span className="flex shrink-0 items-center gap-1">
            {isLoading && (
              <Loader2 className="h-4 w-4 animate-spin text-[#166534]" aria-hidden="true" />
            )}
            {selectedOption && !disabled && (
              <span
                role="button"
                tabIndex={0}
                onClick={handleClear}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleClear(e);
                  }
                }}
                aria-label={`Clear ${label}`}
                className="rounded-md p-0.5 text-[#64748B] hover:bg-slate-100 hover:text-[#1E293B]"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
            )}
            <ChevronDown
              className={`h-4 w-4 text-[#64748B] transition-transform duration-150 ${
                isOpen ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
          </span>
        </button>

        {isOpen && !disabled && dropdownPos && typeof document !== 'undefined' &&
          createPortal(
            <div
              ref={panelRef}
              id={listboxId}
              role="listbox"
              aria-label={label}
              onKeyDown={handleKeyDown}
              style={{
                position: 'fixed',
                left: dropdownPos.left,
                width: dropdownPos.width,
                top: dropdownPos.top,
                bottom: dropdownPos.bottom,
                zIndex: 90,
              }}
              className="overflow-hidden rounded-xl border border-[#CBD5E1] bg-white shadow-2xl ring-1 ring-black/5"
            >
              {/* Search Input */}
              <div className="border-b border-[#E2E8F0] bg-[#F8FAFC] p-2">
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
                    aria-hidden="true"
                  />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setHighlightedIndex(0);
                    }}
                    placeholder={searchPlaceholder}
                    aria-label={`Search ${label}`}
                    className="w-full rounded-lg border border-[#E2E8F0] bg-white py-1.5 pl-8 pr-3 text-sm text-[#1E293B] placeholder:text-[#94A3B8] focus:border-[#166534] focus:outline-none"
                  />
                </div>
              </div>

              {/* Options List */}
              <div
                style={{ maxHeight: dropdownPos.listMaxHeight }}
                className="overflow-y-auto p-1.5"
              >
              {isLoading ? (
                <div className="flex items-center justify-center gap-2 py-6 text-xs text-[#64748B]">
                  <Loader2 className="h-4 w-4 animate-spin text-[#166534]" aria-hidden="true" />
                  <span>Loading locations...</span>
                </div>
              ) : options.length === 0 ? (
                <div className="px-3 py-5 text-center text-xs leading-relaxed text-[#64748B]">
                  {emptyMessage}
                </div>
              ) : filteredOptions.length === 0 ? (
                <div className="px-3 py-5 text-center text-xs leading-relaxed text-[#64748B]">
                  {noResultsMessage}
                </div>
              ) : (
                filteredOptions.map((option, index) => {
                  const isSelected = option.id === value;
                  const isHighlighted = index === highlightedIndex;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onMouseEnter={() => setHighlightedIndex(index)}
                      onClick={() => handleSelectOption(option.id)}
                      className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-emerald-50 font-semibold text-[#166534]'
                          : isHighlighted
                          ? 'bg-slate-100 text-[#1E293B]'
                          : 'text-[#1E293B] hover:bg-slate-50'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate">{option.label}</p>
                        {option.secondaryLabel &&
                          option.secondaryLabel !== option.label && (
                            <p className="truncate text-xs text-[#64748B]">
                              {option.secondaryLabel}
                            </p>
                          )}
                      </div>
                      {option.meta && (
                        <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-[#64748B]">
                          {option.meta}
                        </span>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>,
          document.body
        )}
      </div>

      {helperText && (
        <p className="mt-1.5 text-xs text-[#64748B]">{helperText}</p>
      )}
    </div>
  );
}

export default SearchableDropdown;
