export const ALLOWED_AVATAR_MIME_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const;
export type AllowedAvatarMimeType = (typeof ALLOWED_AVATAR_MIME_TYPES)[number];

/** Maximum accepted raw file size before client-side resize/compression (5 MB). */
export const MAX_AVATAR_RAW_FILE_BYTES = 5 * 1024 * 1024;

/** Maximum decoded byte size accepted by the server & stored in SQLite (300 KB). */
export const MAX_AVATAR_STORED_BYTES = 300 * 1024;

/** Target square avatar resolution produced by client-side cropping. */
export const AVATAR_OUTPUT_SIZE_PX = 256;

const DATA_URL_REGEX = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/]+={0,2})$/;

function hasMatchingMagicBytes(bytes: Uint8Array, mime: AllowedAvatarMimeType): boolean {
  if (mime === 'image/png') {
    return (
      bytes.length >= 8 &&
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a
    );
  }

  if (mime === 'image/jpeg') {
    return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }

  if (mime === 'image/webp') {
    return (
      bytes.length >= 12 &&
      bytes[0] === 0x52 && // R
      bytes[1] === 0x49 && // I
      bytes[2] === 0x46 && // F
      bytes[3] === 0x46 && // F
      bytes[8] === 0x57 && // W
      bytes[9] === 0x45 && // E
      bytes[10] === 0x42 && // B
      bytes[11] === 0x50 // P
    );
  }

  return false;
}

function decodeBase64ToBytes(base64: string): Uint8Array | null {
  if (base64.length === 0 || base64.length % 4 !== 0) return null;
  try {
    if (typeof Buffer !== 'undefined') {
      const buf = Buffer.from(base64, 'base64');
      return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
    }
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

export type AvatarValidationResult =
  | { ok: true; value: string | null }
  | { ok: false; error: string };

/**
 * Validates a profile avatar data URL on the server or client.
 * Allows `null` or `""` to clear the avatar.
 * Enforces an image/png, image/jpeg, or image/webp allowlist, size limit, and magic bytes.
 */
export function validateAvatarDataUrl(input: unknown): AvatarValidationResult {
  if (input === null || input === '') {
    return { ok: true, value: null };
  }
  if (typeof input !== 'string') {
    return { ok: false, error: 'Profile image must be a valid image upload or cleared.' };
  }

  const trimmed = input.trim();
  if (trimmed === '') {
    return { ok: true, value: null };
  }

  const match = DATA_URL_REGEX.exec(trimmed);
  if (!match) {
    return {
      ok: false,
      error: 'Only PNG, JPG, and WebP images are supported for profile photos.',
    };
  }

  const mime = match[1] as AllowedAvatarMimeType;
  const base64 = match[2];

  // Quick pre-decode upper bound check to prevent allocating large buffers.
  const estimatedBytes = Math.floor((base64.length * 3) / 4);
  if (estimatedBytes > MAX_AVATAR_STORED_BYTES + 4) {
    return {
      ok: false,
      error: 'Profile image is too large. Please choose a smaller photo.',
    };
  }

  const bytes = decodeBase64ToBytes(base64);
  if (!bytes || bytes.length === 0) {
    return { ok: false, error: 'Profile image data could not be read.' };
  }
  if (bytes.length > MAX_AVATAR_STORED_BYTES) {
    return {
      ok: false,
      error: 'Profile image is too large. Please choose a smaller photo.',
    };
  }
  if (!hasMatchingMagicBytes(bytes, mime)) {
    return {
      ok: false,
      error: 'The selected file does not appear to be a valid PNG, JPG, or WebP image.',
    };
  }

  return { ok: true, value: trimmed };
}

/**
 * Lightweight guard before rendering an avatar URL in an <img> tag.
 */
export function isSafeAvatarDataUrl(value: string | null | undefined): value is string {
  if (typeof value !== 'string') return false;
  return DATA_URL_REGEX.test(value.trim());
}

/**
 * Computes a centered square source crop rectangle for any positive image dimensions.
 */
export function computeSquareCenterCrop(width: number, height: number): {
  sx: number;
  sy: number;
  side: number;
} {
  const safeW = Math.max(1, Math.floor(width));
  const safeH = Math.max(1, Math.floor(height));
  const side = Math.min(safeW, safeH);
  return {
    sx: Math.floor((safeW - side) / 2),
    sy: Math.floor((safeH - side) / 2),
    side,
  };
}

/**
 * Reads a user-selected local image File, center-crops it to a crisp square,
 * and compresses it to a safe PNG/JPEG/WebP data URL ready for saving.
 */
export async function prepareLocalAvatarImage(file: File): Promise<string> {
  if (!ALLOWED_AVATAR_MIME_TYPES.includes(file.type as AllowedAvatarMimeType)) {
    throw new Error('Please select a PNG, JPG, or WebP image file.');
  }
  if (file.size === 0) {
    throw new Error('The selected image file is empty.');
  }
  if (file.size > MAX_AVATAR_RAW_FILE_BYTES) {
    throw new Error('Please pick an image smaller than 5 MB.');
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read the selected image.'));
      }
    };
    reader.onerror = () => reject(new Error('Could not read the selected image.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () =>
      reject(new Error('Could not decode this image. Try a standard PNG, JPG, or WebP file.'));
    el.src = rawDataUrl;
  });

  const canvas = document.createElement('canvas');
  canvas.width = AVATAR_OUTPUT_SIZE_PX;
  canvas.height = AVATAR_OUTPUT_SIZE_PX;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Unable to process the image in this browser.');
  }

  const { sx, sy, side } = computeSquareCenterCrop(img.naturalWidth || img.width, img.naturalHeight || img.height);
  ctx.clearRect(0, 0, AVATAR_OUTPUT_SIZE_PX, AVATAR_OUTPUT_SIZE_PX);
  ctx.drawImage(
    img,
    sx,
    sy,
    side,
    side,
    0,
    0,
    AVATAR_OUTPUT_SIZE_PX,
    AVATAR_OUTPUT_SIZE_PX,
  );

  // Prefer WebP for compact crisp output; fall back to JPEG if browser lacks WebP encode.
  const qualities = [0.86, 0.72, 0.56];
  const candidateMimes: AllowedAvatarMimeType[] = ['image/webp', 'image/jpeg'];

  for (const mime of candidateMimes) {
    for (const quality of qualities) {
      const encoded = canvas.toDataURL(mime, quality);
      if (!encoded.startsWith(`data:${mime};base64,`)) continue;
      const check = validateAvatarDataUrl(encoded);
      if (check.ok && check.value) {
        return check.value;
      }
    }
  }

  throw new Error('Could not compress this image small enough. Please choose a simpler photo.');
}
