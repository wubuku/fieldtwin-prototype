import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

export function formatCad(amount: number): string {
  const absFormatted = Math.abs(amount).toLocaleString('en-CA', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return amount < 0 ? `-$${absFormatted} CAD` : `$${absFormatted} CAD`;
}

export function formatCadWhole(amount: number, withCode = true): string {
  const absFormatted = Math.round(Math.abs(amount)).toLocaleString('en-CA', {
    maximumFractionDigits: 0,
  });
  const prefix = amount < 0 ? '-$' : '$';
  return withCode ? `${prefix}${absFormatted} CAD` : `${prefix}${absFormatted}`;
}

export function formatCadCompact(amount: number): string {
  if (Math.abs(amount) >= 1_000_000) {
    return `$${(amount / 1_000_000).toFixed(2)}M CAD`;
  }
  if (Math.abs(amount) >= 1_000) {
    const k = amount / 1_000;
    const text = Number.isInteger(k) ? Math.abs(k).toLocaleString('en-CA') : Math.abs(k).toFixed(1);
    return `${amount < 0 ? '-' : ''}$${text}K CAD`;
  }
  return formatCad(amount);
}

export function redactMonetaryText(text: string, isZh: boolean): string {
  return text.replace(
    /[+-]?\$[\d,.]+(?:[KMB])?(?:\s*\/\s*(?:hr|h|小时))?(?:\s*CAD)?/gi,
    isZh ? '金额已屏蔽' : 'MASKED',
  );
}
