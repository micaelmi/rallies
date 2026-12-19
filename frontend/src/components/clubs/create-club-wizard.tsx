"use client";

import React, { useEffect, useState } from "react";
import {
  Check,
  Coins,
  Flag,
  Loader2,
  Smile,
  Sparkles
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useOptionalAuthToken } from "@/components/shared/client-auth-token";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { dispatchWalletUpdated } from "@/components/wallet/wallet-balance-badge";
import { getApiBaseUrl } from "@/lib/api/config";
import {
  buildInstagramUrlFromHandle,
  normalizeInstagramHandleInput
} from "@/lib/instagram";
import { cn } from "@/lib/utils";
import { ClubImageUpload } from "./club-image-upload";
import { TrainingTimesEditor } from "./training-times-editor";
import {
  CLUB_TIER_META,
  COVER_COLOR_PRESETS,
  formatCepDisplay,
  isBrazilCountry,
  lookupViaCep,
  normalizeCepDigits,
  serializeTrainingTimes,
  type ClubTier,
  type TrainingTimeEntry
} from "./club-types";

type CreateClubWizardProps = {
  onSuccess: (createdSlug?: string) => Promise<void> | void;
  onCancel: () => void;
};

type CoverMode = "image" | "color";

export const CreateClubWizard: React.FC<CreateClubWizardProps> = ({
  onSuccess,
  onCancel
}) => {
  const t = useTranslations("clubs");
  const getToken = useOptionalAuthToken();

  const [step, setStep] = useState<1 | 2 | 3>(1);

  useEffect(() => {
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, [step]);

  // Step 1: Club Info
  const [logoUrl, setLogoUrl] = useState("");
  const [withoutLogo, setWithoutLogo] = useState(false);
  const [coverMode, setCoverMode] = useState<CoverMode>("image");
  const [backgroundImageUrl, setBackgroundImageUrl] = useState("");
  const [backgroundColorHex, setBackgroundColorHex] = useState("#1d4ed8");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [instagramHandle, setInstagramHandle] = useState("");
  const [otherContacts, setOtherContacts] = useState("");
  const [pricesDescription, setPricesDescription] = useState("");
  const [trainingTimes, setTrainingTimes] = useState<TrainingTimeEntry[]>([]);

  // Step 2: Address
  const [country, setCountry] = useState("Brazil");
  const [cep, setCep] = useState("");
  const [cepStatus, setCepStatus] = useState<
    "idle" | "loading" | "found" | "not_found"
  >("idle");
  const [stateRegion, setStateRegion] = useState("");
  const [city, setCity] = useState("");
  const [address, setAddress] = useState("");
  const [addressComplement, setAddressComplement] = useState("");
  const [mapsUrl, setMapsUrl] = useState("");

  // Step 3: Tier
  const [tier, setTier] = useState<ClubTier>("FREE");

  const [isCreating, setIsCreating] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const showBrazilCep = isBrazilCountry(country);

  const handleCepChange = async (rawValue: string) => {
    const formatted = formatCepDisplay(rawValue);
    setCep(formatted);
    setCepStatus("idle");

    const digits = normalizeCepDigits(rawValue);
    if (digits.length === 8) {
      setCepStatus("loading");
      const found = await lookupViaCep(digits);
      if (found) {
        if (found.state) setStateRegion(found.state);
        if (found.city) setCity(found.city);
        if (found.street && !address.trim()) {
          setAddress(found.street);
        } else if (found.street && address.trim() === "") {
          setAddress(found.street);
        }
        setCepStatus("found");
      } else {
        setCepStatus("not_found");
      }
    }
  };

  const handleStep1Next = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setStep(2);
  };

  const handleStep2Next = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setStep(3);
  };

  const handleCreateClub = async () => {
    setIsCreating(true);
    setErrorMessage(null);

    try {
      const token = await getToken();
      const serializedTrainingTimes = serializeTrainingTimes(trainingTimes);
      const response = await fetch(`${getApiBaseUrl()}/clubs`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          name: name.trim(),
          description: description.trim(),
          ...(withoutLogo || !logoUrl.trim() ? {} : { logoUrl: logoUrl.trim() }),
          ...(coverMode === "image" && backgroundImageUrl.trim()
            ? { backgroundImageUrl: backgroundImageUrl.trim() }
            : {}),
          ...(coverMode === "color" && backgroundColorHex.trim()
            ? { backgroundColorHex: backgroundColorHex.trim() }
            : {}),
          email: email.trim(),
          ...(phone.trim() ? { phone: phone.trim() } : {}),
          ...(buildInstagramUrlFromHandle(instagramHandle)
            ? { instagramUrl: buildInstagramUrlFromHandle(instagramHandle) }
            : {}),
          ...(otherContacts.trim()
            ? { otherContacts: otherContacts.trim() }
            : {}),
          ...(pricesDescription.trim()
            ? { pricesDescription: pricesDescription.trim() }
            : {}),
          ...(serializedTrainingTimes
            ? { trainingTimes: serializedTrainingTimes }
            : {}),
          country: country.trim(),
          ...(showBrazilCep && normalizeCepDigits(cep)
            ? { cep: normalizeCepDigits(cep) }
            : {}),
          ...(stateRegion.trim() ? { state: stateRegion.trim() } : {}),
          ...(city.trim() ? { city: city.trim() } : {}),
          address: address.trim(),
          ...(addressComplement.trim()
            ? { addressComplement: addressComplement.trim() }
            : {}),
          ...(mapsUrl.trim() ? { mapsUrl: mapsUrl.trim() } : {}),
          tier,
          idempotencyKey: crypto.randomUUID()
        })
      });

      if (!response.ok) {
        setErrorMessage(t("createError"));
        return;
      }

      const created = (await response.json().catch(() => null)) as {
        slug?: string;
      } | null;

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

      await onSuccess(created?.slug);
    } catch {
      setErrorMessage(t("createError"));
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <Card className="mx-auto max-w-2xl overflow-hidden border-border bg-card p-5 shadow-xl sm:p-8">
      <div className="text-center">
        <h2 className="font-bold text-foreground text-2xl sm:text-3xl tracking-tight">
          {t("wizardTitle")}
        </h2>
        <p className="mt-1.5 text-muted-foreground text-sm">
          {t("wizardSubtitle")}
        </p>

        {/* 3-step progress stepper */}
        <div className="mt-6 mb-8 flex items-center justify-between px-2 sm:px-6">
          {[1, 2, 3].map((stepIndex, idx) => {
            const isCompleted = step > stepIndex;
            const isCurrent = step === stepIndex;
            const isFinal = stepIndex === 3;
            return (
              <React.Fragment key={stepIndex}>
                <div className="flex flex-col items-center gap-1.5">
                  <div
                    className={cn(
                      "flex h-8 w-8 items-center justify-center rounded-full border-2 text-xs font-bold transition-colors",
                      isFinal
                        ? isCurrent
                          ? "border-emerald-400 bg-emerald-500 text-slate-950"
                          : "border-emerald-500/70 bg-background text-emerald-400"
                        : isCurrent || isCompleted
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-background text-muted-foreground"
                    )}
                  >
                    {isFinal ? (
                      <Flag className="h-3.5 w-3.5" />
                    ) : isCompleted ? (
                      <Check className="h-4 w-4" />
                    ) : (
                      stepIndex
                    )}
                  </div>
                  <span className="text-[11px] font-medium text-muted-foreground">
                    {t(`step${stepIndex}Label`)}
                  </span>
                </div>
                {idx < 2 ? (
                  <div
                    className={cn(
                      "mx-2 h-1 flex-1 rounded-full -mt-5 transition-colors",
                      step > stepIndex ? "bg-primary" : "bg-border"
                    )}
                  />
                ) : null}
              </React.Fragment>
            );
          })}
        </div>
      </div>

      {step === 1 ? (
        <form onSubmit={handleStep1Next} className="space-y-5">
          {/* Logo */}
          <div className="space-y-2">
            <label className="block font-medium text-sm">{t("logoLabel")}</label>
            <ClubImageUpload
              endpoint="clubLogo"
              value={withoutLogo ? "" : logoUrl}
              onChange={(url) => {
                setWithoutLogo(false);
                setLogoUrl(url);
              }}
              disabled={withoutLogo}
              previewVariant="square"
            />
            <label className="inline-flex items-center gap-2 text-xs text-foreground cursor-pointer">
              <input
                type="checkbox"
                checked={withoutLogo}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setWithoutLogo(checked);
                  if (checked) setLogoUrl("");
                }}
                className="h-4 w-4 rounded border-input accent-primary"
              />
              <span>{t("createWithoutLogo")}</span>
            </label>
            <p className="text-muted-foreground text-xs">{t("logoHint")}</p>
          </div>

          {/* Cover: Image or Color */}
          <div className="space-y-2">
            <label className="block font-medium text-sm">{t("coverLabel")}</label>
            <div className="flex items-center gap-5 text-sm">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="club-cover-mode"
                  checked={coverMode === "image"}
                  onChange={() => setCoverMode("image")}
                  className="accent-primary"
                />
                <span>{t("coverImageOption")}</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="club-cover-mode"
                  checked={coverMode === "color"}
                  onChange={() => setCoverMode("color")}
                  className="accent-primary"
                />
                <span>{t("coverColorOption")}</span>
              </label>
            </div>

            {coverMode === "image" ? (
              <ClubImageUpload
                endpoint="clubCover"
                value={backgroundImageUrl}
                onChange={setBackgroundImageUrl}
                previewVariant="banner"
              />
            ) : (
              <div className="flex flex-wrap items-center gap-3 rounded-lg border border-input bg-background px-3.5 py-2.5">
                <input
                  type="color"
                  value={backgroundColorHex}
                  onChange={(e) => setBackgroundColorHex(e.target.value)}
                  className="h-8 w-10 cursor-pointer rounded border-0 bg-transparent p-0"
                  aria-label={t("coverColorLabel")}
                />
                <div className="flex flex-wrap gap-1.5">
                  {COVER_COLOR_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setBackgroundColorHex(preset)}
                      className={cn(
                        "h-6 w-6 rounded-full border-2 transition-transform",
                        backgroundColorHex.toLowerCase() === preset
                          ? "border-white scale-110"
                          : "border-transparent"
                      )}
                      style={{ backgroundColor: preset }}
                      aria-label={preset}
                    />
                  ))}
                </div>
                <span className="ml-auto font-mono text-xs text-muted-foreground">
                  {backgroundColorHex.toUpperCase()}
                </span>
              </div>
            )}
            <p className="text-muted-foreground text-xs">{t("coverHint")}</p>
          </div>

          <div className="space-y-1.5">
            <label className="font-medium text-sm">{t("nameLabel")} *</label>
            <Input
              required
              minLength={2}
              maxLength={120}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t("namePlaceholder")}
            />
          </div>

          <div className="space-y-1.5">
            <label className="font-medium text-sm">{t("descriptionLabel")} *</label>
            <textarea
              required
              rows={4}
              maxLength={4000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t("descriptionPlaceholder")}
              className="flex w-full rounded-lg border border-input bg-background px-3.5 py-2.5 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="font-medium text-sm">{t("emailLabel")} *</label>
              <Input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t("emailPlaceholder")}
              />
            </div>
            <div className="space-y-1.5">
              <label className="font-medium text-sm">{t("phoneLabel")}</label>
              <Input
                maxLength={30}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder={t("phonePlaceholder")}
              />
            </div>
            <div className="space-y-1.5">
              <label className="font-medium text-sm">{t("instagramLabel")}</label>
              <div className="relative">
                <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-sm font-medium text-muted-foreground">
                  @
                </span>
                <Input
                  type="text"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  value={instagramHandle}
                  onChange={(e) =>
                    setInstagramHandle(
                      normalizeInstagramHandleInput(e.target.value)
                    )
                  }
                  placeholder={t("instagramPlaceholder")}
                  className="pl-8"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <label className="font-medium text-sm">{t("otherContactsLabel")}</label>
              <Input
                maxLength={1000}
                value={otherContacts}
                onChange={(e) => setOtherContacts(e.target.value)}
                placeholder={t("otherContactsPlaceholder")}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="font-medium text-sm">{t("pricesDescriptionLabel")}</label>
            <textarea
              rows={2}
              maxLength={2000}
              value={pricesDescription}
              onChange={(e) => setPricesDescription(e.target.value)}
              placeholder={t("pricesDescriptionPlaceholder")}
              className="flex w-full rounded-lg border border-input bg-background px-3.5 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>

          <TrainingTimesEditor
            entries={trainingTimes}
            onChange={setTrainingTimes}
          />

          <div className="flex items-center justify-between gap-3 pt-2">
            <Button type="button" variant="outline" onClick={onCancel}>
              {t("closeCreate")}
            </Button>
            <Button type="submit" className="min-w-[140px]">
              {t("nextStep")}
            </Button>
          </div>
        </form>
      ) : null}

      {step === 2 ? (
        <form onSubmit={handleStep2Next} className="space-y-4">
          <div className="space-y-1.5">
            <label className="font-medium text-sm">{t("countryLabel")} *</label>
            <Input
              required
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              placeholder={t("countryPlaceholder")}
            />
          </div>

          {showBrazilCep ? (
            <div className="space-y-1.5">
              <label className="font-medium text-sm">{t("cepLabel")}</label>
              <div className="relative">
                <Input
                  value={cep}
                  onChange={(e) => void handleCepChange(e.target.value)}
                  placeholder={t("cepPlaceholder")}
                  maxLength={9}
                />
                {cepStatus === "loading" ? (
                  <Loader2 className="absolute right-3 top-3 h-4 w-4 animate-spin text-primary" />
                ) : null}
              </div>
              <p
                className={cn(
                  "text-xs",
                  cepStatus === "found"
                    ? "text-emerald-400"
                    : cepStatus === "not_found"
                      ? "text-amber-400"
                      : "text-muted-foreground"
                )}
              >
                {cepStatus === "loading"
                  ? t("cepLookupLoading")
                  : cepStatus === "found"
                    ? t("cepLookupFound")
                    : cepStatus === "not_found"
                      ? t("cepLookupNotFound")
                      : t("cepHint")}
              </p>
            </div>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="font-medium text-sm">{t("stateLabel")}</label>
              <Input
                value={stateRegion}
                onChange={(e) => setStateRegion(e.target.value)}
                placeholder={t("statePlaceholder")}
              />
            </div>
            <div className="space-y-1.5">
              <label className="font-medium text-sm">{t("cityLabel")}</label>
              <Input
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder={t("cityPlaceholder")}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="font-medium text-sm">{t("addressLabel")} *</label>
            <Input
              required
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder={t("addressPlaceholder")}
            />
          </div>

          <div className="space-y-1.5">
            <label className="font-medium text-sm">{t("complementLabel")}</label>
            <Input
              maxLength={160}
              value={addressComplement}
              onChange={(e) => setAddressComplement(e.target.value)}
              placeholder={t("complementPlaceholder")}
            />
          </div>

          <div className="space-y-1.5">
            <label className="font-medium text-sm">{t("mapsUrlLabel")}</label>
            <Input
              type="url"
              value={mapsUrl}
              onChange={(e) => setMapsUrl(e.target.value)}
              placeholder={t("mapsUrlPlaceholder")}
            />
          </div>

          <div className="flex items-center justify-between gap-3 pt-2">
            <Button type="button" variant="outline" onClick={() => setStep(1)}>
              {t("previousStep")}
            </Button>
            <Button type="submit" className="min-w-[140px]">
              {t("nextStep")}
            </Button>
          </div>
        </form>
      ) : null}

      {step === 3 ? (
        <div className="space-y-5">
          <h3 className="font-medium text-foreground text-base">
            {t("selectPlanTitle")}
          </h3>

          <div className="space-y-3">
            {(
              [
                {
                  key: "FREE" as ClubTier,
                  title: t("tierFreeTitle"),
                  subtitle: t("tierFreeSubtitle"),
                  icon: Smile
                },
                {
                  key: "STANDARD" as ClubTier,
                  title: t("tierStandardTitle"),
                  subtitle: t("tierStandardSubtitle"),
                  icon: Coins
                },
                {
                  key: "SUPER" as ClubTier,
                  title: t("tierSuperTitle"),
                  subtitle: t("tierSuperSubtitle"),
                  icon: Sparkles
                }
              ] as const
            ).map((option) => {
              const Icon = option.icon;
              const selected = tier === option.key;
              return (
                <button
                  key={option.key}
                  type="button"
                  onClick={() => setTier(option.key)}
                  data-testid={`club-tier-${option.key.toLowerCase()}`}
                  className={cn(
                    "flex w-full items-center justify-between gap-4 rounded-xl border-2 p-4 text-left transition-all",
                    selected
                      ? "border-emerald-500 bg-emerald-500/10"
                      : "border-border bg-background hover:border-primary/50"
                  )}
                >
                  <div className="flex items-center gap-4">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-amber-400/10 text-amber-400">
                      <Icon className="h-6 w-6" />
                    </div>
                    <div>
                      <p className="font-semibold text-foreground text-base">
                        {option.title}
                      </p>
                      <p className="text-muted-foreground text-xs sm:text-sm">
                        {option.subtitle}
                      </p>
                    </div>
                  </div>
                  <div
                    className={cn(
                      "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2",
                      selected ? "border-emerald-400" : "border-muted-foreground/60"
                    )}
                  >
                    {selected ? (
                      <div className="h-3 w-3 rounded-full bg-emerald-400" />
                    ) : null}
                  </div>
                </button>
              );
            })}
          </div>

          <p className="text-xs text-muted-foreground">
            {t("monthlyPlanSummary", {
              tier: t(`tierBadge${tier}`),
              cost: CLUB_TIER_META[tier].monthlyCoinCost,
              max: CLUB_TIER_META[tier].maxMembers
            })}
          </p>

          {errorMessage ? (
            <p className="text-destructive text-sm">{errorMessage}</p>
          ) : null}

          <div className="flex items-center justify-between gap-3 pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={isCreating}
              onClick={() => setStep(2)}
            >
              {t("previousStep")}
            </Button>
            <Button
              type="button"
              disabled={isCreating}
              onClick={() => void handleCreateClub()}
              className="min-w-[160px] bg-emerald-500 text-slate-950 hover:bg-emerald-400"
              data-testid="club-create-finish-btn"
            >
              {isCreating ? t("creating") : t("finishCreate")}
            </Button>
          </div>
        </div>
      ) : null}
    </Card>
  );
};
