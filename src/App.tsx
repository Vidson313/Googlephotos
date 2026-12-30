import { useCallback, useEffect, useMemo, useState } from 'react';
import { TopBar } from './components/TopBar';
import { AccountFilterStrip } from './components/AccountFilterStrip';
import { SearchToolbar } from './components/SearchToolbar';
import { GalleryGrid } from './components/GalleryGrid';
import { PeopleExplorer } from './components/PeopleExplorer';
import { PlacesExplorer } from './components/PlacesExplorer';
import { CategoriesExplorer } from './components/CategoriesExplorer';
import { LightboxModal } from './components/LightboxModal';
import { AccountManagerModal } from './components/AccountManagerModal';
import { UploadModal } from './components/UploadModal';
import {
  SAMPLE_ACCOUNTS,
  SAMPLE_MEDIA_ITEMS,
  SAMPLE_PEOPLE,
} from './data/sampleArchive';
import type {
  ActiveView,
  AiSearchFilters,
  GalleryFilters,
  MediaItem,
  OAuthConfig,
  PhotoAccount,
  SmartCategoryId,
} from './types/gallery';
import {
  DEFAULT_FILTERS,
  computeAccountStats,
  computeCategoryStats,
  computeLocationStats,
  computePeopleStats,
  filterMediaItems,
  toPersianDigits,
} from './utils/galleryLogic';

interface ServerAccountDto {
  id: string;
  email: string;
  name: string;
  picture?: string;
  slotIndex: number;
  slotColor: string;
  lastSyncedAt?: string;
  syncedCount: number;
}

const STORAGE_FAVORITES_KEY = 'ghab_yekta_favorites_v1';
const STORAGE_THEME_KEY = 'ghab_yekta_theme_v1';

export default function App() {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_THEME_KEY) === 'dark';
    } catch {
      return false;
    }
  });

  const [activeView, setActiveView] = useState<ActiveView>('all');
  const [filters, setFilters] = useState<GalleryFilters>(DEFAULT_FILTERS);
  const [advancedOpen, setAdvancedOpen] = useState(false);

  const [includeSampleAccounts, setIncludeSampleAccounts] = useState(true);
  const [realAccounts, setRealAccounts] = useState<PhotoAccount[]>([]);
  const [importedMedia, setImportedMedia] = useState<MediaItem[]>([]);
  const [oauthConfig, setOauthConfig] = useState<OAuthConfig | null>(null);

  const [favoriteOverrides, setFavoriteOverrides] = useState<Record<string, boolean>>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_FAVORITES_KEY);
      return raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
    } catch {
      return {};
    }
  });

  const [lightboxItem, setLightboxItem] = useState<MediaItem | null>(null);
  const [accountsModalOpen, setAccountsModalOpen] = useState(false);
  const [uploadModalOpen, setUploadModalOpen] = useState(false);

  const [isAiSearching, setIsAiSearching] = useState(false);
  const [aiExplanation, setAiExplanation] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      localStorage.setItem(STORAGE_THEME_KEY, darkMode ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  }, [darkMode]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_FAVORITES_KEY, JSON.stringify(favoriteOverrides));
    } catch {
      // ignore storage errors
    }
  }, [favoriteOverrides]);

  const fetchRealAccounts = useCallback(async () => {
    try {
      const resp = await fetch('/api/accounts', { credentials: 'include' });
      if (!resp.ok) return;
      const data = (await resp.json()) as { accounts?: ServerAccountDto[] };
      const mapped: PhotoAccount[] = (data.accounts ?? []).map((acc) => ({
        id: acc.id,
        name: acc.name || acc.email.split('@')[0],
        email: acc.email,
        color: acc.slotColor,
        source: 'google_photos',
        picture: acc.picture,
        lastSyncedAt: acc.lastSyncedAt,
        syncedCount: acc.syncedCount,
      }));
      setRealAccounts(mapped);
    } catch {
      // Server may be offline momentarily; keep UI responsive
    }
  }, []);

  useEffect(() => {
    fetch('/api/auth/config')
      .then((r) => (r.ok ? r.json() : null))
      .then((cfg: OAuthConfig | null) => {
        if (cfg) setOauthConfig(cfg);
      })
      .catch(() => {});
    fetchRealAccounts();
  }, [fetchRealAccounts]);

  const allAccounts = useMemo<PhotoAccount[]>(() => {
    return includeSampleAccounts ? [...realAccounts, ...SAMPLE_ACCOUNTS] : [...realAccounts];
  }, [includeSampleAccounts, realAccounts]);

  const allMediaItems = useMemo<MediaItem[]>(() => {
    const base = includeSampleAccounts
      ? [...importedMedia, ...SAMPLE_MEDIA_ITEMS]
      : [...importedMedia];
    return base.map((item) => {
      if (item.id in favoriteOverrides) {
        return { ...item, favorite: favoriteOverrides[item.id] };
      }
      return item;
    });
  }, [includeSampleAccounts, importedMedia, favoriteOverrides]);

  const accountStats = useMemo(
    () => computeAccountStats(allMediaItems, allAccounts),
    [allMediaItems, allAccounts],
  );

  const availableLocations = useMemo(
    () => Array.from(new Set(allMediaItems.map((m) => m.city).filter(Boolean))).sort(),
    [allMediaItems],
  );

  const filteredItems = useMemo(
    () => filterMediaItems(allMediaItems, filters, SAMPLE_PEOPLE, allAccounts),
    [allMediaItems, filters, allAccounts],
  );

  const peopleStats = useMemo(
    () => computePeopleStats(allMediaItems, SAMPLE_PEOPLE),
    [allMediaItems],
  );

  const locationStats = useMemo(
    () => computeLocationStats(allMediaItems),
    [allMediaItems],
  );

  const categoryStats = useMemo(
    () => computeCategoryStats(allMediaItems),
    [allMediaItems],
  );

  const updateFilters = useCallback((partial: Partial<GalleryFilters>) => {
    setFilters((prev) => ({ ...prev, ...partial }));
  }, []);

  const resetFilters = useCallback(() => {
    setFilters(DEFAULT_FILTERS);
    setAiExplanation(null);
    setAiError(null);
  }, []);

  const handleToggleAccount = useCallback((accountId: string) => {
    setFilters((prev) => {
      const exists = prev.selectedAccountIds.includes(accountId);
      const nextIds = exists
        ? prev.selectedAccountIds.filter((id) => id !== accountId)
        : [...prev.selectedAccountIds, accountId];
      return { ...prev, selectedAccountIds: nextIds };
    });
  }, []);

  const handleToggleFavorite = useCallback(
    (itemId: string) => {
      const target = allMediaItems.find((m) => m.id === itemId);
      if (!target) return;
      const nextFav = !target.favorite;
      setFavoriteOverrides((prev) => ({ ...prev, [itemId]: nextFav }));
      setLightboxItem((prev) => (prev && prev.id === itemId ? { ...prev, favorite: nextFav } : prev));
    },
    [allMediaItems],
  );

  const handleSelectPersonFromExplorer = useCallback((personId: string) => {
    setFilters((prev) => ({ ...prev, selectedPersonIds: [personId] }));
    setActiveView('all');
  }, []);

  const handleSelectLocationFromExplorer = useCallback((city: string) => {
    setFilters((prev) => ({ ...prev, selectedLocation: city }));
    setActiveView('all');
  }, []);

  const handleSelectCategoryFromExplorer = useCallback((category: SmartCategoryId) => {
    setFilters((prev) => ({ ...prev, selectedCategory: category }));
    setActiveView('all');
  }, []);

  const handleDisconnectRealAccount = useCallback(
    async (accountId: string) => {
      try {
        await fetch(`/api/accounts/${encodeURIComponent(accountId)}`, {
          method: 'DELETE',
          credentials: 'include',
        });
      } finally {
        setImportedMedia((prev) => prev.filter((item) => item.accountId !== accountId));
        setFilters((prev) => ({
          ...prev,
          selectedAccountIds: prev.selectedAccountIds.filter((id) => id !== accountId),
        }));
        await fetchRealAccounts();
      }
    },
    [fetchRealAccounts],
  );

  const handleImportGoogleItems = useCallback((items: MediaItem[]) => {
    setImportedMedia((prev) => {
      const existingIds = new Set(prev.map((m) => m.id));
      const unique = items.filter((m) => !existingIds.has(m.id));
      return [...unique, ...prev];
    });
  }, []);

  const handleRunAiSearch = useCallback(async () => {
    const query = filters.searchQuery.trim();
    if (query.length < 2) return;

    setIsAiSearching(true);
    setAiError(null);
    setAiExplanation(null);

    try {
      const resp = await fetch('/api/ai/parse-search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query,
          people: SAMPLE_PEOPLE.map((p) => p.name),
          locations: availableLocations,
        }),
      });
      const data = (await resp.json()) as { filters?: AiSearchFilters; error?: string };
      if (!resp.ok || !data.filters) {
        throw new Error(data.error || 'سرویس جستجوی هوشمند در دسترس نیست.');
      }

      const f = data.filters;
      const matchedPerson = f.personHint
        ? SAMPLE_PEOPLE.find(
            (p) => p.name.includes(f.personHint!) || f.personHint!.includes(p.name.split(' ')[0]),
          )
        : undefined;
      const matchedLocation = f.locationHint
        ? availableLocations.find(
            (loc) => loc.includes(f.locationHint!) || f.locationHint!.includes(loc),
          )
        : undefined;

      setFilters((prev) => ({
        ...prev,
        searchQuery: f.keywords.join(' '),
        selectedCategory: f.category ?? prev.selectedCategory,
        mediaType: f.mediaType ?? prev.mediaType,
        selectedPersonIds: matchedPerson ? [matchedPerson.id] : prev.selectedPersonIds,
        selectedLocation: matchedLocation ?? prev.selectedLocation,
        yearFilter: f.year ?? null,
        seasonFilter: f.season ?? null,
      }));
      setAiExplanation(f.explanation);
      setActiveView('all');
    } catch (err) {
      setAiError(
        err instanceof Error ? err.message : 'خطا در تحلیل هوشمند جستجو؛ جستجوی متنی معمولی فعال است.',
      );
    } finally {
      setIsAiSearching(false);
    }
  }, [filters.searchQuery, availableLocations]);

  const totalPhotos = allMediaItems.filter((m) => m.mediaType === 'photo').length;
  const totalVideos = allMediaItems.filter((m) => m.mediaType === 'video').length;

  return (
    <div className="min-h-screen bg-[#F8F9FB] text-[#111827] dark:bg-[#0B0D10] dark:text-[#F3F4F6]">
      <TopBar
        activeView={activeView}
        onSelectView={setActiveView}
        onOpenAccounts={() => setAccountsModalOpen(true)}
        accountCount={allAccounts.length}
      />

      <main className="mx-auto max-w-[1440px] space-y-6 px-4 py-6 sm:px-6 lg:py-8">
        {/* Quiet Editorial Overview Line */}
        {activeView === 'all' && (
          <section className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-[#111827] dark:text-[#F3F4F6]">
                گالری یکپارچه
              </h1>
              <p className="mt-1 text-sm text-[#6B7280] tabular-nums dark:text-[#9CA3AF]">
                {toPersianDigits(allAccounts.length)} اکانت فعال
                <span className="mx-2" aria-hidden="true">·</span>
                {toPersianDigits(totalPhotos)} عکس
                <span className="mx-2" aria-hidden="true">·</span>
                {toPersianDigits(totalVideos)} ویدئو
                {realAccounts.length === 0 && includeSampleAccounts && (
                  <>
                    <span className="mx-2" aria-hidden="true">·</span>
                    <span>نمایش آرشیو نمونه</span>
                  </>
                )}
              </p>
            </div>
          </section>
        )}

        <AccountFilterStrip
          accounts={allAccounts}
          accountStats={accountStats}
          selectedAccountIds={filters.selectedAccountIds}
          onToggleAccount={handleToggleAccount}
          onClearAccounts={() => updateFilters({ selectedAccountIds: [] })}
          onOpenUpload={() => setUploadModalOpen(true)}
          darkMode={darkMode}
          onToggleDarkMode={() => setDarkMode((prev) => !prev)}
          totalItemsCount={allMediaItems.length}
        />

        {activeView === 'all' && (
          <>
            <SearchToolbar
              filters={filters}
              onChangeFilters={updateFilters}
              onResetFilters={resetFilters}
              people={SAMPLE_PEOPLE}
              availableLocations={availableLocations}
              advancedOpen={advancedOpen}
              onToggleAdvanced={() => setAdvancedOpen((prev) => !prev)}
              resultsCount={filteredItems.length}
              isAiSearching={isAiSearching}
              aiExplanation={aiExplanation}
              aiError={aiError}
              onRunAiSearch={handleRunAiSearch}
            />

            <GalleryGrid
              items={filteredItems}
              accounts={allAccounts}
              onOpenItem={setLightboxItem}
              onToggleFavorite={handleToggleFavorite}
              onResetFilters={resetFilters}
            />
          </>
        )}

        {activeView === 'people' && (
          <PeopleExplorer
            peopleStats={peopleStats}
            onSelectPerson={handleSelectPersonFromExplorer}
          />
        )}

        {activeView === 'places' && (
          <PlacesExplorer
            locationStats={locationStats}
            onSelectLocation={handleSelectLocationFromExplorer}
          />
        )}

        {activeView === 'categories' && (
          <CategoriesExplorer
            categoryStats={categoryStats}
            onSelectCategory={handleSelectCategoryFromExplorer}
          />
        )}
      </main>

      <footer className="mt-12 border-t border-[#E5E7EB] py-6 dark:border-[#1F242D]">
        <div className="mx-auto flex max-w-[1440px] flex-col items-center justify-between gap-2 px-4 text-xs text-[#6B7280] sm:flex-row sm:px-6 dark:text-[#9CA3AF]">
          <span>قاب یکتا · مرور یکپارچه و هوشمند تصاویر و ویدئوها</span>
          <button
            type="button"
            onClick={() => setAccountsModalOpen(true)}
            className="hover:text-[#111827] hover:underline dark:hover:text-[#F3F4F6]"
          >
            اتصال و مدیریت اکانت‌های گوگل فوتوز
          </button>
        </div>
      </footer>

      <LightboxModal
        item={lightboxItem}
        items={filteredItems.length > 0 ? filteredItems : allMediaItems}
        accounts={allAccounts}
        people={SAMPLE_PEOPLE}
        onClose={() => setLightboxItem(null)}
        onNavigate={setLightboxItem}
        onToggleFavorite={handleToggleFavorite}
        onFilterByPerson={handleSelectPersonFromExplorer}
        onFilterByLocation={handleSelectLocationFromExplorer}
        onFilterByCategory={handleSelectCategoryFromExplorer}
      />

      <AccountManagerModal
        isOpen={accountsModalOpen}
        onClose={() => setAccountsModalOpen(false)}
        accounts={allAccounts}
        accountStats={accountStats}
        oauthConfig={oauthConfig}
        includeSampleAccounts={includeSampleAccounts}
        onToggleSampleAccounts={() => setIncludeSampleAccounts((prev) => !prev)}
        onRealAccountsChanged={fetchRealAccounts}
        onImportGoogleItems={handleImportGoogleItems}
        onDisconnectRealAccount={handleDisconnectRealAccount}
      />

      <UploadModal
        isOpen={uploadModalOpen}
        onClose={() => setUploadModalOpen(false)}
        accounts={allAccounts}
        onAddMedia={(item) => {
          setImportedMedia((prev) => [item, ...prev]);
          setActiveView('all');
        }}
      />
    </div>
  );
}
