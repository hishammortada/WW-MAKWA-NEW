export function formatSDG(amount: number): string {
  return new Intl.NumberFormat('ar-SD', { maximumFractionDigits: 0 }).format(amount) + ' ج.س';
}

export function generateOrderReference(): string {
  const now = new Date();
  const y = now.getFullYear().toString().slice(-2);
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const rand = Math.random().toString(36).slice(2, 7).toUpperCase();
  return `MK-${y}${m}${d}-${rand}`;
}

export function generateDedupKey(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function formatDateAr(iso: string): string {
  try {
    return new Intl.DateTimeFormat('ar-SD', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function formatDateShort(iso: string): string {
  try {
    return new Intl.DateTimeFormat('ar-SD', { dateStyle: 'medium' }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function arabicToWesternDigits(input: string): string {
  const map: Record<string, string> = {
    '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4',
    '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9',
  };
  return input.replace(/[٠-٩]/g, (d) => map[d] ?? d);
}

export function normalizePhone(input: string): string {
  let p = arabicToWesternDigits(input).replace(/[\s\-()]/g, '');
  if (p.startsWith('00')) p = '+' + p.slice(2);
  if (p.startsWith('0') && p.length === 10) p = '+249' + p.slice(1);
  if (!p.startsWith('+')) p = '+249' + p;
  return p;
}
