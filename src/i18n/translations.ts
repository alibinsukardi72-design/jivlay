import { AppLanguage, AppSettingsState, ModerationReportCategory, ModerationReportStatus, PrivacyAudience } from '../types/jivlay';

export function detectDeviceLanguage(): AppLanguage {
  if (typeof navigator === 'undefined') return 'id';
  const raw = (navigator.language || navigator.languages?.[0] || 'id').toLowerCase();
  if (raw.startsWith('en')) return 'en';
  return 'id';
}

export function pickText(lang: AppLanguage, idText: string, enText: string): string {
  return lang === 'en' ? enText : idText;
}

export function formatAudienceLabel(lang: AppLanguage, audience: PrivacyAudience): string {
  const map: Record<PrivacyAudience, { id: string; en: string }> = {
    everyone: { id: 'Semua Orang', en: 'Everyone' },
    followers: { id: 'Pengikut', en: 'Followers' },
    friends: { id: 'Teman', en: 'Friends' },
    none: { id: 'Tidak Ada', en: 'No One' },
  };
  return lang === 'en' ? map[audience].en : map[audience].id;
}

export function formatReportCategoryLabel(lang: AppLanguage, cat: ModerationReportCategory): string {
  const map: Record<ModerationReportCategory, { id: string; en: string }> = {
    dangerous_content: { id: 'Konten berbahaya', en: 'Dangerous content' },
    harassment: { id: 'Pelecehan', en: 'Harassment' },
    fraud: { id: 'Penipuan', en: 'Fraud & scams' },
    privacy_violation: { id: 'Pelanggaran privasi', en: 'Privacy violation' },
    prohibited_sexual_content: { id: 'Konten seksual terlarang', en: 'Prohibited sexual content' },
    violence: { id: 'Kekerasan', en: 'Violence & threats' },
    copyright_infringement: { id: 'Pelanggaran hak cipta', en: 'Copyright infringement' },
    other_violation: { id: 'Pelanggaran lainnya', en: 'Other violations' },
  };
  return lang === 'en' ? map[cat].en : map[cat].id;
}

export function formatReportStatusLabel(lang: AppLanguage, status: ModerationReportStatus): string {
  const map: Record<ModerationReportStatus, { id: string; en: string }> = {
    pending_ai: { id: 'Pemeriksaan AI Otomatis', en: 'AI Automated Screening' },
    under_moderator_review: { id: 'Pemeriksaan Moderator Manusia', en: 'Human Moderator Review' },
    action_taken: { id: 'Tindakan Moderasi Diterapkan', en: 'Moderation Action Taken' },
    dismissed: { id: 'Tidak Ditemukan Pelanggaran', en: 'No Violation Found' },
    appeal_submitted: { id: 'Banding Diajukan', en: 'Appeal Submitted' },
    appeal_approved: { id: 'Banding Disetujui', en: 'Appeal Approved' },
    appeal_rejected: { id: 'Banding Ditolak', en: 'Appeal Rejected' },
  };
  return lang === 'en' ? map[status].en : map[status].id;
}

export function formatAppDateTime(
  dateInput: Date | string | number,
  settings: Pick<AppSettingsState, 'language' | 'dateFormat' | 'timeFormat' | 'region'>
): string {
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(d.getTime())) return String(dateInput);

  try {
    const timeZone = settings.region && settings.region.includes('/') ? settings.region : undefined;
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: settings.timeFormat === '12h',
    }).formatToParts(d);

    const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
    const dd = get('day');
    const mm = get('month');
    const yyyy = get('year');
    const hour = get('hour');
    const minute = get('minute');
    const dayPeriod = get('dayPeriod');

    const dateStr =
      settings.dateFormat === 'MM/DD/YYYY'
        ? `${mm}/${dd}/${yyyy}`
        : settings.dateFormat === 'YYYY-MM-DD'
          ? `${yyyy}-${mm}-${dd}`
          : `${dd}/${mm}/${yyyy}`;

    const timeStr = dayPeriod ? `${hour}:${minute} ${dayPeriod.toUpperCase()}` : `${hour}:${minute}`;
    return `${dateStr} · ${timeStr}`;
  } catch {
    return d.toLocaleString(settings.language === 'en' ? 'en-US' : 'id-ID');
  }
}

export const COUNTRY_OPTIONS = [
  { code: 'ID', id: 'Indonesia', en: 'Indonesia', defaultRegion: 'Asia/Jakarta' },
  { code: 'SG', id: 'Singapura', en: 'Singapore', defaultRegion: 'Asia/Singapore' },
  { code: 'MY', id: 'Malaysia', en: 'Malaysia', defaultRegion: 'Asia/Kuala_Lumpur' },
  { code: 'US', id: 'Amerika Serikat', en: 'United States', defaultRegion: 'America/New_York' },
  { code: 'CH', id: 'Swiss', en: 'Switzerland', defaultRegion: 'Europe/Zurich' },
  { code: 'GB', id: 'Inggris Raya', en: 'United Kingdom', defaultRegion: 'Europe/London' },
  { code: 'JP', id: 'Jepang', en: 'Japan', defaultRegion: 'Asia/Tokyo' },
  { code: 'AU', id: 'Australia', en: 'Australia', defaultRegion: 'Australia/Sydney' },
] as const;

export const REGION_TIMEZONES = [
  { id: 'Asia/Jakarta', labelId: 'WIB · Jakarta / Sumatra / Jawa (UTC+7)', labelEn: 'WIB · Jakarta / Western Indonesia (UTC+7)' },
  { id: 'Asia/Makassar', labelId: 'WITA · Bali / Makassar / Kalimantan (UTC+8)', labelEn: 'WITA · Central Indonesia / Bali (UTC+8)' },
  { id: 'Asia/Jayapura', labelId: 'WIT · Papua / Maluku (UTC+9)', labelEn: 'WIT · Eastern Indonesia (UTC+9)' },
  { id: 'Asia/Singapore', labelId: 'Singapura (UTC+8)', labelEn: 'Singapore (UTC+8)' },
  { id: 'Asia/Kuala_Lumpur', labelId: 'Kuala Lumpur (UTC+8)', labelEn: 'Kuala Lumpur (UTC+8)' },
  { id: 'Europe/Zurich', labelId: 'Zurich / Eropa Tengah (CET)', labelEn: 'Zurich / Central Europe (CET)' },
  { id: 'Europe/London', labelId: 'London (GMT/BST)', labelEn: 'London (GMT/BST)' },
  { id: 'America/New_York', labelId: 'New York (EST/EDT)', labelEn: 'New York (EST/EDT)' },
  { id: 'Asia/Tokyo', labelId: 'Tokyo (JST · UTC+9)', labelEn: 'Tokyo (JST · UTC+9)' },
] as const;

export const TOPIC_PREFERENCE_OPTIONS = [
  { key: 'tech', id: 'Teknologi & Inovasi', en: 'Technology & Innovation' },
  { key: 'travel', id: 'Perjalanan & Wisata', en: 'Travel & Mobility' },
  { key: 'culinary', id: 'Kuliner & Kafe', en: 'Food & Culinary' },
  { key: 'music', id: 'Musik & Kreatif', en: 'Music & Creative Arts' },
  { key: 'market', id: 'Belanja & Gaya Hidup', en: 'Lifestyle & Commerce' },
  { key: 'edu', id: 'Edukasi & Tutorial', en: 'Education & Tutorials' },
  { key: 'auto', id: 'Otomotif & Kendaraan', en: 'Automotive & Rides' },
  { key: 'sports', id: 'Olahraga & Kebugaran', en: 'Sports & Wellness' },
] as const;
