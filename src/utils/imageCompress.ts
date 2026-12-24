/**
 * Compresses an uploaded image file to a compact JPEG data URL (max 800px)
 * so previews render fast without exceeding browser or memory limits.
 */
export async function compressImageFileToDataUrl(
  file: File,
  maxDimension = 800,
  quality = 0.68
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file gambar'));
    reader.onload = () => {
      const src = String(reader.result || '');
      const img = new Image();
      img.onerror = () => resolve(src);
      img.onload = () => {
        const scale = Math.min(1, maxDimension / Math.max(img.width || 1, img.height || 1));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(src);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        try {
          resolve(canvas.toDataURL('image/jpeg', quality));
        } catch {
          resolve(src);
        }
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  });
}

export const MAX_AVATAR_DATA_URL_LENGTH = 250_000;

const ALLOWED_AVATAR_DATA_PREFIXES = [
  'data:image/jpeg;base64,',
  'data:image/jpg;base64,',
  'data:image/png;base64,',
  'data:image/webp;base64,',
];

/**
 * Validates whether an avatar URL is safe and allowed to be stored in Firestore:
 * either an empty string, an https/http URL (<= 500 chars), or a compact base64
 * image data URL (<= 250,000 chars).
 */
export function isValidAvatarUrl(url?: string): boolean {
  if (!url) return true;
  const trimmed = url.trim();
  if (!trimmed) return true;
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed.length <= 500;
  }
  const lower = trimmed.toLowerCase();
  if (ALLOWED_AVATAR_DATA_PREFIXES.some((prefix) => lower.startsWith(prefix))) {
    return trimmed.length <= MAX_AVATAR_DATA_URL_LENGTH;
  }
  return false;
}

/**
 * Compresses a selected profile photo via canvas to max 256x256px JPEG (quality 0.7)
 * and returns a base64 data URL suitable for direct storage in Firestore.
 */
export async function compressProfilePhotoToDataUrl(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('File foto profil harus berupa gambar (JPG, PNG, atau WebP).');
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file foto profil.'));
    reader.onload = () => {
      const src = typeof reader.result === 'string' ? reader.result : '';
      if (!src) {
        reject(new Error('Data file foto profil kosong atau tidak valid.'));
        return;
      }
      const img = new Image();
      img.onerror = () =>
        reject(new Error('Format gambar tidak dapat diproses. Pilih foto JPG, PNG, atau WebP lain.'));
      img.onload = () => {
        const maxDimension = 256;
        const quality = 0.7;
        const naturalW = img.naturalWidth || img.width || 1;
        const naturalH = img.naturalHeight || img.height || 1;
        const scale = Math.min(1, maxDimension / Math.max(naturalW, naturalH));
        const width = Math.max(1, Math.round(naturalW * scale));
        const height = Math.max(1, Math.round(naturalH * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Browser tidak mendukung pemrosesan canvas untuk mengompres foto profil.'));
          return;
        }
        ctx.fillStyle = '#080a1c';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        try {
          const dataUrl = canvas.toDataURL('image/jpeg', quality);
          if (!dataUrl.startsWith('data:image/jpeg;base64,')) {
            reject(new Error('Gagal mengubah foto profil menjadi format JPEG base64.'));
            return;
          }
          if (dataUrl.length > MAX_AVATAR_DATA_URL_LENGTH) {
            reject(new Error('Ukuran foto profil setelah dikompres masih terlalu besar untuk disimpan.'));
            return;
          }
          resolve(dataUrl);
        } catch {
          reject(new Error('Gagal mengompres foto profil dengan canvas. Silakan coba foto lain.'));
        }
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  });
}
