import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeSquareCenterCrop,
  isSafeAvatarDataUrl,
  MAX_AVATAR_STORED_BYTES,
  validateAvatarDataUrl,
} from './profileAvatar';

// Valid minimal 1x1 PNG header/bytes
const TINY_PNG_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

// Minimal valid JPEG signature bytes
const TINY_JPEG_DATA_URL = `data:image/jpeg;base64,${Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]).toString('base64')}`;

// Minimal valid WebP RIFF/WEBP signature bytes
const TINY_WEBP_DATA_URL = `data:image/webp;base64,${Buffer.from([
  0x52, 0x49, 0x46, 0x46, 0x10, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
]).toString('base64')}`;

test('validateAvatarDataUrl accepts valid PNG, JPEG, WebP, null, and empty string', () => {
  assert.deepEqual(validateAvatarDataUrl(null), { ok: true, value: null });
  assert.deepEqual(validateAvatarDataUrl(''), { ok: true, value: null });
  assert.deepEqual(validateAvatarDataUrl('   '), { ok: true, value: null });

  const png = validateAvatarDataUrl(TINY_PNG_DATA_URL);
  assert.equal(png.ok, true);
  if (png.ok) assert.equal(png.value, TINY_PNG_DATA_URL);

  assert.equal(validateAvatarDataUrl(TINY_JPEG_DATA_URL).ok, true);
  assert.equal(validateAvatarDataUrl(TINY_WEBP_DATA_URL).ok, true);
});

test('validateAvatarDataUrl rejects SVG, HTTP URLs, spoofed magic bytes, and oversized payloads', () => {
  const svg = `data:image/svg+xml;base64,${Buffer.from('<svg onload=alert(1)></svg>').toString('base64')}`;
  assert.equal(validateAvatarDataUrl(svg).ok, false);
  assert.equal(validateAvatarDataUrl('https://evil.example/a.png').ok, false);
  assert.equal(validateAvatarDataUrl('javascript:alert(1)').ok, false);
  assert.equal(validateAvatarDataUrl(123).ok, false);

  // Spoofed PNG mime with plain HTML bytes
  const fakePng = `data:image/png;base64,${Buffer.from('<script>alert(1)</script>').toString('base64')}`;
  assert.equal(validateAvatarDataUrl(fakePng).ok, false);

  // Oversized PNG payload
  const bigBuf = Buffer.alloc(MAX_AVATAR_STORED_BYTES + 128, 0x41);
  bigBuf.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
  const bigPng = `data:image/png;base64,${bigBuf.toString('base64')}`;
  assert.equal(validateAvatarDataUrl(bigPng).ok, false);
});

test('isSafeAvatarDataUrl allows only base64 png/jpeg/webp data URLs', () => {
  assert.equal(isSafeAvatarDataUrl(TINY_PNG_DATA_URL), true);
  assert.equal(isSafeAvatarDataUrl(TINY_JPEG_DATA_URL), true);
  assert.equal(isSafeAvatarDataUrl(TINY_WEBP_DATA_URL), true);
  assert.equal(isSafeAvatarDataUrl('data:image/svg+xml;base64,PHN2Zz4='), false);
  assert.equal(isSafeAvatarDataUrl('https://example.com/avatar.png'), false);
  assert.equal(isSafeAvatarDataUrl(null), false);
});

test('computeSquareCenterCrop centers landscape and portrait images', () => {
  assert.deepEqual(computeSquareCenterCrop(800, 400), { sx: 200, sy: 0, side: 400 });
  assert.deepEqual(computeSquareCenterCrop(400, 800), { sx: 0, sy: 200, side: 400 });
  assert.deepEqual(computeSquareCenterCrop(300, 300), { sx: 0, sy: 0, side: 300 });
});
