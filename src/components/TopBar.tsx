import type { ActiveView } from '../types/gallery';

interface TopBarProps {
  activeView: ActiveView;
  onSelectView: (view: ActiveView) => void;
  onOpenAccounts: () => void;
  accountCount: number;
}

const NAV_ITEMS: { id: ActiveView; label: string }[] = [
  { id: 'all', label: 'همه مدیا' },
  { id: 'people', label: 'افراد' },
  { id: 'places', label: 'مکان‌ها' },
  { id: 'categories', label: 'دسته‌بندی' },
];

export function TopBar({ activeView, onSelectView, onOpenAccounts }: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-[#E5E7EB] bg-[#FFFFFF]/95 backdrop-blur-sm dark:border-[#1F242D] dark:bg-[#0F1217]/95">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 px-4 py-3 sm:px-6 md:gap-8 md:py-3.5">
        {/* Zone 1: Brand wordmark (single text element) */}
        <button
          type="button"
          onClick={() => onSelectView('all')}
          className="whitespace-nowrap shrink-0 text-lg font-bold tracking-tight text-[#111827] hover:text-[#2563EB] transition-colors dark:text-[#F3F4F6] dark:hover:text-[#60A5FA]"
        >
          قاب یکتا
        </button>

        {/* Zone 2: 4 concise single-line nav links */}
        <nav
          aria-label="ناوبری اصلی"
          className="hidden md:flex items-center gap-7 text-sm font-medium"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => onSelectView(item.id)}
                className={`relative whitespace-nowrap shrink-0 py-1.5 transition-colors ${
                  isActive
                    ? 'text-[#111827] font-semibold dark:text-[#FFFFFF]'
                    : 'text-[#6B7280] hover:text-[#111827] dark:text-[#9CA3AF] dark:hover:text-[#F3F4F6]'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[15px] h-[2px] bg-[#2563EB] dark:bg-[#3B82F6]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onOpenAccounts}
            className="whitespace-nowrap shrink-0 rounded-lg bg-[#111827] px-4 py-2 text-xs font-medium text-white hover:bg-[#1F2937] transition-colors dark:bg-[#2563EB] dark:hover:bg-[#1D4ED8] sm:text-sm"
          >
            مدیریت اکانت‌ها
          </button>
        </div>
      </div>

      {/* Compact mobile navigation row */}
      <nav
        aria-label="ناوبری موبایل"
        className="flex md:hidden items-center justify-around border-t border-[#F1F5F9] px-2 dark:border-[#1F242D]"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              aria-current={isActive ? 'page' : undefined}
              onClick={() => onSelectView(item.id)}
              className={`relative whitespace-nowrap shrink-0 px-2.5 py-2.5 text-xs font-medium transition-colors ${
                isActive
                  ? 'text-[#2563EB] dark:text-[#60A5FA]'
                  : 'text-[#6B7280] dark:text-[#9CA3AF]'
              }`}
            >
              {item.label}
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-2 bottom-0 h-[2px] bg-[#2563EB] dark:bg-[#3B82F6]"
                />
              )}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
