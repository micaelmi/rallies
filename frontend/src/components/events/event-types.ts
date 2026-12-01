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
  isBoosted: boolean;
  boostedUntil: string | null;
};

export type EventsMarketplaceData = {
  promoted: EventRecordView[];
  upcoming: EventRecordView[];
  ongoing: EventRecordView[];
  finished: EventRecordView[];
};

export const EVENT_PUBLISH_COST = 100;
export const EVENT_BOOST_COST = 200;
export const EVENT_DESCRIPTION_MAX_LENGTH = 2000;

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
