import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatPKR(amount: number | undefined | null): string {
  if (amount == null || Number.isNaN(amount)) return "PKR 0";
  if (amount >= 10_000_000) {
    const crore = amount / 10_000_000;
    return `PKR ${crore % 1 === 0 ? crore.toFixed(0) : crore.toFixed(2)} Crore`;
  }
  if (amount >= 100_000) {
    const lakh = amount / 100_000;
    return `PKR ${lakh % 1 === 0 ? lakh.toFixed(0) : lakh.toFixed(2)} Lakh`;
  }
  return `PKR ${amount.toLocaleString("en-PK")}`;
}

export function getWhatsAppUrl(phone: string, text?: string): string {
  const digits = phone.replace(/\D/g, "");
  const normalized = digits.startsWith("0")
    ? `92${digits.slice(1)}`
    : digits.startsWith("92")
      ? digits
      : `92${digits}`;
  const base = `https://wa.me/${normalized}`;
  return text ? `${base}?text=${encodeURIComponent(text)}` : base;
}

const PKT_OFFSET_MS = 5 * 60 * 60 * 1000;

export function getPakistanDayBounds(now: Date = new Date()): {
  startOfToday: Date;
  endOfToday: Date;
} {
  const pkt = new Date(now.getTime() + PKT_OFFSET_MS);
  const y = pkt.getUTCFullYear();
  const m = pkt.getUTCMonth();
  const d = pkt.getUTCDate();
  return {
    startOfToday: new Date(Date.UTC(y, m, d, 0, 0, 0, 0) - PKT_OFFSET_MS),
    endOfToday: new Date(Date.UTC(y, m, d, 23, 59, 59, 999) - PKT_OFFSET_MS),
  };
}

export const PUBLIC_PHONE_ERROR =
  "Enter a mobile number like 03001234567 or +44 7911 123456";

export function isValidPublicPhone(value: string): boolean {
  const cleaned = value.trim().replace(/[\s-]/g, "");
  if (/^03\d{9}$/.test(cleaned)) return true;
  if (/^\+92/.test(cleaned)) return /^\+923\d{9}$/.test(cleaned);
  return /^\+\d{10,15}$/.test(cleaned);
}
