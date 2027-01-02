import { ResolvedTheme } from '../../utils/theme';

export function getGroupThemeClasses(theme: ResolvedTheme) {
  const isDark = theme === 'dark';
  return {
    isDark,
    textPrimary: isDark
      ? 'text-[#FFFFFF] [text-shadow:0_1px_3px_rgba(0,0,0,0.95),0_0_8px_rgba(0,0,0,0.75)]'
      : 'text-[#000000] [text-shadow:0_1px_3px_rgba(255,255,255,0.98),0_0_8px_rgba(255,255,255,0.9)]',
    iconColor: isDark ? 'text-[#FFFFFF]' : 'text-[#000000]',
    surfaceCard: isDark
      ? 'bg-black/45 border border-white/25 backdrop-blur-md'
      : 'bg-white/75 border border-black/20 backdrop-blur-md',
    surfaceBar: isDark
      ? 'bg-transparent border-b border-white/25'
      : 'bg-transparent border-b border-black/20',
    surfaceHeader: isDark
      ? 'bg-black/45 border-b border-white/20 backdrop-blur-md'
      : 'bg-white/80 border-b border-black/15 backdrop-blur-md',
    surfaceSheet: isDark
      ? 'bg-[#0e0b22] border border-white/25 text-[#FFFFFF]'
      : 'bg-[#FFFFFF] border border-black/20 text-[#000000]',
    inputClass: isDark
      ? 'bg-black/60 border border-white/30 text-[#FFFFFF] placeholder:text-[#FFFFFF] focus:border-violet-400'
      : 'bg-white/95 border border-black/30 text-[#000000] placeholder:text-[#000000] focus:border-violet-600',
    backBtn: isDark
      ? 'bg-black/55 border border-white/30 text-[#FFFFFF] shadow-[0_2px_10px_rgba(0,0,0,0.6)]'
      : 'bg-white/85 border border-black/25 text-[#000000] shadow-[0_2px_10px_rgba(0,0,0,0.18)]',
    secondaryBtn: isDark
      ? 'bg-black/55 border border-white/35 text-[#FFFFFF] hover:bg-black/70'
      : 'bg-white/85 border border-black/30 text-[#000000] hover:bg-white',
    /** Strictly purple Masuk button per user spec (never blue, never "Gabung"/"Join"). */
    joinBtn:
      'bg-violet-600 hover:bg-violet-500 active:bg-violet-700 text-[#FFFFFF] font-bold border border-violet-300/60 shadow-[0_2px_10px_rgba(124,58,237,0.45)]',
    disabledBtn: isDark
      ? 'bg-violet-950/75 border border-violet-300/40 text-[#FFFFFF] cursor-not-allowed'
      : 'bg-violet-200 border border-violet-500/40 text-[#000000] cursor-not-allowed',
  };
}

export function formatGroupError(err: unknown, fallback = 'Terjadi kesalahan. Coba lagi.'): string {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  if (!msg) return fallback;
  if (msg.includes('permission-denied') || msg.includes('Missing or insufficient permissions')) {
    return 'Anda tidak memiliki izin untuk tindakan ini.';
  }
  if (msg.includes('unavailable') || msg.includes('offline')) {
    return 'Koneksi sedang terganggu. Silakan coba lagi.';
  }
  return msg;
}

export function getGroupInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return 'GR';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}
