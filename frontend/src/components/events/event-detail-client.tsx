"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Archive, ArrowLeft, Calendar, CheckCircle2, MapPin, Pencil, Save, Sparkles, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import type { EventRecordView } from "@/components/events/events-marketplace-client";
import { useOptionalAuthToken } from "@/components/shared/client-auth-token";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { getApiBaseUrl } from "@/lib/api/config";
import { cn } from "@/lib/utils";

type EventDetailClientProps = {
  initialEvent: EventRecordView;
};

type IdentitySummary = {
  userId?: string;
  role?: "USER" | "PLATFORM_ADMIN";
};

function toDatetimeLocalValue(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function EventDetailClient({ initialEvent }: EventDetailClientProps) {
  const t = useTranslations("events");
  const locale = useLocale();
  const router = useRouter();
  const getToken = useOptionalAuthToken();

  const [event, setEvent] = useState<EventRecordView>(initialEvent);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [currentUserRole, setCurrentUserRole] = useState<"USER" | "PLATFORM_ADMIN" | null>(null);

  const [showEditForm, setShowEditForm] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [updateSuccess, setUpdateSuccess] = useState(false);
  const [updateError, setUpdateError] = useState<string | null>(null);

  const [showArchiveConfirm, setShowArchiveConfirm] = useState(false);
  const [isArchiving, setIsArchiving] = useState(false);
  const [archiveError, setArchiveError] = useState<string | null>(null);

  const [title, setTitle] = useState(initialEvent.title);
  const [description, setDescription] = useState(initialEvent.description);
  const [city, setCity] = useState(initialEvent.city ?? "");
  const [stateRegion, setStateRegion] = useState(initialEvent.state ?? "");
  const [country, setCountry] = useState(initialEvent.country ?? "Brazil");
  const [address, setAddress] = useState(initialEvent.address);
  const [startDate, setStartDate] = useState(toDatetimeLocalValue(initialEvent.startAt));
  const [endDate, setEndDate] = useState(toDatetimeLocalValue(initialEvent.endAt));
  const [mapsUrl, setMapsUrl] = useState(initialEvent.mapsUrl ?? "");
  const [registrationUrl, setRegistrationUrl] = useState(initialEvent.registrationUrl ?? "");

  useEffect(() => {
    let active = true;

    async function loadIdentity() {
      try {
        const token = await getToken();
        const res = await fetch(`${getApiBaseUrl()}/identity/me`, {
          headers: {
            ...(token ? { Authorization: `Bearer ${token}` } : {})
          },
          cache: "no-store"
        });
        if (!res.ok || !active) {
          return;
        }
        const data = (await res.json()) as IdentitySummary;
        if (active && data.userId) {
          setCurrentUserId(data.userId);
          setCurrentUserRole(data.role ?? "USER");
        }
      } catch {
        // Anonymous visitor
      }
    }

    void loadIdentity();
    return () => {
      active = false;
    };
  }, [getToken]);

  const canEditOrArchive = Boolean(
    currentUserId &&
      (event.createdById === currentUserId || currentUserRole === "PLATFORM_ADMIN")
  );

  async function handleUpdateEvent(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setIsSaving(true);
    setUpdateError(null);
    setUpdateSuccess(false);

    try {
      const token = await getToken();
      const res = await fetch(`${getApiBaseUrl()}/events/${encodeURIComponent(event.id)}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim(),
          city: city.trim() ? city.trim() : null,
          state: stateRegion.trim() ? stateRegion.trim() : null,
          country: country.trim() ? country.trim() : null,
          address: address.trim(),
          mapsUrl: mapsUrl.trim() ? mapsUrl.trim() : null,
          registrationUrl: registrationUrl.trim() ? registrationUrl.trim() : null,
          startDate: new Date(startDate).toISOString(),
          endDate: new Date(endDate).toISOString()
        })
      });

      if (!res.ok) {
        setUpdateError(t("updateError"));
        return;
      }

      const updated = (await res.json()) as EventRecordView;
      setEvent(updated);
      setShowEditForm(false);
      setUpdateSuccess(true);
    } catch {
      setUpdateError(t("updateError"));
    } finally {
      setIsSaving(false);
    }
  }

  async function handleArchiveEvent() {
    setIsArchiving(true);
    setArchiveError(null);

    try {
      const token = await getToken();
      const res = await fetch(`${getApiBaseUrl()}/events/${encodeURIComponent(event.id)}`, {
        method: "DELETE",
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        }
      });

      if (!res.ok) {
        setArchiveError(t("archiveError"));
        return;
      }

      router.push("/events");
    } catch {
      setArchiveError(t("archiveError"));
    } finally {
      setIsArchiving(false);
    }
  }

  const locationParts = [event.city, event.state, event.country].filter(Boolean);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/events"
          className={cn(
            buttonVariants({ variant: "ghost", size: "sm" }),
            "gap-2"
          )}
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{t("backToEvents")}</span>
        </Link>

        {canEditOrArchive ? (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant={showEditForm ? "outline" : "default"}
              size="sm"
              onClick={() => {
                setShowEditForm((prev) => !prev);
                setUpdateError(null);
              }}
              data-testid="event-edit-toggle"
              className="gap-1.5"
            >
              {showEditForm ? <X className="h-4 w-4" /> : <Pencil className="h-4 w-4" />}
              <span>{showEditForm ? t("cancelAction") : t("editToggle")}</span>
            </Button>

            {event.status !== "ARCHIVED" ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowArchiveConfirm(true)}
                data-testid="event-archive-btn"
                className="gap-1.5 border-destructive/40 text-destructive hover:bg-destructive/10"
              >
                <Archive className="h-4 w-4" />
                <span>{t("archiveButton")}</span>
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>

      {updateSuccess ? (
        <p
          className="flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-2 text-sm text-emerald-700 dark:text-emerald-300"
          data-testid="event-update-success"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {t("updateSuccess")}
        </p>
      ) : null}

      {archiveError ? (
        <p className="rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-2 text-sm text-destructive">
          {archiveError}
        </p>
      ) : null}

      {showArchiveConfirm ? (
        <Card
          className="border-destructive/40 bg-destructive/5 p-5"
          data-testid="event-archive-confirm-box"
        >
          <h2 className="font-semibold text-foreground">{t("archiveConfirmTitle")}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{t("archiveConfirmDescription")}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={isArchiving}
              onClick={() => void handleArchiveEvent()}
              data-testid="event-archive-confirm-btn"
            >
              {isArchiving ? t("archiving") : t("archiveConfirmAction")}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isArchiving}
              onClick={() => setShowArchiveConfirm(false)}
            >
              {t("cancelAction")}
            </Button>
          </div>
        </Card>
      ) : null}

      {showEditForm ? (
        <Card className="p-6 sm:p-8">
          <h2 className="font-semibold text-foreground text-xl">{t("editTitle")}</h2>
          <form
            onSubmit={handleUpdateEvent}
            className="mt-4 space-y-4"
            data-testid="event-edit-form"
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="space-y-1.5 sm:col-span-2">
                <span className="text-sm font-medium">{t("titleLabel")}</span>
                <Input
                  required
                  minLength={3}
                  maxLength={160}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  data-testid="event-edit-title"
                />
              </label>

              <label className="space-y-1.5">
                <span className="text-sm font-medium">{t("cityLabel")}</span>
                <Input
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  data-testid="event-edit-city"
                />
              </label>

              <label className="space-y-1.5">
                <span className="text-sm font-medium">{t("stateLabel")}</span>
                <Input
                  value={stateRegion}
                  onChange={(e) => setStateRegion(e.target.value)}
                  data-testid="event-edit-state"
                />
              </label>

              <label className="space-y-1.5">
                <span className="text-sm font-medium">{t("countryLabel")}</span>
                <Input
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  data-testid="event-edit-country"
                />
              </label>

              <label className="space-y-1.5">
                <span className="text-sm font-medium">{t("addressLabel")}</span>
                <Input
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  data-testid="event-edit-address"
                />
              </label>

              <label className="space-y-1.5">
                <span className="text-sm font-medium">{t("startDateLabel")}</span>
                <Input
                  required
                  type="datetime-local"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  data-testid="event-edit-start"
                />
              </label>

              <label className="space-y-1.5">
                <span className="text-sm font-medium">{t("endDateLabel")}</span>
                <Input
                  required
                  type="datetime-local"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  data-testid="event-edit-end"
                />
              </label>

              <label className="space-y-1.5">
                <span className="text-sm font-medium">{t("mapsUrlLabel")}</span>
                <Input
                  type="url"
                  value={mapsUrl}
                  onChange={(e) => setMapsUrl(e.target.value)}
                  data-testid="event-edit-maps"
                />
              </label>

              <label className="space-y-1.5">
                <span className="text-sm font-medium">{t("registrationUrlLabel")}</span>
                <Input
                  type="url"
                  value={registrationUrl}
                  onChange={(e) => setRegistrationUrl(e.target.value)}
                  data-testid="event-edit-registration"
                />
              </label>
            </div>

            <label className="block space-y-1.5">
              <span className="text-sm font-medium">{t("descriptionLabel")}</span>
              <textarea
                required
                rows={4}
                maxLength={4000}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="flex w-full rounded-lg border border-input bg-background px-3.5 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                data-testid="event-edit-description"
              />
            </label>

            {updateError ? (
              <p className="text-sm text-destructive">{updateError}</p>
            ) : null}

            <div className="flex flex-wrap gap-2">
              <Button
                type="submit"
                disabled={isSaving}
                className="gap-2"
                data-testid="event-edit-save-btn"
              >
                <Save className="h-4 w-4" />
                {isSaving ? t("savingChanges") : t("saveChanges")}
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={isSaving}
                onClick={() => setShowEditForm(false)}
              >
                {t("cancelAction")}
              </Button>
            </div>
          </form>
        </Card>
      ) : null}

      <Card className="space-y-4 p-6 sm:p-8">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="secondary">{t(`statuses.${event.status}`)}</Badge>
          {event.isBoosted ? (
            <Badge variant="default" className="gap-1">
              <Sparkles className="h-3 w-3" />
              <span>{t("promotedBadge")}</span>
            </Badge>
          ) : null}
        </div>

        <h1 className="font-bold text-foreground text-3xl tracking-tight">
          {event.title}
        </h1>

        <div className="space-y-2 text-muted-foreground text-sm">
          <p className="flex items-center gap-2">
            <Calendar className="h-4 w-4 shrink-0 text-primary" />
            <span>
              {new Date(event.startAt).toLocaleString(locale)} —{" "}
              {new Date(event.endAt).toLocaleString(locale)}
            </span>
          </p>
          <p className="flex items-center gap-2">
            <MapPin className="h-4 w-4 shrink-0 text-primary" />
            <span>
              {event.address} ({locationParts.join(", ")})
            </span>
          </p>
        </div>

        <p className="pt-2 text-foreground/90 text-sm leading-relaxed whitespace-pre-wrap">
          {event.description}
        </p>
      </Card>
    </div>
  );
}
