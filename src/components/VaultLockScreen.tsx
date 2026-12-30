import { useState } from 'react';
import { Eye, EyeOff, Loader2, Lock, Moon, ShieldCheck, Sun } from 'lucide-react';
import {
  formatLockoutDuration,
  validateLoginPassword,
  validateNewPassword,
} from '../utils/vaultValidation';

interface VaultLockScreenProps {
  initialized: boolean;
  envManaged: boolean;
  initialLockedOutSeconds: number;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onAuthenticated: () => Promise<void>;
}

export function VaultLockScreen({
  initialized,
  envManaged,
  initialLockedOutSeconds,
  darkMode,
  onToggleDarkMode,
  onAuthenticated,
}: VaultLockScreenProps) {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(
    initialLockedOutSeconds > 0
      ? `به دلیل تلاش‌های ناموفق متوالی، ورود موقتاً به مدت ${formatLockoutDuration(initialLockedOutSeconds)} مسدود است.`
      : null,
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (initialized) {
      const msg = validateLoginPassword(password);
      if (msg) {
        setError(msg);
        return;
      }
    } else {
      const msg = validateNewPassword(password, confirmPassword);
      if (msg) {
        setError(msg);
        return;
      }
    }

    setSubmitting(true);
    try {
      const endpoint = initialized ? '/api/vault/login' : '/api/vault/setup';
      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ password }),
      });

      const data = (await resp.json()) as {
        ok?: boolean;
        error?: string;
        retryAfterSec?: number;
      };

      if (!resp.ok || !data.ok) {
        if (resp.status === 429 && data.retryAfterSec) {
          setError(
            `تعداد تلاش‌های ناموفق بیش از حد مجاز است. لطفاً پس از ${formatLockoutDuration(data.retryAfterSec)} دوباره تلاش کنید.`,
          );
        } else {
          setError(data.error || 'ورود انجام نشد. لطفاً دوباره تلاش کنید.');
        }
        return;
      }

      setPassword('');
      setConfirmPassword('');
      await onAuthenticated();
    } catch {
      setError('خطا در برقراری ارتباط با سرور. لطفاً دوباره تلاش کنید.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F8F9FB] text-[#111827] dark:bg-[#0B0D10] dark:text-[#F3F4F6]">
      <header className="flex items-center justify-between border-b border-[#E5E7EB] px-4 py-3.5 sm:px-6 dark:border-[#1F242D]">
        <span className="text-lg font-bold tracking-tight whitespace-nowrap shrink-0">
          قاب یکتا
        </span>
        <button
          type="button"
          onClick={onToggleDarkMode}
          aria-label={darkMode ? 'تغییر به حالت روشن' : 'تغییر به حالت تاریک'}
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#E5E7EB] bg-white text-[#374151] hover:bg-[#F3F4F6] transition-colors dark:border-[#262C36] dark:bg-[#13171E] dark:text-[#D1D5DB] dark:hover:bg-[#1C222C]"
        >
          {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-12">
        <div className="animate-modal-in w-full max-w-md rounded-2xl border border-[#E5E7EB] bg-white p-7 shadow-sm dark:border-[#262C36] dark:bg-[#13171E]">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#2563EB] dark:bg-[#172554]/60 dark:text-[#60A5FA]">
            {initialized ? <Lock className="h-5 w-5" /> : <ShieldCheck className="h-5 w-5" />}
          </div>

          <h1 className="mt-5 text-xl font-bold text-[#111827] dark:text-[#F3F4F6]">
            {initialized ? 'ورود به گالری شخصی' : 'تنظیم رمز عبور گالری'}
          </h1>
          <p className="mt-1.5 text-sm leading-6 text-[#6B7280] dark:text-[#9CA3AF]">
            {initialized
              ? 'برای محافظت از عکس‌ها، ویدئوها و حساب‌های متصل گوگل فوتوز، ابتدا رمز عبور خود را وارد کنید.'
              : 'برای نخستین ورود، یک رمز عبور قوی (حداقل ۸ کاراکتر) تعیین کنید تا دسترسی به گالری و اطلاعات حساب‌ها قفل شود.'}
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="vault-password"
                className="mb-1.5 block text-xs font-medium text-[#374151] dark:text-[#D1D5DB]"
              >
                {initialized ? 'رمز عبور' : 'رمز عبور جدید'}
              </label>
              <div className="relative">
                <input
                  id="vault-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={initialized ? 'current-password' : 'new-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={initialized ? 'رمز عبور گالری را وارد کنید' : 'حداقل ۸ کاراکتر'}
                  dir="ltr"
                  className="w-full rounded-lg border border-[#D1D5DB] bg-[#FAFAFA] py-2.5 pr-3.5 pl-10 text-sm text-[#111827] placeholder:text-right placeholder:text-[#9CA3AF] dark:border-[#323A49] dark:bg-[#0F1217] dark:text-[#F3F4F6]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'مخفی کردن رمز عبور' : 'نمایش رمز عبور'}
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-[#6B7280] hover:text-[#111827] dark:text-[#9CA3AF] dark:hover:text-[#F3F4F6]"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {!initialized && (
              <div>
                <label
                  htmlFor="vault-password-confirm"
                  className="mb-1.5 block text-xs font-medium text-[#374151] dark:text-[#D1D5DB]"
                >
                  تکرار رمز عبور جدید
                </label>
                <input
                  id="vault-password-confirm"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="دوباره رمز عبور را وارد کنید"
                  dir="ltr"
                  className="w-full rounded-lg border border-[#D1D5DB] bg-[#FAFAFA] px-3.5 py-2.5 text-sm text-[#111827] placeholder:text-right placeholder:text-[#9CA3AF] dark:border-[#323A49] dark:bg-[#0F1217] dark:text-[#F3F4F6]"
                />
              </div>
            )}

            {error && (
              <p className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs text-[#B91C1C] dark:border-[#7F1D1D] dark:bg-[#450A0A]/30 dark:text-[#FCA5A5]" role="alert">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#1D4ED8] disabled:opacity-60 transition-colors"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {initialized ? 'ورود به گالری' : 'ذخیره رمز و ورود'}
            </button>
          </form>

          <p className="mt-5 border-t border-[#F1F5F9] pt-4 text-xs leading-5 text-[#6B7280] dark:border-[#1F242D] dark:text-[#9CA3AF]">
            رمز عبور به‌صورت هش‌شده روی سرور بررسی می‌شود و تمام مسیرهای تصاویر، اکانت‌های متصل و جستجوی هوشمند تا پیش از ورود قفل هستند.
            {envManaged && ' مدیریت رمز فعلی از طریق Settings > Secrets انجام می‌شود.'}
          </p>
        </div>
      </main>
    </div>
  );
}
