export const isValidContactNumber = (v: string) => /^\d{10}$/.test(v);
export const isValidPan = (v: string) => /^[A-Z]{5}[0-9]{4}[A-Z]$/.test(v);
export const isValidEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
export const isValidPincode = (v: string) => /^\d{6}$/.test(v);
export const isValidIsoDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v);
export const isPositiveNumber = (v: string) => /^\d+(\.\d+)?$/.test(v) && Number(v) > 0;
export const isNonEmpty = (v: string) => v.trim().length > 0;

export function formatDateIso(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
