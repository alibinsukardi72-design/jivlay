export function maskIdentityNumber(raw: string): string {
  const clean = raw.replace(/\s+/g, '');
  if (clean.length <= 4) return clean ? '••••' : 'Belum diisi';
  return `${clean.slice(0, 4)} •••• •••• ${clean.slice(-4)}`;
}
