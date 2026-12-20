"use client";

import React, { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ArrowLeft, Coins, Sparkles, Tag } from "lucide-react";
import { Link, useRouter } from "@/i18n/navigation";
import { EventBannerUpload } from "@/components/events/event-banner-upload";
import {
  EVENT_DESCRIPTION_MAX_LENGTH,
  getDefaultEventCountry,
  getDefaultEventDateInputs,
  getEventTagLabel,
  phoneHasValidDigits,
  type EventRecordView,
  type EventTagItem
} from "@/components/events/event-types";
import { useOptionalAuthToken } from "@/components/shared/client-auth-token";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DateTimePickerInput } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { getApiBaseUrl } from "@/lib/api/config";
import { cn } from "@/lib/utils";

export const CreateEventWizardClient: React.FC = () => {
  const t = useTranslations("events");
  const locale = useLocale();
  const router = useRouter();
  const getToken = useOptionalAuthToken();

  const [availableTags, setAvailableTags] = useState<EventTagItem[]>([]);
  const [selectedTagSlugs, setSelectedTagSlugs] = useState<string[]>([]);

  const [imageUrl, setImageUrl] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [country, setCountry] = useState(() => getDefaultEventCountry(locale));
  const [address, setAddress] = useState("");
  const [mapsUrl, setMapsUrl] = useState("");
  const [externalUrl, setExternalUrl] = useState("");
  const [contactName, setContactName] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [whatsappEnabled, setWhatsappEnabled] = useState(false);
  const [whatsappDefaultMessage, setWhatsappDefaultMessage] = useState("");
  const [defaultDates] = useState(() => getDefaultEventDateInputs());
  const [startDate, setStartDate] = useState(defaultDates.startDate);
  const [endDate, setEndDate] = useState(defaultDates.endDate);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function loadTags() {
      try {
        const res = await fetch(`${getApiBaseUrl()}/events/tags`, {
          headers: { "x-locale": locale },
          cache: "no-store"
        });
        if (!res.ok || !active) return;
        const payload = (await res.json()) as { items?: EventTagItem[] };
        if (active && payload.items) {
          setAvailableTags(payload.items);
        }
      } catch {
        // Non-blocking fallback
      }
    }

    void loadTags();
    return () => {
      active = false;
    };
  }, [locale]);

  const toggleTagSlug = (slug: string) => {
    setSelectedTagSlugs((prev) =>
      prev.includes(slug) ? prev.filter((item) => item !== slug) : [...prev, slug]
    );
  };

  const whatsappMissingPhone =
    whatsappEnabled && !phoneHasValidDigits(contactPhone);

  const handleCreateDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    if (whatsappMissingPhone) {
      setErrorMessage(t("whatsappPhoneRequired"));
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const token = await getToken();
      const response = await fetch(`${getApiBaseUrl()}/events`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim(),
          city: city.trim(),
          ...(state.trim() ? { state: state.trim() } : {}),
          country: country.trim(),
          address: address.trim(),
          ...(imageUrl.trim() ? { imageUrl: imageUrl.trim() } : {}),
          ...(mapsUrl.trim() ? { mapsUrl: mapsUrl.trim() } : {}),
          ...(externalUrl.trim() ? { externalUrl: externalUrl.trim() } : {}),
          ...(contactName.trim() ? { contactName: contactName.trim() } : {}),
          ...(contactPhone.trim() ? { contactPhone: contactPhone.trim() } : {}),
          ...(contactEmail.trim() ? { contactEmail: contactEmail.trim() } : {}),
          whatsappEnabled,
          ...(whatsappEnabled && whatsappDefaultMessage.trim()
            ? { whatsappDefaultMessage: whatsappDefaultMessage.trim() }
            : {}),
          ...(selectedTagSlugs.length > 0 ? { tagSlugs: selectedTagSlugs } : {}),
          startDate: new Date(startDate).toISOString(),
          endDate: new Date(endDate).toISOString()
        })
      });

      if (!response.ok) {
        setErrorMessage(t("wizardError"));
        return;
      }

      const created = (await response.json()) as EventRecordView;
      router.push(`/events/${encodeURIComponent(created.id)}/manage?created=1`);
    } catch {
      setErrorMessage(t("wizardError"));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <Link
        href="/events"
        className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "gap-2")}
      >
        <ArrowLeft className="w-4 h-4" />
        <span>{t("backToEvents")}</span>
      </Link>

      <Card className="p-6 sm:p-8">
        <p className="font-semibold text-primary text-xs uppercase tracking-[0.2em]">
          {t("createEyebrow")}
        </p>
        <h1 className="mt-2 font-bold text-foreground text-3xl tracking-tight">
          {t("createTitle")}
        </h1>
        <p className="mt-2 text-muted-foreground text-sm">
          {t("createDescription")}
        </p>

        <div className="flex flex-wrap gap-3 mt-4">
          <Badge variant="secondary" className="gap-1.5">
            <Coins className="w-3.5 h-3.5 text-brand-lime [.light_&]:text-brand-lime-ink" />
            <span>{t("publishCost")}</span>
          </Badge>
          <Badge variant="secondary" className="gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-brand-lime [.light_&]:text-brand-lime-ink" />
            <span>{t("boostCost")}</span>
          </Badge>
        </div>
      </Card>

      <Card className="p-6 sm:p-8">
        <form onSubmit={handleCreateDraft} className="space-y-6">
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

          <div className="gap-4 grid grid-cols-1 md:grid-cols-2">
            <div className="space-y-1.5">
              <label className="font-medium text-sm">{t("titleLabel")}</label>
              <Input
                required
                minLength={3}
                maxLength={160}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={t("titlePlaceholder")}
              />
            </div>
            <div className="space-y-1.5">
              <label className="font-medium text-sm">
                {t("countryLabel")}
              </label>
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
                value={state}
                onChange={(e) => setState(e.target.value)}
                placeholder={t("statePlaceholder")}
              />
            </div>
            <div className="space-y-1.5">
              <label className="font-medium text-sm">
                {t("startDateLabel")}
              </label>
              <DateTimePickerInput
                required
                value={startDate}
                onChange={setStartDate}
                testId="create-event-start-date"
              />
            </div>
            <div className="space-y-1.5">
              <label className="font-medium text-sm">
                {t("endDateLabel")}
              </label>
              <DateTimePickerInput
                required
                value={endDate}
                onChange={setEndDate}
                testId="create-event-end-date"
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
              <label className="font-medium text-sm">
                {t("descriptionLabel")}
              </label>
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
                      data-testid={`create-event-tag-${tag.slug}`}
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

          <div className="gap-4 grid grid-cols-1 md:grid-cols-2">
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
              <label className="font-medium text-sm">
                {t("externalUrlLabel")}
              </label>
              <Input
                type="url"
                value={externalUrl}
                onChange={(e) => setExternalUrl(e.target.value)}
                placeholder={t("externalUrlPlaceholder")}
              />
            </div>
          </div>

          <div className="space-y-4 rounded-xl border border-border bg-muted p-4 sm:p-5">
            <h2 className="font-semibold text-foreground text-base">
              {t("contactSectionTitle")}
            </h2>
            <div className="gap-4 grid grid-cols-1 md:grid-cols-3">
              <div className="space-y-1.5">
                <label className="font-medium text-sm">
                  {t("contactNameLabel")}
                </label>
                <Input
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  placeholder={t("contactNamePlaceholder")}
                />
              </div>
              <div className="space-y-1.5">
                <label className="font-medium text-sm">
                  {t("contactPhoneLabel")}
                </label>
                <Input
                  type="tel"
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  placeholder={t("contactPhonePlaceholder")}
                  data-testid="create-event-contact-phone"
                />
              </div>
              <div className="space-y-1.5">
                <label className="font-medium text-sm">
                  {t("contactEmailLabel")}
                </label>
                <Input
                  type="email"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  placeholder={t("contactEmailPlaceholder")}
                />
              </div>
            </div>

            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={whatsappEnabled}
                onChange={(e) => setWhatsappEnabled(e.target.checked)}
                className="mt-1 h-4 w-4 accent-primary"
                data-testid="create-event-whatsapp-toggle"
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
              <p className="text-amber-600 dark:text-amber-400 text-xs">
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
                  data-testid="create-event-whatsapp-message"
                />
              </div>
            ) : null}
          </div>

          {errorMessage && (
            <p className="text-destructive text-sm">{errorMessage}</p>
          )}

          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? t("savingDraft") : t("saveDraft")}
          </Button>
        </form>
      </Card>
    </div>
  );
};
