import type {
  GalleryFilters,
  MediaItem,
  PersonCluster,
  PhotoAccount,
  SmartCategoryId,
  SmartCategoryMeta,
} from '../types/gallery';

const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

export const SMART_CATEGORIES: SmartCategoryMeta[] = [
  { id: 'people', label: 'افراد و دورهمی', description: 'چهره‌های شناسایی‌شده و لحظات اجتماعی' },
  { id: 'travel', label: 'سفر و مقصدها', description: 'کوهستان، جاده، پرواز و یادگاری‌های سفر' },
  { id: 'nature', label: 'طبیعت و ساحل', description: 'دریا، غروب، جنگل و مناظر طبیعی' },
  { id: 'architecture', label: 'معماری و مکان‌ها', description: 'بناهای تاریخی، حیاط‌ها و جزئیات فضا' },
  { id: 'food', label: 'غذا و کافه', description: 'سفره‌های ایرانی، کافه‌گردی و دستور پخت‌ها' },
  { id: 'documents', label: 'اسناد و رسیدها', description: 'فاکتورها، رسیدهای پرداخت و مدارک اسکن‌شده' },
  { id: 'screenshots', label: 'اسکرین‌شات‌ها', description: 'بلیط‌ها، یادداشت‌های گوشی و تصاویر صفحه' },
  { id: 'night', label: 'عکاسی شب', description: 'لحظات کم‌نور و نماهای گرگ‌ومیش' },
];

export const DEFAULT_FILTERS: GalleryFilters = {
  selectedAccountIds: [],
  searchQuery: '',
  selectedPersonIds: [],
  selectedLocation: null,
  selectedCategory: null,
  mediaType: 'all',
  dateFrom: '',
  dateTo: '',
  favoritesOnly: false,
  yearFilter: null,
  seasonFilter: null,
};

export function toPersianDigits(input: string | number): string {
  return String(input).replace(/\d/g, (digit) => PERSIAN_DIGITS[Number(digit)] ?? digit);
}

export function formatPersianDate(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return isoDate;
  return new Intl.DateTimeFormat('fa-IR', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(date);
}

export function formatPersianMonthYear(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return isoDate;
  try {
    const parts = new Intl.DateTimeFormat('fa-IR', {
      year: 'numeric',
      month: 'long',
    }).formatToParts(date);
    const month = parts.find((p) => p.type === 'month')?.value ?? '';
    const year = parts.find((p) => p.type === 'year')?.value ?? '';
    if (month && year) return `${month} ${year}`;
  } catch {
    // Fallback below
  }
  return new Intl.DateTimeFormat('fa-IR', {
    year: 'numeric',
    month: 'long',
  }).format(date);
}

export function getMonthKey(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return 'unknown';
  try {
    const parts = new Intl.DateTimeFormat('en-u-ca-persian', {
      year: 'numeric',
      month: '2-digit',
    }).formatToParts(date);
    const y = parts.find((p) => p.type === 'year')?.value ?? '0000';
    const m = parts.find((p) => p.type === 'month')?.value ?? '00';
    return `${y}-${m}`;
  } catch {
    return isoDate.slice(0, 7);
  }
}

export function formatDuration(seconds: number | undefined): string {
  if (!seconds || seconds <= 0) return '۰۰:۰۰';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  return toPersianDigits(`${mm}:${ss}`);
}

export function getCategoryLabel(categoryId: SmartCategoryId): string {
  return SMART_CATEGORIES.find((c) => c.id === categoryId)?.label ?? categoryId;
}

export function getSeasonFromIsoDate(
  isoDate: string,
): 'spring' | 'summer' | 'autumn' | 'winter' | null {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return null;
  const month = date.getUTCMonth() + 1; // 1-12
  if (month >= 3 && month <= 5) return 'spring';
  if (month >= 6 && month <= 8) return 'summer';
  if (month >= 9 && month <= 11) return 'autumn';
  return 'winter';
}

export function hasActiveFilters(filters: GalleryFilters): boolean {
  return Boolean(
    filters.selectedAccountIds.length > 0 ||
      filters.searchQuery.trim().length > 0 ||
      filters.selectedPersonIds.length > 0 ||
      filters.selectedLocation !== null ||
      filters.selectedCategory !== null ||
      filters.mediaType !== 'all' ||
      filters.dateFrom !== '' ||
      filters.dateTo !== '' ||
      filters.favoritesOnly ||
      filters.yearFilter !== null ||
      filters.seasonFilter !== null,
  );
}

export function filterMediaItems(
  items: MediaItem[],
  filters: GalleryFilters,
  people: PersonCluster[] = [],
  accounts: PhotoAccount[] = [],
): MediaItem[] {
  const query = filters.searchQuery.trim().toLowerCase();
  const peopleById = new Map(people.map((p) => [p.id, p]));
  const accountsById = new Map(accounts.map((a) => [a.id, a]));

  return items.filter((item) => {
    if (
      filters.selectedAccountIds.length > 0 &&
      !filters.selectedAccountIds.includes(item.accountId)
    ) {
      return false;
    }

    if (filters.mediaType !== 'all' && item.mediaType !== filters.mediaType) {
      return false;
    }

    if (filters.selectedCategory && item.category !== filters.selectedCategory) {
      return false;
    }

    if (filters.favoritesOnly && !item.favorite) {
      return false;
    }

    if (
      filters.selectedLocation &&
      item.city !== filters.selectedLocation &&
      item.location !== filters.selectedLocation
    ) {
      return false;
    }

    if (filters.selectedPersonIds.length > 0) {
      const hasAll = filters.selectedPersonIds.every((pid) => item.peopleIds.includes(pid));
      if (!hasAll) return false;
    }

    const itemDateOnly = item.createdAt.slice(0, 10);
    if (filters.dateFrom && itemDateOnly < filters.dateFrom) {
      return false;
    }
    if (filters.dateTo && itemDateOnly > filters.dateTo) {
      return false;
    }

    if (filters.yearFilter !== null) {
      const itemYear = new Date(item.createdAt).getUTCFullYear();
      if (itemYear !== filters.yearFilter) return false;
    }

    if (filters.seasonFilter !== null) {
      if (getSeasonFromIsoDate(item.createdAt) !== filters.seasonFilter) return false;
    }

    if (query.length > 0) {
      const personNames = item.peopleIds
        .map((id) => peopleById.get(id)?.name ?? '')
        .join(' ');
      const accountName = accountsById.get(item.accountId)?.name ?? '';
      const categoryLabel = getCategoryLabel(item.category);
      const haystack = [
        item.title,
        item.description,
        item.location,
        item.city,
        item.province,
        item.camera,
        item.tags.join(' '),
        personNames,
        accountName,
        categoryLabel,
        item.mediaType === 'video' ? 'ویدئو ویدیو فیلم video' : 'عکس تصویر photo',
      ]
        .join(' ')
        .toLowerCase();

      const terms = query.split(/\s+/).filter(Boolean);
      const allMatch = terms.every((term) => haystack.includes(term));
      if (!allMatch) return false;
    }

    return true;
  });
}

export interface TimelineMonthGroup {
  key: string;
  label: string;
  items: MediaItem[];
}

export function groupMediaByMonth(items: MediaItem[]): TimelineMonthGroup[] {
  const sorted = [...items].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
  const map = new Map<string, TimelineMonthGroup>();

  for (const item of sorted) {
    const key = getMonthKey(item.createdAt);
    const existing = map.get(key);
    if (existing) {
      existing.items.push(item);
    } else {
      map.set(key, {
        key,
        label: formatPersianMonthYear(item.createdAt),
        items: [item],
      });
    }
  }

  return Array.from(map.values());
}

export interface PersonStat extends PersonCluster {
  count: number;
  videoCount: number;
  latestDate: string | null;
}

export function computePeopleStats(
  items: MediaItem[],
  people: PersonCluster[],
): PersonStat[] {
  return people
    .map((person) => {
      const matched = items.filter((item) => item.peopleIds.includes(person.id));
      const latest = matched
        .map((m) => m.createdAt)
        .sort((a, b) => (a > b ? -1 : 1))[0] ?? null;
      return {
        ...person,
        count: matched.length,
        videoCount: matched.filter((m) => m.mediaType === 'video').length,
        latestDate: latest,
      };
    })
    .sort((a, b) => b.count - a.count);
}

export interface LocationStat {
  city: string;
  province: string;
  count: number;
  photoCount: number;
  videoCount: number;
  accountsCount: number;
  coverItem: MediaItem;
}

export function computeLocationStats(items: MediaItem[]): LocationStat[] {
  const groups = new Map<string, MediaItem[]>();
  for (const item of items) {
    const cityKey = item.city || item.location || 'سایر مکان‌ها';
    const arr = groups.get(cityKey) ?? [];
    arr.push(item);
    groups.set(cityKey, arr);
  }

  return Array.from(groups.entries())
    .map(([city, groupItems]) => {
      const cover =
        groupItems.find((m) => Boolean(m.imageUrl)) ?? groupItems[0];
      const accountIds = new Set(groupItems.map((m) => m.accountId));
      return {
        city,
        province: groupItems[0].province || 'ایران',
        count: groupItems.length,
        photoCount: groupItems.filter((m) => m.mediaType === 'photo').length,
        videoCount: groupItems.filter((m) => m.mediaType === 'video').length,
        accountsCount: accountIds.size,
        coverItem: cover,
      };
    })
    .sort((a, b) => b.count - a.count);
}

export interface CategoryStat extends SmartCategoryMeta {
  count: number;
  photoCount: number;
  videoCount: number;
  coverItem: MediaItem | null;
}

export function computeCategoryStats(items: MediaItem[]): CategoryStat[] {
  return SMART_CATEGORIES.map((cat) => {
    const matched = items.filter((item) => item.category === cat.id);
    const cover = matched.find((m) => Boolean(m.imageUrl)) ?? matched[0] ?? null;
    return {
      ...cat,
      count: matched.length,
      photoCount: matched.filter((m) => m.mediaType === 'photo').length,
      videoCount: matched.filter((m) => m.mediaType === 'video').length,
      coverItem: cover,
    };
  });
}

export function computeAccountStats(
  items: MediaItem[],
  accounts: PhotoAccount[],
): Record<string, { total: number; photos: number; videos: number }> {
  const stats: Record<string, { total: number; photos: number; videos: number }> = {};
  for (const acc of accounts) {
    const matched = items.filter((item) => item.accountId === acc.id);
    stats[acc.id] = {
      total: matched.length,
      photos: matched.filter((m) => m.mediaType === 'photo').length,
      videos: matched.filter((m) => m.mediaType === 'video').length,
    };
  }
  return stats;
}

export function isTrustedOAuthOrigin(origin: string): boolean {
  if (typeof window === 'undefined') return false;
  return origin === window.location.origin;
}
