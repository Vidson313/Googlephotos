import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Loader2,
  Lock,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import type { MediaItem, OAuthConfig, PhotoAccount } from '../types/gallery';
import { isTrustedOAuthOrigin, toPersianDigits } from '../utils/galleryLogic';
import { formatLockoutDuration, validateNewPassword } from '../utils/vaultValidation';

interface AccountManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  accounts: PhotoAccount[];
  accountStats: Record<string, { total: number; photos: number; videos: number }>;
  oauthConfig: OAuthConfig | null;
  includeSampleAccounts: boolean;
  onToggleSampleAccounts: () => void;
  onRealAccountsChanged: () => Promise<void>;
  onImportGoogleItems: (items: MediaItem[]) => void;
  onDisconnectRealAccount: (accountId: string) => Promise<void>;
  envManagedPassword: boolean;
  onLockGallery: () => void;
  onAuthExpired: () => void;
}

export function AccountManagerModal({
  isOpen,
  onClose,
  accounts,
  accountStats,
  oauthConfig,
  includeSampleAccounts,
  onToggleSampleAccounts,
  onRealAccountsChanged,
  onImportGoogleItems,
  onDisconnectRealAccount,
  envManagedPassword,
  onLockGallery,
  onAuthExpired,
}: AccountManagerModalProps) {
  const [connecting, setConnecting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copiedUri, setCopiedUri] = useState(false);
  const [pickingAccountId, setPickingAccountId] = useState<string | null>(null);
  const [confirmDisconnect, setConfirmDisconnect] = useState<PhotoAccount | null>(null);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);
  const [securityMessage, setSecurityMessage] = useState<string | null>(null);
  const [securityError, setSecurityError] = useState<string | null>(null);

  const popupRef = useRef<Window | null>(null);
  const oauthPollRef = useRef<number | null>(null);
  const pickerPollRef = useRef<number | null>(null);

  const clearOAuthPoll = () => {
    if (oauthPollRef.current !== null) {
      window.clearInterval(oauthPollRef.current);
      oauthPollRef.current = null;
    }
  };

  const clearPickerPoll = () => {
    if (pickerPollRef.current !== null) {
      window.clearInterval(pickerPollRef.current);
      pickerPollRef.current = null;
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (confirmDisconnect) {
          setConfirmDisconnect(null);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, confirmDisconnect, onClose]);

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (!isTrustedOAuthOrigin(event.origin)) return;
      if (!popupRef.current || event.source !== popupRef.current) return;

      if (event.data?.type === 'OAUTH_AUTH_SUCCESS') {
        clearOAuthPoll();
        popupRef.current = null;
        setConnecting(false);
        setErrorMessage(null);
        setStatusMessage(
          `اکانت ${event.data.email || 'گوگل فوتوز'} با موفقیت متصل شد. اکنون می‌توانید عکس‌ها و ویدئوها را از انتخابگر گوگل همگام کنید.`,
        );
        onRealAccountsChanged();
      } else if (event.data?.type === 'OAUTH_AUTH_ERROR') {
        clearOAuthPoll();
        popupRef.current = null;
        setConnecting(false);
        setErrorMessage(event.data.error || 'اتصال اکانت گوگل ناموفق بود.');
      }
    };
    window.addEventListener('message', handleMessage);
    return () => {
      window.removeEventListener('message', handleMessage);
      clearOAuthPoll();
      clearPickerPoll();
    };
  }, [onRealAccountsChanged]);

  if (!isOpen) return null;

  const realAccounts = accounts.filter((a) => a.source === 'google_photos');
  const displayCallbackUri =
    oauthConfig?.redirectUri ||
    (typeof window !== 'undefined' ? `${window.location.origin}/auth/callback` : '');

  const handleCopyUri = async () => {
    try {
      await navigator.clipboard.writeText(displayCallbackUri);
      setCopiedUri(true);
      setTimeout(() => setCopiedUri(false), 1800);
    } catch {
      setErrorMessage('کپی خودکار انجام نشد؛ لطفاً آدرس را به‌صورت دستی کپی کنید.');
    }
  };

  const handleConnectGoogleAccount = async () => {
    setErrorMessage(null);
    setStatusMessage(null);
    setConnecting(true);

    try {
      const resp = await fetch('/api/auth/google/url', { credentials: 'include' });
      if (resp.status === 401) {
        onAuthExpired();
        return;
      }
      const data = (await resp.json()) as { url?: string; error?: string };
      if (!resp.ok || !data.url) {
        setConnecting(false);
        setErrorMessage(data.error || 'دریافت لینک اتصال گوگل ممکن نشد.');
        return;
      }

      const popup = window.open(data.url, 'google_photos_oauth', 'width=560,height=680');
      if (!popup) {
        setConnecting(false);
        setErrorMessage('مرورگر پنجره بازشو (Popup) را مسدود کرده است. لطفاً اجازه بازشدن پاپ‌آپ بدهید.');
        return;
      }

      popupRef.current = popup;
      clearOAuthPoll();
      oauthPollRef.current = window.setInterval(() => {
        if (!popup.closed) return;
        clearOAuthPoll();
        popupRef.current = null;
        setConnecting(false);
        onRealAccountsChanged().catch(() => {});
      }, 600);
    } catch {
      setConnecting(false);
      setErrorMessage('خطا در برقراری ارتباط با سرور.');
    }
  };

  const handleStartGooglePicker = async (account: PhotoAccount) => {
    setErrorMessage(null);
    setStatusMessage(null);
    setPickingAccountId(account.id);

    try {
      const resp = await fetch(`/api/accounts/${encodeURIComponent(account.id)}/picker/session`, {
        method: 'POST',
        credentials: 'include',
      });
      const data = (await resp.json()) as {
        id?: string;
        pickerUri?: string;
        pollIntervalSeconds?: number;
        error?: string;
      };

      if (!resp.ok || !data.id || !data.pickerUri) {
        setPickingAccountId(null);
        setErrorMessage(data.error || 'امکان بازکردن انتخابگر گوگل فوتوز وجود ندارد.');
        return;
      }

      const pickerPopup = window.open(data.pickerUri, 'google_photos_picker', 'width=960,height=720');
      if (!pickerPopup) {
        setPickingAccountId(null);
        setErrorMessage('لطفاً اجازه بازشدن پاپ‌آپ را فعال کنید تا انتخابگر گوگل فوتوز باز شود.');
        return;
      }

      setStatusMessage(
        `در حال انتظار برای انتخاب عکس‌ها و ویدئوها از اکانت ${account.email} در پنجره گوگل فوتوز...`,
      );

      clearPickerPoll();
      const sessionId = data.id;
      pickerPollRef.current = window.setInterval(async () => {
        try {
          const pollResp = await fetch(
            `/api/accounts/${encodeURIComponent(account.id)}/picker/session/${encodeURIComponent(sessionId)}`,
            { credentials: 'include' },
          );
          if (!pollResp.ok) return;
          const pollData = (await pollResp.json()) as {
            ready: boolean;
            items: Array<{
              id: string;
              accountId: string;
              source: 'google_photos';
              mediaType: 'photo' | 'video';
              title: string;
              description: string;
              imageUrl: string;
              fullUrl: string;
              createdAt: string;
              width: number;
              height: number;
              location: string;
              category: 'travel';
              peopleIds: string[];
              tags: string[];
              camera: string;
              mimeType?: string;
            }>;
          };

          if (pollData.ready) {
            clearPickerPoll();
            setPickingAccountId(null);
            const normalized: MediaItem[] = pollData.items.map((item) => ({
              ...item,
              city: 'نامشخص',
              province: 'گوگل فوتوز',
            }));
            onImportGoogleItems(normalized);
            await onRealAccountsChanged();
            setStatusMessage(
              `${toPersianDigits(normalized.length)} فایل از اکانت ${account.email} به گالری یکپارچه اضافه شد.`,
            );
          } else if (pickerPopup.closed) {
            clearPickerPoll();
            setPickingAccountId(null);
          }
        } catch {
          // Wait for next poll cycle
        }
      }, (data.pollIntervalSeconds ?? 3) * 1000);
    } catch {
      setPickingAccountId(null);
      setErrorMessage('خطا در ایجاد نشست انتخاب عکس گوگل فوتوز.');
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setSecurityMessage(null);
    setSecurityError(null);

    if (!currentPassword) {
      setSecurityError('لطفاً رمز عبور فعلی را وارد کنید.');
      return;
    }
    const validationErr = validateNewPassword(newPassword, confirmNewPassword);
    if (validationErr) {
      setSecurityError(validationErr);
      return;
    }

    setChangingPassword(true);
    try {
      const resp = await fetch('/api/vault/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = (await resp.json()) as {
        ok?: boolean;
        error?: string;
        code?: string;
        retryAfterSec?: number;
      };
      if (resp.status === 401 && data.code === 'AUTH_REQUIRED') {
        onAuthExpired();
        return;
      }
      if (!resp.ok || !data.ok) {
        if (resp.status === 429 && data.retryAfterSec) {
          setSecurityError(
            `تلاش‌های ناموفق زیاد بود. لطفاً پس از ${formatLockoutDuration(data.retryAfterSec)} دوباره امتحان کنید.`,
          );
        } else {
          setSecurityError(data.error || 'تغییر رمز عبور انجام نشد.');
        }
        return;
      }

      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setSecurityMessage('رمز عبور با موفقیت تغییر کرد و سایر نشست‌های باز باطل شدند.');
    } catch {
      setSecurityError('خطا در ارتباط با سرور هنگام تغییر رمز عبور.');
    } finally {
      setChangingPassword(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="accounts-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-modal-in max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-xl dark:border-[#262C36] dark:bg-[#11151B]"
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#E5E7EB] pb-4 dark:border-[#1F242D]">
          <div>
            <h2
              id="accounts-modal-title"
              className="text-lg font-bold text-[#111827] dark:text-[#F3F4F6]"
            >
              مدیریت اکانت‌های گوگل فوتوز
            </h2>
            <p className="mt-1 text-xs leading-5 text-[#6B7280] dark:text-[#9CA3AF]">
              می‌توانید همزمان ۴ اکانت گوگل فوتوز را متصل کنید تا عکس‌ها و ویدئوها از همه آن‌ها در یک گالری واحد نمایش داده شوند.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن مدیریت اکانت‌ها"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#E5E7EB] text-[#374151] hover:bg-[#F3F4F6] dark:border-[#2C3340] dark:text-[#D1D5DB] dark:hover:bg-[#1E242E]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Connect Real Google Photos Account Action */}
        <div className="mt-5 flex flex-col gap-3 rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-4 dark:border-[#262C36] dark:bg-[#161B23] sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-sm font-semibold text-[#111827] dark:text-[#F3F4F6]">
              اتصال اکانت جدید گوگل فوتوز
            </h3>
            <p className="mt-0.5 text-xs text-[#6B7280] dark:text-[#9CA3AF]">
              اتصال امن از طریق Google Photos Picker API ({toPersianDigits(realAccounts.length)} از ۴ اکانت واقعی متصل)
            </p>
          </div>
          <button
            type="button"
            onClick={handleConnectGoogleAccount}
            disabled={connecting}
            className="flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-[#2563EB] px-4 py-2.5 text-xs font-medium text-white hover:bg-[#1D4ED8] disabled:opacity-60 transition-colors"
          >
            {connecting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Plus className="h-4 w-4" />
            )}
            اتصال اکانت گوگل
          </button>
        </div>

        {/* OAuth Setup Notice when credentials are missing */}
        {oauthConfig && !oauthConfig.configured && (
          <div className="mt-4 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-4 text-xs leading-6 text-[#92400E] dark:border-[#78350F] dark:bg-[#451A03]/30 dark:text-[#FDE68A]">
            <p className="font-semibold">راهنمای فعال‌سازی اتصال واقعی به گوگل فوتوز</p>
            <p className="mt-1">
              برای اتصال مستقیم اکانت‌های گوگل فوتوز، در Google Cloud Console گزینه{' '}
              <span className="font-medium">Google Photos Picker API</span> را فعال کنید و یک{' '}
              <span className="font-medium">OAuth 2.0 Web Client</span> بسازید، سپس مقدارهای{' '}
              <code className="font-mono" dir="ltr">GOOGLE_CLIENT_ID</code> و{' '}
              <code className="font-mono" dir="ltr">GOOGLE_CLIENT_SECRET</code> را در بخش{' '}
              <span className="font-medium" dir="ltr">Settings &gt; Secrets</span> ثبت کنید.
            </p>
            <div className="mt-2.5 flex items-center gap-2 rounded-lg border border-[#FCD34D] bg-white px-3 py-2 text-[#111827] dark:border-[#78350F] dark:bg-[#1A1510] dark:text-[#FEF3C7]">
              <code className="flex-1 truncate font-mono text-[11px]" dir="ltr">
                {displayCallbackUri}
              </code>
              <button
                type="button"
                onClick={handleCopyUri}
                aria-label="کپی آدرس بازگشت OAuth"
                className="flex items-center gap-1 whitespace-nowrap rounded px-2 py-1 text-[11px] font-medium hover:bg-[#FEF3C7] dark:hover:bg-[#3A2810]"
              >
                {copiedUri ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedUri ? 'کپی شد' : 'کپی'}
              </button>
            </div>
          </div>
        )}

        {statusMessage && (
          <p className="mt-4 text-xs font-medium text-[#065F46] dark:text-[#6EE7B7]" role="status">
            {statusMessage}
          </p>
        )}
        {errorMessage && (
          <p className="mt-4 text-xs font-medium text-[#B91C1C] dark:text-[#FCA5A5]" role="alert">
            {errorMessage}
          </p>
        )}

        {/* Connected Accounts List */}
        <div className="mt-6 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold text-[#4B5563] dark:text-[#9CA3AF]">
              اکانت‌های فعال در گالری ({toPersianDigits(accounts.length)})
            </h3>
            <button
              type="button"
              onClick={onToggleSampleAccounts}
              className="text-xs font-medium text-[#2563EB] hover:underline dark:text-[#60A5FA]"
            >
              {includeSampleAccounts ? 'مخفی‌کردن آرشیو نمونه' : 'نمایش آرشیو نمونه ۴ اکانت'}
            </button>
          </div>

          <div className="divide-y divide-[#E5E7EB] rounded-xl border border-[#E5E7EB] dark:divide-[#1F242D] dark:border-[#262C36]">
            {accounts.length === 0 ? (
              <div className="px-4 py-8 text-center text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                هیچ اکانتی فعال نیست. یک اکانت گوگل فوتوز متصل کنید یا آرشیو نمونه را دوباره نمایش دهید.
              </div>
            ) : (
              accounts.map((account) => {
                const stat = accountStats[account.id] ?? { total: 0, photos: 0, videos: 0 };
                const isReal = account.source === 'google_photos';
                const isPicking = pickingAccountId === account.id;

                return (
                  <div
                    key={account.id}
                    className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                        <span
                          aria-hidden="true"
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full font-mono text-sm font-bold text-white"
                          style={{ backgroundColor: account.color }}
                        >
                          {account.email.slice(0, 1).toUpperCase()}
                        </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="truncate text-sm font-semibold text-[#111827] dark:text-[#F3F4F6]">
                            {account.name}
                          </p>
                          <span className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF]">
                            {isReal ? 'گوگل فوتوز' : 'آرشیو نمونه'}
                          </span>
                        </div>
                        <p className="truncate text-xs text-[#6B7280] dark:text-[#9CA3AF]" dir="ltr">
                          {account.email}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#6B7280] tabular-nums dark:text-[#9CA3AF]">
                          {toPersianDigits(stat.photos)} عکس · {toPersianDigits(stat.videos)} ویدئو
                          {account.storageUsedLabel ? ` · ${account.storageUsedLabel}` : ''}
                        </p>
                      </div>
                    </div>

                    {isReal && (
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleStartGooglePicker(account)}
                          disabled={isPicking}
                          className="flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#E5E7EB] px-3 py-1.5 text-xs font-medium text-[#111827] hover:bg-[#F3F4F6] disabled:opacity-50 dark:border-[#2C3340] dark:text-[#F3F4F6] dark:hover:bg-[#1E242E]"
                        >
                          {isPicking ? (
                            <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <ExternalLink className="h-3.5 w-3.5" />
                          )}
                          انتخاب و همگام‌سازی
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDisconnect(account)}
                          aria-label={`قطع اتصال ${account.email}`}
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#FECACA] text-[#B91C1C] hover:bg-[#FEF2F2] dark:border-[#7F1D1D] dark:text-[#FCA5A5] dark:hover:bg-[#450A0A]/40"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Explicit confirmation modal for disconnecting a real account */}
        {confirmDisconnect && (
          <div className="mt-5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-4 dark:border-[#7F1D1D] dark:bg-[#450A0A]/30">
            <p className="text-sm font-semibold text-[#991B1B] dark:text-[#FCA5A5]">
              قطع اتصال اکانت {confirmDisconnect.email}؟
            </p>
            <p className="mt-1 text-xs text-[#B91C1C] dark:text-[#FECACA]">
              توکن دسترسی از سرور حذف می‌شود و فایل‌های واردشده از این اکانت دیگر در گالری نمایش داده نمی‌شوند. هیچ فایلی از خود گوگل فوتوز حذف نخواهد شد.
            </p>
            <div className="mt-3 flex items-center gap-2">
              <button
                type="button"
                onClick={async () => {
                  const id = confirmDisconnect.id;
                  setConfirmDisconnect(null);
                  await onDisconnectRealAccount(id);
                }}
                className="rounded-lg bg-[#DC2626] px-4 py-2 text-xs font-medium text-white hover:bg-[#B91C1C]"
              >
                بله، قطع اتصال
              </button>
              <button
                type="button"
                onClick={() => setConfirmDisconnect(null)}
                className="rounded-lg border border-[#D1D5DB] bg-white px-4 py-2 text-xs font-medium text-[#374151] hover:bg-[#F3F4F6] dark:border-[#374151] dark:bg-[#1F242D] dark:text-[#E5E7EB]"
              >
                انصراف
              </button>
            </div>
          </div>
        )}

        {/* Security & Vault Password Controls */}
        <div className="mt-6 border-t border-[#E5E7EB] pt-5 dark:border-[#1F242D]">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#2563EB] dark:text-[#60A5FA]" />
              <h3 className="text-sm font-semibold text-[#111827] dark:text-[#F3F4F6]">
                امنیت و رمز عبور گالری
              </h3>
            </div>
            <button
              type="button"
              onClick={onLockGallery}
              className="flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-[#E5E7EB] px-3 py-1.5 text-xs font-medium text-[#374151] hover:bg-[#F3F4F6] dark:border-[#2C3340] dark:text-[#D1D5DB] dark:hover:bg-[#1E242E]"
            >
              <Lock className="h-3.5 w-3.5" />
              قفل کردن گالری
            </button>
          </div>

          {envManagedPassword ? (
            <p className="mt-3 rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] px-4 py-3 text-xs leading-6 text-[#4B5563] dark:border-[#262C36] dark:bg-[#161B23] dark:text-[#9CA3AF]">
              رمز عبور گالری از طریق متغیر{' '}
              <code className="font-mono" dir="ltr">GALLERY_ACCESS_PASSWORD</code> در بخش{' '}
              <span className="font-medium" dir="ltr">Settings &gt; Secrets</span> مدیریت می‌شود.
            </p>
          ) : (
            <form onSubmit={handleChangePassword} className="mt-3 space-y-3 rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-4 dark:border-[#262C36] dark:bg-[#161B23]">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label
                    htmlFor="current-vault-password"
                    className="mb-1 block text-[11px] font-medium text-[#4B5563] dark:text-[#9CA3AF]"
                  >
                    رمز عبور فعلی
                  </label>
                  <input
                    id="current-vault-password"
                    type="password"
                    autoComplete="current-password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    dir="ltr"
                    className="w-full rounded-lg border border-[#D1D5DB] bg-white px-3 py-2 text-xs text-[#111827] dark:border-[#323A49] dark:bg-[#0F1217] dark:text-[#F3F4F6]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="new-vault-password"
                    className="mb-1 block text-[11px] font-medium text-[#4B5563] dark:text-[#9CA3AF]"
                  >
                    رمز جدید (حداقل ۸ کاراکتر)
                  </label>
                  <input
                    id="new-vault-password"
                    type="password"
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    dir="ltr"
                    className="w-full rounded-lg border border-[#D1D5DB] bg-white px-3 py-2 text-xs text-[#111827] dark:border-[#323A49] dark:bg-[#0F1217] dark:text-[#F3F4F6]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="confirm-new-vault-password"
                    className="mb-1 block text-[11px] font-medium text-[#4B5563] dark:text-[#9CA3AF]"
                  >
                    تکرار رمز جدید
                  </label>
                  <input
                    id="confirm-new-vault-password"
                    type="password"
                    autoComplete="new-password"
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                    dir="ltr"
                    className="w-full rounded-lg border border-[#D1D5DB] bg-white px-3 py-2 text-xs text-[#111827] dark:border-[#323A49] dark:bg-[#0F1217] dark:text-[#F3F4F6]"
                  />
                </div>
              </div>

              {securityMessage && (
                <p className="text-xs font-medium text-[#065F46] dark:text-[#6EE7B7]" role="status">
                  {securityMessage}
                </p>
              )}
              {securityError && (
                <p className="text-xs font-medium text-[#B91C1C] dark:text-[#FCA5A5]" role="alert">
                  {securityError}
                </p>
              )}

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={changingPassword}
                  className="flex items-center gap-1.5 rounded-lg bg-[#111827] px-4 py-2 text-xs font-medium text-white hover:bg-[#1F2937] disabled:opacity-60 dark:bg-[#F3F4F6] dark:text-[#0B0D10] dark:hover:bg-[#E5E7EB]"
                >
                  {changingPassword && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  به‌روزرسانی رمز عبور
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
