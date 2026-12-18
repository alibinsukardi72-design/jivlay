// Supabase configuration inspector for JIVLAY Mobility (Customer & Driver separation)

export interface SupabaseBackendStatus {
  configured: boolean;
  hasUrl: boolean;
  hasAnonKey: boolean;
  statusLabel: string;
  detailMessage: string;
}

export function getSupabaseBackendStatus(): SupabaseBackendStatus {
  const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
  const hasUrl = Boolean(url && url.trim().length > 0 && !url.includes('MY_SUPABASE'));
  const hasAnonKey = Boolean(
    anonKey && anonKey.trim().length > 0 && !anonKey.includes('MY_SUPABASE')
  );
  const configured = hasUrl && hasAnonKey;

  if (configured) {
    return {
      configured: true,
      hasUrl,
      hasAnonKey,
      statusLabel: 'Supabase Terkonfigurasi',
      detailMessage:
        'Variabel Supabase tersedia. Gunakan migrasi RLS & RPC penguncian order pada supabase/migrations/001_jivlo_mobility_driver.sql.',
    };
  }

  return {
    configured: false,
    hasUrl,
    hasAnonKey,
    statusLabel: 'Supabase Belum Dikonfigurasi (Mode Lokal)',
    detailMessage:
      'Koneksi database Supabase & autentikasi eksternal belum dikonfigurasi di environment ini. Seluruh perubahan Driver, role, verifikasi, dan pesanan berjalan di state sesi lokal aplikasi.',
  };
}

export function maskIdentityNumber(raw: string): string {
  const clean = raw.replace(/\s+/g, '');
  if (clean.length <= 4) return clean ? '••••' : 'Belum diisi';
  return `${clean.slice(0, 4)} •••• •••• ${clean.slice(-4)}`;
}
