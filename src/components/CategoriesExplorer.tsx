import { Layers } from 'lucide-react';
import type { SmartCategoryId } from '../types/gallery';
import type { CategoryStat } from '../utils/galleryLogic';
import { toPersianDigits } from '../utils/galleryLogic';
import { MediaVisual } from './MediaVisual';

interface CategoriesExplorerProps {
  categoryStats: CategoryStat[];
  onSelectCategory: (categoryId: SmartCategoryId) => void;
}

export function CategoriesExplorer({
  categoryStats,
  onSelectCategory,
}: CategoriesExplorerProps) {
  return (
    <section aria-labelledby="categories-heading" className="space-y-6">
      <div className="border-b border-[#E5E7EB] pb-4 dark:border-[#1F242D]">
        <h1
          id="categories-heading"
          className="text-xl font-bold text-[#111827] dark:text-[#F3F4F6]"
        >
          دسته‌بندی هوشمند
        </h1>
        <p className="mt-1 text-sm text-[#6B7280] dark:text-[#9CA3AF]">
          محتوای هر ۴ اکانت به‌صورت خودکار در گروه‌های موضوعی مانند سفر، غذا، معماری، اسناد و اسکرین‌شات مرتب می‌شود.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {categoryStats.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => onSelectCategory(cat.id)}
            disabled={cat.count === 0}
            className="group flex flex-col overflow-hidden rounded-xl border border-[#E5E7EB] bg-white text-right transition-shadow hover:shadow-md disabled:cursor-not-allowed disabled:opacity-55 dark:border-[#1F242D] dark:bg-[#13171E]"
          >
            <div className="aspect-[4/3] w-full overflow-hidden bg-[#F1F5F9] dark:bg-[#191E26]">
              {cat.coverItem ? (
                <MediaVisual item={cat.coverItem} className="h-full w-full" compact />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-[#9CA3AF]">
                  <Layers className="h-8 w-8" aria-hidden="true" />
                </div>
              )}
            </div>

            <div className="flex flex-1 flex-col justify-between p-4">
              <div>
                <h2 className="text-sm font-semibold text-[#111827] group-hover:text-[#2563EB] transition-colors dark:text-[#F3F4F6] dark:group-hover:text-[#60A5FA]">
                  {cat.label}
                </h2>
                <p className="mt-1 text-xs leading-5 text-[#6B7280] dark:text-[#9CA3AF]">
                  {cat.description}
                </p>
              </div>
              <p className="mt-3 border-t border-[#F1F5F9] pt-2.5 text-[11px] font-medium text-[#4B5563] tabular-nums dark:border-[#1F242D] dark:text-[#D1D5DB]">
                {toPersianDigits(cat.count)} مورد
                {cat.videoCount > 0 && ` · ${toPersianDigits(cat.videoCount)} ویدئو`}
              </p>
            </div>
          </button>
        ))}
      </div>
    </section>
  );
}
