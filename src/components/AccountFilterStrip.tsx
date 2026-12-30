import { Lock, Moon, Sun, Upload } from 'lucide-react';
import type { PhotoAccount } from '../types/gallery';
import { toPersianDigits } from '../utils/galleryLogic';

interface AccountFilterStripProps {
  accounts: PhotoAccount[];
  accountStats: Record<string, { total: number; photos: number; videos: number }>;
  selectedAccountIds: string[];
  onToggleAccount: (accountId: string) => void;
  onClearAccounts: () => void;
  onOpenUpload: () => void;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onLockGallery: () => void;
  totalItemsCount: number;
}

export function AccountFilterStrip({
  accounts,
  accountStats,
  selectedAccountIds,
  onToggleAccount,
  onClearAccounts,
  onOpenUpload,
  darkMode,
  onToggleDarkMode,
  onLockGallery,
  totalItemsCount,
}: AccountFilterStripProps) {
  const allSelected = selectedAccountIds.length === 0;

  return (
    <section
      aria-label="فیلتر اکانت‌های متصل"
      className="flex flex-col gap-3 border-b border-[#E5E7EB] pb-4 dark:border-[#1F242D] lg:flex-row lg:items-center lg:justify-between"
    >
      <div className="flex items-center gap-2 overflow-x-auto pb-1 lg:pb-0">
        <button
          type="button"
          onClick={onClearAccounts}
          aria-pressed={allSelected}
          className={`whitespace-nowrap shrink-0 rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors sm:text-[13px] ${
            allSelected
              ? 'border-[#111827] bg-[#111827] text-white dark:border-[#F3F4F6] dark:bg-[#F3F4F6] dark:text-[#0B0D10]'
              : 'border-[#E5E7EB] bg-white text-[#374151] hover:border-[#CBD5E1] dark:border-[#262C36] dark:bg-[#13171E] dark:text-[#D1D5DB] dark:hover:border-[#374151]'
          }`}
        >
          همه اکانت‌ها ({toPersianDigits(totalItemsCount)})
        </button>

        {accounts.map((account) => {
          const isSelected = selectedAccountIds.includes(account.id);
          const stat = accountStats[account.id] ?? { total: 0, photos: 0, videos: 0 };

          return (
            <button
              key={account.id}
              type="button"
              onClick={() => onToggleAccount(account.id)}
              aria-pressed={isSelected}
              className={`flex items-center gap-2 whitespace-nowrap shrink-0 rounded-lg border px-3 py-2 text-xs font-medium transition-colors sm:text-[13px] ${
                isSelected
                  ? 'border-[#2563EB] bg-[#EFF6FF] text-[#1D4ED8] dark:border-[#3B82F6] dark:bg-[#172554]/50 dark:text-[#93C5FD]'
                  : 'border-[#E5E7EB] bg-white text-[#374151] hover:border-[#CBD5E1] dark:border-[#262C36] dark:bg-[#13171E] dark:text-[#D1D5DB] dark:hover:border-[#374151]'
              }`}
            >
              <span
                aria-hidden="true"
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: account.color }}
              />
              <span>{account.name}</span>
              <span className="font-mono text-[11px] opacity-70 tabular-nums">
                {toPersianDigits(stat.total)}
              </span>
            </button>
          );
        })}
      </div>

      <div className="flex items-center gap-2 self-end lg:self-auto shrink-0">
        <button
          type="button"
          onClick={onOpenUpload}
          className="flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-[#E5E7EB] bg-white px-3.5 py-2 text-xs font-medium text-[#111827] hover:bg-[#F3F4F6] transition-colors dark:border-[#262C36] dark:bg-[#13171E] dark:text-[#F3F4F6] dark:hover:bg-[#1C222C]"
        >
          <Upload className="h-3.5 w-3.5" />
          افزودن فایل
        </button>

        <button
          type="button"
          onClick={onLockGallery}
          className="flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-xs font-medium text-[#374151] hover:bg-[#F3F4F6] transition-colors dark:border-[#262C36] dark:bg-[#13171E] dark:text-[#D1D5DB] dark:hover:bg-[#1C222C]"
          title="قفل فوری گالری"
        >
          <Lock className="h-3.5 w-3.5" />
          قفل گالری
        </button>

        <button
          type="button"
          onClick={onToggleDarkMode}
          aria-label={darkMode ? 'تغییر به حالت روشن' : 'تغییر به حالت تاریک'}
          title={darkMode ? 'حالت روشن' : 'حالت تاریک'}
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#E5E7EB] bg-white text-[#374151] hover:bg-[#F3F4F6] transition-colors dark:border-[#262C36] dark:bg-[#13171E] dark:text-[#D1D5DB] dark:hover:bg-[#1C222C]"
        >
          {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>
      </div>
    </section>
  );
}
