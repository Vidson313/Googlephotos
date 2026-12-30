import { useRef, useState } from 'react';
import { Loader2, Upload, Wand2, X } from 'lucide-react';
import type {
  AiAnalysisResult,
  MediaItem,
  PhotoAccount,
  SmartCategoryId,
} from '../types/gallery';
import { SMART_CATEGORIES } from '../utils/galleryLogic';

interface UploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  accounts: PhotoAccount[];
  onAddMedia: (item: MediaItem) => void;
}

export function UploadModal({ isOpen, onClose, accounts, onAddMedia }: UploadModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [accountId, setAccountId] = useState<string>(accounts[0]?.id ?? 'acc-personal');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [city, setCity] = useState('');
  const [category, setCategory] = useState<SmartCategoryId>('travel');
  const [tagsText, setTagsText] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [analysisNote, setAnalysisNote] = useState<string | null>(null);

  if (!isOpen) return null;

  const resetForm = () => {
    setSelectedFile(null);
    setPreviewUrl(null);
    setTitle('');
    setDescription('');
    setCity('');
    setCategory('travel');
    setTagsText('');
    setError(null);
    setAnalysisNote(null);
  };

  const handleFileChange = (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/') && !file.type.startsWith('video/')) {
      setError('لطفاً فقط فایل تصویر یا ویدئو انتخاب کنید.');
      return;
    }
    setError(null);
    setAnalysisNote(null);
    setSelectedFile(file);
    setTitle(file.name.replace(/\.[^.]+$/, ''));

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPreviewUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAnalyzeWithAi = async () => {
    if (!selectedFile || !previewUrl || !selectedFile.type.startsWith('image/')) {
      setError('تحلیل هوشمند تصویر فعلاً برای فایل‌های عکس فعال است.');
      return;
    }
    setAnalyzing(true);
    setError(null);
    setAnalysisNote(null);

    try {
      const resp = await fetch('/api/ai/analyze-media', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          imageBase64: previewUrl,
          mimeType: selectedFile.type,
          fileName: selectedFile.name,
        }),
      });
      const data = (await resp.json()) as { analysis?: AiAnalysisResult; error?: string };
      if (!resp.ok || !data.analysis) {
        throw new Error(data.error || 'خطا در تحلیل هوشمند تصویر');
      }

      const a = data.analysis;
      setTitle(a.title);
      setDescription(a.description);
      setCategory(a.category);
      setTagsText(a.tags.join('، '));
      if (a.suggestedLocation) setCity(a.suggestedLocation);
      setAnalysisNote(
        a.hasFaces
          ? `تحلیل انجام شد · ${a.peopleCount} چهره انسانی شناسایی شد.`
          : 'تحلیل هوشمند با موفقیت تکمیل شد.',
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تحلیل تصویر ناموفق بود.');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile || !previewUrl) {
      setError('ابتدا یک فایل عکس یا ویدئو انتخاب کنید.');
      return;
    }

    const isVideo = selectedFile.type.startsWith('video/');
    const newItem: MediaItem = {
      id: `local-${Date.now()}`,
      accountId: accountId || accounts[0]?.id || 'acc-personal',
      source: 'local',
      mediaType: isVideo ? 'video' : 'photo',
      title: title.trim() || selectedFile.name,
      description: description.trim() || 'افزوده‌شده به گالری یکپارچه',
      imageUrl: isVideo ? undefined : previewUrl,
      fullUrl: previewUrl,
      visualKind: isVideo ? 'video_coastal' : undefined,
      createdAt: new Date().toISOString(),
      width: 1600,
      height: 1200,
      location: city.trim() || 'تهران',
      city: city.trim() || 'تهران',
      province: 'آرشیو شخصی',
      category,
      peopleIds: [],
      tags: tagsText
        .split(/[،,]/)
        .map((t) => t.trim())
        .filter(Boolean),
      camera: 'بارگذاری مستقیم',
      fileSizeLabel: `${(selectedFile.size / (1024 * 1024)).toFixed(1)} MB`,
      mimeType: selectedFile.type,
    };

    onAddMedia(newItem);
    resetForm();
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="upload-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-modal-in max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-xl dark:border-[#262C36] dark:bg-[#11151B]"
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#E5E7EB] pb-4 dark:border-[#1F242D]">
          <div>
            <h2
              id="upload-modal-title"
              className="text-lg font-bold text-[#111827] dark:text-[#F3F4F6]"
            >
              افزودن عکس یا ویدئو با برچسب‌گذاری هوشمند
            </h2>
            <p className="mt-1 text-xs text-[#6B7280] dark:text-[#9CA3AF]">
              فایل را انتخاب کنید تا دسته‌بندی، عنوان، مکان احتمالی و برچسب‌ها به‌صورت هوشمند استخراج شوند.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن پنجره افزودن فایل"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#E5E7EB] text-[#374151] hover:bg-[#F3F4F6] dark:border-[#2C3340] dark:text-[#D1D5DB]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-5 text-center dark:border-[#334155] dark:bg-[#161B23]">
            {previewUrl && selectedFile?.type.startsWith('image/') ? (
              <img
                src={previewUrl}
                alt="پیش‌نمایش فایل انتخاب‌شده"
                className="mb-3 max-h-48 rounded-lg object-contain"
              />
            ) : (
              <Upload className="mb-2 h-7 w-7 text-[#64748B]" aria-hidden="true" />
            )}
            <p className="text-xs text-[#4B5563] dark:text-[#9CA3AF]">
              {selectedFile ? selectedFile.name : 'تصویر یا ویدئو را انتخاب کنید'}
            </p>
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="rounded-lg border border-[#D1D5DB] bg-white px-3.5 py-2 text-xs font-medium text-[#111827] hover:bg-[#F3F4F6] dark:border-[#374151] dark:bg-[#1F242D] dark:text-[#F3F4F6]"
              >
                انتخاب فایل
              </button>
              {selectedFile?.type.startsWith('image/') && (
                <button
                  type="button"
                  onClick={handleAnalyzeWithAi}
                  disabled={analyzing}
                  className="flex items-center gap-1.5 rounded-lg bg-[#EFF6FF] px-3.5 py-2 text-xs font-medium text-[#1D4ED8] hover:bg-[#DBEAFE] disabled:opacity-60 dark:bg-[#172554]/60 dark:text-[#93C5FD]"
                >
                  {analyzing ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Wand2 className="h-3.5 w-3.5" />
                  )}
                  تحلیل هوشمند تصویر
                </button>
              )}
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,video/*"
              className="hidden"
              onChange={(e) => handleFileChange(e.target.files?.[0])}
            />
          </div>

          {analysisNote && (
            <p className="text-xs font-medium text-[#065F46] dark:text-[#6EE7B7]" role="status">
              {analysisNote}
            </p>
          )}
          {error && (
            <p className="text-xs font-medium text-[#B91C1C] dark:text-[#FCA5A5]" role="alert">
              {error}
            </p>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="upload-title"
                className="mb-1 block text-xs font-medium text-[#4B5563] dark:text-[#9CA3AF]"
              >
                عنوان
              </label>
              <input
                id="upload-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="مثلاً: سفر تابستانه"
                className="w-full rounded-lg border border-[#D1D5DB] bg-white px-3 py-2 text-sm text-[#111827] dark:border-[#323A49] dark:bg-[#0F1217] dark:text-[#F3F4F6]"
              />
            </div>

            <div>
              <label
                htmlFor="upload-account"
                className="mb-1 block text-xs font-medium text-[#4B5563] dark:text-[#9CA3AF]"
              >
                اکانت مقصد
              </label>
              <select
                id="upload-account"
                value={accountId}
                onChange={(e) => setAccountId(e.target.value)}
                className="w-full rounded-lg border border-[#D1D5DB] bg-white px-3 py-2 text-sm text-[#111827] dark:border-[#323A49] dark:bg-[#0F1217] dark:text-[#F3F4F6]"
              >
                {accounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="upload-city"
                className="mb-1 block text-xs font-medium text-[#4B5563] dark:text-[#9CA3AF]"
              >
                شهر / مکان
              </label>
              <input
                id="upload-city"
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="مثلاً: شیراز"
                className="w-full rounded-lg border border-[#D1D5DB] bg-white px-3 py-2 text-sm text-[#111827] dark:border-[#323A49] dark:bg-[#0F1217] dark:text-[#F3F4F6]"
              />
            </div>

            <div>
              <label
                htmlFor="upload-category"
                className="mb-1 block text-xs font-medium text-[#4B5563] dark:text-[#9CA3AF]"
              >
                دسته‌بندی هوشمند
              </label>
              <select
                id="upload-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as SmartCategoryId)}
                className="w-full rounded-lg border border-[#D1D5DB] bg-white px-3 py-2 text-sm text-[#111827] dark:border-[#323A49] dark:bg-[#0F1217] dark:text-[#F3F4F6]"
              >
                {SMART_CATEGORIES.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="upload-description"
              className="mb-1 block text-xs font-medium text-[#4B5563] dark:text-[#9CA3AF]"
            >
              توضیح
            </label>
            <input
              id="upload-description"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="توضیح کوتاه برای جستجوی دقیق‌تر"
              className="w-full rounded-lg border border-[#D1D5DB] bg-white px-3 py-2 text-sm text-[#111827] dark:border-[#323A49] dark:bg-[#0F1217] dark:text-[#F3F4F6]"
            />
          </div>

          <div>
            <label
              htmlFor="upload-tags"
              className="mb-1 block text-xs font-medium text-[#4B5563] dark:text-[#9CA3AF]"
            >
              برچسب‌ها (با ویرگول جدا کنید)
            </label>
            <input
              id="upload-tags"
              type="text"
              value={tagsText}
              onChange={(e) => setTagsText(e.target.value)}
              placeholder="سفر، غروب، خانواده"
              className="w-full rounded-lg border border-[#D1D5DB] bg-white px-3 py-2 text-sm text-[#111827] dark:border-[#323A49] dark:bg-[#0F1217] dark:text-[#F3F4F6]"
            />
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-[#E5E7EB] pt-4 dark:border-[#1F242D]">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[#D1D5DB] px-4 py-2 text-xs font-medium text-[#374151] hover:bg-[#F3F4F6] dark:border-[#374151] dark:text-[#D1D5DB]"
            >
              انصراف
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#2563EB] px-5 py-2 text-xs font-medium text-white hover:bg-[#1D4ED8] transition-colors"
            >
              افزودن به گالری یکپارچه
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
