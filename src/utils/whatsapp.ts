/**
 * Normalizes an Indonesian phone number into strict "62..." digits-only format
 * suitable for WhatsApp wa.me links (e.g. "0812-3456-7890" -> "6281234567890").
 * Returns null if the number is missing or invalid so callers never fall back
 * to a hardcoded/wrong number.
 */
export function formatWhatsappNumber(raw?: string | null): string | null {
  if (!raw) return null;
  const digits = String(raw).replace(/\D/g, '');
  if (digits.length < 9 || digits.length > 16) return null;

  let normalized = digits;
  if (digits.startsWith('620')) {
    normalized = `62${digits.slice(3)}`;
  } else if (digits.startsWith('0')) {
    normalized = `62${digits.slice(1)}`;
  } else if (digits.startsWith('8')) {
    normalized = `62${digits}`;
  }

  if (!normalized.startsWith('62') || normalized.length < 10 || normalized.length > 15) {
    return null;
  }
  return normalized;
}

/**
 * Builds a strict https://wa.me/62... URL with an optional pre-filled message.
 * Returns null if the source phone number is missing or invalid.
 */
export function buildWhatsappUrl(rawPhone?: string | null, message?: string): string | null {
  const formatted = formatWhatsappNumber(rawPhone);
  if (!formatted) return null;
  const base = `https://wa.me/${formatted}`;
  const trimmedMsg = message?.trim();
  if (trimmedMsg) {
    return `${base}?text=${encodeURIComponent(trimmedMsg)}`;
  }
  return base;
}
