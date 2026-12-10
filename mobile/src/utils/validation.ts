import type { Translations } from '../constants/i18n';
import { ApiError } from '../services/api';

/**
 * Strips invisible ASCII control characters and caps length for safe input handling.
 */
export function sanitizeTextInput(raw: string, maxLength: number): string {
  return raw
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLength);
}

/**
 * Parses exercise weight (kg, 0 allowed for bodyweight, max 1000 kg) supporting '.' and ','.
 */
export function parseExerciseWeight(raw: string): number | null {
  const normalized = raw.trim().replace(',', '.');
  if (!normalized || !/^\d+(\.\d{1,2})?$/.test(normalized)) {
    return null;
  }
  const num = Number(normalized);
  return Number.isFinite(num) && num >= 0 && num <= 1000 ? num : null;
}

/**
 * Parses non-negative bounded integer (e.g. reps 0..500 or RIR 0..20).
 */
export function parseBoundedInt(raw: string, min: number, max: number): number | null {
  const trimmed = raw.trim();
  if (!trimmed || !/^\d+$/.test(trimmed)) {
    return null;
  }
  const num = Number.parseInt(trimmed, 10);
  return Number.isFinite(num) && num >= min && num <= max ? num : null;
}

/**
 * Auto-formats numeric input into DD-MM-YYYY (GG-AA-YYYY) as the user types.
 */
export function formatDateInput(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 2) {
    return digits;
  }
  if (digits.length <= 4) {
    return `${digits.slice(0, 2)}-${digits.slice(2)}`;
  }
  return `${digits.slice(0, 2)}-${digits.slice(2, 4)}-${digits.slice(4)}`;
}

function isValidCalendarPastDate(year: number, month: number, day: number): boolean {
  if (year < 1900 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const parsed = new Date(Date.UTC(year, month - 1, day));
  const matchesExact =
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day;

  if (!matchesExact) {
    return false;
  }

  const now = new Date();
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return parsed.getTime() <= todayUtc;
}

/**
 * Validates DD-MM-YYYY (GG-AA-YYYY) and converts it to ISO YYYY-MM-DD for the backend API.
 * Returns null if invalid.
 */
export function displayDateToIso(displayDate: string): string | null {
  const trimmed = displayDate.trim();
  if (!/^\d{2}-\d{2}-\d{4}$/.test(trimmed)) {
    return null;
  }
  const [dayStr, monthStr, yearStr] = trimmed.split('-');
  const day = Number(dayStr);
  const month = Number(monthStr);
  const year = Number(yearStr);

  if (!isValidCalendarPastDate(year, month, day)) {
    return null;
  }

  return `${yearStr}-${monthStr}-${dayStr}`;
}

/**
 * Parses a backend date or ISO timestamp into a local-timezone Date.
 * - Pure YYYY-MM-DD dates are interpreted as local calendar dates.
 * - Timestamps with time (e.g. from PostgreSQL/FastAPI) are parsed via Date
 *   (assuming UTC when no timezone offset is present) so local getFullYear/getMonth/getDate
 *   match the device's local timezone even after midnight.
 */
export function parseWorkoutLocalDate(rawDate: string): Date | null {
  const trimmed = rawDate.trim();
  if (!trimmed) {
    return null;
  }

  // Date-only YYYY-MM-DD -> construct directly in local timezone
  const dateOnlyMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (dateOnlyMatch) {
    const year = Number(dateOnlyMatch[1]);
    const month = Number(dateOnlyMatch[2]);
    const day = Number(dateOnlyMatch[3]);
    const localDate = new Date(year, month - 1, day);
    return Number.isNaN(localDate.getTime()) ? null : localDate;
  }

  // Full timestamp -> normalize space separator and ensure explicit timezone (default UTC)
  let iso = trimmed.includes('T') ? trimmed : trimmed.replace(' ', 'T');
  const hasTimezone = /(?:[zZ]|[+-]\d{2}:?\d{2})$/.test(iso);
  if (!hasTimezone) {
    iso = `${iso}Z`;
  }

  const parsed = new Date(iso);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed;
  }

  // Fallback for any non-standard date string supported by JS Date
  const fallback = new Date(trimmed);
  return Number.isNaN(fallback.getTime()) ? null : fallback;
}

/**
 * Converts backend ISO date or timestamp to local display format (DD-MM-YYYY / GG-AA-YYYY).
 */
export function isoDateToDisplay(isoDate: string): string {
  const local = parseWorkoutLocalDate(isoDate);
  if (!local) {
    return isoDate.trim();
  }
  const day = String(local.getDate()).padStart(2, '0');
  const month = String(local.getMonth() + 1).padStart(2, '0');
  const year = String(local.getFullYear());
  return `${day}-${month}-${year}`;
}

/**
 * Parses body weight supporting both '.' and ',' decimal separators.
 */
export function parseBodyWeight(raw: string): number | null {
  const normalized = raw.trim().replace(',', '.');
  if (!normalized || !/^\d+(\.\d{1,2})?$/.test(normalized)) {
    return null;
  }
  const num = Number(normalized);
  if (!Number.isFinite(num) || num <= 0 || num > 500) {
    return null;
  }
  return num;
}

/**
 * Calculates age from an ISO date string (YYYY-MM-DD).
 */
export function calculateAge(isoBirthday: string): number | null {
  const trimmed = isoBirthday.trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return null;
  }
  const [year, month, day] = trimmed.split('-').map(Number);
  if (!isValidCalendarPastDate(year, month, day)) {
    return null;
  }
  const today = new Date();
  let age = today.getFullYear() - year;
  const monthDiff = today.getMonth() + 1 - month;
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < day)) {
    age -= 1;
  }
  return age >= 0 ? age : null;
}

export function mapApiErrorToMessage(error: unknown, t: Translations): string {
  if (error instanceof ApiError) {
    if (error.isTimeout) {
      return t.validation.serverTimeout;
    }
    if (error.isNetworkError) {
      return t.validation.networkError;
    }
    if (error.status !== null && error.status >= 500) {
      return t.validation.unexpectedError;
    }
    if (error.message) {
      return error.message;
    }
  }
  return t.validation.unexpectedError;
}
