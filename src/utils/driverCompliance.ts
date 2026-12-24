import { DriverProfileState } from '../types/jivlay';

export const STAGE2_WINDOW_DAYS = 14;
export const KESP_WINDOW_DAYS = 90;

export function isPassengerCarServiceClass(
  serviceClass?: DriverProfileState['serviceClass']
): boolean {
  return (
    serviceClass === 'mobil_l' ||
    serviceClass === 'mobil_xl' ||
    serviceClass === 'van_besar'
  );
}

export interface DriverComplianceStatus {
  stage2Complete: boolean;
  stage2Locked: boolean;
  stage2DaysRemaining: number;
  stage2DeadlineLabel: string;
  kespRequired: boolean;
  kespComplete: boolean;
  kespDaysRemaining: number;
  kespDeadlineLabel: string;
  missingStage2Items: string[];
}

export interface DriverVerificationEvaluation {
  hasProfilePhoto: boolean;
  missingRequiredDocs: string[];
  skckPendingDeferred: boolean;
  skckDaysRemaining: number;
  skckDeadlineLabel: string;
  skckExpired: boolean;
  codeOfConductAccepted: boolean;
  ethicsExamPassed: boolean;
  ethicsExamScore?: number;
  statusLabel: 'Terverifikasi Otomatis' | 'Belum Terverifikasi';
  isVerified: boolean;
  canGoOnline: boolean;
}

function formatDeadlineDate(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function evaluateDriverVerification(
  profile: DriverProfileState,
  mainAvatarUrl?: string,
  nowMs: number = Date.now()
): DriverVerificationEvaluation {
  const effectiveAvatar = (mainAvatarUrl ?? profile.avatarUrl ?? '').trim();
  const hasProfilePhoto = Boolean(effectiveAvatar);

  const missingRequiredDocs: string[] = [];
  if (!hasProfilePhoto) missingRequiredDocs.push('Foto Profil Utama');
  if (!profile.ktpNumber?.trim()) missingRequiredDocs.push('NIK KTP');
  if (!profile.ktpPhotoUrl?.trim()) missingRequiredDocs.push('Foto E-KTP');
  if (!profile.simNumber?.trim()) missingRequiredDocs.push('Nomor SIM');
  if (!profile.simPhotoUrl?.trim()) missingRequiredDocs.push('Foto SIM');
  if (!profile.stnkPhotoUrl?.trim()) missingRequiredDocs.push('Foto STNK');
  if (!profile.selfieKtpPhotoUrl?.trim()) missingRequiredDocs.push('Foto Selfie Pegang KTP');

  const hasSkckPhoto = Boolean(profile.skckPhotoUrl?.trim());
  const skckPendingDeferred = !hasSkckPhoto && Boolean(profile.skckDeferred);
  const skckDeadlineIso = profile.skckDeadlineAt || profile.stage2DeadlineAt;
  const skckDeadlineMs = skckDeadlineIso ? Date.parse(skckDeadlineIso) : NaN;
  const hasSkckDeadline = Number.isFinite(skckDeadlineMs);
  const skckDaysRemaining = hasSkckPhoto
    ? 0
    : hasSkckDeadline
      ? Math.max(0, Math.ceil((skckDeadlineMs - nowMs) / 86_400_000))
      : STAGE2_WINDOW_DAYS;
  const skckExpired = skckPendingDeferred && hasSkckDeadline && nowMs > skckDeadlineMs;

  if (!hasSkckPhoto && !profile.skckDeferred) {
    missingRequiredDocs.push('Foto SKCK (atau pilih Menyusul 2 minggu)');
  }

  if (!profile.vehiclePhotoUrl?.trim() && !profile.vehicleSidePhotoUrl?.trim()) {
    missingRequiredDocs.push('Foto Kendaraan');
  }
  if (!profile.bankAccountNumber?.trim()) missingRequiredDocs.push('Nomor Rekening Pencairan');
  if (!profile.bankName?.trim()) missingRequiredDocs.push('Nama Bank');
  if (!profile.bankAccountHolder?.trim()) missingRequiredDocs.push('Nama Pemilik Rekening');
  if (!profile.emergencyContactPhone?.trim()) missingRequiredDocs.push('Nomor Darurat');
  if (!profile.vehicleModel?.trim()) missingRequiredDocs.push('Model / Jenis Kendaraan');
  if (!profile.plateNumber?.trim()) missingRequiredDocs.push('Nomor Polisi');

  const codeOfConductAccepted = Boolean(profile.codeOfConductAccepted);
  const ethicsExamPassed = Boolean(
    codeOfConductAccepted &&
      (profile.ethicsExamPassed ||
        (typeof profile.ethicsExamScore === 'number' && profile.ethicsExamScore >= 8))
  );

  const isVerified = hasProfilePhoto && missingRequiredDocs.length === 0;
  const canGoOnline = isVerified && !skckExpired && ethicsExamPassed;

  return {
    hasProfilePhoto,
    missingRequiredDocs,
    skckPendingDeferred,
    skckDaysRemaining,
    skckDeadlineLabel: formatDeadlineDate(skckDeadlineIso),
    skckExpired,
    codeOfConductAccepted,
    ethicsExamPassed,
    ethicsExamScore:
      typeof profile.ethicsExamScore === 'number' ? profile.ethicsExamScore : undefined,
    statusLabel: isVerified ? 'Terverifikasi Otomatis' : 'Belum Terverifikasi',
    isVerified,
    canGoOnline,
  };
}

export function getDriverComplianceStatus(
  profile: DriverProfileState,
  nowMs: number = Date.now()
): DriverComplianceStatus {
  const hasSkck = Boolean(profile.skckPhotoUrl?.trim());
  const stage2Complete = profile.stage2Status === 'complete' || hasSkck;
  const deadlineIso = profile.skckDeadlineAt || profile.stage2DeadlineAt;
  const deadlineMs = deadlineIso ? Date.parse(deadlineIso) : NaN;
  const hasDeadline = Number.isFinite(deadlineMs);

  const stage2DaysRemaining = stage2Complete
    ? 0
    : hasDeadline
      ? Math.max(0, Math.ceil((deadlineMs - nowMs) / 86_400_000))
      : STAGE2_WINDOW_DAYS;

  const stage2Locked =
    profile.verificationStatus === 'approved' &&
    !hasSkck &&
    Boolean(profile.skckDeferred) &&
    (profile.stage2Status === 'locked' || (hasDeadline && nowMs > deadlineMs));

  const kespRequired =
    typeof profile.kespRequired === 'boolean'
      ? profile.kespRequired
      : isPassengerCarServiceClass(profile.serviceClass);
  const kespComplete = profile.kespStatus === 'complete' || Boolean(profile.kespPhotoUrl);
  const kespDeadlineMs = profile.kespDeadlineAt ? Date.parse(profile.kespDeadlineAt) : NaN;
  const kespDaysRemaining = kespComplete
    ? 0
    : Number.isFinite(kespDeadlineMs)
      ? Math.max(0, Math.ceil((kespDeadlineMs - nowMs) / 86_400_000))
      : KESP_WINDOW_DAYS;

  const missingStage2Items: string[] = [];
  if (!hasSkck) missingStage2Items.push('Foto SKCK');

  return {
    stage2Complete,
    stage2Locked,
    stage2DaysRemaining,
    stage2DeadlineLabel: formatDeadlineDate(deadlineIso),
    kespRequired,
    kespComplete,
    kespDaysRemaining,
    kespDeadlineLabel: formatDeadlineDate(profile.kespDeadlineAt),
    missingStage2Items,
  };
}
