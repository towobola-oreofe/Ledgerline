import { PATTERNS, SCHEMA_LIMITS } from '../types/invoice';

const MAX_WIDTH = 320;
const MAX_HEIGHT = 120;

export async function processLogoFile(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please upload a PNG, JPEG, or WebP image.');
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error('Please choose an image smaller than 5 MB.');
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('Could not read image file.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Unsupported or corrupted image file.'));
    el.src = rawDataUrl;
  });

  const scale = Math.min(1, MAX_WIDTH / img.naturalWidth, MAX_HEIGHT / img.naturalHeight);
  const width = Math.max(1, Math.round(img.naturalWidth * scale));
  const height = Math.max(1, Math.round(img.naturalHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Unable to process image in this browser.');
  }

  ctx.clearRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  // Preserve transparency via PNG if it fits comfortably under schema bound
  const pngUrl = canvas.toDataURL('image/png');
  if (pngUrl.length <= SCHEMA_LIMITS.logoDataUrl && PATTERNS.logoDataUrl.test(pngUrl)) {
    return pngUrl;
  }

  // Otherwise fill clean white background and compress to JPEG
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  for (const quality of [0.86, 0.72, 0.56, 0.42]) {
    const jpgUrl = canvas.toDataURL('image/jpeg', quality);
    if (jpgUrl.length <= SCHEMA_LIMITS.logoDataUrl && PATTERNS.logoDataUrl.test(jpgUrl)) {
      return jpgUrl;
    }
  }

  throw new Error('Logo image is still too large after resizing. Try a simpler image.');
}

const AVATAR_SIZE = 160;

export async function processAvatarFile(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please upload a PNG, JPEG, or WebP image.');
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error('Please choose an image smaller than 5 MB.');
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('Could not read image file.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Unsupported or corrupted image file.'));
    el.src = rawDataUrl;
  });

  // Center-crop square cover fit
  const side = Math.min(img.naturalWidth, img.naturalHeight);
  const sx = Math.max(0, Math.round((img.naturalWidth - side) / 2));
  const sy = Math.max(0, Math.round((img.naturalHeight - side) / 2));

  const canvas = document.createElement('canvas');
  canvas.width = AVATAR_SIZE;
  canvas.height = AVATAR_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Unable to process image in this browser.');
  }

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, AVATAR_SIZE, AVATAR_SIZE);
  ctx.drawImage(img, sx, sy, side, side, 0, 0, AVATAR_SIZE, AVATAR_SIZE);

  for (const quality of [0.85, 0.72, 0.56, 0.42]) {
    const jpgUrl = canvas.toDataURL('image/jpeg', quality);
    if (jpgUrl.length <= SCHEMA_LIMITS.avatarDataUrl && PATTERNS.avatarDataUrl.test(jpgUrl)) {
      return jpgUrl;
    }
  }

  throw new Error('Profile photo is too large after resizing. Try another image.');
}
