export function validateNewPassword(
  password: string,
  confirmPassword: string,
): string | null {
  if (password.length < 8) {
    return 'رمز عبور باید حداقل ۸ کاراکتر باشد.';
  }
  if (password !== confirmPassword) {
    return 'رمز عبور و تکرار آن یکسان نیستند.';
  }
  return null;
}

export function validateLoginPassword(password: string): string | null {
  if (!password || password.length === 0) {
    return 'لطفاً رمز عبور گالری را وارد کنید.';
  }
  return null;
}

export function formatLockoutDuration(seconds: number): string {
  const mins = Math.max(1, Math.ceil(seconds / 60));
  return `${mins.toLocaleString('fa-IR')} دقیقه`;
}
