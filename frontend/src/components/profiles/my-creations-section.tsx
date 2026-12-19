"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  Archive,
  Calendar,
  CheckCircle2,
  ExternalLink,
  MapPin,
  Pencil,
  Save,
  Users,
  X
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { useOptionalAuthToken } from "@/components/shared/client-auth-token";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { getApiBaseUrl } from "@/lib/api/config";
import {
  buildInstagramUrlFromHandle,
  extractInstagramHandle,
  normalizeInstagramHandleInput
} from "@/lib/instagram";
import { cn } from "@/lib/utils";
import { dispatchWalletUpdated } from "@/components/wallet/wallet-balance-badge";
import { TrainingTimesEditor } from "@/components/clubs/training-times-editor";
import {
  CLUB_TIER_META,
  formatCepDisplay,
  isBrazilCountry,
  lookupViaCep,
  normalizeCepDigits,
  parseTrainingTimes,
  serializeTrainingTimes,
  type ClubTier,
  type TrainingTimeEntry
} from "@/components/clubs/club-types";

type OwnedClubItem = {
  id: string;
  name: string;
  slug: string;
  description: string;
  logoUrl: string | null;
  backgroundImageUrl: string | null;
  backgroundColorHex: string | null;
  email: string;
  phone: string | null;
  instagramUrl: string | null;
  otherContacts: string | null;
  pricesDescription: string | null;
  trainingTimes: string | null;
  country: string;
  cep: string | null;
  state: string | null;
  city: string | null;
  address: string;
  addressComplement: string | null;
  mapsUrl: string | null;
  tier: ClubTier;
  maxMembers: number | null;
  monthlyCoinCost: number;
  status: "ACTIVE" | "INACTIVE" | "ARCHIVED";
  memberCount: number;
};

type OwnedEventItem = {
  id: string;
  clubId: string | null;
  title: string;
  description: string;
  city: string | null;
  state: string | null;
  country: string | null;
  address: string;
  mapsUrl: string | null;
  registrationUrl: string | null;
  startAt: string;
  endAt: string;
  status: "DRAFT" | "PUBLISHED" | "CANCELLED" | "ARCHIVED";
  isBoosted: boolean;
};

type StatusFilter = "all" | "active" | "inactive";

function toDatetimeLocalValue(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function MyCreationsSection() {
  const t = useTranslations("profiles.me");
  const tClubs = useTranslations("clubs");
  const tEvents = useTranslations("events");
  const locale = useLocale();
  const getToken = useOptionalAuthToken();

  const [activeTab, setActiveTab] = useState<"clubs" | "events">("clubs");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [clubs, setClubs] = useState<OwnedClubItem[]>([]);
  const [events, setEvents] = useState<OwnedEventItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [editingClub, setEditingClub] = useState<OwnedClubItem | null>(null);
  const [editingEvent, setEditingEvent] = useState<OwnedEventItem | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [bannerMessage, setBannerMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Club editor fields
  const [clubName, setClubName] = useState("");
  const [clubEmail, setClubEmail] = useState("");
  const [clubPhone, setClubPhone] = useState("");
  const [clubInstagram, setClubInstagram] = useState("");
  const [clubOtherContacts, setClubOtherContacts] = useState("");
  const [clubPricesDescription, setClubPricesDescription] = useState("");
  const [clubTrainingTimes, setClubTrainingTimes] = useState<TrainingTimeEntry[]>([]);
  const [clubCountry, setClubCountry] = useState("");
  const [clubCep, setClubCep] = useState("");
  const [clubState, setClubState] = useState("");
  const [clubCity, setClubCity] = useState("");
  const [clubAddress, setClubAddress] = useState("");
  const [clubComplement, setClubComplement] = useState("");
  const [clubMapsUrl, setClubMapsUrl] = useState("");
  const [clubDescription, setClubDescription] = useState("");
  const [clubStatus, setClubStatus] = useState<"ACTIVE" | "INACTIVE" | "ARCHIVED">("ACTIVE");

  // Event editor fields
  const [eventTitle, setEventTitle] = useState("");
  const [eventCountry, setEventCountry] = useState("");
  const [eventState, setEventState] = useState("");
  const [eventCity, setEventCity] = useState("");
  const [eventAddress, setEventAddress] = useState("");
  const [eventDescription, setEventDescription] = useState("");
  const [eventStartDate, setEventStartDate] = useState("");
  const [eventEndDate, setEventEndDate] = useState("");
  const [eventStatus, setEventStatus] = useState<
    "DRAFT" | "PUBLISHED" | "CANCELLED" | "ARCHIVED"
  >("DRAFT");

  useEffect(() => {
    let active = true;

    async function loadOwnedCreations() {
      try {
        const token = await getToken();
        const headers: Record<string, string> = {};
        if (token) {
          headers.Authorization = `Bearer ${token}`;
        }

        const [clubsRes, eventsRes] = await Promise.all([
          fetch(`${getApiBaseUrl()}/clubs/mine`, { headers, cache: "no-store" }),
          fetch(`${getApiBaseUrl()}/events/mine`, { headers, cache: "no-store" })
        ]);

        if (!active) return;

        if (clubsRes.ok) {
          const clubsPayload = (await clubsRes.json()) as {
            items?: OwnedClubItem[];
          };
          setClubs(clubsPayload.items ?? []);
        }

        if (eventsRes.ok) {
          const eventsPayload = (await eventsRes.json()) as {
            items?: OwnedEventItem[];
          };
          setEvents(eventsPayload.items ?? []);
        }
      } catch {
        // Ignore network errors cleanly
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    }

    void loadOwnedCreations();
    return () => {
      active = false;
    };
  }, [getToken]);

  function openClubEditor(club: OwnedClubItem) {
    setEditingEvent(null);
    setEditingClub(club);
    setClubName(club.name);
    setClubEmail(club.email);
    setClubPhone(club.phone ?? "");
    setClubInstagram(extractInstagramHandle(club.instagramUrl));
    setClubOtherContacts(club.otherContacts ?? "");
    setClubPricesDescription(club.pricesDescription ?? "");
    setClubTrainingTimes(parseTrainingTimes(club.trainingTimes).entries);
    setClubCountry(club.country);
    setClubCep(club.cep ? formatCepDisplay(club.cep) : "");
    setClubState(club.state ?? "");
    setClubCity(club.city ?? "");
    setClubAddress(club.address);
    setClubComplement(club.addressComplement ?? "");
    setClubMapsUrl(club.mapsUrl ?? "");
    setClubDescription(club.description);
    setClubStatus(club.status);
    setBannerMessage(null);
  }

  function openEventEditor(item: OwnedEventItem) {
    setEditingClub(null);
    setEditingEvent(item);
    setEventTitle(item.title);
    setEventCountry(item.country ?? "");
    setEventState(item.state ?? "");
    setEventCity(item.city ?? "");
    setEventAddress(item.address);
    setEventDescription(item.description);
    setEventStartDate(toDatetimeLocalValue(item.startAt));
    setEventEndDate(toDatetimeLocalValue(item.endAt));
    setEventStatus(item.status);
    setBannerMessage(null);
  }

  async function handleClubCepChange(raw: string) {
    setClubCep(formatCepDisplay(raw));
    const digits = normalizeCepDigits(raw);
    if (digits.length === 8) {
      const found = await lookupViaCep(digits);
      if (found) {
        if (found.state) setClubState(found.state);
        if (found.city) setClubCity(found.city);
        if (found.street && !clubAddress.trim()) setClubAddress(found.street);
      }
    }
  }

  async function handleSaveClub(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editingClub) return;

    setIsSaving(true);
    setBannerMessage(null);
    try {
      const token = await getToken();
      const res = await fetch(
        `${getApiBaseUrl()}/clubs/${encodeURIComponent(editingClub.id)}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {})
          },
          body: JSON.stringify({
            name: clubName.trim(),
            email: clubEmail.trim(),
            phone: clubPhone.trim() ? clubPhone.trim() : null,
            instagramUrl: buildInstagramUrlFromHandle(clubInstagram),
            otherContacts: clubOtherContacts.trim()
              ? clubOtherContacts.trim()
              : null,
            pricesDescription: clubPricesDescription.trim()
              ? clubPricesDescription.trim()
              : null,
            trainingTimes: serializeTrainingTimes(clubTrainingTimes) || null,
            country: clubCountry.trim(),
            cep:
              isBrazilCountry(clubCountry) && normalizeCepDigits(clubCep)
                ? normalizeCepDigits(clubCep)
                : null,
            state: clubState.trim() ? clubState.trim() : null,
            city: clubCity.trim() ? clubCity.trim() : null,
            address: clubAddress.trim(),
            addressComplement: clubComplement.trim()
              ? clubComplement.trim()
              : null,
            mapsUrl: clubMapsUrl.trim() ? clubMapsUrl.trim() : null,
            description: clubDescription.trim(),
            status: clubStatus,
            idempotencyKey: crypto.randomUUID()
          })
        }
      );

      if (!res.ok) {
        setBannerMessage({ type: "error", text: t("updateFailedBanner") });
        return;
      }

      const updated = (await res.json()) as OwnedClubItem;
      setClubs((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item))
      );
      setEditingClub(null);
      setBannerMessage({ type: "success", text: t("updatedBanner") });

      const balanceRes = await fetch(`${getApiBaseUrl()}/wallet/balance`, {
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        cache: "no-store"
      }).catch(() => null);
      if (balanceRes?.ok) {
        const balanceData = (await balanceRes.json()) as { balance: number };
        dispatchWalletUpdated(balanceData.balance);
      }
    } catch {
      setBannerMessage({ type: "error", text: t("updateFailedBanner") });
    } finally {
      setIsSaving(false);
    }
  }

  async function handleSaveEvent(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editingEvent) return;

    setIsSaving(true);
    setBannerMessage(null);
    try {
      const token = await getToken();
      const payload: Record<string, unknown> = {
        title: eventTitle.trim(),
        description: eventDescription.trim(),
        country: eventCountry.trim() ? eventCountry.trim() : null,
        state: eventState.trim() ? eventState.trim() : null,
        city: eventCity.trim() ? eventCity.trim() : null,
        address: eventAddress.trim(),
        startDate: new Date(eventStartDate).toISOString(),
        endDate: new Date(eventEndDate).toISOString()
      };

      if (
        eventStatus !== editingEvent.status &&
        (eventStatus === "DRAFT" ||
          eventStatus === "CANCELLED" ||
          eventStatus === "ARCHIVED")
      ) {
        payload.status = eventStatus;
      }

      const res = await fetch(
        `${getApiBaseUrl()}/events/${encodeURIComponent(editingEvent.id)}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {})
          },
          body: JSON.stringify(payload)
        }
      );

      if (!res.ok) {
        setBannerMessage({ type: "error", text: t("updateFailedBanner") });
        return;
      }

      const updated = (await res.json()) as OwnedEventItem;
      setEvents((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item))
      );
      setEditingEvent(null);
      setBannerMessage({ type: "success", text: t("updatedBanner") });
    } catch {
      setBannerMessage({ type: "error", text: t("updateFailedBanner") });
    } finally {
      setIsSaving(false);
    }
  }

  async function handleArchiveEvent(eventId: string) {
    setBannerMessage(null);
    try {
      const token = await getToken();
      const res = await fetch(
        `${getApiBaseUrl()}/events/${encodeURIComponent(eventId)}`,
        {
          method: "DELETE",
          headers: {
            ...(token ? { Authorization: `Bearer ${token}` } : {})
          }
        }
      );
      if (!res.ok) {
        setBannerMessage({ type: "error", text: t("updateFailedBanner") });
        return;
      }
      const updated = (await res.json()) as OwnedEventItem;
      setEvents((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item))
      );
      if (editingEvent?.id === eventId) {
        setEditingEvent(null);
      }
      setBannerMessage({ type: "success", text: t("updatedBanner") });
    } catch {
      setBannerMessage({ type: "error", text: t("updateFailedBanner") });
    }
  }

  const filteredClubs = clubs.filter((club) => {
    if (statusFilter === "active") return club.status === "ACTIVE";
    if (statusFilter === "inactive") return club.status !== "ACTIVE";
    return true;
  });

  const filteredEvents = events.filter((event) => {
    if (statusFilter === "active") return event.status === "PUBLISHED";
    if (statusFilter === "inactive") return event.status !== "PUBLISHED";
    return true;
  });

  const dateFormatter = new Intl.DateTimeFormat(
    locale === "pt-BR" ? "pt-BR" : "en-US",
    { dateStyle: "medium" }
  );

  const getClubStatusLabel = (status: OwnedClubItem["status"]) => {
    if (status === "ACTIVE") return tClubs("statusActive");
    if (status === "ARCHIVED") return tClubs("archivedBadge");
    return tClubs("inactiveBadge");
  };

  const getEventStatusLabel = (status: OwnedEventItem["status"]) => {
    if (status === "PUBLISHED") return t("eventStatusPublished");
    if (status === "CANCELLED") return t("eventStatusCancelled");
    if (status === "ARCHIVED") return t("eventStatusArchived");
    return t("eventStatusDraft");
  };

  return (
    <Card data-testid="profile-my-creations-section">
      <CardHeader>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <CardTitle>{t("creationsTitle")}</CardTitle>
            <CardDescription>{t("creationsDescription")}</CardDescription>
          </div>
          <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto">
            <Link
              href="/clubs/create"
              className={cn(
                buttonVariants({ variant: "outline", size: "sm" }),
                "w-full justify-center sm:w-auto"
              )}
            >
              {t("createClubCta")}
            </Link>
            <Link
              href="/events/create"
              className={cn(
                buttonVariants({ variant: "outline", size: "sm" }),
                "w-full justify-center sm:w-auto"
              )}
            >
              {t("createEventCta")}
            </Link>
          </div>
        </div>

        {/* Tabs & Active/Inactive filter */}
        <div className="flex flex-col gap-2.5 pt-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto">
            <Button
              type="button"
              size="sm"
              variant={activeTab === "clubs" ? "default" : "outline"}
              onClick={() => {
                setActiveTab("clubs");
                setEditingEvent(null);
              }}
              className="w-full justify-center gap-1.5 sm:w-auto"
              data-testid="creations-tab-clubs"
            >
              <Users className="h-4 w-4 shrink-0" />
              <span className="truncate">
                {t("clubsTab")} ({clubs.length})
              </span>
            </Button>
            <Button
              type="button"
              size="sm"
              variant={activeTab === "events" ? "default" : "outline"}
              onClick={() => {
                setActiveTab("events");
                setEditingClub(null);
              }}
              className="w-full justify-center gap-1.5 sm:w-auto"
              data-testid="creations-tab-events"
            >
              <Calendar className="h-4 w-4 shrink-0" />
              <span className="truncate">
                {t("eventsTab")} ({events.length})
              </span>
            </Button>
          </div>

          <div className="grid w-full grid-cols-3 gap-1.5 sm:flex sm:w-auto">
            {(["all", "active", "inactive"] as StatusFilter[]).map((filter) => (
              <Button
                key={filter}
                type="button"
                size="sm"
                variant={statusFilter === filter ? "secondary" : "ghost"}
                onClick={() => setStatusFilter(filter)}
                className="w-full justify-center sm:w-auto"
                data-testid={`creations-filter-${filter}`}
              >
                {filter === "all"
                  ? t("filterAll")
                  : filter === "active"
                    ? t("filterActive")
                    : t("filterInactive")}
              </Button>
            ))}
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {bannerMessage ? (
          <div
            className={cn(
              "flex items-center gap-2 rounded-lg border px-3 py-2 text-sm",
              bannerMessage.type === "success"
                ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                : "border-destructive/40 bg-destructive/10 text-destructive"
            )}
          >
            {bannerMessage.type === "success" && (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            )}
            <span>{bannerMessage.text}</span>
          </div>
        ) : null}

        {isLoading ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="h-28 animate-pulse rounded-xl bg-muted/40" />
            <div className="h-28 animate-pulse rounded-xl bg-muted/40" />
          </div>
        ) : activeTab === "clubs" ? (
          <>
            {editingClub ? (
              <form
                onSubmit={handleSaveClub}
                className="space-y-4 overflow-hidden rounded-xl border border-primary/30 bg-muted p-4"
                data-testid="creations-club-edit-form"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="min-w-0 truncate font-semibold text-foreground text-sm">
                    {t("editItem")}: {editingClub.name}
                  </p>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setEditingClub(null)}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>

                {editingClub.status !== "ACTIVE" ? (
                  <div
                    className="space-y-2 rounded-lg border border-amber-500/50 bg-amber-500/10 p-3"
                    data-testid="creations-club-reactivate-callout"
                  >
                    <p className="text-xs font-medium text-amber-200">
                      {tClubs("reactivateCalloutHint")}
                    </p>
                    <label className="block min-w-0 space-y-1">
                      <span className="font-semibold text-xs text-foreground">
                        {t("clubStatusLabel")}
                      </span>
                      <select
                        value={clubStatus}
                        onChange={(e) =>
                          setClubStatus(
                            e.target.value as "ACTIVE" | "INACTIVE" | "ARCHIVED"
                          )
                        }
                        className="flex h-10 w-full rounded-lg border border-amber-500/50 bg-background px-3 py-2 text-sm"
                        data-testid="creations-club-status-select"
                      >
                        <option value="ACTIVE">{tClubs("statusActive")}</option>
                        <option value="INACTIVE">{tClubs("inactiveBadge")}</option>
                        {editingClub.status === "ARCHIVED" ? (
                          <option value="ARCHIVED">{tClubs("archivedBadge")}</option>
                        ) : null}
                      </select>
                    </label>
                  </div>
                ) : null}

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="min-w-0 space-y-1">
                    <span className="font-medium text-xs">{tClubs("nameLabel")}</span>
                    <Input
                      required
                      minLength={2}
                      value={clubName}
                      onChange={(e) => setClubName(e.target.value)}
                    />
                  </label>
                  <label className="min-w-0 space-y-1">
                    <span className="font-medium text-xs">{tClubs("emailLabel")}</span>
                    <Input
                      required
                      type="email"
                      value={clubEmail}
                      onChange={(e) => setClubEmail(e.target.value)}
                    />
                  </label>
                  <label className="min-w-0 space-y-1">
                    <span className="font-medium text-xs">{tClubs("phoneLabel")}</span>
                    <Input
                      value={clubPhone}
                      onChange={(e) => setClubPhone(e.target.value)}
                    />
                  </label>
                  <label className="min-w-0 space-y-1">
                    <span className="font-medium text-xs">{tClubs("instagramLabel")}</span>
                    <div className="relative">
                      <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-sm font-medium text-muted-foreground">
                        @
                      </span>
                      <Input
                        type="text"
                        autoCapitalize="none"
                        autoCorrect="off"
                        spellCheck={false}
                        value={clubInstagram}
                        onChange={(e) =>
                          setClubInstagram(
                            normalizeInstagramHandleInput(e.target.value)
                          )
                        }
                        placeholder={tClubs("instagramPlaceholder")}
                        className="pl-8"
                      />
                    </div>
                  </label>
                  <label className="min-w-0 space-y-1">
                    <span className="font-medium text-xs">{tClubs("otherContactsLabel")}</span>
                    <Input
                      value={clubOtherContacts}
                      onChange={(e) => setClubOtherContacts(e.target.value)}
                    />
                  </label>
                  {editingClub.status === "ACTIVE" ? (
                    <label className="min-w-0 space-y-1">
                      <span className="font-medium text-xs">{t("clubStatusLabel")}</span>
                      <select
                        value={clubStatus}
                        onChange={(e) =>
                          setClubStatus(
                            e.target.value as "ACTIVE" | "INACTIVE" | "ARCHIVED"
                          )
                        }
                        className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
                        data-testid="creations-club-status-select"
                      >
                        <option value="ACTIVE">{tClubs("statusActive")}</option>
                        <option value="INACTIVE">{tClubs("inactiveBadge")}</option>
                      </select>
                    </label>
                  ) : null}
                  <label className="min-w-0 space-y-1">
                    <span className="font-medium text-xs">{tClubs("countryLabel")}</span>
                    <Input
                      required
                      value={clubCountry}
                      onChange={(e) => setClubCountry(e.target.value)}
                    />
                  </label>
                  {isBrazilCountry(clubCountry) ? (
                    <label className="min-w-0 space-y-1">
                      <span className="font-medium text-xs">{tClubs("cepLabel")}</span>
                      <Input
                        value={clubCep}
                        onChange={(e) => void handleClubCepChange(e.target.value)}
                        maxLength={9}
                      />
                    </label>
                  ) : null}
                  <label className="min-w-0 space-y-1">
                    <span className="font-medium text-xs">{tClubs("stateLabel")}</span>
                    <Input
                      value={clubState}
                      onChange={(e) => setClubState(e.target.value)}
                    />
                  </label>
                  <label className="min-w-0 space-y-1">
                    <span className="font-medium text-xs">{tClubs("cityLabel")}</span>
                    <Input
                      value={clubCity}
                      onChange={(e) => setClubCity(e.target.value)}
                    />
                  </label>
                  <label className="min-w-0 space-y-1">
                    <span className="font-medium text-xs">{tClubs("addressLabel")}</span>
                    <Input
                      required
                      value={clubAddress}
                      onChange={(e) => setClubAddress(e.target.value)}
                    />
                  </label>
                  <label className="min-w-0 space-y-1">
                    <span className="font-medium text-xs">{tClubs("complementLabel")}</span>
                    <Input
                      value={clubComplement}
                      onChange={(e) => setClubComplement(e.target.value)}
                    />
                  </label>
                  <label className="min-w-0 space-y-1">
                    <span className="font-medium text-xs">{tClubs("mapsUrlLabel")}</span>
                    <Input
                      type="url"
                      value={clubMapsUrl}
                      onChange={(e) => setClubMapsUrl(e.target.value)}
                    />
                  </label>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-card px-3 py-2 text-xs text-muted-foreground">
                  <span>
                    {tClubs("currentPlanLabel")}:{" "}
                    <strong className="text-foreground">
                      {tClubs(`tierBadge${editingClub.tier ?? "FREE"}`)}
                    </strong>
                  </span>
                  <Link
                    href={`/clubs/${encodeURIComponent(editingClub.slug)}?tab=plan`}
                    className="font-semibold text-primary underline underline-offset-2"
                  >
                    {tClubs("managePlanCta")}
                  </Link>
                </div>

                <label className="block space-y-1">
                  <span className="font-medium text-xs">{tClubs("pricesDescriptionLabel")}</span>
                  <textarea
                    rows={2}
                    value={clubPricesDescription}
                    onChange={(e) => setClubPricesDescription(e.target.value)}
                    className="flex w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
                  />
                </label>

                <TrainingTimesEditor
                  entries={clubTrainingTimes}
                  onChange={setClubTrainingTimes}
                />

                <label className="block space-y-1">
                  <span className="font-medium text-xs">{tClubs("descriptionLabel")}</span>
                  <textarea
                    required
                    rows={3}
                    value={clubDescription}
                    onChange={(e) => setClubDescription(e.target.value)}
                    className="flex w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
                  />
                </label>

                <div className="flex gap-2">
                  <Button type="submit" size="sm" disabled={isSaving} className="gap-1.5">
                    <Save className="h-3.5 w-3.5" />
                    <span>{isSaving ? t("savingChanges") : t("saveChanges")}</span>
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setEditingClub(null)}
                  >
                    {t("closeEditor")}
                  </Button>
                </div>
              </form>
            ) : null}

            {filteredClubs.length === 0 ? (
              <p className="py-6 text-center text-muted-foreground text-sm">
                {t("noOwnedClubs")}
              </p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {filteredClubs.map((club) => (
                  <div
                    key={club.id}
                    data-testid={`owned-club-${club.id}`}
                    className="flex flex-col justify-between gap-3 rounded-xl border border-border bg-card p-4"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          {club.logoUrl ? (
                            <img
                              src={club.logoUrl}
                              alt={club.name}
                              className="h-9 w-9 shrink-0 rounded-lg object-cover border border-border"
                            />
                          ) : null}
                          <div>
                            <h4 className="font-semibold text-foreground text-base">
                              {club.name}
                            </h4>
                            <p className="text-[11px] text-muted-foreground">
                              {tClubs(`tierBadge${club.tier ?? "FREE"}`)} ·{" "}
                              {tClubs("membersCapacity", {
                                count: club.memberCount,
                                max:
                                  club.maxMembers ??
                                  CLUB_TIER_META[club.tier ?? "FREE"].maxMembers
                              })}
                            </p>
                          </div>
                        </div>
                        <Badge
                          variant={
                            club.status === "ACTIVE" ? "success" : "secondary"
                          }
                        >
                          {getClubStatusLabel(club.status)}
                        </Badge>
                      </div>
                      <p className="mt-1 flex items-center gap-1.5 text-muted-foreground text-xs">
                        <MapPin className="h-3.5 w-3.5 shrink-0" />
                        <span>
                          {[club.city, club.state, club.country]
                            .filter(Boolean)
                            .join(", ")}
                        </span>
                      </p>
                      <p className="mt-2 line-clamp-2 text-muted-foreground text-xs">
                        {club.description}
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-2 pt-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => openClubEditor(club)}
                        className="gap-1.5"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        <span>{t("editItem")}</span>
                      </Button>
                      <Link
                        href={`/clubs/${encodeURIComponent(club.slug)}`}
                        className={cn(
                          buttonVariants({ variant: "ghost", size: "sm" }),
                          "gap-1.5"
                        )}
                      >
                        <span>{t("viewItem")}</span>
                        <ExternalLink className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        ) : (
          <>
            {editingEvent ? (
              <form
                onSubmit={handleSaveEvent}
                className="space-y-4 rounded-xl border border-primary/30 bg-muted p-4"
                data-testid="creations-event-edit-form"
              >
                <div className="flex items-center justify-between">
                  <p className="font-semibold text-foreground text-sm">
                    {t("editItem")}: {editingEvent.title}
                  </p>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setEditingEvent(null)}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="space-y-1">
                    <span className="font-medium text-xs">{tEvents("titleLabel")}</span>
                    <Input
                      required
                      minLength={3}
                      value={eventTitle}
                      onChange={(e) => setEventTitle(e.target.value)}
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="font-medium text-xs">{t("eventStatusLabel")}</span>
                    <select
                      value={eventStatus}
                      onChange={(e) =>
                        setEventStatus(
                          e.target.value as
                            | "DRAFT"
                            | "PUBLISHED"
                            | "CANCELLED"
                            | "ARCHIVED"
                        )
                      }
                      className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
                    >
                      {editingEvent.status === "PUBLISHED" && (
                        <option value="PUBLISHED">PUBLISHED</option>
                      )}
                      <option value="DRAFT">DRAFT</option>
                      <option value="CANCELLED">CANCELLED</option>
                      <option value="ARCHIVED">ARCHIVED</option>
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className="font-medium text-xs">{tEvents("countryLabel")}</span>
                    <Input
                      value={eventCountry}
                      onChange={(e) => setEventCountry(e.target.value)}
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="font-medium text-xs">{tEvents("stateLabel")}</span>
                    <Input
                      value={eventState}
                      onChange={(e) => setEventState(e.target.value)}
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="font-medium text-xs">{tEvents("cityLabel")}</span>
                    <Input
                      value={eventCity}
                      onChange={(e) => setEventCity(e.target.value)}
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="font-medium text-xs">{tEvents("addressLabel")}</span>
                    <Input
                      required
                      value={eventAddress}
                      onChange={(e) => setEventAddress(e.target.value)}
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="font-medium text-xs">{tEvents("startDateLabel")}</span>
                    <Input
                      type="datetime-local"
                      required
                      value={eventStartDate}
                      onChange={(e) => setEventStartDate(e.target.value)}
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="font-medium text-xs">{tEvents("endDateLabel")}</span>
                    <Input
                      type="datetime-local"
                      required
                      value={eventEndDate}
                      onChange={(e) => setEventEndDate(e.target.value)}
                    />
                  </label>
                </div>

                <label className="block space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-xs">{tEvents("descriptionLabel")}</span>
                    <span className="text-muted-foreground text-xs">
                      {tEvents("descriptionCounter", { count: eventDescription.length })}
                    </span>
                  </div>
                  <textarea
                    required
                    rows={3}
                    maxLength={2000}
                    value={eventDescription}
                    onChange={(e) => setEventDescription(e.target.value)}
                    className="flex w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
                  />
                </label>

                <div className="flex gap-2">
                  <Button type="submit" size="sm" disabled={isSaving} className="gap-1.5">
                    <Save className="h-3.5 w-3.5" />
                    <span>{isSaving ? t("savingChanges") : t("saveChanges")}</span>
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setEditingEvent(null)}
                  >
                    {t("closeEditor")}
                  </Button>
                </div>
              </form>
            ) : null}

            {filteredEvents.length === 0 ? (
              <p className="py-6 text-center text-muted-foreground text-sm">
                {t("noOwnedEvents")}
              </p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {filteredEvents.map((event) => (
                  <div
                    key={event.id}
                    data-testid={`owned-event-${event.id}`}
                    className="flex flex-col justify-between gap-3 rounded-xl border border-border bg-card p-4"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h4 className="font-semibold text-foreground text-base">
                          {event.title}
                        </h4>
                        <Badge
                          variant={
                            event.status === "PUBLISHED"
                              ? "success"
                              : "secondary"
                          }
                        >
                          {getEventStatusLabel(event.status)}
                        </Badge>
                      </div>
                      <p className="mt-1 text-muted-foreground text-xs">
                        {dateFormatter.format(new Date(event.startAt))}
                      </p>
                      <p className="mt-1 flex items-center gap-1.5 text-muted-foreground text-xs">
                        <MapPin className="h-3.5 w-3.5 shrink-0" />
                        <span>
                          {[event.city, event.state, event.country]
                            .filter(Boolean)
                            .join(", ")}
                        </span>
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-2 pt-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => openEventEditor(event)}
                        className="gap-1.5"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        <span>{t("editItem")}</span>
                      </Button>
                      {event.status !== "ARCHIVED" && (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => handleArchiveEvent(event.id)}
                          className="gap-1.5 text-muted-foreground hover:text-destructive"
                        >
                          <Archive className="h-3.5 w-3.5" />
                          <span>{t("archiveItem")}</span>
                        </Button>
                      )}
                      <Link
                        href={`/events/${encodeURIComponent(event.id)}`}
                        className={cn(
                          buttonVariants({ variant: "ghost", size: "sm" }),
                          "gap-1.5"
                        )}
                      >
                        <span>
                          {event.status === "DRAFT"
                            ? t("publishDraft")
                            : t("viewItem")}
                        </span>
                        <ExternalLink className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
