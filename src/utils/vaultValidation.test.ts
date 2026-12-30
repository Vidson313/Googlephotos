import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatLockoutDuration,
  validateLoginPassword,
  validateNewPassword,
} from './vaultValidation';
import { hashPasswordScrypt, verifyPasswordScrypt } from '../../server/vaultAuth';

test('validateNewPassword enforces minimum length and confirmation match', () => {
  assert.equal(validateNewPassword('1234', '1234'), 'رمز عبور باید حداقل ۸ کاراکتر باشد.');
  assert.equal(validateNewPassword('secret123', 'secret456'), 'رمز عبور و تکرار آن یکسان نیستند.');
  assert.equal(validateNewPassword('secret123', 'secret123'), null);
});

test('validateLoginPassword rejects empty password', () => {
  assert.equal(validateLoginPassword(''), 'لطفاً رمز عبور گالری را وارد کنید.');
  assert.equal(validateLoginPassword('anything'), null);
});

test('formatLockoutDuration rounds up into Persian minutes', () => {
  assert.equal(formatLockoutDuration(120), '۲ دقیقه');
  assert.equal(formatLockoutDuration(15), '۱ دقیقه');
});

test('scrypt password hashing and verification work securely', () => {
  const hash = hashPasswordScrypt('MyStrongGalleryPass!2026');
  assert.ok(hash.includes(':'));
  assert.ok(!hash.includes('MyStrongGalleryPass'));
  assert.equal(verifyPasswordScrypt('MyStrongGalleryPass!2026', hash), true);
  assert.equal(verifyPasswordScrypt('WrongPass!2026', hash), false);
});
