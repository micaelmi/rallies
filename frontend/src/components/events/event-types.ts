export type EventTagItem = {
  id: string;
  slug: string;
  labelEn: string;
  labelPtBr: string;
  sortOrder: number;
};

export type EventRecordView = {
  id: string;
  clubId: string | null;
  title: string;
  description: string;
  imageUrl: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  address: string;
  mapsUrl: string | null;
  externalUrl: string | null;
  contactName: string | null;
  contactPhone: string | null;
  contactEmail: string | null;
  whatsappEnabled: boolean;
  whatsappDefaultMessage: string | null;
  startAt: string;
  endAt: string;
  registrationUrl: string | null;
  tags: EventTagItem[];
  createdById: string;
  status: "DRAFT" | "PUBLISHED" | "CANCELLED" | "ARCHIVED";
  publishedAt?: string | null;
  publishedStartAt?: string | null;
  publishedEndAt?: string | null;
  isBoosted: boolean;
  boostedUntil: string | null;
};

export type EventsMarketplaceData = {
  promoted: EventRecordView[];
  upcoming: EventRecordView[];
  ongoing: EventRecordView[];
  finished: EventRecordView[];
};

export const EVENT_PUBLISH_COST = 80;
export const EVENT_BOOST_COST = 150;
export const EVENT_DATE_SHIFT_WINDOW_DAYS = 7;
export const EVENT_BOOST_DURATION_DAYS = 7;
export const EVENT_DESCRIPTION_MAX_LENGTH = 2000;

export function getDefaultEventCountry(locale: string): string {
  return locale.toLowerCase().startsWith("pt") ? "Brasil" : "Brazil";
}

export function isEventActivelyBoosted(
  event: Pick<EventRecordView, "isBoosted"> & {
    status?: string;
    boostedUntil?: string | null;
  },
  nowMs: number = Date.now()
): boolean {
  if (!event.isBoosted) return false;
  if (event.status === "DRAFT" || event.status === "ARCHIVED" || event.status === "CANCELLED") {
    return false;
  }
  if (!event.boostedUntil) return true;
  const expiryMs = new Date(event.boostedUntil).getTime();
  return Number.isFinite(expiryMs) && expiryMs > nowMs;
}

export function isEventFinished(
  event: Pick<EventRecordView, "endAt">,
  nowMs: number = Date.now()
): boolean {
  const endMs = new Date(event.endAt).getTime();
  return Number.isFinite(endMs) && nowMs > endMs;
}

export function hasEventStarted(
  event: Pick<EventRecordView, "startAt">,
  nowMs: number = Date.now()
): boolean {
  const startMs = new Date(event.startAt).getTime();
  return Number.isFinite(startMs) && nowMs >= startMs;
}

export function toDatetimeLocalValue(iso: string | Date): string {
  const date = iso instanceof Date ? iso : new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function getDefaultEventDateInputs(): {
  startDate: string;
  endDate: string;
} {
  const start = new Date();
  start.setDate(start.getDate() + 7);
  start.setHours(9, 0, 0, 0);

  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  end.setHours(18, 0, 0, 0);

  return {
    startDate: toDatetimeLocalValue(start),
    endDate: toDatetimeLocalValue(end)
  };
}

export function getEventDateShiftBounds(anchorIso: string): {
  min: string;
  max: string;
} | null {
  const anchorMs = new Date(anchorIso).getTime();
  if (!Number.isFinite(anchorMs)) return null;
  const windowMs = EVENT_DATE_SHIFT_WINDOW_DAYS * 24 * 60 * 60 * 1000;
  return {
    min: toDatetimeLocalValue(new Date(anchorMs - windowMs)),
    max: toDatetimeLocalValue(new Date(anchorMs + windowMs))
  };
}

export function getEventTagLabel(tag: EventTagItem, locale: string): string {
  return locale.toLowerCase().startsWith("pt") ? tag.labelPtBr : tag.labelEn;
}

export function phoneHasValidDigits(phone?: string | null): boolean {
  return Boolean(phone && phone.replace(/\D/g, "").length >= 7);
}

export function buildWhatsAppUrl(
  phone?: string | null,
  defaultMessage?: string | null
): string | null {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 7) return null;

  const trimmedMessage = defaultMessage?.trim();
  return trimmedMessage
    ? `https://wa.me/${digits}?text=${encodeURIComponent(trimmedMessage)}`
    : `https://wa.me/${digits}`;
}
