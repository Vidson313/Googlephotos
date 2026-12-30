export type SmartCategoryId =
  | 'people'
  | 'travel'
  | 'food'
  | 'architecture'
  | 'nature'
  | 'documents'
  | 'screenshots'
  | 'night';

export type MediaType = 'photo' | 'video';

export type ActiveView = 'all' | 'people' | 'places' | 'categories';

export type CustomVisualKind =
  | 'video_coastal'
  | 'video_cafe'
  | 'doc_receipt'
  | 'screenshot_ticket'
  | 'map_trail'
  | 'blueprint_courtyard'
  | 'note_recipe';

export interface PhotoAccount {
  id: string;
  name: string;
  email: string;
  color: string;
  source: 'sample' | 'google_photos' | 'local';
  picture?: string;
  lastSyncedAt?: string;
  storageUsedLabel?: string;
  syncedCount?: number;
}

export interface PersonCluster {
  id: string;
  name: string;
  relation: string;
  avatarImageUrl: string;
  objectPosition: string;
  zoomScale: number;
}

export interface MediaItem {
  id: string;
  accountId: string;
  source: 'sample' | 'google_photos' | 'local';
  mediaType: MediaType;
  title: string;
  description: string;
  imageUrl?: string;
  fullUrl?: string;
  visualKind?: CustomVisualKind;
  createdAt: string; // ISO 8601
  width: number;
  height: number;
  durationSec?: number;
  location: string;
  city: string;
  province: string;
  coordinates?: { lat: number; lng: number };
  category: SmartCategoryId;
  peopleIds: string[];
  tags: string[];
  camera: string;
  exif?: string;
  favorite?: boolean;
  fileSizeLabel?: string;
  mimeType?: string;
}

export interface GalleryFilters {
  selectedAccountIds: string[];
  searchQuery: string;
  selectedPersonIds: string[];
  selectedLocation: string | null;
  selectedCategory: SmartCategoryId | null;
  mediaType: 'all' | MediaType;
  dateFrom: string;
  dateTo: string;
  favoritesOnly: boolean;
  yearFilter: number | null;
  seasonFilter: 'spring' | 'summer' | 'autumn' | 'winter' | null;
}

export interface OAuthConfig {
  configured: boolean;
  redirectUri: string;
}

export interface SmartCategoryMeta {
  id: SmartCategoryId;
  label: string;
  description: string;
}

export interface AiSearchFilters {
  keywords: string[];
  category?: SmartCategoryId;
  mediaType?: MediaType;
  locationHint?: string;
  personHint?: string;
  year?: number;
  season?: 'spring' | 'summer' | 'autumn' | 'winter';
  explanation: string;
}

export interface AiAnalysisResult {
  title: string;
  description: string;
  category: SmartCategoryId;
  tags: string[];
  suggestedLocation: string;
  peopleCount: number;
  hasFaces: boolean;
}
