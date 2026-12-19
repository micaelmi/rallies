export type ClubTier = "FREE" | "STANDARD" | "SUPER";
export type ClubStatus = "ACTIVE" | "INACTIVE" | "ARCHIVED";

export type ClubSummaryView = {
  id: string;
  name: string;
  slug: string;
  description: string;
  logoUrl: string | null;
  backgroundImageUrl: string | null;
  backgroundColorHex: string | null;
  country: string;
  state: string | null;
  city: string | null;
  address: string;
  tier: ClubTier;
  pendingTier?: ClubTier | null;
  maxMembers: number | null;
  monthlyCoinCost: number;
  ownerId: string;
  status: ClubStatus;
  memberCount: number;
};

export type MyClubMembershipSummaryView = ClubSummaryView & {
  myRole: "OWNER" | "ADMIN" | "MEMBER";
  joinedAt: string | null;
};

export type MyClubMembershipsResponseView = {
  items: MyClubMembershipSummaryView[];
};

export type ClubMemberView = {
  id: string;
  clubId: string;
  userId: string;
  username: string | null;
  fullName: string;
  avatarUrl: string | null;
  role: "OWNER" | "ADMIN" | "MEMBER";
  status: "ACTIVE" | "INVITED" | "REQUESTED" | "REMOVED";
  joinedAt: string | null;
};

export type ClubDetailView = ClubSummaryView & {
  email: string;
  phone: string | null;
  instagramUrl: string | null;
  otherContacts: string | null;
  pricesDescription: string | null;
  trainingTimes: string | null;
  cep: string | null;
  addressComplement: string | null;
  mapsUrl: string | null;
  lastBilledAt: string | null;
  nextBillingAt: string | null;
  members: ClubMemberView[];
};

export type AnnouncementStatus = "PUBLISHED" | "ARCHIVED";
export type AnnouncementVisibility = "MEMBERS_ONLY" | "PUBLIC";
export type AnnouncementFilterStatus = "PUBLISHED" | "ARCHIVED";

export type ClubAnnouncementAuthorView = {
  id: string;
  fullName: string | null;
  username: string | null;
  avatarUrl: string | null;
};

export type ClubAnnouncementView = {
  id: string;
  clubId: string;
  createdById: string;
  title: string;
  content: string;
  imageUrl: string | null;
  visibility: AnnouncementVisibility;
  isPinned: boolean;
  status: AnnouncementStatus;
  createdAt: string;
  updatedAt: string;
  author: ClubAnnouncementAuthorView;
};

export type ListClubAnnouncementsResponseView = {
  items: ClubAnnouncementView[];
  page: number;
  limit: number;
  total: number;
  canManage: boolean;
  isActiveMember: boolean;
};

export type ClubAnnouncementFeedItemView = ClubAnnouncementView & {
  clubSlug: string;
  clubName: string;
  clubLogoUrl: string | null;
};

export type ListClubAnnouncementsFeedResponseView = {
  items: ClubAnnouncementFeedItemView[];
  page: number;
  limit: number;
  total: number;
};

export const CLUB_TIER_META: Record<
  ClubTier,
  { maxMembers: number; monthlyCoinCost: number }
> = {
  FREE: { maxMembers: 5, monthlyCoinCost: 0 },
  STANDARD: { maxMembers: 35, monthlyCoinCost: 250 },
  SUPER: { maxMembers: 150, monthlyCoinCost: 600 }
};

export const COVER_COLOR_PRESETS = [
  "#0f172a",
  "#1e293b",
  "#0b3b60",
  "#1d4ed8",
  "#0284c7",
  "#0d9488",
  "#047857",
  "#15803d",
  "#65a30d",
  "#ca8a04",
  "#d97706",
  "#ea580c",
  "#7c2d12",
  "#dc2626",
  "#be123c",
  "#db2777",
  "#6d28d9",
  "#4338ca"
] as const;

export function isBrazilCountry(country: string): boolean {
  const normalized = country.trim().toLowerCase();
  return normalized === "brazil" || normalized === "brasil" || normalized === "br";
}

export function normalizeCepDigits(value: string): string {
  return value.replace(/\D/g, "").slice(0, 8);
}

export function formatCepDisplay(value: string): string {
  const digits = normalizeCepDigits(value);
  if (digits.length <= 5) return digits;
  return `${digits.slice(0, 5)}-${digits.slice(5)}`;
}

export type ViaCepResult = {
  state: string;
  city: string;
  street: string;
};

export async function lookupViaCep(cepInput: string): Promise<ViaCepResult | null> {
  const digits = normalizeCepDigits(cepInput);
  if (digits.length !== 8) {
    return null;
  }

  try {
    const response = await fetch(`https://viacep.com.br/ws/${digits}/json/`);
    if (!response.ok) {
      return null;
    }

    const payload = (await response.json()) as {
      erro?: boolean | string;
      uf?: string;
      localidade?: string;
      logradouro?: string;
      bairro?: string;
    };

    if (payload.erro) {
      return null;
    }

    const streetParts = [payload.logradouro?.trim(), payload.bairro?.trim()].filter(Boolean);
    return {
      state: payload.uf?.trim() ?? "",
      city: payload.localidade?.trim() ?? "",
      street: streetParts.join(", ")
    };
  } catch {
    return null;
  }
}

export const TRAINING_DAYS = [
  "MON",
  "TUE",
  "WED",
  "THU",
  "FRI",
  "SAT",
  "SUN"
] as const;

export type TrainingDay = (typeof TRAINING_DAYS)[number];

export type TrainingTimeEntry = {
  day: TrainingDay;
  start: string;
  end: string;
  description: string;
};

export function createEmptyTrainingTime(): TrainingTimeEntry {
  return {
    day: "MON",
    start: "18:00",
    end: "21:00",
    description: ""
  };
}

export function serializeTrainingTimes(entries: TrainingTimeEntry[]): string {
  return entries
    .filter((entry) => entry.start.trim() && entry.end.trim())
    .map((entry) => {
      const desc = entry.description.trim();
      const base = `${entry.day} | ${entry.start.trim()} to ${entry.end.trim()}`;
      return desc ? `${base} | ${desc}` : base;
    })
    .join("\n");
}

const DAY_ALIASES: Record<string, TrainingDay> = {
  MON: "MON",
  MONDAY: "MON",
  SEG: "MON",
  TUE: "TUE",
  TUESDAY: "TUE",
  TER: "TUE",
  WED: "WED",
  WEDNESDAY: "WED",
  QUA: "WED",
  THU: "THU",
  THURSDAY: "THU",
  QUI: "THU",
  FRI: "FRI",
  FRIDAY: "FRI",
  SEX: "FRI",
  SAT: "SAT",
  SATURDAY: "SAT",
  SAB: "SAT",
  SUN: "SUN",
  SUNDAY: "SUN",
  DOM: "SUN"
};

export function parseTrainingTimes(raw: string | null | undefined): {
  entries: TrainingTimeEntry[];
  fallbackLines: string[];
} {
  if (!raw?.trim()) {
    return { entries: [], fallbackLines: [] };
  }

  const entries: TrainingTimeEntry[] = [];
  const fallbackLines: string[] = [];

  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    const parts = trimmed.split("|").map((part) => part.trim());
    const dayKey = DAY_ALIASES[parts[0]?.toUpperCase() ?? ""];
    const timeMatch = parts[1]?.match(
      /^(\d{1,2}:\d{2})\s*(?:to|-|–)\s*(\d{1,2}:\d{2})$/i
    );

    if (dayKey && timeMatch) {
      entries.push({
        day: dayKey,
        start: timeMatch[1].padStart(5, "0"),
        end: timeMatch[2].padStart(5, "0"),
        description: parts.slice(2).join(" | ")
      });
    } else {
      fallbackLines.push(trimmed);
    }
  }

  return { entries, fallbackLines };
}

