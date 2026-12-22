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

/**
 * Formats an Indonesian phone number as the user types/pastes so it always
 * displays with the "+62 " international prefix (e.g. "083897559616" -> "+62 83897559616",
 * "6283897559616" -> "+62 83897559616", "+6283897559616" -> "+62 83897559616").
 */
export function formatIndonesianPhoneInput(raw: string): string {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';

  const digits = trimmed.replace(/\D/g, '');
  if (!digits) return '';

  // Allow typing "6" -> "62" -> "628..." and backspacing cleanly inside "+62"
  if (digits === '6') return trimmed.startsWith('+') ? '+6' : '6';
  if (digits === '62') return '+62';

  let national = digits;
  if (digits.startsWith('6262')) {
    national = digits.replace(/^(62)+/, '');
  } else if (digits.startsWith('62')) {
    national = digits.slice(2);
  } else if (digits.startsWith('0')) {
    national = digits.slice(1);
  }

  national = national.replace(/^0+/, '').slice(0, 13);
  if (!national) return '+62';
  return `+62 ${national}`;
}

