import {
  AppLanguage,
  AppSettingsState,
  ModerationReportCategory,
  ModerationReportStatus,
  PrivacyAudience,
} from '../types/jivlay';
import { lookupArabicText } from './arDictionary';

export function detectDeviceLanguage(): AppLanguage {
  if (typeof navigator === 'undefined') return 'id';
  const raw = (navigator.language || navigator.languages?.[0] || 'id').toLowerCase();
  if (raw.startsWith('ar')) return 'ar';
  if (raw.startsWith('en')) return 'en';
  return 'id';
}

export function pickText(
  lang: AppLanguage,
  idText: string,
  enText: string,
  arText?: string
): string {
  if (lang === 'en') return enText;
  if (lang === 'ar') return arText ?? lookupArabicText(idText, enText);
  return idText;
}

export function formatAudienceLabel(lang: AppLanguage, audience: PrivacyAudience): string {
  const map: Record<PrivacyAudience, { id: string; en: string; ar: string }> = {
    everyone: { id: 'Semua Orang', en: 'Everyone', ar: 'الجميع' },
    followers: { id: 'Pengikut', en: 'Followers', ar: 'المتابعون' },
    friends: { id: 'Teman', en: 'Friends', ar: 'الأصدقاء' },
    none: { id: 'Tidak Ada', en: 'No One', ar: 'لا أحد' },
  };
  return map[audience][lang];
}

export function formatReportCategoryLabel(
  lang: AppLanguage,
  cat: ModerationReportCategory
): string {
  const map: Record<ModerationReportCategory, { id: string; en: string; ar: string }> = {
    dangerous_content: { id: 'Konten berbahaya', en: 'Dangerous content', ar: 'محتوى خطير' },
    harassment: { id: 'Pelecehan', en: 'Harassment', ar: 'مضايقة' },
    fraud: { id: 'Penipuan', en: 'Fraud & scams', ar: 'احتيال ونصب' },
    privacy_violation: { id: 'Pelanggaran privasi', en: 'Privacy violation', ar: 'انتهاك الخصوصية' },
    prohibited_sexual_content: {
      id: 'Konten seksual terlarang',
      en: 'Prohibited sexual content',
      ar: 'محتوى جنسي محظور',
    },
    violence: { id: 'Kekerasan', en: 'Violence & threats', ar: 'عنف وتهديدات' },
    copyright_infringement: {
      id: 'Pelanggaran hak cipta',
      en: 'Copyright infringement',
      ar: 'انتهاك حقوق النشر',
    },
    other_violation: { id: 'Pelanggaran lainnya', en: 'Other violations', ar: 'مخالفات أخرى' },
  };
  return map[cat][lang];
}

export function formatReportStatusLabel(
  lang: AppLanguage,
  status: ModerationReportStatus
): string {
  const map: Record<ModerationReportStatus, { id: string; en: string; ar: string }> = {
    pending_ai: {
      id: 'Pemeriksaan AI Otomatis',
      en: 'AI Automated Screening',
      ar: 'فحص تلقائي',
    },
    under_moderator_review: {
      id: 'Pemeriksaan Moderator Manusia',
      en: 'Human Moderator Review',
      ar: 'مراجعة المشرفين',
    },
    action_taken: {
      id: 'Tindakan Moderasi Diterapkan',
      en: 'Moderation Action Taken',
      ar: 'تم اتخاذ إجراء',
    },
    dismissed: {
      id: 'Tidak Ditemukan Pelanggaran',
      en: 'No Violation Found',
      ar: 'لا توجد مخالفة',
    },
    appeal_submitted: {
      id: 'Banding Diajukan',
      en: 'Appeal Submitted',
      ar: 'تم تقديم اعتراض',
    },
    appeal_approved: {
      id: 'Banding Disetujui',
      en: 'Appeal Approved',
      ar: 'تم قبول الاعتراض',
    },
    appeal_rejected: {
      id: 'Banding Ditolak',
      en: 'Appeal Rejected',
      ar: 'تم رفض الاعتراض',
    },
  };
  return map[status][lang];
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
    const locale =
      settings.language === 'en' ? 'en-US' : settings.language === 'ar' ? 'ar-SA' : 'id-ID';
    return d.toLocaleString(locale);
  }
}

export const COUNTRY_OPTIONS = [
  { code: 'ID', id: 'Indonesia', en: 'Indonesia', ar: 'إندونيسيا', defaultRegion: 'Asia/Jakarta' },
  { code: 'SA', id: 'Arab Saudi', en: 'Saudi Arabia', ar: 'المملكة العربية السعودية', defaultRegion: 'Asia/Riyadh' },
  { code: 'AE', id: 'Uni Emirat Arab', en: 'United Arab Emirates', ar: 'الإمارات العربية المتحدة', defaultRegion: 'Asia/Dubai' },
  { code: 'SG', id: 'Singapura', en: 'Singapore', ar: 'سنغافورة', defaultRegion: 'Asia/Singapore' },
  { code: 'MY', id: 'Malaysia', en: 'Malaysia', ar: 'ماليزيا', defaultRegion: 'Asia/Kuala_Lumpur' },
  { code: 'US', id: 'Amerika Serikat', en: 'United States', ar: 'الولايات المتحدة', defaultRegion: 'America/New_York' },
  { code: 'CH', id: 'Swiss', en: 'Switzerland', ar: 'سويسرا', defaultRegion: 'Europe/Zurich' },
  { code: 'GB', id: 'Inggris Raya', en: 'United Kingdom', ar: 'المملكة المتحدة', defaultRegion: 'Europe/London' },
  { code: 'JP', id: 'Jepang', en: 'Japan', ar: 'اليابان', defaultRegion: 'Asia/Tokyo' },
  { code: 'AU', id: 'Australia', en: 'Australia', ar: 'أستراليا', defaultRegion: 'Australia/Sydney' },
] as const;

export const REGION_TIMEZONES = [
  {
    id: 'Asia/Jakarta',
    labelId: 'WIB · Jakarta / Sumatra / Jawa (UTC+7)',
    labelEn: 'WIB · Jakarta / Western Indonesia (UTC+7)',
    labelAr: 'WIB · جاكرتا / غرب إندونيسيا (UTC+7)',
  },
  {
    id: 'Asia/Makassar',
    labelId: 'WITA · Bali / Makassar / Kalimantan (UTC+8)',
    labelEn: 'WITA · Central Indonesia / Bali (UTC+8)',
    labelAr: 'WITA · بالي / وسط إندونيسيا (UTC+8)',
  },
  {
    id: 'Asia/Jayapura',
    labelId: 'WIT · Papua / Maluku (UTC+9)',
    labelEn: 'WIT · Eastern Indonesia (UTC+9)',
    labelAr: 'WIT · شرق إندونيسيا (UTC+9)',
  },
  {
    id: 'Asia/Riyadh',
    labelId: 'Riyadh / Arab Saudi (UTC+3)',
    labelEn: 'Riyadh / Saudi Arabia (UTC+3)',
    labelAr: 'الرياض / المملكة العربية السعودية (UTC+3)',
  },
  {
    id: 'Asia/Dubai',
    labelId: 'Dubai / UEA (UTC+4)',
    labelEn: 'Dubai / UAE (UTC+4)',
    labelAr: 'دبي / الإمارات (UTC+4)',
  },
  {
    id: 'Asia/Singapore',
    labelId: 'Singapura (UTC+8)',
    labelEn: 'Singapore (UTC+8)',
    labelAr: 'سنغافورة (UTC+8)',
  },
  {
    id: 'Asia/Kuala_Lumpur',
    labelId: 'Kuala Lumpur (UTC+8)',
    labelEn: 'Kuala Lumpur (UTC+8)',
    labelAr: 'كوالالمبور (UTC+8)',
  },
  {
    id: 'Europe/Zurich',
    labelId: 'Zurich / Eropa Tengah (CET)',
    labelEn: 'Zurich / Central Europe (CET)',
    labelAr: 'زيورخ / وسط أوروبا (CET)',
  },
  {
    id: 'Europe/London',
    labelId: 'London (GMT/BST)',
    labelEn: 'London (GMT/BST)',
    labelAr: 'لندن (GMT/BST)',
  },
  {
    id: 'America/New_York',
    labelId: 'New York (EST/EDT)',
    labelEn: 'New York (EST/EDT)',
    labelAr: 'نيويورك (EST/EDT)',
  },
  {
    id: 'Asia/Tokyo',
    labelId: 'Tokyo (JST · UTC+9)',
    labelEn: 'Tokyo (JST · UTC+9)',
    labelAr: 'طوكيو (JST · UTC+9)',
  },
] as const;

export const TOPIC_PREFERENCE_OPTIONS = [
  { key: 'tech', id: 'Teknologi & Inovasi', en: 'Technology & Innovation', ar: 'التكنولوجيا والابتكار' },
  { key: 'travel', id: 'Mobilitas & Rute', en: 'Mobility & Routes', ar: 'التنقل والطرق' },
  { key: 'culinary', id: 'Kuliner & Kafe', en: 'Food & Culinary', ar: 'الطعام والمقاهي' },
  { key: 'music', id: 'Musik & Kreatif', en: 'Music & Creative Arts', ar: 'الموسيقى والإبداع' },
  { key: 'community', id: 'Komunitas & Sosial', en: 'Community & Social', ar: 'المجتمع والتواصل' },
  { key: 'edu', id: 'Edukasi & Tutorial', en: 'Education & Tutorials', ar: 'التعليم والشروحات' },
  { key: 'auto', id: 'Otomotif & Kendaraan', en: 'Automotive & Rides', ar: 'السيارات والرحلات' },
  { key: 'sports', id: 'Olahraga & Kebugaran', en: 'Sports & Wellness', ar: 'الرياضة واللياقة' },
] as const;

export const LANGUAGE_LABELS: Record<AppLanguage, string> = {
  id: 'Bahasa Indonesia',
  en: 'English',
  ar: 'العربية',
};

export const LANGUAGE_SHORT_LABELS: Record<AppLanguage, string> = {
  id: 'ID',
  en: 'EN',
  ar: 'العربية',
};
