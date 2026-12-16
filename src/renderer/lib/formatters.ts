import i18n from './i18n';
import { currencySymbolForLanguage } from './currencyLocale';
import { compareTables, type SortableTable } from '../../shared/tableSort';

const CURRENCY_FMT_IN = new Intl.NumberFormat('en-IN', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const DATE_FMT_IN = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

const TIME_FMT_IN = new Intl.DateTimeFormat('en-IN', {
  hour: '2-digit',
  minute: '2-digit',
  hour12: true,
});

const DATETIME_FMT_IN = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: true,
});

/**
 * Formats an amount in paise using the currency symbol for the active UI language.
 * Amounts are still INR; only the glyph changes (e.g. $ / € / ₹).
 */
export function formatCurrency(paise: number): string {
  const symbol = currencySymbolForLanguage(i18n.language ?? 'en');
  if (paise == null || isNaN(paise)) return `${symbol}0.00`;
  return `${symbol}${CURRENCY_FMT_IN.format(paise / 100)}`;
}

/**
 * Formats a date string to Indian locale date.
 * Example: "2026-03-20T10:30:00" -> "20 Mar 2026"
 */
export function formatDate(dateStr: string): string {
  const normalized = dateStr.includes('T') || dateStr.includes('Z') ? dateStr : dateStr.replace(' ', 'T') + 'Z';
  return DATE_FMT_IN.format(new Date(normalized));
}

/**
 * Formats a date string to time only.
 * Example: "2026-03-20T10:30:00" -> "10:30 AM"
 */
export function formatTime(dateStr: string): string {
  return TIME_FMT_IN.format(new Date(dateStr));
}

/**
 * Formats a date string to full date and time.
 * Example: "2026-03-20T10:30:00" -> "20 Mar 2026, 10:30 AM"
 */
export function formatDateTime(dateStr: string): string {
  // SQLite datetime('now') stores UTC without Z suffix — add it so JS parses as UTC
  const normalized = dateStr.includes('T') || dateStr.includes('Z') ? dateStr : dateStr.replace(' ', 'T') + 'Z';
  return DATETIME_FMT_IN.format(new Date(normalized));
}

/**
 * Natural comparator for tables (honoring pinned status, custom sortOrder, then natural names e.g. "T1", "T2", "T10").
 */
export function compareTableNames(a: SortableTable, b: SortableTable): number {
  return compareTables(a, b);
}

/**
 * Formats elapsed minutes into a compact, human-readable duration.
 * Automatically converts minutes to hours (and days for long-running orders).
 * Examples:
 *   0 -> "Now"
 *   25 -> "25m"
 *   60 -> "1h"
 *   75 -> "1h 15m"
 *   120 -> "2h"
 *   1440 -> "1d"
 *   2505 -> "1d 17h"
 */
export function formatElapsedDuration(minutes: number): string {
  if (minutes <= 0) return 'Now';
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  const remMins = minutes % 60;
  if (hours < 24) {
    return remMins > 0 ? `${hours}h ${remMins}m` : `${hours}h`;
  }
  const days = Math.floor(minutes / 1440);
  const remHours = Math.floor((minutes % 1440) / 60);
  return remHours > 0 ? `${days}d ${remHours}h` : `${days}d`;
}
