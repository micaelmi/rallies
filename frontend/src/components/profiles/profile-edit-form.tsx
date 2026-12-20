"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  AlertCircle,
  Award,
  CheckCircle2,
  ChevronDown,
  Eye,
  Loader2,
  Lock,
  Plus,
  Save,
  Sparkles,
  Trash2,
  Trophy
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { useOptionalAuthToken } from "@/components/shared/client-auth-token";
import { TactileButton } from "@/components/shared/tactile-button";
import { WALLET_UPDATED_EVENT } from "@/components/wallet/wallet-balance-badge";
import { Button } from "@/components/ui/button";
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
import {
  CATEGORY_PRESETS_BY_LOCALE,
  DOMINANT_HANDS,
  GRIP_STYLES,
  PLAY_STYLES,
  PROFILE_VISIBILITIES,
  RATING_SYSTEMS,
  RESULT_PLACEMENTS,
  formatBestResult,
  type DominantHand,
  type EditableProfileData,
  type GripStyle,
  type OwnProfileData,
  type PlayStyle,
  type ProfileRatingItem,
  type ProfileResultItem,
  type ProfileVisibility,
  type RatingSystem,
  type ResultPlacement
} from "./profile-types";

export type { EditableProfileData } from "./profile-types";

type ProfileEditFormProps = {
  mode: "self" | "target";
  initialProfile: EditableProfileData;
  collapsible?: boolean;
  defaultOpen?: boolean;
  onUpdated?: (updated: OwnProfileData) => void;
  onCancel?: () => void;
};

type UsernameAvailabilityStatus =
  | "unchanged"
  | "checking"
  | "available"
  | "taken"
  | "invalid";

export function ProfileEditForm({
  mode,
  initialProfile,
  collapsible = false,
  defaultOpen = true,
  onUpdated,
  onCancel
}: ProfileEditFormProps) {
  const [isOpen, setIsOpen] = useState(!collapsible || defaultOpen);
  const t = useTranslations("profiles.edit");
  const tEnums = useTranslations("profiles.enums");
  const tMe = useTranslations("profiles.me");
  const locale = useLocale();
  const router = useRouter();
  const getToken = useOptionalAuthToken();

  const [username, setUsername] = useState(initialProfile.username);
  const [fullName, setFullName] = useState(initialProfile.fullName ?? "");
  const [usernameStatus, setUsernameStatus] =
    useState<UsernameAvailabilityStatus>("unchanged");
  const [visibility, setVisibility] = useState<ProfileVisibility>(
    initialProfile.visibility ?? "PUBLIC"
  );
  const [country, setCountry] = useState(initialProfile.country);
  const [stateRegion, setStateRegion] = useState(initialProfile.state ?? "");
  const [city, setCity] = useState(initialProfile.city ?? "");
  const [instagramHandle, setInstagramHandle] = useState(
    extractInstagramHandle(initialProfile.instagramUrl)
  );
  const [description, setDescription] = useState(
    initialProfile.description ?? ""
  );
  const [preferredLocale, setPreferredLocale] = useState(
    initialProfile.preferredLocale ?? ""
  );

  // Table tennis specifications
  const [gripStyle, setGripStyle] = useState<GripStyle | "">(
    initialProfile.gripStyle ?? ""
  );
  const [dominantHand, setDominantHand] = useState<DominantHand | "">(
    initialProfile.dominantHand ?? ""
  );
  const [playStyle, setPlayStyle] = useState<PlayStyle | "">(
    initialProfile.playStyle ?? ""
  );
  const [category, setCategory] = useState(initialProfile.category ?? "");

  // Ratings
  const [hasNoRating, setHasNoRating] = useState<boolean>(
    Boolean(initialProfile.hasNoRating)
  );
  const [autoImportTournamentResults, setAutoImportTournamentResults] =
    useState<boolean>(initialProfile.autoImportTournamentResults ?? true);
  const [showClubsOnProfile, setShowClubsOnProfile] = useState<boolean>(
    initialProfile.showClubsOnProfile ?? true
  );
  const [ratings, setRatings] = useState<ProfileRatingItem[]>(
    initialProfile.ratings ?? []
  );

  // Best results
  const [bestResults, setBestResults] = useState<ProfileResultItem[]>(
    initialProfile.bestResults ?? []
  );

  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState(false);
  const [rewardedCoins, setRewardedCoins] = useState(0);

  useEffect(() => {
    setInstagramHandle(extractInstagramHandle(initialProfile.instagramUrl));
  }, [initialProfile.instagramUrl]);

  // Debounced live username availability check when username is modified
  useEffect(() => {
    const clean = username.trim();
    if (clean === initialProfile.username) {
      setUsernameStatus("unchanged");
      return;
    }

    if (!/^[a-zA-Z0-9_]{3,30}$/.test(clean)) {
      setUsernameStatus("invalid");
      return;
    }

    setUsernameStatus("checking");
    let active = true;
    const timer = setTimeout(async () => {
      try {
        const token = await getToken();
        const headers: Record<string, string> = {};
        if (token) {
          headers.Authorization = `Bearer ${token}`;
        }

        const res = await fetch(
          `${getApiBaseUrl()}/profiles/username-availability?username=${encodeURIComponent(clean)}`,
          { headers, cache: "no-store" }
        );
        if (!active) return;

        if (!res.ok) {
          setUsernameStatus("invalid");
          return;
        }
        const data = (await res.json()) as {
          available: boolean;
          isCurrent: boolean;
        };
        if (!active) return;

        setUsernameStatus(data.available ? "available" : "taken");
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
  }, [getToken, initialProfile.username, username]);

  function addRatingRow() {
    setHasNoRating(false);
    setRatings((prev) => [
      ...prev,
      { system: "CBTM", customSystemName: "", points: 1000 }
    ]);
  }

  function updateRatingRow(
    index: number,
    patch: Partial<ProfileRatingItem>
  ) {
    setRatings((prev) =>
      prev.map((row, idx) => (idx === index ? { ...row, ...patch } : row))
    );
  }

  function removeRatingRow(index: number) {
    setRatings((prev) => prev.filter((_, idx) => idx !== index));
  }

  function addResultRow() {
    setBestResults((prev) => [
      ...prev,
      {
        placement: "CHAMPION",
        tournamentName: "",
        category: category.trim() || "",
        year: new Date().getFullYear(),
        count: 1
      }
    ]);
  }

  function updateResultRow(
    index: number,
    patch: Partial<ProfileResultItem>
  ) {
    setBestResults((prev) =>
      prev.map((row, idx) => (idx === index ? { ...row, ...patch } : row))
    );
  }

  function removeResultRow(index: number) {
    setBestResults((prev) => prev.filter((_, idx) => idx !== index));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (
      usernameStatus === "taken" ||
      usernameStatus === "invalid" ||
      usernameStatus === "checking"
    ) {
      return;
    }

    setIsSaving(true);
    setErrorMessage(null);
    setSuccessMessage(false);
    setRewardedCoins(0);

    try {
      const token = await getToken();
      const headers: Record<string, string> = {
        "Content-Type": "application/json"
      };
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }

      const normalizedRatings = hasNoRating
        ? []
        : ratings.map((r) => ({
            system: r.system,
            ...(r.system === "OTHER"
              ? { customSystemName: r.customSystemName?.trim() || "" }
              : { customSystemName: null }),
            points: Number.isFinite(Number(r.points)) ? Number(r.points) : 0
          }));

      const normalizedResults = bestResults
        .filter((r) => r.tournamentName.trim().length >= 2)
        .map((r) => ({
          placement: r.placement,
          tournamentName: r.tournamentName.trim(),
          category: r.category?.trim() ? r.category.trim() : null,
          year: Number(r.year) || new Date().getFullYear(),
          count: Math.max(1, Number(r.count) || 1)
        }));

      const payload: Record<string, unknown> = {
        username: username.trim(),
        fullName: fullName.trim() ? fullName.trim() : null,
        visibility,
        country: country.trim(),
        city: city.trim() ? city.trim() : null,
        state: stateRegion.trim() ? stateRegion.trim() : null,
        instagramUrl: buildInstagramUrlFromHandle(instagramHandle),
        description: description.trim() ? description.trim() : null,
        gripStyle: gripStyle || null,
        dominantHand: dominantHand || null,
        playStyle: playStyle || null,
        category: category.trim() ? category.trim() : null,
        hasNoRating,
        autoImportTournamentResults,
        showClubsOnProfile,
        ratings: normalizedRatings,
        bestResults: normalizedResults
      };

      if (preferredLocale === "en" || preferredLocale === "pt-BR") {
        payload.preferredLocale = preferredLocale;
      }

      const endpoint =
        mode === "self"
          ? `${getApiBaseUrl()}/profiles/me`
          : `${getApiBaseUrl()}/profiles/${encodeURIComponent(initialProfile.username)}`;

      const response = await fetch(endpoint, {
        method: "PATCH",
        headers,
        body: JSON.stringify(payload)
      });

      if (response.status === 409) {
        setUsernameStatus("taken");
        setErrorMessage(t("conflictError"));
        return;
      }

      if (response.status === 403) {
        setErrorMessage(t("forbiddenError"));
        return;
      }

      if (!response.ok) {
        setErrorMessage(t("genericError"));
        return;
      }

      const updated = (await response.json()) as OwnProfileData;
      setSuccessMessage(true);
      setRatings(updated.ratings ?? []);
      setBestResults(updated.bestResults ?? []);

      if (updated.coinsAwardedNow && updated.coinsAwardedNow > 0) {
        setRewardedCoins(updated.coinsAwardedNow);
        if (typeof window !== "undefined") {
          window.dispatchEvent(new Event(WALLET_UPDATED_EVENT));
        }
      }

      onUpdated?.(updated);
      if (mode === "self") {
        router.refresh();
      }
    } catch {
      setErrorMessage(t("genericError"));
    } finally {
      setIsSaving(false);
    }
  }

  const categoryPresets =
    locale === "pt-BR"
      ? CATEGORY_PRESETS_BY_LOCALE["pt-BR"]
      : CATEGORY_PRESETS_BY_LOCALE.en;

  const isSubmitDisabled =
    isSaving ||
    usernameStatus === "checking" ||
    usernameStatus === "taken" ||
    usernameStatus === "invalid";

  return (
    <Card>
      {collapsible ? (
        <button
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          aria-expanded={isOpen}
          data-testid="profile-edit-toggle"
          className="flex w-full items-center justify-between gap-4 p-6 text-left transition-colors hover:bg-muted/40"
        >
          <div>
            <CardTitle>{t("title")}</CardTitle>
            <CardDescription className="mt-1">{t("description")}</CardDescription>
          </div>
          <div className="flex shrink-0 items-center gap-2 text-xs font-semibold text-primary">
            <span className="hidden sm:inline">
              {isOpen ? t("collapseHint") : t("expandHint")}
            </span>
            <ChevronDown
              className={cn(
                "h-5 w-5 transition-transform duration-200",
                isOpen && "rotate-180"
              )}
            />
          </div>
        </button>
      ) : (
        <CardHeader>
          <CardTitle>{t("title")}</CardTitle>
          <CardDescription>{t("description")}</CardDescription>
        </CardHeader>
      )}
      {(!collapsible || isOpen) ? (
      <CardContent className={collapsible ? "border-t border-border pt-6" : undefined}>
        <form
          onSubmit={handleSubmit}
          className="space-y-6"
          data-testid="profile-edit-form"
        >
          {/* Visibility selector */}
          <div className="space-y-2">
            <span className="text-sm font-medium text-foreground">
              {t("visibilityLabel")}
            </span>
            <div className="grid gap-3 sm:grid-cols-2">
              {PROFILE_VISIBILITIES.map((option) => {
                const selected = visibility === option;
                return (
                  <button
                    key={option}
                    type="button"
                    onClick={() => setVisibility(option)}
                    data-testid={`profile-visibility-${option}`}
                    className={cn(
                      "flex items-start gap-3 rounded-xl border p-3.5 text-left transition-colors",
                      selected
                        ? "border-primary bg-primary/10"
                        : "border-border hover:border-primary/40"
                    )}
                  >
                    {option === "PUBLIC" ? (
                      <Eye
                        className={cn(
                          "mt-0.5 h-4 w-4 shrink-0",
                          selected ? "text-primary" : "text-muted-foreground"
                        )}
                      />
                    ) : (
                      <Lock
                        className={cn(
                          "mt-0.5 h-4 w-4 shrink-0",
                          selected ? "text-primary" : "text-muted-foreground"
                        )}
                      />
                    )}
                    <div>
                      <p className="font-medium text-foreground text-sm">
                        {tEnums(`visibility.${option}`)}
                      </p>
                      <p className="mt-0.5 text-muted-foreground text-xs">
                        {option === "PUBLIC"
                          ? t("visibilityPublicHint")
                          : t("visibilityClubMatesHint")}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Profile Results & Club Display Preferences */}
          <div className="space-y-3 rounded-xl border border-border bg-muted p-4">
            <h3 className="font-semibold text-foreground text-sm">
              {t("privacyAndIntegrationsTitle")}
            </h3>
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={autoImportTournamentResults}
                onChange={(e) => setAutoImportTournamentResults(e.target.checked)}
                data-testid="profile-auto-import-toggle"
                className="mt-1 h-4 w-4 rounded border-border text-primary focus:ring-primary"
              />
              <div>
                <p className="font-medium text-foreground text-sm">
                  {t("autoImportTournamentResultsLabel")}
                </p>
                <p className="text-muted-foreground text-xs">
                  {t("autoImportTournamentResultsHint")}
                </p>
              </div>
            </label>
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={showClubsOnProfile}
                onChange={(e) => setShowClubsOnProfile(e.target.checked)}
                data-testid="profile-show-clubs-toggle"
                className="mt-1 h-4 w-4 rounded border-border text-primary focus:ring-primary"
              />
              <div>
                <p className="font-medium text-foreground text-sm">
                  {t("showClubsOnProfileLabel")}
                </p>
                <p className="text-muted-foreground text-xs">
                  {t("showClubsOnProfileHint")}
                </p>
              </div>
            </label>
          </div>

          {/* Handle & Location fields */}
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="space-y-1.5">
              <span className="text-sm font-medium text-foreground">
                {t("usernameLabel")}
              </span>
              <div className="relative">
                <Input
                  required
                  minLength={3}
                  maxLength={30}
                  pattern="^[a-zA-Z0-9_]+$"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className={cn(
                    "pr-9",
                    usernameStatus === "taken" || usernameStatus === "invalid"
                      ? "border-destructive focus-visible:ring-destructive/30"
                      : usernameStatus === "available"
                        ? "border-emerald-500 focus-visible:ring-emerald-500/30"
                        : ""
                  )}
                  data-testid="profile-edit-username"
                />
                <div className="pointer-events-none absolute inset-y-0 right-3 flex items-center">
                  {usernameStatus === "checking" && (
                    <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                  )}
                  {usernameStatus === "available" && (
                    <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                  )}
                  {(usernameStatus === "taken" ||
                    usernameStatus === "invalid") && (
                    <AlertCircle className="h-4 w-4 text-destructive" />
                  )}
                </div>
              </div>
              {usernameStatus === "checking" && (
                <p className="text-muted-foreground text-xs">
                  {t("usernameChecking")}
                </p>
              )}
              {usernameStatus === "available" && (
                <p
                  className="font-medium text-emerald-600 text-xs dark:text-emerald-400"
                  data-testid="profile-username-available"
                >
                  {t("usernameAvailable")}
                </p>
              )}
              {usernameStatus === "taken" && (
                <p
                  className="font-medium text-destructive text-xs"
                  data-testid="profile-username-taken"
                >
                  {t("usernameTaken")}
                </p>
              )}
              {usernameStatus === "invalid" && (
                <p className="font-medium text-destructive text-xs">
                  {t("usernameInvalid")}
                </p>
              )}
            </label>

            <label className="space-y-1.5">
              <span className="text-sm font-medium text-foreground">
                {t("displayNameLabel")}
              </span>
              <Input
                maxLength={240}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder={t("displayNamePlaceholder")}
                data-testid="profile-edit-display-name"
              />
            </label>

            <label className="space-y-1.5">
              <span className="text-sm font-medium text-foreground">
                {t("countryLabel")}
              </span>
              <Input
                required
                maxLength={120}
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                data-testid="profile-edit-country"
              />
            </label>

            <label className="space-y-1.5">
              <span className="text-sm font-medium text-foreground">
                {t("stateLabel")}
              </span>
              <Input
                maxLength={120}
                value={stateRegion}
                onChange={(e) => setStateRegion(e.target.value)}
                data-testid="profile-edit-state"
              />
            </label>

            <label className="space-y-1.5">
              <span className="text-sm font-medium text-foreground">
                {t("cityLabel")}
              </span>
              <Input
                maxLength={120}
                value={city}
                onChange={(e) => setCity(e.target.value)}
                data-testid="profile-edit-city"
              />
            </label>

            <label className="space-y-1.5">
              <span className="text-sm font-medium text-foreground">
                {t("instagramLabel")}
              </span>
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
                  data-testid="profile-edit-instagram"
                />
              </div>
            </label>

            {initialProfile.preferredLocale !== undefined ? (
              <label className="space-y-1.5">
                <span className="text-sm font-medium text-foreground">
                  {t("localeLabel")}
                </span>
                <select
                  value={preferredLocale || "en"}
                  onChange={(e) => setPreferredLocale(e.target.value)}
                  className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-foreground text-sm"
                  data-testid="profile-edit-locale"
                >
                  <option value="en">English (en)</option>
                  <option value="pt-BR">Português (pt-BR)</option>
                </select>
              </label>
            ) : null}
          </div>

          {/* Table Tennis Player Specs */}
          <div className="space-y-4 border-border/60 border-t pt-5">
            <h3 className="flex items-center gap-2 font-semibold text-foreground text-sm">
              <Award className="h-4 w-4 text-brand-lime [.light_&]:text-brand-lime-ink" />
              <span>{t("sportSpecsTitle")}</span>
            </h3>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <label className="space-y-1.5">
                <span className="text-sm font-medium text-foreground">
                  {t("gripStyleLabel")}
                </span>
                <select
                  value={gripStyle}
                  onChange={(e) =>
                    setGripStyle(e.target.value as GripStyle | "")
                  }
                  className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-foreground text-sm"
                  data-testid="profile-edit-grip"
                >
                  <option value="">{t("selectGripPlaceholder")}</option>
                  {GRIP_STYLES.map((style) => (
                    <option key={style} value={style}>
                      {tEnums(`gripStyle.${style}`)}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1.5">
                <span className="text-sm font-medium text-foreground">
                  {t("dominantHandLabel")}
                </span>
                <select
                  value={dominantHand}
                  onChange={(e) =>
                    setDominantHand(e.target.value as DominantHand | "")
                  }
                  className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-foreground text-sm"
                  data-testid="profile-edit-hand"
                >
                  <option value="">{t("selectHandPlaceholder")}</option>
                  {DOMINANT_HANDS.map((hand) => (
                    <option key={hand} value={hand}>
                      {tEnums(`dominantHand.${hand}`)}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1.5">
                <span className="text-sm font-medium text-foreground">
                  {t("playStyleLabel")}
                </span>
                <select
                  value={playStyle}
                  onChange={(e) =>
                    setPlayStyle(e.target.value as PlayStyle | "")
                  }
                  className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-foreground text-sm"
                  data-testid="profile-edit-play-style"
                >
                  <option value="">{t("selectPlayStylePlaceholder")}</option>
                  {PLAY_STYLES.map((style) => (
                    <option key={style} value={style}>
                      {tEnums(`playStyle.${style}`)}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1.5">
                <span className="text-sm font-medium text-foreground">
                  {t("categoryLabel")}
                </span>
                <Input
                  maxLength={80}
                  list="profile-category-presets"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  placeholder={t("categoryPlaceholder")}
                  data-testid="profile-edit-category"
                />
                <datalist id="profile-category-presets">
                  {categoryPresets.map((preset) => (
                    <option key={preset} value={preset} />
                  ))}
                </datalist>
              </label>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {categoryPresets.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setCategory(preset)}
                  className={cn(
                    "rounded-full border px-2.5 py-0.5 text-xs transition-colors",
                    category === preset
                      ? "border-primary bg-primary/15 font-medium text-primary"
                      : "border-border text-muted-foreground hover:border-primary/40 hover:text-foreground"
                  )}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          {/* Ratings Section */}
          <div className="space-y-4 border-border/60 border-t pt-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-semibold text-foreground text-sm">
                {t("ratingsTitle")}
              </h3>
              {!hasNoRating && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={addRatingRow}
                  disabled={ratings.length >= 10}
                  className="gap-1.5"
                  data-testid="profile-add-rating-btn"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{t("addRatingButton")}</span>
                </Button>
              )}
            </div>

            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-muted p-3.5">
              <input
                type="checkbox"
                checked={hasNoRating}
                onChange={(e) => {
                  const next = e.target.checked;
                  setHasNoRating(next);
                  if (next) {
                    setRatings([]);
                  }
                }}
                className="mt-1 h-4 w-4 rounded border-input accent-primary"
                data-testid="profile-has-no-rating"
              />
              <div>
                <p className="font-medium text-foreground text-sm">
                  {t("hasNoRatingLabel")}
                </p>
                <p className="text-muted-foreground text-xs">
                  {t("hasNoRatingHint")}
                </p>
              </div>
            </label>

            {!hasNoRating && ratings.length > 0 && (
              <div className="space-y-3">
                {ratings.map((row, idx) => (
                  <div
                    key={idx}
                    className="grid items-end gap-3 rounded-xl border border-border/70 p-3 sm:grid-cols-[1fr_1fr_140px_auto]"
                    data-testid={`profile-rating-row-${idx}`}
                  >
                    <label className="space-y-1">
                      <span className="font-medium text-muted-foreground text-xs">
                        {t("ratingSystemLabel")}
                      </span>
                      <select
                        value={row.system}
                        onChange={(e) =>
                          updateRatingRow(idx, {
                            system: e.target.value as RatingSystem
                          })
                        }
                        className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-foreground text-sm"
                      >
                        {RATING_SYSTEMS.map((sys) => (
                          <option key={sys} value={sys}>
                            {tEnums(`ratingSystem.${sys}`)}
                          </option>
                        ))}
                      </select>
                    </label>

                    {row.system === "OTHER" ? (
                      <label className="space-y-1">
                        <span className="font-medium text-muted-foreground text-xs">
                          {t("customSystemLabel")}
                        </span>
                        <Input
                          required
                          maxLength={60}
                          value={row.customSystemName ?? ""}
                          onChange={(e) =>
                            updateRatingRow(idx, {
                              customSystemName: e.target.value
                            })
                          }
                          placeholder={t("customSystemPlaceholder")}
                        />
                      </label>
                    ) : (
                      <div className="hidden sm:block" />
                    )}

                    <label className="space-y-1">
                      <span className="font-medium text-muted-foreground text-xs">
                        {t("ratingPointsLabel")}
                      </span>
                      <Input
                        type="number"
                        required
                        min={0}
                        max={100000}
                        value={row.points}
                        onChange={(e) =>
                          updateRatingRow(idx, {
                            points: Number(e.target.value)
                          })
                        }
                      />
                    </label>

                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => removeRatingRow(idx)}
                      aria-label={t("removeRatingButton")}
                      className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Best Results Section */}
          <div className="space-y-4 border-border/60 border-t pt-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="flex items-center gap-2 font-semibold text-foreground text-sm">
                  <Trophy className="h-4 w-4 text-amber-500" />
                  <span>{t("bestResultsTitle")}</span>
                </h3>
                <p className="text-muted-foreground text-xs">
                  {t("bestResultsHint")}
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={addResultRow}
                disabled={bestResults.length >= 30}
                className="gap-1.5"
                data-testid="profile-add-result-btn"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{t("addResultButton")}</span>
              </Button>
            </div>

            {bestResults.length > 0 && (
              <div className="space-y-3">
                {bestResults.map((row, idx) => (
                  <div
                    key={idx}
                    className="space-y-3 rounded-xl border border-border/70 p-3.5"
                    data-testid={`profile-result-row-${idx}`}
                  >
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[160px_1fr_140px_100px_90px_auto]">
                      <label className="space-y-1">
                        <span className="font-medium text-muted-foreground text-xs">
                          {t("placementLabel")}
                        </span>
                        <select
                          value={row.placement}
                          onChange={(e) =>
                            updateResultRow(idx, {
                              placement: e.target.value as ResultPlacement
                            })
                          }
                          className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-foreground text-sm"
                        >
                          {RESULT_PLACEMENTS.map((place) => (
                            <option key={place} value={place}>
                              {tEnums(`placement.${place}`)}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="space-y-1">
                        <span className="font-medium text-muted-foreground text-xs">
                          {t("tournamentNameLabel")}
                        </span>
                        <Input
                          required
                          minLength={2}
                          maxLength={160}
                          value={row.tournamentName}
                          onChange={(e) =>
                            updateResultRow(idx, {
                              tournamentName: e.target.value
                            })
                          }
                          placeholder={t("tournamentNamePlaceholder")}
                        />
                      </label>

                      <label className="space-y-1">
                        <span className="font-medium text-muted-foreground text-xs">
                          {t("resultCategoryLabel")}
                        </span>
                        <Input
                          maxLength={80}
                          value={row.category ?? ""}
                          onChange={(e) =>
                            updateResultRow(idx, { category: e.target.value })
                          }
                          placeholder={t("resultCategoryPlaceholder")}
                        />
                      </label>

                      <label className="space-y-1">
                        <span className="font-medium text-muted-foreground text-xs">
                          {t("yearLabel")}
                        </span>
                        <Input
                          type="number"
                          required
                          min={1950}
                          max={2100}
                          value={row.year}
                          onChange={(e) =>
                            updateResultRow(idx, {
                              year: Number(e.target.value)
                            })
                          }
                        />
                      </label>

                      <label className="space-y-1">
                        <span className="font-medium text-muted-foreground text-xs">
                          {t("countLabel")}
                        </span>
                        <Input
                          type="number"
                          required
                          min={1}
                          max={99}
                          value={row.count}
                          onChange={(e) =>
                            updateResultRow(idx, {
                              count: Number(e.target.value)
                            })
                          }
                        />
                      </label>

                      <div className="flex items-end">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => removeResultRow(idx)}
                          aria-label={t("removeResultButton")}
                          className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>

                    {row.tournamentName.trim() && (
                      <p className="text-muted-foreground text-xs">
                        <span className="font-medium text-foreground">
                          {t("resultPreviewLabel")}:{" "}
                        </span>
                        {formatBestResult(
                          row,
                          tEnums(`placement.${row.placement}`)
                        )}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <label className="block space-y-1.5 border-border/60 border-t pt-5">
            <span className="text-sm font-medium text-foreground">
              {t("bioLabel")}
            </span>
            <textarea
              rows={4}
              maxLength={2000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="flex w-full rounded-lg border border-input bg-background px-3.5 py-2 text-foreground text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              data-testid="profile-edit-bio"
            />
          </label>

          {errorMessage ? (
            <p
              className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-destructive text-sm"
              data-testid="profile-edit-error"
            >
              {errorMessage}
            </p>
          ) : null}

          {rewardedCoins > 0 ? (
            <p
              className="flex items-center gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 font-medium text-amber-700 text-sm dark:text-amber-300"
              data-testid="profile-edit-reward-toast"
            >
              <Sparkles className="h-4 w-4 shrink-0" />
              {tMe("rewardJustAwardedToast")}
            </p>
          ) : null}

          {successMessage ? (
            <p
              className="flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-emerald-700 text-sm dark:text-emerald-300"
              data-testid="profile-edit-success"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              {t("successMessage")}
            </p>
          ) : null}

          <div className="flex flex-wrap gap-2">
            <TactileButton
              type="submit"
              tone="blue"
              disabled={isSubmitDisabled}
              className="gap-2"
              data-testid="profile-save-btn"
            >
              <Save className="h-4 w-4" />
              {isSaving ? t("savingButton") : t("saveButton")}
            </TactileButton>

            {onCancel ? (
              <Button
                type="button"
                variant="outline"
                disabled={isSaving}
                onClick={onCancel}
                data-testid="profile-cancel-btn"
              >
                {t("cancelButton")}
              </Button>
            ) : null}
          </div>
        </form>
      </CardContent>
      ) : null}
    </Card>
  );
}
