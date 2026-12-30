import { Heart, Loader2, Search, SlidersHorizontal, Wand2, X } from 'lucide-react';
import type {
  GalleryFilters,
  PersonCluster,
  SmartCategoryId,
} from '../types/gallery';
import {
  SMART_CATEGORIES,
  getCategoryLabel,
  hasActiveFilters,
  toPersianDigits,
} from '../utils/galleryLogic';

interface SearchToolbarProps {
  filters: GalleryFilters;
  onChangeFilters: (next: Partial<GalleryFilters>) => void;
  onResetFilters: () => void;
  people: PersonCluster[];
  availableLocations: string[];
  advancedOpen: boolean;
  onToggleAdvanced: () => void;
  resultsCount: number;
  isAiSearching: boolean;
  aiExplanation: string | null;
  aiError: string | null;
  onRunAiSearch: () => void;
}

const SEASON_LABELS: Record<'spring' | 'summer' | 'autumn' | 'winter', string> = {
  spring: 'بهار',
  summer: 'تابستان',
  autumn: 'پاییز',
  winter: 'زمستان',
};

export function SearchToolbar({
  filters,
  onChangeFilters,
  onResetFilters,
  people,
  availableLocations,
  advancedOpen,
  onToggleAdvanced,
  resultsCount,
  isAiSearching,
  aiExplanation,
  aiError,
  onRunAiSearch,
}: SearchToolbarProps) {
  const active = hasActiveFilters(filters);

  return (
    <section aria-label="جستجو و فیلتر پیشرفته" className="space-y-3">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        {/* Search Input */}
        <form
          className="relative flex-1"
          onSubmit={(e) => {
            e.preventDefault();
            onRunAiSearch();
          }}
        >
          <Search
            className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280] dark:text-[#9CA3AF]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={filters.searchQuery}
            onChange={(e) => onChangeFilters({ searchQuery: e.target.value })}
            placeholder="جستجوی چهره، مکان، تاریخ یا توضیح هوشمند..."
            aria-label="جستجو در گالری"
            className="w-full rounded-xl border border-[#E5E7EB] bg-white py-2.5 pr-10 pl-32 text-sm text-[#111827] placeholder:text-[#9CA3AF] focus:border-[#2563EB] dark:border-[#262C36] dark:bg-[#13171E] dark:text-[#F3F4F6] dark:placeholder:text-[#6B7280]"
          />
          <div className="absolute left-2 top-1/2 flex -translate-y-1/2 items-center gap-1">
            {filters.searchQuery && (
              <button
                type="button"
                onClick={() => onChangeFilters({ searchQuery: '', yearFilter: null, seasonFilter: null })}
                aria-label="پاک کردن متن جستجو"
                className="rounded-md p-1.5 text-[#6B7280] hover:bg-[#F3F4F6] dark:text-[#9CA3AF] dark:hover:bg-[#1F242D]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              type="submit"
              disabled={isAiSearching || filters.searchQuery.trim().length < 2}
              className="flex items-center gap-1 rounded-lg bg-[#EFF6FF] px-2.5 py-1.5 text-xs font-medium text-[#1D4ED8] hover:bg-[#DBEAFE] disabled:opacity-45 transition-colors dark:bg-[#172554]/60 dark:text-[#93C5FD] dark:hover:bg-[#1E3A8A]/60"
            >
              {isAiSearching ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Wand2 className="h-3.5 w-3.5" />
              )}
              هوشمند
            </button>
          </div>
        </form>

        {/* Segmented Type Filter + Advanced Toggle */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div
            role="group"
            aria-label="نوع مدیا"
            className="flex items-center gap-1 rounded-xl border border-[#E5E7EB] bg-[#F1F5F9] p-1 dark:border-[#262C36] dark:bg-[#161B23]"
          >
            {(
              [
                { id: 'all', label: 'همه' },
                { id: 'photo', label: 'عکس' },
                { id: 'video', label: 'ویدئو' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                aria-pressed={filters.mediaType === opt.id}
                onClick={() => onChangeFilters({ mediaType: opt.id })}
                className={`whitespace-nowrap shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  filters.mediaType === opt.id
                    ? 'bg-white text-[#111827] shadow-sm dark:bg-[#252C38] dark:text-[#F3F4F6]'
                    : 'text-[#6B7280] hover:text-[#111827] dark:text-[#9CA3AF] dark:hover:text-[#F3F4F6]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            aria-pressed={filters.favoritesOnly}
            onClick={() => onChangeFilters({ favoritesOnly: !filters.favoritesOnly })}
            className={`flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl border px-3 py-2 text-xs font-medium transition-colors ${
              filters.favoritesOnly
                ? 'border-[#E11D48] bg-[#FFF1F2] text-[#BE123C] dark:border-[#FB7185] dark:bg-[#4C0519]/40 dark:text-[#FDA4AF]'
                : 'border-[#E5E7EB] bg-white text-[#374151] hover:bg-[#F3F4F6] dark:border-[#262C36] dark:bg-[#13171E] dark:text-[#D1D5DB] dark:hover:bg-[#1C222C]'
            }`}
          >
            <Heart className={`h-3.5 w-3.5 ${filters.favoritesOnly ? 'fill-current' : ''}`} />
            منتخب
          </button>

          <button
            type="button"
            aria-expanded={advancedOpen}
            onClick={onToggleAdvanced}
            className={`flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors ${
              advancedOpen
                ? 'border-[#2563EB] bg-[#EFF6FF] text-[#1D4ED8] dark:border-[#3B82F6] dark:bg-[#172554]/50 dark:text-[#93C5FD]'
                : 'border-[#E5E7EB] bg-white text-[#374151] hover:bg-[#F3F4F6] dark:border-[#262C36] dark:bg-[#13171E] dark:text-[#D1D5DB] dark:hover:bg-[#1C222C]'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            فیلتر پیشرفته
          </button>
        </div>
      </div>

      {/* Expandable Advanced Filter Panel */}
      {advancedOpen && (
        <div className="grid grid-cols-1 gap-4 rounded-xl border border-[#E5E7EB] bg-white p-4 dark:border-[#262C36] dark:bg-[#13171E] sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label
              htmlFor="filter-person"
              className="mb-1.5 block text-xs font-medium text-[#4B5563] dark:text-[#9CA3AF]"
            >
              چهره / فرد
            </label>
            <select
              id="filter-person"
              value={filters.selectedPersonIds[0] ?? ''}
              onChange={(e) =>
                onChangeFilters({
                  selectedPersonIds: e.target.value ? [e.target.value] : [],
                })
              }
              className="w-full rounded-lg border border-[#D1D5DB] bg-[#FAFAFA] px-3 py-2 text-xs text-[#111827] dark:border-[#323A49] dark:bg-[#0F1217] dark:text-[#F3F4F6]"
            >
              <option value="">همه افراد</option>
              {people.map((person) => (
                <option key={person.id} value={person.id}>
                  {person.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="filter-location"
              className="mb-1.5 block text-xs font-medium text-[#4B5563] dark:text-[#9CA3AF]"
            >
              مکان
            </label>
            <select
              id="filter-location"
              value={filters.selectedLocation ?? ''}
              onChange={(e) =>
                onChangeFilters({ selectedLocation: e.target.value || null })
              }
              className="w-full rounded-lg border border-[#D1D5DB] bg-[#FAFAFA] px-3 py-2 text-xs text-[#111827] dark:border-[#323A49] dark:bg-[#0F1217] dark:text-[#F3F4F6]"
            >
              <option value="">همه مکان‌ها</option>
              {availableLocations.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="filter-category"
              className="mb-1.5 block text-xs font-medium text-[#4B5563] dark:text-[#9CA3AF]"
            >
              دسته‌بندی هوشمند
            </label>
            <select
              id="filter-category"
              value={filters.selectedCategory ?? ''}
              onChange={(e) =>
                onChangeFilters({
                  selectedCategory: (e.target.value || null) as SmartCategoryId | null,
                })
              }
              className="w-full rounded-lg border border-[#D1D5DB] bg-[#FAFAFA] px-3 py-2 text-xs text-[#111827] dark:border-[#323A49] dark:bg-[#0F1217] dark:text-[#F3F4F6]"
            >
              <option value="">همه دسته‌ها</option>
              {SMART_CATEGORIES.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="filter-date-from"
              className="mb-1.5 block text-xs font-medium text-[#4B5563] dark:text-[#9CA3AF]"
            >
              از تاریخ (میلادی)
            </label>
            <input
              id="filter-date-from"
              type="date"
              value={filters.dateFrom}
              onChange={(e) => onChangeFilters({ dateFrom: e.target.value })}
              className="w-full rounded-lg border border-[#D1D5DB] bg-[#FAFAFA] px-3 py-2 font-mono text-xs text-[#111827] tabular-nums dark:border-[#323A49] dark:bg-[#0F1217] dark:text-[#F3F4F6]"
            />
          </div>

          <div>
            <label
              htmlFor="filter-date-to"
              className="mb-1.5 block text-xs font-medium text-[#4B5563] dark:text-[#9CA3AF]"
            >
              تا تاریخ (میلادی)
            </label>
            <input
              id="filter-date-to"
              type="date"
              value={filters.dateTo}
              onChange={(e) => onChangeFilters({ dateTo: e.target.value })}
              className="w-full rounded-lg border border-[#D1D5DB] bg-[#FAFAFA] px-3 py-2 font-mono text-xs text-[#111827] tabular-nums dark:border-[#323A49] dark:bg-[#0F1217] dark:text-[#F3F4F6]"
            />
          </div>
        </div>
      )}

      {/* AI Search Explanation or Error */}
      {aiExplanation && (
        <p className="text-xs text-[#1D4ED8] dark:text-[#93C5FD]" role="status">
          تحلیل هوشمند: {aiExplanation}
        </p>
      )}
      {aiError && (
        <p className="text-xs text-[#B91C1C] dark:text-[#FCA5A5]" role="alert">
          {aiError}
        </p>
      )}

      {/* Active Filter Summary Line (unboxed text metadata) */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#6B7280] dark:text-[#9CA3AF]">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium text-[#111827] tabular-nums dark:text-[#F3F4F6]">
            {toPersianDigits(resultsCount)} مورد نمایش داده می‌شود
          </span>
          {filters.selectedPersonIds.length > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span>
                فرد:{' '}
                {filters.selectedPersonIds
                  .map((id) => people.find((p) => p.id === id)?.name)
                  .filter(Boolean)
                  .join('، ')}
              </span>
            </>
          )}
          {filters.selectedLocation && (
            <>
              <span aria-hidden="true">·</span>
              <span>مکان: {filters.selectedLocation}</span>
            </>
          )}
          {filters.selectedCategory && (
            <>
              <span aria-hidden="true">·</span>
              <span>دسته: {getCategoryLabel(filters.selectedCategory)}</span>
            </>
          )}
          {filters.yearFilter && (
            <>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">سال {toPersianDigits(filters.yearFilter)}</span>
            </>
          )}
          {filters.seasonFilter && (
            <>
              <span aria-hidden="true">·</span>
              <span>فصل {SEASON_LABELS[filters.seasonFilter]}</span>
            </>
          )}
          {(filters.dateFrom || filters.dateTo) && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {filters.dateFrom || '...'} تا {filters.dateTo || '...'}
              </span>
            </>
          )}
        </div>

        {active && (
          <button
            type="button"
            onClick={onResetFilters}
            className="whitespace-nowrap font-medium text-[#2563EB] hover:underline dark:text-[#60A5FA]"
          >
            پاک‌سازی فیلترها
          </button>
        )}
      </div>
    </section>
  );
}
