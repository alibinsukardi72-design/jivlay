export const NON_CASH_UNAVAILABLE_MESSAGE =
  'Belum terhubung ke Midtrans, pembayaran belum bisa dilanjutkan.';

/**
 * Pembayaran non-tunai (Top Up, Virtual Account, QRIS, E-Wallet, Saldo JIVPay)
 * WAJIB terhubung ke Midtrans dan hanya boleh aktif setelah verifikasi server-side
 * Midtrans (Snap / Core API + webhook) terpasang dan aktif.
 */
export const isMidtransPaymentConnected = false;

export function isCashPaymentMethod(method?: string | null): boolean {
  if (!method) return true;
  return method.trim().toLowerCase() === 'tunai';
}
