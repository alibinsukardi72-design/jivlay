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

export function getDriverComplianceStatus(
  profile: DriverProfileState,
  nowMs: number = Date.now()
): DriverComplianceStatus {
  const stage2Complete = profile.stage2Status === 'complete';
  const deadlineMs = profile.stage2DeadlineAt ? Date.parse(profile.stage2DeadlineAt) : NaN;
  const hasDeadline = Number.isFinite(deadlineMs);

  const stage2DaysRemaining = stage2Complete
    ? 0
    : hasDeadline
      ? Math.max(0, Math.ceil((deadlineMs - nowMs) / 86_400_000))
      : STAGE2_WINDOW_DAYS;

  const stage2Locked =
    profile.verificationStatus === 'approved' &&
    !stage2Complete &&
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
  if (!profile.skckPhotoUrl) missingStage2Items.push('Foto SKCK');
  if (!profile.kkPhotoUrl) missingStage2Items.push('Foto KK');
  if (
    !profile.emergencyContactName ||
    !profile.emergencyContactPhone ||
    !profile.emergencyContactKtpPhotoUrl
  ) {
    missingStage2Items.push('Kontak Darurat + KTP');
  }
  if (!profile.bankName || !profile.bankAccountNumber || !profile.bankAccountHolder) {
    missingStage2Items.push('Rekening Bank');
  }
  if (!profile.trainingScore || profile.trainingScore < 80) {
    missingStage2Items.push('Training Online (Nilai ≥ 80)');
  }

  return {
    stage2Complete,
    stage2Locked,
    stage2DaysRemaining,
    stage2DeadlineLabel: formatDeadlineDate(profile.stage2DeadlineAt),
    kespRequired,
    kespComplete,
    kespDaysRemaining,
    kespDeadlineLabel: formatDeadlineDate(profile.kespDeadlineAt),
    missingStage2Items,
  };
}
