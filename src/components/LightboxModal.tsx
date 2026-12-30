import { useEffect } from 'react';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Heart,
  MapPin,
  X,
} from 'lucide-react';
import type { MediaItem, PersonCluster, PhotoAccount, SmartCategoryId } from '../types/gallery';
import {
  formatDuration,
  formatPersianDate,
  getCategoryLabel,
} from '../utils/galleryLogic';
import { MediaVisual } from './MediaVisual';

interface LightboxModalProps {
  item: MediaItem | null;
  items: MediaItem[];
  accounts: PhotoAccount[];
  people: PersonCluster[];
  onClose: () => void;
  onNavigate: (nextItem: MediaItem) => void;
  onToggleFavorite: (itemId: string) => void;
  onFilterByPerson: (personId: string) => void;
  onFilterByLocation: (city: string) => void;
  onFilterByCategory: (category: SmartCategoryId) => void;
}

export function LightboxModal({
  item,
  items,
  accounts,
  people,
  onClose,
  onNavigate,
  onToggleFavorite,
  onFilterByPerson,
  onFilterByLocation,
  onFilterByCategory,
}: LightboxModalProps) {
  const currentIndex = item ? items.findIndex((i) => i.id === item.id) : -1;
  const hasPrev = currentIndex > 0;
  const hasNext = currentIndex >= 0 && currentIndex < items.length - 1;

  useEffect(() => {
    if (!item) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft' && hasNext) onNavigate(items[currentIndex + 1]);
      if (e.key === 'ArrowRight' && hasPrev) onNavigate(items[currentIndex - 1]);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [item, items, currentIndex, hasPrev, hasNext, onClose, onNavigate]);

  if (!item) return null;

  const account = accounts.find((a) => a.id === item.accountId);
  const detectedPeople = item.peopleIds
    .map((pid) => people.find((p) => p.id === pid))
    .filter((p): p is PersonCluster => Boolean(p));

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`جزئیات ${item.title}`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-3 backdrop-blur-sm sm:p-6"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-modal-in relative flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl dark:bg-[#11151B] lg:flex-row"
      >
        {/* Media Viewport */}
        <div className="relative flex min-h-[280px] flex-1 items-center justify-center bg-[#090B0E] lg:min-h-[580px]">
          {item.mediaType === 'video' && item.fullUrl && (item.source === 'google_photos' || item.source === 'local') ? (
            <video
              src={item.fullUrl}
              controls
              className="max-h-[65vh] w-full object-contain lg:max-h-[88vh]"
            />
          ) : (
            <MediaVisual item={item} className="h-full max-h-[60vh] w-full lg:max-h-[88vh]" />
          )}

          {hasPrev && (
            <button
              type="button"
              onClick={() => onNavigate(items[currentIndex - 1])}
              aria-label="فایل قبلی"
              className="absolute right-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80 transition-colors"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          )}
          {hasNext && (
            <button
              type="button"
              onClick={() => onNavigate(items[currentIndex + 1])}
              aria-label="فایل بعدی"
              className="absolute left-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80 transition-colors"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
          )}
        </div>

        {/* Inspector Sidebar */}
        <aside className="flex w-full shrink-0 flex-col overflow-y-auto border-t border-[#E5E7EB] p-5 dark:border-[#1F242D] lg:w-[360px] lg:border-r lg:border-t-0">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[#111827] dark:text-[#F3F4F6]">
                {item.title}
              </h2>
              <p className="mt-1 text-xs text-[#6B7280] tabular-nums dark:text-[#9CA3AF]">
                {formatPersianDate(item.createdAt)}
                {item.mediaType === 'video' && item.durationSec
                  ? ` · ${formatDuration(item.durationSec)}`
                  : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="بستن نمایش بزرگ"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#E5E7EB] text-[#374151] hover:bg-[#F3F4F6] dark:border-[#2C3340] dark:text-[#D1D5DB] dark:hover:bg-[#1E242E]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <p className="mt-4 text-sm leading-6 text-[#374151] dark:text-[#D1D5DB]">
            {item.description}
          </p>

          <div className="mt-4 flex items-center gap-2">
            <button
              type="button"
              aria-pressed={Boolean(item.favorite)}
              onClick={() => onToggleFavorite(item.id)}
              className={`flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors ${
                item.favorite
                  ? 'border-[#E11D48] bg-[#FFF1F2] text-[#BE123C] dark:border-[#FB7185] dark:bg-[#4C0519]/40 dark:text-[#FDA4AF]'
                  : 'border-[#E5E7EB] bg-white text-[#374151] hover:bg-[#F3F4F6] dark:border-[#2C3340] dark:bg-[#171B22] dark:text-[#D1D5DB]'
              }`}
            >
              <Heart className={`h-3.5 w-3.5 ${item.favorite ? 'fill-current' : ''}`} />
              {item.favorite ? 'منتخب شده' : 'افزودن به منتخب‌ها'}
            </button>
          </div>

          <dl className="mt-6 space-y-4 border-t border-[#E5E7EB] pt-5 text-xs dark:border-[#1F242D]">
            <div className="flex items-start justify-between gap-3">
              <dt className="text-[#6B7280] dark:text-[#9CA3AF]">اکانت مبدأ</dt>
              <dd className="flex items-center gap-1.5 font-medium text-[#111827] dark:text-[#F3F4F6]">
                <span
                  aria-hidden="true"
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: account?.color ?? '#64748B' }}
                />
                {account?.name ?? 'اکانت متصل'}
              </dd>
            </div>

            <div className="flex items-start justify-between gap-3">
              <dt className="text-[#6B7280] dark:text-[#9CA3AF]">مکان</dt>
              <dd>
                <button
                  type="button"
                  onClick={() => {
                    onFilterByLocation(item.city || item.location);
                    onClose();
                  }}
                  className="flex items-center gap-1 font-medium text-[#2563EB] hover:underline dark:text-[#60A5FA]"
                >
                  <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                  {item.location}، {item.city}
                </button>
              </dd>
            </div>

            <div className="flex items-start justify-between gap-3">
              <dt className="text-[#6B7280] dark:text-[#9CA3AF]">دسته‌بندی هوشمند</dt>
              <dd>
                <button
                  type="button"
                  onClick={() => {
                    onFilterByCategory(item.category);
                    onClose();
                  }}
                  className="font-medium text-[#2563EB] hover:underline dark:text-[#60A5FA]"
                >
                  {getCategoryLabel(item.category)}
                </button>
              </dd>
            </div>

            <div className="flex items-start justify-between gap-3">
              <dt className="text-[#6B7280] dark:text-[#9CA3AF]">دوربین و جزئیات</dt>
              <dd className="text-left" dir="ltr">
                <span className="flex items-center justify-start gap-1 font-medium text-[#111827] dark:text-[#F3F4F6]">
                  <Camera className="h-3.5 w-3.5 text-[#6B7280]" aria-hidden="true" />
                  {item.camera}
                </span>
                {item.exif && (
                  <span className="mt-0.5 block font-mono text-[11px] text-[#6B7280] tabular-nums dark:text-[#9CA3AF]">
                    {item.exif}
                  </span>
                )}
              </dd>
            </div>

            <div className="flex items-start justify-between gap-3">
              <dt className="text-[#6B7280] dark:text-[#9CA3AF]">ابعاد و حجم</dt>
              <dd className="font-mono text-[11px] text-[#374151] tabular-nums dark:text-[#D1D5DB]" dir="ltr">
                {item.width}×{item.height}
                {item.fileSizeLabel ? ` · ${item.fileSizeLabel}` : ''}
              </dd>
            </div>
          </dl>

          {detectedPeople.length > 0 && (
            <div className="mt-5 border-t border-[#E5E7EB] pt-5 dark:border-[#1F242D]">
              <h3 className="text-xs font-semibold text-[#374151] dark:text-[#D1D5DB]">
                چهره‌های شناسایی‌شده
              </h3>
              <div className="mt-3 flex flex-wrap gap-3">
                {detectedPeople.map((person) => (
                  <button
                    key={person.id}
                    type="button"
                    onClick={() => {
                      onFilterByPerson(person.id);
                      onClose();
                    }}
                    className="flex items-center gap-2 text-xs text-[#111827] hover:text-[#2563EB] transition-colors dark:text-[#F3F4F6] dark:hover:text-[#60A5FA]"
                  >
                    <span className="h-8 w-8 overflow-hidden rounded-full border border-[#E5E7EB] dark:border-[#2C3340]">
                      <img
                        src={person.avatarImageUrl}
                        alt={person.name}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                        style={{
                          objectPosition: person.objectPosition,
                          transform: `scale(${person.zoomScale})`,
                          transformOrigin: person.objectPosition,
                        }}
                      />
                    </span>
                    <span className="font-medium">{person.name}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {item.tags.length > 0 && (
            <div className="mt-5 border-t border-[#E5E7EB] pt-4 dark:border-[#1F242D]">
              <h3 className="text-xs font-semibold text-[#374151] dark:text-[#D1D5DB]">
                برچسب‌ها
              </h3>
              <p className="mt-2 text-xs leading-6 text-[#6B7280] dark:text-[#9CA3AF]">
                {item.tags.join(' · ')}
              </p>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
