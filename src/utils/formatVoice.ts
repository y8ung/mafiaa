import type { Language } from '../i18n';

/**
 * Formats voice minutes into crisp archival hours/minutes (e.g., "2h 15m", "42m", "0h").
 */
export function formatVoiceDuration(minutes: number | undefined | null, lang: Language): string {
  if (typeof minutes !== 'number' || !Number.isFinite(minutes) || minutes <= 0) {
    return lang === 'ar' ? '0 د' : '0m';
  }
  if (minutes < 1) {
    return lang === 'ar' ? '<1 د' : '<1m';
  }
  const rounded = Math.round(minutes);
  const hours = Math.floor(rounded / 60);
  const mins = rounded % 60;
  if (hours === 0) {
    return lang === 'ar' ? `${mins} د` : `${mins}m`;
  }
  if (mins === 0) {
    return lang === 'ar' ? `${hours} س` : `${hours}h`;
  }
  return lang === 'ar' ? `${hours} س ${mins} د` : `${hours}h ${mins}m`;
}

/**
 * Formats total server voice hours in compact decimal hours when >= 60m (e.g., "14.5h") or minutes.
 */
export function formatVoiceHoursSummary(minutes: number | undefined | null, lang: Language): string {
  if (typeof minutes !== 'number' || !Number.isFinite(minutes) || minutes <= 0) {
    return lang === 'ar' ? '0.0 س' : '0.0h';
  }
  if (minutes < 60) {
    const m = minutes < 1 ? '<1' : String(Math.round(minutes));
    return lang === 'ar' ? `${m} د` : `${m}m`;
  }
  const hours = Math.round((minutes / 60) * 10) / 10;
  const formatted = hours >= 100 ? Math.round(hours).toLocaleString() : hours.toFixed(1);
  return lang === 'ar' ? `${formatted} س` : `${formatted}h`;
}
