"use client";

import React, { useEffect, useRef, useState } from "react";
import { useAuth, useUser } from "@clerk/nextjs";
import { useTranslations, useLocale } from "next-intl";
import { useRouter } from "next/navigation";
import {
  User,
  AtSign,
  MapPin,
  Trophy,
  Sparkles,
  Loader2,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  ArrowLeft,
  Eye,
  EyeOff
} from "lucide-react";
import { cn } from "@/lib/utils";
import { getApiBaseUrl } from "@/lib/api/config";
import {
  buildInstagramUrlFromHandle,
  normalizeInstagramHandleInput
} from "@/lib/instagram";
import { WALLET_UPDATED_EVENT } from "@/components/wallet/wallet-balance-badge";
import { TactileButton } from "@/components/shared/tactile-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import {
  CATEGORY_PRESETS_BY_LOCALE,
  DOMINANT_HANDS,
  GRIP_STYLES,
  PLAY_STYLES,
  PROFILE_VISIBILITIES,
  RATING_SYSTEMS,
  type DominantHand,
  type GripStyle,
  type OwnProfileData,
  type PlayStyle,
  type ProfileVisibility,
  type RatingSystem
} from "./profile-types";

const InstagramIcon = ({ className }: { className?: string }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
  >
    <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
    <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
  </svg>
);

type SetupStep = 1 | 2 | 3;

interface ProfileSetupWizardProps {
  userId?: string;
}

const isClerkConfigured = Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY);

const ProfileSetupWizardInner: React.FC<
  ProfileSetupWizardProps & {
    getToken?: () => Promise<string | null>;
    initialDisplayName?: string;
  }
> = ({ userId, getToken, initialDisplayName = "" }) => {
  const t = useTranslations("profiles.setup");
  const tEnums = useTranslations("profiles.enums");
  const tMe = useTranslations("profiles.me");
  const locale = useLocale();
  const router = useRouter();

  const [step, setStep] = useState<SetupStep>(1);
  const [showMobilePreview, setShowMobilePreview] = useState(false);

  // Form State
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState(initialDisplayName);
  const hasEditedDisplayNameRef = useRef(false);
  const [visibility, setVisibility] = useState<ProfileVisibility>("PUBLIC");
  const [gripStyle, setGripStyle] = useState<GripStyle | "">("");
  const [dominantHand, setDominantHand] = useState<DominantHand | "">("");
  const [playStyle, setPlayStyle] = useState<PlayStyle | "">("");
  const [category, setCategory] = useState("");
  const [hasNoRating, setHasNoRating] = useState(false);
  const [ratingSystem, setRatingSystem] = useState<RatingSystem>("CBTM");
  const [ratingPoints, setRatingPoints] = useState<string>("");
  const [bio, setBio] = useState("");
  const [instagramHandle, setInstagramHandle] = useState("");
  const [country, setCountry] = useState("Brazil");
  const [stateRegion, setStateRegion] = useState("");
  const [city, setCity] = useState("");

  // UI Status State
  const [usernameStatus, setUsernameStatus] = useState<"idle" | "checking" | "available" | "taken" | "invalid">("idle");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);
  const [coinsAwarded, setCoinsAwarded] = useState(0);

  // Scroll back to top whenever the wizard step changes
  useEffect(() => {
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, [step]);

  // Prefill Display Name from Clerk/Google profile until the user edits it
  useEffect(() => {
    if (!hasEditedDisplayNameRef.current && initialDisplayName) {
      setDisplayName(initialDisplayName);
    }
  }, [initialDisplayName]);

  // Debounced username checking
  useEffect(() => {
    const cleanUsername = username.trim();
    if (!cleanUsername) {
      setUsernameStatus("idle");
      return;
    }

    if (!/^[a-zA-Z0-9_]{3,30}$/.test(cleanUsername)) {
      setUsernameStatus("invalid");
      return;
    }

    setUsernameStatus("checking");
    let active = true;
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `${getApiBaseUrl()}/profiles/username-availability?username=${encodeURIComponent(cleanUsername)}`,
          { cache: "no-store" }
        );
        if (!active) return;
        if (res.ok) {
          const data = (await res.json()) as { available: boolean };
          if (!active) return;
          setUsernameStatus(data.available ? "available" : "taken");
        } else {
          setUsernameStatus("available");
        }
      } catch {
        if (active) {
          setUsernameStatus("available");
        }
      }
    }, 400);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [username]);

  const handleNextStep = () => {
    if (step === 1) {
      if (usernameStatus === "invalid" || usernameStatus === "checking" || !username.trim()) {
        return;
      }
      if (usernameStatus === "taken") {
        setSubmitError(t("errorConflict"));
        return;
      }
    }
    setSubmitError(null);
    setStep((prev) => (prev < 3 ? ((prev + 1) as SetupStep) : prev));
  };

  const handlePrevStep = () => {
    setSubmitError(null);
    setStep((prev) => (prev > 1 ? ((prev - 1) as SetupStep) : prev));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (step !== 3) {
      handleNextStep();
      return;
    }
    if (usernameStatus === "taken" || usernameStatus === "invalid") {
      setStep(1);
      setSubmitError(t("errorConflict"));
      return;
    }

    setIsSubmitting(true);
    setSubmitError(null);

    const parsedPoints = Number(ratingPoints);
    const hasRatingEntry = !hasNoRating && ratingPoints.trim() !== "" && Number.isFinite(parsedPoints) && parsedPoints >= 0;

    const payload = {
      username: username.trim(),
      ...(displayName.trim()
        ? { fullName: displayName.trim() }
        : hasEditedDisplayNameRef.current
          ? { fullName: null }
          : {}),
      city: city.trim() || undefined,
      state: stateRegion.trim() || undefined,
      country: country.trim() || "Brazil",
      instagramUrl: buildInstagramUrlFromHandle(instagramHandle) ?? undefined,
      description: bio.trim() || undefined,
      preferredLocale: locale === "pt-BR" ? "pt-BR" : "en",
      visibility,
      ...(gripStyle ? { gripStyle } : {}),
      ...(dominantHand ? { dominantHand } : {}),
      ...(playStyle ? { playStyle } : {}),
      ...(category.trim() ? { category: category.trim() } : {}),
      hasNoRating,
      ...(hasRatingEntry
        ? {
            ratings: [
              {
                system: ratingSystem,
                points: Math.round(parsedPoints)
              }
            ]
          }
        : {})
    };

    try {
      const token = getToken ? await getToken() : null;
      const res = await fetch(`${getApiBaseUrl()}/profiles`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(userId && !token ? { "x-user-id": userId } : {})
        },
        body: JSON.stringify(payload)
      });

      if (res.status === 409) {
        const errBody = (await res.json().catch(() => null)) as {
          error?: { code?: string };
        } | null;
        const errCode = errBody?.error?.code;

        if (errCode === "PROFILE_USERNAME_ALREADY_EXISTS") {
          setStep(1);
          setUsernameStatus("taken");
          setSubmitError(t("errorConflict"));
        } else if (errCode === "PROFILE_ALREADY_EXISTS") {
          router.push(`/${locale}/profiles/me`);
        } else {
          setSubmitError(t("errorGeneric"));
        }
        setIsSubmitting(false);
        return;
      }

      if (!res.ok && res.status !== 201) {
        setSubmitError(t("errorGeneric"));
        setIsSubmitting(false);
        return;
      }

      const created = (await res.json()) as OwnProfileData;
      if (created.coinsAwardedNow && created.coinsAwardedNow > 0) {
        setCoinsAwarded(created.coinsAwardedNow);
        if (typeof window !== "undefined") {
          window.dispatchEvent(new Event(WALLET_UPDATED_EVENT));
        }
      }

      setIsSuccess(true);
      setIsSubmitting(false);
    } catch {
      setSubmitError(t("errorGeneric"));
      setIsSubmitting(false);
    }
  };

  if (isSuccess) {
    return (
      <div className="mx-auto px-4 sm:px-6 py-12 max-w-xl">
        <Card className="p-8 sm:p-12 text-center">
          <div className="flex justify-center items-center bg-primary/15 mx-auto mb-6 rounded-xl w-16 h-16 text-primary">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <h2 className="font-bold text-foreground text-2xl sm:text-3xl tracking-tight">
            {t("successTitle")}
          </h2>
          <p className="mt-3 text-muted-foreground leading-relaxed">{t("successDescription")}</p>
          {coinsAwarded > 0 && (
            <p className="mt-4 rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 font-medium text-amber-700 text-sm dark:text-amber-300">
              {tMe("rewardJustAwardedToast")}
            </p>
          )}
          <Button
            onClick={() => router.push(`/${locale}/profiles/${username.trim()}`)}
            size="lg"
            className="gap-2 mt-8"
          >
            <span>{t("viewProfile")}</span>
            <ArrowRight className="w-4 h-4" />
          </Button>
        </Card>
      </div>
    );
  }

  const categoryPresets =
    locale === "pt-BR"
      ? CATEGORY_PRESETS_BY_LOCALE["pt-BR"]
      : CATEGORY_PRESETS_BY_LOCALE.en;

  return (
    <div className="mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 max-w-6xl">
      {/* Header */}
      <div className="mb-8 lg:text-left text-center">
        <Badge variant="default" className="gap-1.5 px-3 py-1 text-xs uppercase tracking-wider">
          <Sparkles className="w-3.5 h-3.5" />
          {t("eyebrow")}
        </Badge>
        <h1 className="mt-3 font-bold text-foreground text-3xl sm:text-4xl tracking-tight">
          {t("title")}
        </h1>
        <p className="mt-2 max-w-2xl text-muted-foreground text-sm sm:text-base leading-relaxed">
          {t("description")}
        </p>
      </div>

      {/* Step Progress Bar */}
      <div className="mb-8">
        <div className="gap-2 sm:gap-4 grid grid-cols-3">
          <div
            onClick={() => step > 1 && setStep(1)}
            className={cn(
              "flex items-center gap-2.5 px-3 sm:px-4 py-2.5 sm:py-3 border rounded-xl font-medium text-xs sm:text-sm transition-all",
              step === 1
                ? "border-primary bg-card text-primary shadow-sm font-semibold"
                : step > 1
                  ? "border-border bg-card text-foreground cursor-pointer hover:border-primary/40"
                  : "border-border bg-card text-muted-foreground opacity-75"
            )}
          >
            <span className={cn("flex justify-center items-center rounded-full w-6 h-6 font-bold text-xs", step === 1 ? "bg-primary text-primary-foreground" : step > 1 ? "bg-secondary text-secondary-foreground" : "bg-muted text-muted-foreground")}>
              {step > 1 ? "✓" : "1"}
            </span>
            <span className="truncate">{t("step1")}</span>
          </div>

          <div
            onClick={() => step > 2 && setStep(2)}
            className={cn(
              "flex items-center gap-2.5 px-3 sm:px-4 py-2.5 sm:py-3 border rounded-xl font-medium text-xs sm:text-sm transition-all",
              step === 2
                ? "border-primary bg-card text-primary shadow-sm font-semibold"
                : step > 2
                  ? "border-border bg-card text-foreground cursor-pointer hover:border-primary/40"
                  : "border-border bg-card text-muted-foreground opacity-75"
            )}
          >
            <span className={cn("flex justify-center items-center rounded-full w-6 h-6 font-bold text-xs", step === 2 ? "bg-primary text-primary-foreground" : step > 2 ? "bg-secondary text-secondary-foreground" : "bg-muted text-muted-foreground")}>
              {step > 2 ? "✓" : "2"}
            </span>
            <span className="truncate">{t("step2")}</span>
          </div>

          <div
            className={cn(
              "flex items-center gap-2.5 px-3 sm:px-4 py-2.5 sm:py-3 border rounded-xl font-medium text-xs sm:text-sm transition-all",
              step === 3
                ? "border-primary bg-card text-primary shadow-sm font-semibold"
                : "border-border bg-card text-muted-foreground opacity-75"
            )}
          >
            <span className={cn("flex justify-center items-center rounded-full w-6 h-6 font-bold text-xs", step === 3 ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground")}>
              3
            </span>
            <span className="truncate">{t("step3")}</span>
          </div>
        </div>
      </div>

      {/* Main Grid: Wizard Form Left, Live Card Preview Right */}
      <div className="lg:items-start gap-8 grid grid-cols-1 lg:grid-cols-12">
        {/* Mobile Preview Toggle */}
        <div className="lg:hidden">
          <button
            type="button"
            onClick={() => setShowMobilePreview(!showMobilePreview)}
            className="flex justify-between items-center bg-card shadow-sm px-4 py-3 border border-border rounded-xl w-full font-medium text-foreground text-sm"
          >
            <span className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-brand-lime [.light_&]:text-brand-lime-ink" />
              {t("previewHeading")}
            </span>
            <span className="flex items-center gap-1 text-muted-foreground text-xs">
              {showMobilePreview ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </span>
          </button>
          {showMobilePreview && (
            <div className="mt-3">
              <LiveCardPreview
                username={username}
                displayName={displayName}
                gripStyle={gripStyle}
                dominantHand={dominantHand}
                playStyle={playStyle}
                category={category}
                hasNoRating={hasNoRating}
                ratingSystem={ratingSystem}
                ratingPoints={ratingPoints}
                bio={bio}
                country={country}
                stateRegion={stateRegion}
                city={city}
                t={t}
                tEnums={tEnums}
              />
            </div>
          )}
        </div>

        {/* Wizard Form Panel */}
        <div className="lg:col-span-7">
          <Card className="p-6 sm:p-8">
            <form onSubmit={handleSubmit}>
              {submitError && (
                <div className="flex items-start gap-3 bg-destructive/15 mb-6 p-4 border border-destructive/30 rounded-lg text-destructive text-sm">
                  <AlertCircle className="flex-shrink-0 mt-0.5 w-5 h-5 text-destructive" />
                  <span>{submitError}</span>
                </div>
              )}

              {/* STEP 1: HANDLE & DISPLAY NAME */}
              {step === 1 && (
                <div className="space-y-6">
                  <div className="flex items-center gap-2 pb-3 border-border/60 border-b font-semibold text-foreground text-sm">
                    <AtSign className="w-4 h-4 text-brand-lime [.light_&]:text-brand-lime-ink" />
                    <span>{t("step1")}</span>
                  </div>

                  <div>
                    <label className="block font-medium text-foreground text-sm">
                      {t("usernameLabel")} <span className="text-primary">*</span>
                    </label>
                    <div className="relative mt-2">
                      <div className="left-0 absolute inset-y-0 flex items-center pl-3.5 font-medium text-muted-foreground pointer-events-none">
                        @
                      </div>
                      <Input
                        type="text"
                        required
                        value={username}
                        onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))}
                        placeholder={t("usernamePlaceholder")}
                        className={cn(
                          "py-2 pr-10 pl-9 font-medium",
                          usernameStatus === "invalid" || usernameStatus === "taken"
                            ? "border-destructive focus-visible:ring-destructive/30"
                            : usernameStatus === "available"
                              ? "border-success focus-visible:ring-success/30"
                              : "border-input"
                        )}
                      />
                      <div className="right-0 absolute inset-y-0 flex items-center pr-3.5">
                        {usernameStatus === "checking" && <Loader2 className="w-4 h-4 text-muted-foreground animate-spin" />}
                        {usernameStatus === "available" && <CheckCircle2 className="w-4 h-4 text-success" />}
                        {(usernameStatus === "taken" || usernameStatus === "invalid") && <AlertCircle className="w-4 h-4 text-destructive" />}
                      </div>
                    </div>

                    <div className="flex justify-between items-center mt-2 text-xs">
                      <span className="text-muted-foreground">{t("usernameHint")}</span>
                      {usernameStatus === "checking" && <span className="font-medium text-muted-foreground">{t("usernameChecking")}</span>}
                      {usernameStatus === "available" && <span className="font-semibold text-success">{t("usernameAvailable")}</span>}
                      {usernameStatus === "taken" && <span className="font-semibold text-destructive">{t("usernameTaken")}</span>}
                      {usernameStatus === "invalid" && username.length > 0 && <span className="font-medium text-destructive">{t("usernameInvalid")}</span>}
                    </div>
                  </div>

                  <div>
                    <label className="block font-medium text-foreground text-sm">
                      {t("displayNameLabel")}
                    </label>
                    <div className="relative mt-2">
                      <div className="left-0 absolute inset-y-0 flex items-center pl-3.5 text-muted-foreground pointer-events-none">
                        <User className="w-4 h-4" />
                      </div>
                      <Input
                        type="text"
                        value={displayName}
                        onChange={(e) => {
                          hasEditedDisplayNameRef.current = true;
                          setDisplayName(e.target.value);
                        }}
                        placeholder={t("displayNamePlaceholder")}
                        className="py-2 pr-4 pl-10"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* STEP 2: SPORT IDENTITY */}
              {step === 2 && (
                <div className="space-y-6">
                  <div className="flex items-center gap-2 pb-3 border-border/60 border-b font-semibold text-foreground text-sm">
                    <Trophy className="w-4 h-4 text-brand-lime [.light_&]:text-brand-lime-ink" />
                    <span>{t("step2")}</span>
                  </div>

                  <div className="gap-4 grid grid-cols-1 sm:grid-cols-2">
                    <div>
                      <label className="block font-medium text-foreground text-sm">
                        {t("gripStyleLabel")}
                      </label>
                      <select
                        value={gripStyle}
                        onChange={(e) => setGripStyle(e.target.value as GripStyle | "")}
                        className="flex bg-background mt-2 px-3 py-2 border border-input rounded-lg focus:outline-none focus:ring-2 focus:ring-ring w-full h-10 text-foreground text-sm transition-colors"
                      >
                        <option value="">{t("gripStylePlaceholder")}</option>
                        {GRIP_STYLES.map((style) => (
                          <option key={style} value={style}>
                            {tEnums(`gripStyle.${style}`)}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block font-medium text-foreground text-sm">
                        {t("dominantHandLabel")}
                      </label>
                      <select
                        value={dominantHand}
                        onChange={(e) => setDominantHand(e.target.value as DominantHand | "")}
                        className="flex bg-background mt-2 px-3 py-2 border border-input rounded-lg focus:outline-none focus:ring-2 focus:ring-ring w-full h-10 text-foreground text-sm transition-colors"
                      >
                        <option value="">--</option>
                        {DOMINANT_HANDS.map((hand) => (
                          <option key={hand} value={hand}>
                            {tEnums(`dominantHand.${hand}`)}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block font-medium text-foreground text-sm">
                        {t("playStyleLabel")}
                      </label>
                      <select
                        value={playStyle}
                        onChange={(e) => setPlayStyle(e.target.value as PlayStyle | "")}
                        className="flex bg-background mt-2 px-3 py-2 border border-input rounded-lg focus:outline-none focus:ring-2 focus:ring-ring w-full h-10 text-foreground text-sm transition-colors"
                      >
                        <option value="">--</option>
                        {PLAY_STYLES.map((style) => (
                          <option key={style} value={style}>
                            {tEnums(`playStyle.${style}`)}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block font-medium text-foreground text-sm">
                        {t("categoryLabel")}
                      </label>
                      <Input
                        type="text"
                        maxLength={80}
                        list="wizard-category-presets"
                        value={category}
                        onChange={(e) => setCategory(e.target.value)}
                        placeholder={t("categoryPlaceholder")}
                        className="mt-2"
                      />
                      <datalist id="wizard-category-presets">
                        {categoryPresets.map((preset) => (
                          <option key={preset} value={preset} />
                        ))}
                      </datalist>
                    </div>
                  </div>

                  <div>
                    <label className="block font-medium text-foreground text-sm">
                      {t("visibilityLabel")}
                    </label>
                    <select
                      value={visibility}
                      onChange={(e) => setVisibility(e.target.value as ProfileVisibility)}
                      className="flex bg-background mt-2 px-3 py-2 border border-input rounded-lg focus:outline-none focus:ring-2 focus:ring-ring w-full h-10 text-foreground text-sm transition-colors"
                    >
                      {PROFILE_VISIBILITIES.map((vis) => (
                        <option key={vis} value={vis}>
                          {tEnums(`visibility.${vis}`)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-3">
                    <label className="flex items-center gap-2.5 text-sm font-medium text-foreground cursor-pointer">
                      <input
                        type="checkbox"
                        checked={hasNoRating}
                        onChange={(e) => setHasNoRating(e.target.checked)}
                        className="h-4 w-4 accent-primary"
                      />
                      <span>{t("hasNoRatingLabel")}</span>
                    </label>

                    {!hasNoRating && (
                      <div className="gap-4 grid grid-cols-1 sm:grid-cols-2">
                        <div>
                          <label className="block font-medium text-foreground text-sm">
                            {t("ratingSystemLabel")}
                          </label>
                          <select
                            value={ratingSystem}
                            onChange={(e) => setRatingSystem(e.target.value as RatingSystem)}
                            className="flex bg-background mt-2 px-3 py-2 border border-input rounded-lg focus:outline-none focus:ring-2 focus:ring-ring w-full h-10 text-foreground text-sm transition-colors"
                          >
                            {RATING_SYSTEMS.filter((s) => s !== "OTHER").map((sys) => (
                              <option key={sys} value={sys}>
                                {tEnums(`ratingSystem.${sys}`)}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block font-medium text-foreground text-sm">
                            {t("ratingPointsLabel")}
                          </label>
                          <Input
                            type="number"
                            min={0}
                            max={100000}
                            value={ratingPoints}
                            onChange={(e) => setRatingPoints(e.target.value)}
                            placeholder="e.g. 1650"
                            className="mt-2"
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="block font-medium text-foreground text-sm">
                      {t("bioLabel")}
                    </label>
                    <textarea
                      rows={4}
                      value={bio}
                      onChange={(e) => setBio(e.target.value)}
                      placeholder={t("bioPlaceholder")}
                      className="flex bg-background mt-2 p-3 border border-input rounded-lg focus:outline-none focus:ring-2 focus:ring-ring w-full text-foreground placeholder:text-muted-foreground text-sm leading-6 transition-colors"
                    />
                  </div>
                </div>
              )}

              {/* STEP 3: LOCATION & SOCIAL */}
              {step === 3 && (
                <div className="space-y-6">
                  <div className="flex items-center gap-2 pb-3 border-border/60 border-b font-semibold text-foreground text-sm">
                    <MapPin className="w-4 h-4 text-brand-lime [.light_&]:text-brand-lime-ink" />
                    <span>{t("step3")}</span>
                  </div>

                  <div className="gap-4 grid grid-cols-1 sm:grid-cols-2">
                    <div>
                      <label className="block font-medium text-foreground text-sm">
                        {t("countryLabel")} <span className="text-primary">*</span>
                      </label>
                      <select
                        value={country}
                        onChange={(e) => setCountry(e.target.value)}
                        className="flex bg-background mt-2 px-3 py-2 border border-input rounded-lg focus:outline-none focus:ring-2 focus:ring-ring w-full h-10 text-foreground text-sm transition-colors"
                      >
                        <option value="Brazil">Brazil</option>
                        <option value="United States">United States</option>
                        <option value="Germany">Germany</option>
                        <option value="Japan">Japan</option>
                        <option value="China">China</option>
                        <option value="France">France</option>
                        <option value="Sweden">Sweden</option>
                        <option value="South Korea">South Korea</option>
                        <option value="Portugal">Portugal</option>
                        <option value="United Kingdom">United Kingdom</option>
                        <option value="Other">Other Country</option>
                      </select>
                    </div>

                    <div>
                      <label className="block font-medium text-foreground text-sm">
                        {t("stateLabel")}
                      </label>
                      <Input
                        type="text"
                        value={stateRegion}
                        onChange={(e) => setStateRegion(e.target.value)}
                        placeholder={t("statePlaceholder")}
                        className="mt-2"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-medium text-foreground text-sm">
                      {t("cityLabel")}
                    </label>
                    <Input
                      type="text"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder={t("cityPlaceholder")}
                      className="mt-2"
                    />
                  </div>

                  <div>
                    <label className="block font-medium text-foreground text-sm">
                      {t("instagramLabel")}
                    </label>
                    <div className="relative mt-2">
                      <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center gap-1.5 pl-3.5 text-muted-foreground">
                        <InstagramIcon className="h-4 w-4" />
                        <span className="font-medium">@</span>
                      </div>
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
                        className="py-2 pl-14 pr-4"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Navigation Buttons */}
              <div className="flex justify-between items-center mt-8 pt-6 border-border/60 border-t">
                {step > 1 ? (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handlePrevStep}
                    className="gap-2"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>{t("back")}</span>
                  </Button>
                ) : (
                  <div />
                )}

                {step < 3 ? (
                  <Button
                    key="next-step-button"
                    type="button"
                    onClick={handleNextStep}
                    disabled={usernameStatus === "invalid" || usernameStatus === "checking" || !username.trim()}
                    className="gap-2"
                  >
                    <span>{t("next")}</span>
                    <ArrowRight className="w-4 h-4" />
                  </Button>
                ) : (
                  <TactileButton
                    key="submit-profile-button"
                    type="submit"
                    tone="blue"
                    disabled={isSubmitting}
                    className="gap-2"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>{t("submitting")}</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4" />
                        <span>{t("submit")}</span>
                      </>
                    )}
                  </TactileButton>
                )}
              </div>
            </form>
          </Card>
        </div>

        {/* Live Card Preview Panel (Desktop) */}
        <div className="hidden lg:block lg:col-span-5">
          <div className="top-8 sticky">
            <div className="flex items-center gap-2 mb-3 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
              <Eye className="w-4 h-4 text-brand-lime [.light_&]:text-brand-lime-ink" />
              <span>{t("previewHeading")}</span>
            </div>
            <LiveCardPreview
              username={username}
              displayName={displayName}
              gripStyle={gripStyle}
              dominantHand={dominantHand}
              playStyle={playStyle}
              category={category}
              hasNoRating={hasNoRating}
              ratingSystem={ratingSystem}
              ratingPoints={ratingPoints}
              bio={bio}
              country={country}
              stateRegion={stateRegion}
              city={city}
              t={t}
              tEnums={tEnums}
            />
          </div>
        </div>
      </div>
    </div>
  );
};

interface LiveCardPreviewProps {
  username: string;
  displayName: string;
  gripStyle: GripStyle | "";
  dominantHand: DominantHand | "";
  playStyle: PlayStyle | "";
  category: string;
  hasNoRating: boolean;
  ratingSystem: RatingSystem;
  ratingPoints: string;
  bio: string;
  country: string;
  stateRegion: string;
  city: string;
  t: (key: string) => string;
  tEnums: (key: string) => string;
}

const LiveCardPreview: React.FC<LiveCardPreviewProps> = ({
  username,
  displayName,
  gripStyle,
  dominantHand,
  playStyle,
  category,
  hasNoRating,
  ratingSystem,
  ratingPoints,
  bio,
  country,
  stateRegion,
  city,
  t,
  tEnums
}) => {
  const cleanUsername = username.trim() || "player_handle";
  const locationStr = [city.trim(), stateRegion.trim(), country.trim()].filter(Boolean).join(", ");

  return (
    <Card className="p-6 sm:p-8 overflow-hidden transition-all">
      <div className="flex justify-between items-start gap-4">
        <div className="flex items-center gap-4">
          <div className="flex justify-center items-center bg-primary shadow-sm rounded-xl w-14 h-14 font-bold text-primary-foreground text-xl">
            {(displayName || cleanUsername).charAt(0).toUpperCase()}
          </div>
          <div>
            <h3 className="font-bold text-foreground text-lg tracking-tight">
              {displayName.trim() || `@${cleanUsername}`}
            </h3>
            <p className="font-medium text-primary text-xs">@{cleanUsername}</p>
          </div>
        </div>
        <Badge variant="success" className="gap-1.5 px-2.5 py-0.5">
          <span className="bg-success rounded-full w-1.5 h-1.5" />
          Active
        </Badge>
      </div>

      {locationStr && (
        <div className="flex items-center gap-1.5 mt-4 font-medium text-muted-foreground text-xs">
          <MapPin className="w-3.5 h-3.5 text-brand-lime [.light_&]:text-brand-lime-ink" />
          <span>{locationStr}</span>
        </div>
      )}

      {/* Sport Badges */}
      <div className="flex flex-wrap gap-1.5 mt-4">
        {gripStyle ? (
          <Badge variant="default" className="font-medium">
            {tEnums(`gripStyle.${gripStyle}`)}
          </Badge>
        ) : (
          <Badge variant="outline" className="font-normal text-muted-foreground">
            {t("badgeGrip")}
          </Badge>
        )}

        {dominantHand ? (
          <Badge variant="secondary" className="font-medium">
            {tEnums(`dominantHand.${dominantHand}`)}
          </Badge>
        ) : (
          <Badge variant="outline" className="font-normal text-muted-foreground">
            {t("badgeHand")}
          </Badge>
        )}

        {playStyle ? (
          <Badge variant="outline" className="font-medium">
            {tEnums(`playStyle.${playStyle}`)}
          </Badge>
        ) : null}

        {category.trim() ? (
          <Badge variant="default" className="font-medium">
            {category.trim()}
          </Badge>
        ) : null}

        {hasNoRating ? (
          <Badge variant="secondary" className="font-medium">
            {tEnums("noRatingBadge")}
          </Badge>
        ) : ratingPoints.trim() ? (
          <Badge variant="success" className="font-medium">
            {tEnums(`ratingSystem.${ratingSystem}`)}: {ratingPoints} pts
          </Badge>
        ) : (
          <Badge variant="outline" className="font-normal text-muted-foreground">
            {t("badgeRating")}
          </Badge>
        )}
      </div>

      {/* Bio Section */}
      <div className="mt-5 pt-4 border-border/60 border-t">
        <p className="font-semibold text-[11px] text-muted-foreground uppercase tracking-wider">Bio</p>
        <p className="mt-1 text-foreground/80 text-xs sm:text-sm line-clamp-4 leading-relaxed">
          {bio.trim() || "Player story will appear right here as you type in step 2..."}
        </p>
      </div>

      {/* Footer URL preview */}
      <div className="bg-background mt-5 px-3 py-2 border border-border rounded-lg font-mono text-[11px] text-muted-foreground truncate">
        rallies.app/profiles/{cleanUsername}
      </div>
    </Card>
  );
};

const ClerkProfileSetupWizard: React.FC<ProfileSetupWizardProps> = (props) => {
  const { getToken } = useAuth();
  const { user } = useUser();
  const clerkDisplayName =
    user?.fullName?.trim() ||
    [user?.firstName, user?.lastName].filter(Boolean).join(" ").trim() ||
    "";

  return (
    <ProfileSetupWizardInner
      {...props}
      getToken={getToken}
      initialDisplayName={clerkDisplayName}
    />
  );
};

export const ProfileSetupWizard: React.FC<ProfileSetupWizardProps> = (props) => {
  if (isClerkConfigured) {
    return <ClerkProfileSetupWizard {...props} />;
  }

  return <ProfileSetupWizardInner {...props} />;
};
