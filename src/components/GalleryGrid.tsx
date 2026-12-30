import { Heart, ImageOff } from 'lucide-react';
import type { MediaItem, PhotoAccount } from '../types/gallery';
import {
  formatPersianDate,
  getCategoryLabel,
  groupMediaByMonth,
  toPersianDigits,
} from '../utils/galleryLogic';
import { MediaVisual } from './MediaVisual';

interface GalleryGridProps {
  items: MediaItem[];
  accounts: PhotoAccount[];
  onOpenItem: (item: MediaItem) => void;
  onToggleFavorite: (itemId: string) => void;
  onResetFilters: () => void;
}

export function GalleryGrid({
  items,
  accounts,
  onOpenItem,
  onToggleFavorite,
  onResetFilters,
}: GalleryGridProps) {
  const accountsById = new Map(accounts.map((a) => [a.id, a]));
  const monthGroups = groupMediaByMonth(items);

  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#D1D5DB] bg-white px-6 py-20 text-center dark:border-[#2C3340] dark:bg-[#13171E]">
        <ImageOff className="h-10 w-10 text-[#9CA3AF]" aria-hidden="true" />
        <h2 className="mt-4 text-base font-semibold text-[#111827] dark:text-[#F3F4F6]">
          هیچ عکس یا ویدئویی با این فیلتر پیدا نشد
        </h2>
        <p className="mt-1.5 max-w-md text-sm text-[#6B7280] dark:text-[#9CA3AF]">
          فیلترهای تاریخ، فرد یا اکانت را تغییر دهید یا جستجو را پاک‌سازی کنید تا همه فایل‌های ۴ اکانت دوباره نمایش داده شوند.
        </p>
        <button
          type="button"
          onClick={onResetFilters}
          className="mt-5 rounded-lg bg-[#2563EB] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#1D4ED8] transition-colors"
        >
          پاک‌سازی فیلترها
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-10" data-testid="gallery-grid">
      {monthGroups.map((group) => (
        <section key={group.key} aria-labelledby={`month-${group.key}`} className="space-y-4">
          <div className="flex items-baseline justify-between border-b border-[#E5E7EB] pb-2 dark:border-[#1F242D]">
            <h2
              id={`month-${group.key}`}
              className="text-base font-semibold text-[#111827] dark:text-[#F3F4F6]"
            >
              {group.label}
            </h2>
            <span className="text-xs text-[#6B7280] tabular-nums dark:text-[#9CA3AF]">
              {toPersianDigits(group.items.length)} فایل
            </span>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {group.items.map((item) => {
              const account = accountsById.get(item.accountId);

              return (
                <article
                  key={item.id}
                  data-testid="media-card"
                  className="group flex flex-col overflow-hidden rounded-xl border border-[#E5E7EB] bg-white transition-shadow duration-200 hover:shadow-md dark:border-[#1F242D] dark:bg-[#13171E]"
                >
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => onOpenItem(item)}
                      aria-label={`باز کردن ${item.title}`}
                      className="block w-full text-right"
                    >
                      <MediaVisual item={item} className="aspect-[4/3] w-full" />
                    </button>

                    <button
                      type="button"
                      onClick={() => onToggleFavorite(item.id)}
                      aria-pressed={Boolean(item.favorite)}
                      aria-label={
                        item.favorite
                          ? `حذف ${item.title} از منتخب‌ها`
                          : `افزودن ${item.title} به منتخب‌ها`
                      }
                      className={`absolute left-2.5 top-2.5 flex h-8 w-8 items-center justify-center rounded-full backdrop-blur-sm transition-colors ${
                        item.favorite
                          ? 'bg-[#E11D48] text-white'
                          : 'bg-black/40 text-white opacity-90 hover:bg-black/65 md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100'
                      }`}
                    >
                      <Heart className={`h-4 w-4 ${item.favorite ? 'fill-current' : ''}`} />
                    </button>
                  </div>

                  {/* Clean Zero-Pill Metadata Footer */}
                  <div className="flex flex-1 flex-col justify-between gap-2 p-3.5">
                    <div>
                      <button
                        type="button"
                        onClick={() => onOpenItem(item)}
                        className="line-clamp-1 text-right text-sm font-semibold text-[#111827] hover:text-[#2563EB] transition-colors dark:text-[#F3F4F6] dark:hover:text-[#60A5FA]"
                      >
                        {item.title}
                      </button>
                      <p className="mt-1 line-clamp-1 text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                        {item.city || item.location}
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        {getCategoryLabel(item.category)}
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-2 border-t border-[#F1F5F9] pt-2.5 text-[11px] text-[#6B7280] dark:border-[#1F242D] dark:text-[#9CA3AF]">
                      <span className="flex items-center gap-1.5 truncate">
                        <span
                          aria-hidden="true"
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{ backgroundColor: account?.color ?? '#64748B' }}
                        />
                        <span className="truncate">{account?.name ?? 'اکانت'}</span>
                      </span>
                      <span className="shrink-0 tabular-nums">
                        {formatPersianDate(item.createdAt)}
                      </span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
