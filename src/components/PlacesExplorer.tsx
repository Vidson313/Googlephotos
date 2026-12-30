import { MapPin } from 'lucide-react';
import type { LocationStat } from '../utils/galleryLogic';
import { toPersianDigits } from '../utils/galleryLogic';
import { MediaVisual } from './MediaVisual';

interface PlacesExplorerProps {
  locationStats: LocationStat[];
  onSelectLocation: (city: string) => void;
}

export function PlacesExplorer({ locationStats, onSelectLocation }: PlacesExplorerProps) {
  return (
    <section aria-labelledby="places-heading" className="space-y-6">
      <div className="border-b border-[#E5E7EB] pb-4 dark:border-[#1F242D]">
        <h1
          id="places-heading"
          className="text-xl font-bold text-[#111827] dark:text-[#F3F4F6]"
        >
          مکان‌ها و سفرهای ثبت‌شده
        </h1>
        <p className="mt-1 text-sm text-[#6B7280] dark:text-[#9CA3AF]">
          تمام تصاویر و ویدئوهای ۴ اکانت بر اساس شهر و موقعیت جغرافیایی دسته‌بندی شده‌اند.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {locationStats.map((loc) => (
          <button
            key={loc.city}
            type="button"
            onClick={() => onSelectLocation(loc.city)}
            className="group flex flex-col overflow-hidden rounded-xl border border-[#E5E7EB] bg-white text-right transition-shadow hover:shadow-md dark:border-[#1F242D] dark:bg-[#13171E]"
          >
            <div className="relative aspect-[16/10] w-full overflow-hidden">
              <MediaVisual item={loc.coverItem} className="h-full w-full" compact />
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
              <div className="absolute bottom-3 right-3 left-3 flex items-end justify-between text-white">
                <div>
                  <h2 className="flex items-center gap-1.5 text-lg font-bold">
                    <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
                    {loc.city}
                  </h2>
                  <p className="text-xs text-white/80">{loc.province}</p>
                </div>
                <span className="font-mono text-sm font-semibold tabular-nums">
                  {toPersianDigits(loc.count)}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between px-4 py-3 text-xs text-[#6B7280] dark:text-[#9CA3AF]">
              <span className="tabular-nums">
                {toPersianDigits(loc.photoCount)} عکس
                {loc.videoCount > 0 && ` · ${toPersianDigits(loc.videoCount)} ویدئو`}
              </span>
              <span className="tabular-nums">
                مشترک در {toPersianDigits(loc.accountsCount)} اکانت
              </span>
            </div>
          </button>
        ))}
      </div>
    </section>
  );
}
