"use client";

import React, { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  Archive,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Coins,
  ExternalLink,
  Info,
  Lock,
  MapPin,
  Pencil,
  Rocket,
  Save,
  Sparkles,
  Tag,
  Trash2,
  X
} from "lucide-react";
import { Link, useRouter } from "@/i18n/navigation";
import { EventBannerUpload } from "@/components/events/event-banner-upload";
import {
  EventArchiveConfirmModal,
  EventDeleteDraftConfirmModal
} from "@/components/events/event-confirm-modals";
import {
  EVENT_DESCRIPTION_MAX_LENGTH,
  EVENT_DATE_SHIFT_WINDOW_DAYS,
  EVENT_BOOST_DURATION_DAYS,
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

type EventManageClientProps = {
  initialEvent: EventRecordView;
  availableTags: EventTagItem[];
  justCreated?: boolean;
  isAdmin?: boolean;
};

type ApiErrorBody = {
  error?: {
    code?: string;
    message?: string;
    details?: {
      reason?: string;
      field?: string;
      maxShiftDays?: number;
    };
  };
};

export const EventManageClient: React.FC<EventManageClientProps> = ({
  initialEvent,
  availableTags,
  justCreated = false,
  isAdmin = false
}) => {
  const t = useTranslations("events");
  const locale = useLocale();
  const router = useRouter();
  const getToken = useOptionalAuthToken();

  const [event, setEvent] = useState<EventRecordView>(initialEvent);
  const [isEditing, setIsEditing] = useState(false);
  const [showDraftToast, setShowDraftToast] = useState(justCreated);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(
    justCreated ? t("draftSaved") : null
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [showArchiveModal, setShowArchiveModal] = useState(false);
  const [archiveError, setArchiveError] = useState<string | null>(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Edit form fields
  const [imageUrl, setImageUrl] = useState(initialEvent.imageUrl ?? "");
  const [title, setTitle] = useState(initialEvent.title);
  const [description, setDescription] = useState(initialEvent.description);
  const [city, setCity] = useState(initialEvent.city ?? "");
  const [stateRegion, setStateRegion] = useState(initialEvent.state ?? "");
  const [country, setCountry] = useState(
    initialEvent.country ?? getDefaultEventCountry(locale)
  );
  const [address, setAddress] = useState(initialEvent.address);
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
  const [startDate, setStartDate] = useState(
    toDatetimeLocalValue(initialEvent.startAt)
  );
  const [endDate, setEndDate] = useState(
    toDatetimeLocalValue(initialEvent.endAt)
  );

  useEffect(() => {
    if (!showDraftToast) return;
    const timer = window.setTimeout(() => setShowDraftToast(false), 12000);
    return () => window.clearTimeout(timer);
  }, [showDraftToast]);

  const hydrateFormFromEvent = (target: EventRecordView) => {
    setImageUrl(target.imageUrl ?? "");
    setTitle(target.title);
    setDescription(target.description);
    setCity(target.city ?? "");
    setStateRegion(target.state ?? "");
    setCountry(target.country ?? getDefaultEventCountry(locale));
    setAddress(target.address);
    setMapsUrl(target.mapsUrl ?? "");
    setExternalUrl(target.externalUrl ?? target.registrationUrl ?? "");
    setContactName(target.contactName ?? "");
    setContactPhone(target.contactPhone ?? "");
    setContactEmail(target.contactEmail ?? "");
    setWhatsappEnabled(Boolean(target.whatsappEnabled));
    setWhatsappDefaultMessage(target.whatsappDefaultMessage ?? "");
    setSelectedTagSlugs((target.tags ?? []).map((tag) => tag.slug));
    setStartDate(toDatetimeLocalValue(target.startAt));
    setEndDate(toDatetimeLocalValue(target.endAt));
  };

  const openEditMode = () => {
    hydrateFormFromEvent(event);
    setErrorMessage(null);
    setStatusMessage(null);
    setIsEditing(true);
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const syncWalletHeader = async (token: string | null) => {
    const res = await fetch(`${getApiBaseUrl()}/wallet/balance`, {
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      },
      cache: "no-store"
    }).catch(() => null);
    if (res?.ok) {
      const data = (await res.json()) as { balance: number };
      dispatchWalletUpdated(data.balance);
    }
  };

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

  const toggleTagSlug = (slug: string) => {
    setSelectedTagSlugs((prev) =>
      prev.includes(slug) ? prev.filter((item) => item !== slug) : [...prev, slug]
    );
  };

  const whatsappMissingPhone =
    whatsappEnabled && !phoneHasValidDigits(contactPhone);

  const activelyBoosted = isEventActivelyBoosted(event);
  const finished = isEventFinished(event);
  const started = hasEventStarted(event);
  const isPublished = event.status === "PUBLISHED";
  const isDraft = event.status === "DRAFT";
  const isArchived = event.status === "ARCHIVED";

  const editLockedForFinished = isPublished && finished && !isAdmin;
  const titleLocked = isPublished && started && !isAdmin;
  const enforceDateShiftWindow = isPublished && !isAdmin;
  const startBounds = enforceDateShiftWindow
    ? getEventDateShiftBounds(event.publishedStartAt ?? event.startAt)
    : null;
  const endBounds = enforceDateShiftWindow
    ? getEventDateShiftBounds(event.publishedEndAt ?? event.endAt)
    : null;

  const formattedBoostExpiry = event.boostedUntil
    ? formatLocaleDateTime(event.boostedUntil, locale)
    : null;

  const handleSaveChanges = async (e: React.FormEvent) => {
    e.preventDefault();
    if (whatsappMissingPhone) {
      setErrorMessage(t("whatsappPhoneRequired"));
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const token = await getToken();
      const body: Record<string, unknown> = {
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
        whatsappDefaultMessage:
          whatsappEnabled && whatsappDefaultMessage.trim()
            ? whatsappDefaultMessage.trim()
            : null,
        tagSlugs: selectedTagSlugs,
        startDate: new Date(startDate).toISOString(),
        endDate: new Date(endDate).toISOString()
      };

      if (!titleLocked) {
        body.title = title.trim();
      }

      const res = await fetch(
        `${getApiBaseUrl()}/events/${encodeURIComponent(event.id)}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {})
          },
          body: JSON.stringify(body)
        }
      );

      if (!res.ok) {
        const errPayload = (await res.json().catch(() => null)) as ApiErrorBody | null;
        setErrorMessage(mapApiError(errPayload, t("updateError")));
        return;
      }

      const updated = (await res.json()) as EventRecordView;
      setEvent(updated);
      hydrateFormFromEvent(updated);
      setIsEditing(false);
      setStatusMessage(t("updateSuccess"));
      if (typeof window !== "undefined") {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    } catch {
      setErrorMessage(t("updateError"));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePublish = async () => {
    setIsSubmitting(true);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const token = await getToken();
      const res = await fetch(
        `${getApiBaseUrl()}/events/${encodeURIComponent(event.id)}/publish`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {})
          },
          body: JSON.stringify({ idempotencyKey: crypto.randomUUID() })
        }
      );

      if (!res.ok) {
        const errPayload = (await res.json().catch(() => null)) as ApiErrorBody | null;
        setErrorMessage(mapApiError(errPayload, t("wizardError")));
        return;
      }

      const updated = (await res.json()) as EventRecordView;
      setEvent(updated);
      setStatusMessage(isArchived ? t("republishedSuccess") : t("publishedSuccess"));
      setShowDraftToast(false);
      await syncWalletHeader(token);
    } catch {
      setErrorMessage(t("wizardError"));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleBoost = async () => {
    setIsSubmitting(true);
    setErrorMessage(null);
    setStatusMessage(null);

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
        setErrorMessage(mapApiError(errPayload, t("wizardError")));
        return;
      }

      const updated = (await res.json()) as EventRecordView;
      setEvent(updated);
      setStatusMessage(t("boostedSuccess"));
      await syncWalletHeader(token);
    } catch {
      setErrorMessage(t("wizardError"));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmArchive = async () => {
    setIsSubmitting(true);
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

      const updated = (await res.json()) as EventRecordView;
      setEvent(updated);
      setShowArchiveModal(false);
      setIsEditing(false);
      setStatusMessage(t("archivedSuccess"));
    } catch {
      setArchiveError(t("archiveError"));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmDeleteDraft = async () => {
    setIsSubmitting(true);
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
      setIsSubmitting(false);
    }
  };

  const statusToneClasses = activelyBoosted
    ? "border-amber-400/50 bg-gradient-to-r from-amber-500/20 via-amber-500/10 to-[#0F1E36]"
    : isPublished
      ? "border-emerald-400/45 bg-gradient-to-r from-emerald-500/20 via-emerald-500/10 to-[#0F1E36]"
      : isArchived
        ? "border-rose-400/40 bg-gradient-to-r from-rose-500/15 via-slate-800/40 to-[#0F1E36]"
        : "border-blue-400/45 bg-gradient-to-r from-blue-500/20 via-blue-500/10 to-[#0F1E36]";

  const statusIconTone = activelyBoosted
    ? "border-amber-400/40 bg-amber-500/20 text-amber-300"
    : isPublished
      ? "border-emerald-400/40 bg-emerald-500/20 text-emerald-300"
      : isArchived
        ? "border-rose-400/40 bg-rose-500/20 text-rose-300"
        : "border-blue-400/40 bg-blue-500/20 text-blue-300";

  const statusHeading = activelyBoosted
    ? t("manageStatusBoosted")
    : isPublished
      ? t("statuses.PUBLISHED")
      : isArchived
        ? t("statuses.ARCHIVED")
        : t("statuses.DRAFT");

  const statusHint = activelyBoosted
    ? formattedBoostExpiry
      ? t("boostExpiresAt", { date: formattedBoostExpiry })
      : t("manageStatusBoostedHint")
    : isPublished
      ? t("manageStatusPublishedHint")
      : isArchived
        ? t("manageStatusArchivedHint")
        : t("manageStatusDraftHint");

  return (
    <div className="space-y-6">
      {/* Floating toast when redirected right after draft creation */}
      {showDraftToast ? (
        <div
          role="status"
          aria-live="polite"
          data-testid="event-draft-saved-toast"
          className="fixed bottom-20 left-4 right-4 z-50 mx-auto max-w-md overflow-hidden rounded-xl border border-emerald-400/40 bg-[#0F1E36] shadow-2xl md:bottom-6 md:left-auto md:right-6"
        >
          <div className="h-1 w-full bg-gradient-to-r from-emerald-400 to-blue-500" />
          <div className="flex items-start gap-3 p-4">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
            <div className="min-w-0 flex-1 space-y-1 text-sm">
              <p className="font-semibold text-white">{t("draftSaved")}</p>
              <p className="text-xs leading-relaxed text-slate-300">
                {t("manageInProfileNotice")}
              </p>
              <Link
                href="/profiles/me"
                className="inline-block text-xs font-semibold text-amber-300 underline underline-offset-2 hover:text-amber-200"
              >
                {t("goToMyProfile")}
              </Link>
            </div>
            <button
              type="button"
              onClick={() => setShowDraftToast(false)}
              aria-label={t("cancelAction")}
              className="rounded-md p-1 text-slate-400 hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/profiles/me"
          className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "gap-2")}
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{t("backToMyProfile")}</span>
        </Link>

        {isPublished ? (
          <Link
            href={`/events/${encodeURIComponent(event.id)}`}
            className={cn(buttonVariants({ variant: "outline", size: "sm" }), "gap-1.5")}
          >
            <span>{t("viewPublicEvent")}</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </Link>
        ) : null}
      </div>

      {/* Persistent inline tip reminding where drafts & events live */}
      {isDraft ? (
        <div
          className="flex items-start gap-3 rounded-xl border border-blue-400/35 bg-blue-500/10 px-4 py-3 text-sm text-blue-100"
          data-testid="event-manage-profile-callout"
        >
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-brand-lime [.light_&]:text-brand-lime-ink" />
          <p className="leading-relaxed">
            {t("manageInProfileNotice")}{" "}
            <Link
              href="/profiles/me"
              className="font-semibold text-blue-200 underline underline-offset-2 hover:text-white"
            >
              {t("goToMyProfile")}
            </Link>
          </p>
        </div>
      ) : null}

      {/* Highlighted Event Status Component */}
      <div
        data-testid="event-manage-status-banner"
        className={cn(
          "relative overflow-hidden rounded-2xl border p-5 shadow-lg sm:p-6",
          statusToneClasses
        )}
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3.5">
            <div
              className={cn(
                "flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border",
                statusIconTone
              )}
            >
              {activelyBoosted ? (
                <Sparkles className="h-6 w-6" />
              ) : isPublished ? (
                <Rocket className="h-6 w-6" />
              ) : isArchived ? (
                <Archive className="h-6 w-6" />
              ) : (
                <Pencil className="h-6 w-6" />
              )}
            </div>
            <div>
              <p className="text-[11px] font-bold tracking-[0.18em] text-slate-300 uppercase">
                {t("manageStatusLabel")}
              </p>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <span
                  className="font-heading text-2xl font-bold text-white"
                  data-testid="event-manage-status-badge"
                >
                  {statusHeading}
                </span>
                {activelyBoosted ? (
                  <Badge className="gap-1 border-amber-300/60 bg-amber-400 text-slate-950 font-bold">
                    <Sparkles className="h-3 w-3" />
                    <span>{t("promotedBadge")}</span>
                  </Badge>
                ) : null}
              </div>
              <p className="mt-1 text-sm text-slate-200/90">{statusHint}</p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 sm:flex-col sm:items-end">
            <Badge variant="secondary" className="gap-1.5 border border-white/10">
              <Coins className="h-3.5 w-3.5 text-amber-400" />
              <span>{t("publishCost")}</span>
            </Badge>
            <Badge variant="secondary" className="gap-1.5 border border-white/10">
              <Sparkles className="h-3.5 w-3.5 text-amber-400" />
              <span>{t("boostCost")}</span>
            </Badge>
          </div>
        </div>

        {editLockedForFinished ? (
          <div className="mt-4 flex items-center gap-2 rounded-lg border border-amber-400/35 bg-amber-500/15 px-3 py-2 text-xs font-medium text-amber-200">
            <Lock className="h-4 w-4 shrink-0" />
            <span>{t("editLockedEnded")}</span>
          </div>
        ) : null}
      </div>

      {statusMessage ? (
        <div
          className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200"
          data-testid="event-manage-status-message"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{statusMessage}</span>
        </div>
      ) : null}

      {errorMessage ? (
        <p
          className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive"
          data-testid="event-manage-error"
        >
          {errorMessage}
        </p>
      ) : null}

      {isEditing ? (
        <Card className="p-6 sm:p-8">
          <div className="mb-5 flex items-center justify-between gap-2">
            <div>
              <h2 className="font-heading text-2xl font-bold text-foreground">
                {t("editTitle")}
              </h2>
              {enforceDateShiftWindow ? (
                <p className="mt-1 text-xs text-muted-foreground">
                  {t("dateShiftPolicyHint", { days: EVENT_DATE_SHIFT_WINDOW_DAYS })}
                </p>
              ) : null}
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={isSubmitting}
              onClick={() => {
                setIsEditing(false);
                setErrorMessage(null);
              }}
              className="gap-1.5"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>{t("cancelAction")}</span>
            </Button>
          </div>

          <form
            onSubmit={handleSaveChanges}
            className="space-y-6"
            data-testid="event-manage-edit-form"
          >
            <div className="space-y-2">
              <div>
                <label className="font-medium text-sm">{t("bannerLabel")}</label>
                <p className="text-muted-foreground text-xs">{t("bannerHint")}</p>
              </div>
              <EventBannerUpload
                value={imageUrl}
                onChange={setImageUrl}
                disabled={isSubmitting}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="space-y-1.5">
                <label className="flex items-center gap-1.5 font-medium text-sm">
                  <span>{t("titleLabel")}</span>
                  {titleLocked ? (
                    <Lock className="h-3.5 w-3.5 text-amber-400" />
                  ) : null}
                </label>
                <Input
                  required
                  minLength={3}
                  maxLength={160}
                  disabled={titleLocked}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={t("titlePlaceholder")}
                  data-testid="event-manage-edit-title"
                />
                {titleLocked ? (
                  <p className="text-xs text-amber-300">
                    {t("editLockedTitleStarted")}
                  </p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <label className="font-medium text-sm">{t("countryLabel")}</label>
                <Input
                  required
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  placeholder={t("countryPlaceholder")}
                />
              </div>

              <div className="space-y-1.5">
                <label className="font-medium text-sm">{t("cityLabel")}</label>
                <Input
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder={t("cityPlaceholder")}
                />
              </div>

              <div className="space-y-1.5">
                <label className="font-medium text-sm">{t("stateLabel")}</label>
                <Input
                  value={stateRegion}
                  onChange={(e) => setStateRegion(e.target.value)}
                  placeholder={t("statePlaceholder")}
                />
              </div>

              <div className="space-y-1.5">
                <label className="font-medium text-sm">{t("startDateLabel")}</label>
                <DateTimePickerInput
                  required
                  value={startDate}
                  min={startBounds?.min}
                  max={startBounds?.max}
                  onChange={setStartDate}
                  testId="event-manage-edit-start"
                />
              </div>

              <div className="space-y-1.5">
                <label className="font-medium text-sm">{t("endDateLabel")}</label>
                <DateTimePickerInput
                  required
                  value={endDate}
                  min={endBounds?.min}
                  max={endBounds?.max}
                  onChange={setEndDate}
                  testId="event-manage-edit-end"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="font-medium text-sm">{t("addressLabel")}</label>
              <Input
                required
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder={t("addressPlaceholder")}
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label className="font-medium text-sm">{t("descriptionLabel")}</label>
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
                placeholder={t("descriptionPlaceholder")}
                className="flex w-full rounded-lg border border-input bg-background px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>

            {availableTags.length > 0 ? (
              <div className="space-y-2">
                <div className="flex items-center gap-1.5">
                  <Tag className="h-4 w-4 text-brand-lime [.light_&]:text-brand-lime-ink" />
                  <span className="font-medium text-sm">{t("tagsLabel")}</span>
                </div>
                <p className="text-muted-foreground text-xs">{t("tagsHint")}</p>
                <div className="flex flex-wrap gap-2">
                  {availableTags.map((tag) => {
                    const selected = selectedTagSlugs.includes(tag.slug);
                    return (
                      <button
                        key={tag.id}
                        type="button"
                        onClick={() => toggleTagSlug(tag.slug)}
                        aria-pressed={selected}
                        className={cn(
                          "inline-flex items-center rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                          selected
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border bg-background text-muted-foreground hover:border-primary/60 hover:text-foreground"
                        )}
                      >
                        {getEventTagLabel(tag, locale)}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="space-y-1.5">
                <label className="font-medium text-sm">{t("mapsUrlLabel")}</label>
                <Input
                  type="url"
                  value={mapsUrl}
                  onChange={(e) => setMapsUrl(e.target.value)}
                  placeholder={t("mapsUrlPlaceholder")}
                />
              </div>
              <div className="space-y-1.5">
                <label className="font-medium text-sm">{t("externalUrlLabel")}</label>
                <Input
                  type="url"
                  value={externalUrl}
                  onChange={(e) => setExternalUrl(e.target.value)}
                  placeholder={t("externalUrlPlaceholder")}
                />
              </div>
            </div>

            <div className="space-y-4 rounded-xl border border-border bg-muted p-4 sm:p-5">
              <h3 className="font-semibold text-foreground text-base">
                {t("contactSectionTitle")}
              </h3>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <div className="space-y-1.5">
                  <label className="font-medium text-sm">{t("contactNameLabel")}</label>
                  <Input
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    placeholder={t("contactNamePlaceholder")}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="font-medium text-sm">{t("contactPhoneLabel")}</label>
                  <Input
                    type="tel"
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                    placeholder={t("contactPhonePlaceholder")}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="font-medium text-sm">{t("contactEmailLabel")}</label>
                  <Input
                    type="email"
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    placeholder={t("contactEmailPlaceholder")}
                  />
                </div>
              </div>

              <label className="flex cursor-pointer items-start gap-2.5">
                <input
                  type="checkbox"
                  checked={whatsappEnabled}
                  onChange={(e) => setWhatsappEnabled(e.target.checked)}
                  className="mt-1 h-4 w-4 accent-primary"
                />
                <span>
                  <span className="block font-medium text-sm text-foreground">
                    {t("whatsappToggleLabel")}
                  </span>
                  <span className="block text-muted-foreground text-xs">
                    {t("whatsappToggleHint")}
                  </span>
                </span>
              </label>

              {whatsappMissingPhone ? (
                <p className="text-xs text-amber-400">
                  {t("whatsappPhoneRequired")}
                </p>
              ) : null}

              {whatsappEnabled ? (
                <div className="space-y-1.5">
                  <label className="font-medium text-sm">
                    {t("whatsappMessageLabel")}
                  </label>
                  <Input
                    maxLength={500}
                    value={whatsappDefaultMessage}
                    onChange={(e) => setWhatsappDefaultMessage(e.target.value)}
                    placeholder={t("whatsappMessagePlaceholder")}
                  />
                </div>
              ) : null}
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                type="submit"
                disabled={isSubmitting}
                className="gap-2"
                data-testid="event-manage-save-btn"
              >
                <Save className="h-4 w-4" />
                <span>{isSubmitting ? t("savingChanges") : t("saveChanges")}</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={isSubmitting}
                onClick={() => {
                  setIsEditing(false);
                  setErrorMessage(null);
                }}
              >
                {t("cancelAction")}
              </Button>
            </div>
          </form>
        </Card>
      ) : (
        <Card className="overflow-hidden border-[#1E3354] bg-[#0F1E36]">
          {event.imageUrl ? (
            <div className="h-52 w-full overflow-hidden border-b border-[#1E3354] sm:h-64">
              <img
                src={event.imageUrl}
                alt={event.title}
                className="h-full w-full object-cover"
              />
            </div>
          ) : null}

          <div className="space-y-5 p-6 sm:p-8">
            <div>
              <h1 className="font-heading text-2xl font-bold text-white sm:text-3xl">
                {event.title}
              </h1>

              <div className="mt-3 space-y-1.5 text-sm text-slate-300">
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
                    {event.address} —{" "}
                    {[event.city, event.state, event.country]
                      .filter(Boolean)
                      .join(", ")}
                  </span>
                </p>
              </div>
            </div>

            {(event.tags ?? []).length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {event.tags.map((tag) => (
                  <Badge key={tag.id} variant="outline">
                    {getEventTagLabel(tag, locale)}
                  </Badge>
                ))}
              </div>
            ) : null}

            <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-200">
              {event.description}
            </p>

            {/* Ticket perforation divider */}
            <div className="border-t border-dashed border-[#1E3354]" />

            {/* Status-specific action bar */}
            <div className="flex flex-wrap items-center gap-3">
              {isDraft ? (
                <>
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => void handlePublish()}
                    data-testid="event-publish-btn"
                    className={tactileButtonClasses(
                      "blue",
                      "default",
                      "gap-2 disabled:opacity-50"
                    )}
                  >
                    <Rocket className="h-4 w-4" />
                    <span>
                      {isSubmitting ? t("publishing") : t("publishButton")}
                    </span>
                  </button>

                  <Button
                    type="button"
                    variant="outline"
                    disabled={isSubmitting}
                    onClick={openEditMode}
                    data-testid="event-back-to-edit-btn"
                    className="gap-2"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    <span>{t("backToEditForm")}</span>
                  </Button>

                  <Button
                    type="button"
                    variant="ghost"
                    disabled={isSubmitting}
                    onClick={() => {
                      setDeleteError(null);
                      setShowDeleteModal(true);
                    }}
                    data-testid="event-delete-btn"
                    className="gap-2 text-rose-400 hover:bg-rose-500/10 hover:text-rose-300"
                  >
                    <Trash2 className="h-4 w-4" />
                    <span>{t("deleteDraftButton")}</span>
                  </Button>
                </>
              ) : null}

              {isPublished ? (
                <>
                  {!activelyBoosted && !finished ? (
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => void handleBoost()}
                      data-testid="event-boost-btn"
                      className={tactileButtonClasses(
                        "amber",
                        "default",
                        "gap-2 disabled:opacity-50"
                      )}
                    >
                      <Sparkles className="h-4 w-4" />
                      <span>
                        {isSubmitting ? t("boosting") : t("boostButton")}
                      </span>
                    </button>
                  ) : null}

                  <Button
                    type="button"
                    variant="outline"
                    disabled={isSubmitting || editLockedForFinished}
                    onClick={openEditMode}
                    data-testid="event-edit-btn"
                    className="gap-2"
                  >
                    <Pencil className="h-4 w-4" />
                    <span>{t("editInfoButton")}</span>
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    disabled={isSubmitting}
                    onClick={() => {
                      setArchiveError(null);
                      setShowArchiveModal(true);
                    }}
                    data-testid="event-archive-btn"
                    className="gap-2 border-rose-500/40 text-rose-300 hover:bg-rose-500/10 hover:text-rose-200"
                  >
                    <Archive className="h-4 w-4" />
                    <span>{t("archiveButton")}</span>
                  </Button>
                </>
              ) : null}

              {isArchived ? (
                <>
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => void handlePublish()}
                    data-testid="event-republish-btn"
                    className={tactileButtonClasses(
                      "blue",
                      "default",
                      "gap-2 disabled:opacity-50"
                    )}
                  >
                    <Rocket className="h-4 w-4" />
                    <span>
                      {isSubmitting ? t("publishing") : t("republishButton")}
                    </span>
                  </button>

                  <Button
                    type="button"
                    variant="outline"
                    disabled={isSubmitting}
                    onClick={openEditMode}
                    data-testid="event-edit-btn"
                    className="gap-2"
                  >
                    <Pencil className="h-4 w-4" />
                    <span>{t("editInfoButton")}</span>
                  </Button>
                </>
              ) : null}
            </div>
          </div>
        </Card>
      )}

      <EventArchiveConfirmModal
        open={showArchiveModal}
        eventTitle={event.title}
        isSubmitting={isSubmitting}
        errorMessage={archiveError}
        onConfirm={() => void handleConfirmArchive()}
        onCancel={() => setShowArchiveModal(false)}
      />

      <EventDeleteDraftConfirmModal
        open={showDeleteModal}
        eventTitle={event.title}
        isSubmitting={isSubmitting}
        errorMessage={deleteError}
        onConfirm={() => void handleConfirmDeleteDraft()}
        onCancel={() => setShowDeleteModal(false)}
      />
    </div>
  );
};
