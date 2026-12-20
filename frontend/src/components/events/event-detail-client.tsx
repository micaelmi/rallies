"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  Archive,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  ExternalLink,
  Lock,
  Mail,
  MapPin,
  MessageCircle,
  Pencil,
  Phone,
  Rocket,
  Save,
  Sparkles,
  Tag,
  Trash2,
  User,
  X
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { EventBannerUpload } from "@/components/events/event-banner-upload";
import {
  EventArchiveConfirmModal,
  EventDeleteDraftConfirmModal
} from "@/components/events/event-confirm-modals";
import {
  buildWhatsAppUrl,
  EVENT_BOOST_DURATION_DAYS,
  EVENT_DATE_SHIFT_WINDOW_DAYS,
  EVENT_DESCRIPTION_MAX_LENGTH,
  getDefaultEventCountry,
  getEventDateShiftBounds,
  getEventTagLabel,
  hasEventStarted,
  isEventActivelyBoosted,
  isEventFinished,
  phoneHasValidDigits,
  toDatetimeLocalValue,
  type EventRecordView,
  type EventTagItem
} from "@/components/events/event-types";
import { useOptionalAuthToken } from "@/components/shared/client-auth-token";
import { tactileButtonClasses } from "@/components/shared/tactile-button";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DateTimePickerInput } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { dispatchWalletUpdated } from "@/components/wallet/wallet-balance-badge";
import { getApiBaseUrl } from "@/lib/api/config";
import { formatLocaleDateTime } from "@/lib/date-format";
import { cn } from "@/lib/utils";

type EventDetailClientProps = {
  initialEvent: EventRecordView;
  availableTags?: EventTagItem[];
};

type IdentitySummary = {
  userId?: string;
  role?: "USER" | "PLATFORM_ADMIN";
};

type ApiErrorBody = {
  error?: {
    code?: string;
    message?: string;
    details?: {
      reason?: string;
    };
  };
};

export function EventDetailClient({
  initialEvent,
  availableTags = []
}: EventDetailClientProps) {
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

  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const [isBoosting, setIsBoosting] = useState(false);
  const [boostSuccess, setBoostSuccess] = useState(false);
  const [boostError, setBoostError] = useState<string | null>(null);

  const [imageUrl, setImageUrl] = useState(initialEvent.imageUrl ?? "");
  const [title, setTitle] = useState(initialEvent.title);
  const [description, setDescription] = useState(initialEvent.description);
  const [city, setCity] = useState(initialEvent.city ?? "");
  const [stateRegion, setStateRegion] = useState(initialEvent.state ?? "");
  const [country, setCountry] = useState(
    initialEvent.country ?? getDefaultEventCountry(locale)
  );
  const [address, setAddress] = useState(initialEvent.address);
  const [startDate, setStartDate] = useState(toDatetimeLocalValue(initialEvent.startAt));
  const [endDate, setEndDate] = useState(toDatetimeLocalValue(initialEvent.endAt));
  const [mapsUrl, setMapsUrl] = useState(initialEvent.mapsUrl ?? "");
  const [externalUrl, setExternalUrl] = useState(
    initialEvent.externalUrl ?? initialEvent.registrationUrl ?? ""
  );
  const [contactName, setContactName] = useState(initialEvent.contactName ?? "");
  const [contactPhone, setContactPhone] = useState(initialEvent.contactPhone ?? "");
  const [contactEmail, setContactEmail] = useState(initialEvent.contactEmail ?? "");
  const [whatsappEnabled, setWhatsappEnabled] = useState(
    Boolean(initialEvent.whatsappEnabled)
  );
  const [whatsappDefaultMessage, setWhatsappDefaultMessage] = useState(
    initialEvent.whatsappDefaultMessage ?? ""
  );
  const [selectedTagSlugs, setSelectedTagSlugs] = useState<string[]>(
    (initialEvent.tags ?? []).map((tag) => tag.slug)
  );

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
  const isAdmin = currentUserRole === "PLATFORM_ADMIN";
  const activelyBoosted = isEventActivelyBoosted(event);
  const finished = isEventFinished(event);
  const started = hasEventStarted(event);
  const editLockedForFinished = event.status === "PUBLISHED" && finished && !isAdmin;
  const titleLocked = event.status === "PUBLISHED" && started && !isAdmin;
  const enforceDateShiftWindow = event.status === "PUBLISHED" && !isAdmin;
  const startBounds = enforceDateShiftWindow
    ? getEventDateShiftBounds(event.publishedStartAt ?? event.startAt)
    : null;
  const endBounds = enforceDateShiftWindow
    ? getEventDateShiftBounds(event.publishedEndAt ?? event.endAt)
    : null;

  const formattedBoostExpiry =
    canEditOrArchive && activelyBoosted && event.boostedUntil
      ? formatLocaleDateTime(event.boostedUntil, locale)
      : null;

  const mapApiError = (payload: ApiErrorBody | null, fallback: string): string => {
    const code = payload?.error?.code;
    const reason = payload?.error?.details?.reason;
    if (code === "INSUFFICIENT_CREDITS" || code === "INSUFFICIENT_BALANCE") {
      return t("insufficientCoinsError");
    }
    if (code === "EVENT_ALREADY_BOOSTED") {
      return t("alreadyBoostedError");
    }
    if (code === "EVENT_EDIT_LOCKED") {
      if (reason === "EVENT_ENDED") return t("editLockedEnded");
      if (reason === "TITLE_LOCKED_AFTER_START") return t("editLockedTitleStarted");
      if (reason === "DATE_SHIFT_LIMIT_EXCEEDED") {
        return t("editLockedDateShift", { days: EVENT_DATE_SHIFT_WINDOW_DAYS });
      }
      return t("editLockedEnded");
    }
    return payload?.error?.message || fallback;
  };

  const toggleEditTag = (slug: string) => {
    setSelectedTagSlugs((prev) =>
      prev.includes(slug) ? prev.filter((item) => item !== slug) : [...prev, slug]
    );
  };

  const whatsappMissingPhone =
    whatsappEnabled && !phoneHasValidDigits(contactPhone);

  async function handleUpdateEvent(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (whatsappMissingPhone) {
      setUpdateError(t("whatsappPhoneRequired"));
      return;
    }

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
          ...(titleLocked ? {} : { title: title.trim() }),
          description: description.trim(),
          imageUrl: imageUrl.trim() ? imageUrl.trim() : null,
          city: city.trim() ? city.trim() : null,
          state: stateRegion.trim() ? stateRegion.trim() : null,
          country: country.trim() ? country.trim() : null,
          address: address.trim(),
          mapsUrl: mapsUrl.trim() ? mapsUrl.trim() : null,
          externalUrl: externalUrl.trim() ? externalUrl.trim() : null,
          contactName: contactName.trim() ? contactName.trim() : null,
          contactPhone: contactPhone.trim() ? contactPhone.trim() : null,
          contactEmail: contactEmail.trim() ? contactEmail.trim() : null,
          whatsappEnabled,
          whatsappDefaultMessage: whatsappDefaultMessage.trim()
            ? whatsappDefaultMessage.trim()
            : null,
          tagSlugs: selectedTagSlugs,
          startDate: new Date(startDate).toISOString(),
          endDate: new Date(endDate).toISOString()
        })
      });

      if (!res.ok) {
        const errPayload = (await res.json().catch(() => null)) as ApiErrorBody | null;
        setUpdateError(mapApiError(errPayload, t("updateError")));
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

  async function handleBoostEvent() {
    setIsBoosting(true);
    setBoostError(null);
    setBoostSuccess(false);

    try {
      const token = await getToken();
      const res = await fetch(
        `${getApiBaseUrl()}/events/${encodeURIComponent(event.id)}/boost`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {})
          },
          body: JSON.stringify({
            durationDays: EVENT_BOOST_DURATION_DAYS,
            idempotencyKey: crypto.randomUUID()
          })
        }
      );

      if (!res.ok) {
        const errPayload = (await res.json().catch(() => null)) as ApiErrorBody | null;
        setBoostError(mapApiError(errPayload, t("wizardError")));
        return;
      }

      const updated = (await res.json()) as EventRecordView;
      setEvent(updated);
      setBoostSuccess(true);

      const balanceRes = await fetch(`${getApiBaseUrl()}/wallet/balance`, {
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        cache: "no-store"
      }).catch(() => null);
      if (balanceRes?.ok) {
        const data = (await balanceRes.json()) as { balance: number };
        dispatchWalletUpdated(data.balance);
      }
    } catch {
      setBoostError(t("wizardError"));
    } finally {
      setIsBoosting(false);
    }
  }

  async function handleArchiveEvent() {
    setIsArchiving(true);
    setArchiveError(null);

    try {
      const token = await getToken();
      const res = await fetch(
        `${getApiBaseUrl()}/events/${encodeURIComponent(event.id)}/archive`,
        {
          method: "POST",
          headers: {
            ...(token ? { Authorization: `Bearer ${token}` } : {})
          }
        }
      );

      if (!res.ok) {
        const errPayload = (await res.json().catch(() => null)) as ApiErrorBody | null;
        setArchiveError(mapApiError(errPayload, t("archiveError")));
        return;
      }

      router.push("/events");
    } catch {
      setArchiveError(t("archiveError"));
    } finally {
      setIsArchiving(false);
    }
  }

  async function handleDeleteDraftEvent() {
    setIsDeleting(true);
    setDeleteError(null);

    try {
      const token = await getToken();
      const res = await fetch(
        `${getApiBaseUrl()}/events/${encodeURIComponent(event.id)}`,
        {
          method: "DELETE",
          headers: {
            ...(token ? { Authorization: `Bearer ${token}` } : {})
          }
        }
      );

      if (!res.ok) {
        const errPayload = (await res.json().catch(() => null)) as ApiErrorBody | null;
        setDeleteError(mapApiError(errPayload, t("deleteDraftError")));
        return;
      }

      router.push("/profiles/me");
    } catch {
      setDeleteError(t("deleteDraftError"));
    } finally {
      setIsDeleting(false);
    }
  }

  const locationParts = [event.city, event.state, event.country].filter(Boolean);
  const websiteLink = event.externalUrl ?? event.registrationUrl;
  const whatsappUrl = event.whatsappEnabled
    ? buildWhatsAppUrl(event.contactPhone, event.whatsappDefaultMessage)
    : null;
  const hasContactInfo = Boolean(
    event.contactName || event.contactPhone || event.contactEmail
  );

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
            {event.status === "DRAFT" ? (
              <Link
                href={`/events/${encodeURIComponent(event.id)}/manage`}
                className={tactileButtonClasses("blue", "sm", "gap-1.5")}
                data-testid="event-detail-manage-link"
              >
                <Rocket className="h-4 w-4" />
                <span>{t("managePublishButton")}</span>
              </Link>
            ) : null}

            {event.status === "PUBLISHED" && !activelyBoosted && !finished ? (
              <button
                type="button"
                disabled={isBoosting}
                onClick={() => void handleBoostEvent()}
                data-testid="event-detail-boost-btn"
                className={tactileButtonClasses(
                  "amber",
                  "sm",
                  "gap-1.5 disabled:opacity-50"
                )}
              >
                <Sparkles className="h-4 w-4" />
                <span>{isBoosting ? t("boosting") : t("boostButton")}</span>
              </button>
            ) : null}

            <Button
              type="button"
              variant={showEditForm ? "outline" : "default"}
              size="sm"
              disabled={editLockedForFinished}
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

            {event.status === "DRAFT" ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setDeleteError(null);
                  setShowDeleteConfirm(true);
                }}
                data-testid="event-delete-btn"
                className="gap-1.5 border-destructive/40 text-destructive hover:bg-destructive/10"
              >
                <Trash2 className="h-4 w-4" />
                <span>{t("deleteDraftButton")}</span>
              </Button>
            ) : event.status === "PUBLISHED" ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setArchiveError(null);
                  setShowArchiveConfirm(true);
                }}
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

      {boostSuccess ? (
        <p
          className="flex items-center gap-2 rounded-lg border border-amber-400/40 bg-amber-500/10 px-4 py-2 text-sm text-amber-200"
          data-testid="event-boost-success"
        >
          <Sparkles className="h-4 w-4 shrink-0" />
          {t("boostedSuccess")}
        </p>
      ) : null}

      {boostError ? (
        <p className="rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-2 text-sm text-destructive">
          {boostError}
        </p>
      ) : null}

      {editLockedForFinished && canEditOrArchive ? (
        <p className="flex items-center gap-2 rounded-lg border border-amber-400/35 bg-amber-500/10 px-4 py-2 text-xs text-amber-200">
          <Lock className="h-3.5 w-3.5 shrink-0" />
          <span>{t("editLockedEnded")}</span>
        </p>
      ) : null}

      {updateSuccess ? (
        <p
          className="flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-2 text-sm text-emerald-700 dark:text-emerald-300"
          data-testid="event-update-success"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {t("updateSuccess")}
        </p>
      ) : null}

      <EventArchiveConfirmModal
        open={showArchiveConfirm}
        eventTitle={event.title}
        isSubmitting={isArchiving}
        errorMessage={archiveError}
        onConfirm={() => void handleArchiveEvent()}
        onCancel={() => setShowArchiveConfirm(false)}
      />

      <EventDeleteDraftConfirmModal
        open={showDeleteConfirm}
        eventTitle={event.title}
        isSubmitting={isDeleting}
        errorMessage={deleteError}
        onConfirm={() => void handleDeleteDraftEvent()}
        onCancel={() => setShowDeleteConfirm(false)}
      />

      {showEditForm ? (
        <Card className="p-6 sm:p-8">
          <h2 className="font-semibold text-foreground text-xl">{t("editTitle")}</h2>
          <form
            onSubmit={handleUpdateEvent}
            className="mt-4 space-y-5"
            data-testid="event-edit-form"
          >
            <div className="space-y-1.5">
              <span className="text-sm font-medium">{t("bannerLabel")}</span>
              <EventBannerUpload
                value={imageUrl}
                onChange={setImageUrl}
                disabled={isSaving}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="space-y-1.5 sm:col-span-2">
                <span className="flex items-center gap-1.5 text-sm font-medium">
                  <span>{t("titleLabel")}</span>
                  {titleLocked ? <Lock className="h-3.5 w-3.5 text-amber-400" /> : null}
                </span>
                <Input
                  required
                  minLength={3}
                  maxLength={160}
                  disabled={titleLocked}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  data-testid="event-edit-title"
                />
                {titleLocked ? (
                  <p className="text-xs text-amber-300">
                    {t("editLockedTitleStarted")}
                  </p>
                ) : null}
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

              <div className="space-y-1.5">
                <span className="text-sm font-medium">{t("startDateLabel")}</span>
                <DateTimePickerInput
                  required
                  value={startDate}
                  min={startBounds?.min}
                  max={startBounds?.max}
                  onChange={setStartDate}
                  testId="event-edit-start"
                />
              </div>

              <div className="space-y-1.5">
                <span className="text-sm font-medium">{t("endDateLabel")}</span>
                <DateTimePickerInput
                  required
                  value={endDate}
                  min={endBounds?.min}
                  max={endBounds?.max}
                  onChange={setEndDate}
                  testId="event-edit-end"
                />
              </div>

              {enforceDateShiftWindow ? (
                <p className="text-xs text-muted-foreground sm:col-span-2">
                  {t("dateShiftPolicyHint", { days: EVENT_DATE_SHIFT_WINDOW_DAYS })}
                </p>
              ) : null}

              <label className="space-y-1.5">
                <span className="text-sm font-medium">{t("mapsUrlLabel")}</span>
                <Input
                  type="url"
                  value={mapsUrl}
                  onChange={(e) => setMapsUrl(e.target.value)}
                  placeholder={t("mapsUrlPlaceholder")}
                  data-testid="event-edit-maps"
                />
              </label>

              <label className="space-y-1.5">
                <span className="text-sm font-medium">{t("externalUrlLabel")}</span>
                <Input
                  type="url"
                  value={externalUrl}
                  onChange={(e) => setExternalUrl(e.target.value)}
                  placeholder={t("externalUrlPlaceholder")}
                  data-testid="event-edit-external"
                />
              </label>
            </div>

            {availableTags.length > 0 ? (
              <div className="space-y-2">
                <span className="text-sm font-medium">{t("tagsLabel")}</span>
                <div className="flex flex-wrap gap-2">
                  {availableTags.map((tag) => {
                    const selected = selectedTagSlugs.includes(tag.slug);
                    return (
                      <button
                        key={tag.id}
                        type="button"
                        onClick={() => toggleEditTag(tag.slug)}
                        aria-pressed={selected}
                        className={cn(
                          "inline-flex items-center rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                          selected
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border bg-background text-muted-foreground hover:border-primary/60"
                        )}
                      >
                        {getEventTagLabel(tag, locale)}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}

            <div className="space-y-4 rounded-xl border border-border bg-muted p-4">
              <h3 className="font-semibold text-foreground text-sm">
                {t("contactSectionTitle")}
              </h3>
              <div className="grid gap-4 sm:grid-cols-3">
                <label className="space-y-1.5">
                  <span className="text-sm font-medium">{t("contactNameLabel")}</span>
                  <Input
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                  />
                </label>
                <label className="space-y-1.5">
                  <span className="text-sm font-medium">{t("contactPhoneLabel")}</span>
                  <Input
                    type="tel"
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                  />
                </label>
                <label className="space-y-1.5">
                  <span className="text-sm font-medium">{t("contactEmailLabel")}</span>
                  <Input
                    type="email"
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                  />
                </label>
              </div>

              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={whatsappEnabled}
                  onChange={(e) => setWhatsappEnabled(e.target.checked)}
                  className="mt-1 h-4 w-4 accent-primary"
                />
                <span>
                  <span className="block font-medium text-sm">{t("whatsappToggleLabel")}</span>
                  <span className="block text-muted-foreground text-xs">
                    {t("whatsappToggleHint")}
                  </span>
                </span>
              </label>

              {whatsappMissingPhone ? (
                <p className="text-amber-600 dark:text-amber-400 text-xs">
                  {t("whatsappPhoneRequired")}
                </p>
              ) : null}

              {whatsappEnabled ? (
                <label className="block space-y-1.5">
                  <span className="text-sm font-medium">{t("whatsappMessageLabel")}</span>
                  <Input
                    maxLength={500}
                    value={whatsappDefaultMessage}
                    onChange={(e) => setWhatsappDefaultMessage(e.target.value)}
                  />
                </label>
              ) : null}
            </div>

            <label className="block space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium">{t("descriptionLabel")}</span>
                <span className="text-muted-foreground text-xs">
                  {t("descriptionCounter", { count: description.length })}
                </span>
              </div>
              <textarea
                required
                rows={4}
                maxLength={EVENT_DESCRIPTION_MAX_LENGTH}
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

      <Card className="overflow-hidden">
        {event.imageUrl ? (
          <div className="h-56 sm:h-72 w-full overflow-hidden bg-muted">
            <img
              src={event.imageUrl}
              alt={event.title}
              className="h-full w-full object-cover"
            />
          </div>
        ) : null}

        <div className="space-y-5 p-6 sm:p-8">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary">{t(`statuses.${event.status}`)}</Badge>
            {activelyBoosted ? (
              <Badge variant="default" className="gap-1">
                <Sparkles className="h-3 w-3" />
                <span>{t("promotedBadge")}</span>
              </Badge>
            ) : null}
            {formattedBoostExpiry ? (
              <span
                className="text-xs font-medium text-amber-300"
                data-testid="event-boost-expiry"
              >
                {t("boostExpiresAt", { date: formattedBoostExpiry })}
              </span>
            ) : null}
          </div>

          <h1 className="font-bold text-foreground text-3xl tracking-tight">
            {event.title}
          </h1>

          {(event.tags ?? []).length > 0 ? (
            <div className="flex flex-wrap items-center gap-2">
              <Tag className="h-4 w-4 text-brand-lime [.light_&]:text-brand-lime-ink shrink-0" />
              {event.tags.map((tag) => (
                <Badge key={tag.id} variant="outline">
                  {getEventTagLabel(tag, locale)}
                </Badge>
              ))}
            </div>
          ) : null}

          <div className="space-y-2 text-muted-foreground text-sm">
            <p className="flex items-center gap-2">
              <Calendar className="h-4 w-4 shrink-0 text-brand-lime [.light_&]:text-brand-lime-ink" />
              <span>
                {formatLocaleDateTime(event.startAt, locale)} —{" "}
                {formatLocaleDateTime(event.endAt, locale)}
              </span>
            </p>
            <p className="flex items-center gap-2">
              <MapPin className="h-4 w-4 shrink-0 text-brand-lime [.light_&]:text-brand-lime-ink" />
              <span>
                {event.address}
                {locationParts.length > 0 ? ` (${locationParts.join(", ")})` : ""}
              </span>
            </p>
          </div>

          {event.mapsUrl || websiteLink || whatsappUrl ? (
            <div className="flex flex-wrap items-center gap-3 pt-1">
              {websiteLink ? (
                <a
                  href={websiteLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={cn(buttonVariants({ variant: "default" }), "gap-2")}
                  data-testid="event-external-cta"
                >
                  <ExternalLink className="h-4 w-4" />
                  <span>{t("openExternalLink")}</span>
                </a>
              ) : null}

              {event.mapsUrl ? (
                <a
                  href={event.mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={cn(buttonVariants({ variant: "outline" }), "gap-2")}
                  data-testid="event-maps-cta"
                >
                  <MapPin className="h-4 w-4" />
                  <span>{t("openInMaps")}</span>
                </a>
              ) : null}

              {whatsappUrl ? (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="event-whatsapp-cta"
                  className={cn(
                    buttonVariants({ variant: "default" }),
                    "gap-2 bg-emerald-600 text-white hover:bg-emerald-700"
                  )}
                >
                  <MessageCircle className="h-4 w-4" />
                  <span>{t("messageOnWhatsApp")}</span>
                </a>
              ) : null}
            </div>
          ) : null}

          <p className="pt-2 text-foreground/90 text-sm leading-relaxed whitespace-pre-wrap">
            {event.description}
          </p>

          {hasContactInfo ? (
            <div className="rounded-xl border border-border bg-muted p-4 space-y-2">
              <h2 className="font-semibold text-foreground text-sm">
                {t("contactOrganizerTitle")}
              </h2>
              <div className="flex flex-wrap gap-4 text-muted-foreground text-sm">
                {event.contactName ? (
                  <p className="flex items-center gap-1.5">
                    <User className="h-4 w-4 text-brand-lime [.light_&]:text-brand-lime-ink shrink-0" />
                    <span>{event.contactName}</span>
                  </p>
                ) : null}
                {event.contactPhone ? (
                  <p className="flex items-center gap-1.5">
                    <Phone className="h-4 w-4 text-brand-lime [.light_&]:text-brand-lime-ink shrink-0" />
                    <span>{event.contactPhone}</span>
                  </p>
                ) : null}
                {event.contactEmail ? (
                  <p className="flex items-center gap-1.5">
                    <Mail className="h-4 w-4 text-brand-lime [.light_&]:text-brand-lime-ink shrink-0" />
                    <a
                      href={`mailto:${event.contactEmail}`}
                      className="hover:underline"
                    >
                      {event.contactEmail}
                    </a>
                  </p>
                ) : null}
              </div>
            </div>
          ) : null}
        </div>
      </Card>
    </div>
  );
}
