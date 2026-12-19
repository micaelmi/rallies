/**
 * Centralized locale-aware date/time formatting helpers.
 * Always formats Portuguese (`pt-BR`) dates as `DD/MM/YYYY`.
 */

function toValidDate(value: string | Date | null | undefined): Date | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function isPtLocale(locale: string): boolean {
  return locale.toLowerCase().startsWith("pt");
}

export function formatLocaleDate(
  value: string | Date | null | undefined,
  locale: string
): string {
  const date = toValidDate(value);
  if (!date) return "—";

  if (isPtLocale(locale)) {
    return new Intl.DateTimeFormat("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric"
    }).format(date);
  }

  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric"
  }).format(date);
}

export function formatLocaleDateTime(
  value: string | Date | null | undefined,
  locale: string
): string {
  const date = toValidDate(value);
  if (!date) return "—";

  if (isPtLocale(locale)) {
    const datePart = new Intl.DateTimeFormat("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric"
    }).format(date);
    const timePart = new Intl.DateTimeFormat("pt-BR", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false
    }).format(date);
    return `${datePart} ${timePart}`;
  }

  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit"
  }).format(date);
}

/**
 * Formats match schedule values supporting both legacy time-only strings (`"14:30"`)
 * and full datetime strings (`"2026-12-20T14:30"` or ISO strings).
 */
export function formatMatchScheduleLabel(
  matchTime: string | null | undefined,
  locale: string
): string {
  if (!matchTime) return "";
  const trimmed = matchTime.trim();
  if (!trimmed) return "";

  if (/^\d{4}-\d{2}-\d{2}[T ]/.test(trimmed)) {
    const date = toValidDate(trimmed);
    if (date) {
      if (isPtLocale(locale)) {
        const day = String(date.getDate()).padStart(2, "0");
        const month = String(date.getMonth() + 1).padStart(2, "0");
        const hour = String(date.getHours()).padStart(2, "0");
        const minute = String(date.getMinutes()).padStart(2, "0");
        return `${day}/${month} ${hour}:${minute}`;
      }
      return new Intl.DateTimeFormat("en-US", {
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit"
      }).format(date);
    }
  }

  return trimmed;
}
