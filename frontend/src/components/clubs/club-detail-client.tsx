"use client";

import React, { useEffect, useState, type FormEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  AlertTriangle,
  ArrowLeft,
  CalendarClock,
  Check,
  CheckCircle2,
  Clock,
  Coins,
  Crown,
  ExternalLink,
  Globe,
  Loader2,
  Mail,
  MapPin,
  Megaphone,
  Pencil,
  Phone,
  Pin,
  PowerOff,
  Save,
  Sparkles,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
  X
} from "lucide-react";
import { Link, useRouter } from "@/i18n/navigation";
import { useOptionalAuthToken } from "@/components/shared/client-auth-token";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { StandaloneColorPicker } from "@/components/ui/color-picker";
import { Input } from "@/components/ui/input";
import { dispatchWalletUpdated } from "@/components/wallet/wallet-balance-badge";
import { getApiBaseUrl } from "@/lib/api/config";
import {
  buildInstagramUrlFromHandle,
  extractInstagramHandle,
  normalizeInstagramHandleInput
} from "@/lib/instagram";
import { cn } from "@/lib/utils";
import { ClubChatPanel } from "./club-chat-panel";
import { ClubAnnouncementsPanel } from "./club-announcements-panel";
import { ClubCoverBanner } from "./club-cover-banner";
import { ClubImageUpload } from "./club-image-upload";
import { TrainingTimesEditor } from "./training-times-editor";
import {
  CLUB_TIER_META,
  COVER_COLOR_PRESETS,
  formatCepDisplay,
  isBrazilCountry,
  lookupViaCep,
  normalizeCepDigits,
  parseTrainingTimes,
  serializeTrainingTimes,
  type ClubAnnouncementView,
  type ClubDetailView,
  type ClubMemberView,
  type ClubTier,
  type ListClubAnnouncementsResponseView,
  type TrainingTimeEntry
} from "./club-types";

export type { ClubDetailView, ClubMemberView };

type DetailTab = "overview" | "chat" | "announcements" | "location" | "members" | "plan";

const CONTACT_MASCOTS = [
  "/mascot-1.svg",
  "/mascot-2.png",
  "/mascot-3.png",
  "/mascot-4.png",
  "/mascot-5.svg"
];

function ContactMascot() {
  const [src, setSrc] = useState<string | null>(null);

  useEffect(() => {
    setSrc(CONTACT_MASCOTS[Math.floor(Math.random() * CONTACT_MASCOTS.length)]);
  }, []);

  return (
    <div className="flex h-52 items-center justify-center pt-4 sm:h-60" aria-hidden="true">
      {src ? <img src={src} alt="" className="h-full w-full max-w-[220px] object-contain" /> : null}
    </div>
  );
}

type ClubDetailClientProps = {
  initialClub: ClubDetailView;
  initialTab?: DetailTab | undefined;
  initialAnnouncementId?: string | null | undefined;
};

type IdentitySummary = {
  userId?: string;
  role?: "USER" | "PLATFORM_ADMIN";
};

function getMemberInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export const ClubDetailClient: React.FC<ClubDetailClientProps> = ({
  initialClub,
  initialTab = "overview",
  initialAnnouncementId = null
}) => {
  const t = useTranslations("clubs");
  const locale = useLocale();
  const router = useRouter();
  const getToken = useOptionalAuthToken();

  const [club, setClub] = useState<ClubDetailView>(initialClub);
  const [activeTab, setActiveTab] = useState<DetailTab>(initialTab);
  const [highlightedAnnouncementId, setHighlightedAnnouncementId] = useState<
    string | null
  >(initialAnnouncementId);
  const [pinnedAnnouncement, setPinnedAnnouncement] =
    useState<ClubAnnouncementView | null>(null);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    setHighlightedAnnouncementId(initialAnnouncementId);
  }, [initialAnnouncementId]);

  const selectTab = (nextTab: DetailTab, announcementId?: string | null) => {
    setActiveTab(nextTab);
    if (announcementId !== undefined) {
      setHighlightedAnnouncementId(announcementId);
    } else if (nextTab !== "announcements") {
      setHighlightedAnnouncementId(null);
    }

    const slugPart = encodeURIComponent(club.slug || club.id);
    if (nextTab === "overview") {
      router.replace(`/clubs/${slugPart}`, { scroll: false });
      return;
    }
    const params = new URLSearchParams({ tab: nextTab });
    if (nextTab === "announcements" && announcementId) {
      params.set("announcementId", announcementId);
    }
    router.replace(`/clubs/${slugPart}?${params.toString()}`, { scroll: false });
  };
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [hasLoadedCurrentUser, setHasLoadedCurrentUser] = useState(false);
  const [currentUserRole, setCurrentUserRole] = useState<
    "USER" | "PLATFORM_ADMIN" | null
  >(null);
  const [isJoining, setIsJoining] = useState(false);
  const [updatingUserId, setUpdatingUserId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [showEditForm, setShowEditForm] = useState(false);
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [updateSuccess, setUpdateSuccess] = useState(false);
  const [updateError, setUpdateError] = useState<string | null>(null);

  const [showDeactivateConfirm, setShowDeactivateConfirm] = useState(false);
  const [isDeactivating, setIsDeactivating] = useState(false);

  const [pendingPlanTarget, setPendingPlanTarget] = useState<ClubTier | null>(null);
  const [isChangingPlan, setIsChangingPlan] = useState(false);
  const [planError, setPlanError] = useState<string | null>(null);
  const [planInsufficientCoins, setPlanInsufficientCoins] = useState(false);
  const [planSuccess, setPlanSuccess] = useState<string | null>(null);

  // Edit form fields
  const [logoUrl, setLogoUrl] = useState(initialClub.logoUrl ?? "");
  const [coverMode, setCoverMode] = useState<"image" | "color">(
    initialClub.backgroundImageUrl || !initialClub.backgroundColorHex
      ? "image"
      : "color"
  );
  const [backgroundImageUrl, setBackgroundImageUrl] = useState(
    initialClub.backgroundImageUrl ?? ""
  );
  const [backgroundColorHex, setBackgroundColorHex] = useState(
    initialClub.backgroundColorHex ?? "#1d4ed8"
  );
  const [name, setName] = useState(initialClub.name);
  const [email, setEmail] = useState(initialClub.email);
  const [phone, setPhone] = useState(initialClub.phone ?? "");
  const [instagramHandle, setInstagramHandle] = useState(
    extractInstagramHandle(initialClub.instagramUrl)
  );
  const [otherContacts, setOtherContacts] = useState(
    initialClub.otherContacts ?? ""
  );
  const [pricesDescription, setPricesDescription] = useState(
    initialClub.pricesDescription ?? ""
  );
  const [trainingTimes, setTrainingTimes] = useState<TrainingTimeEntry[]>(
    () => parseTrainingTimes(initialClub.trainingTimes).entries
  );
  const [country, setCountry] = useState(initialClub.country);
  const [cep, setCep] = useState(
    initialClub.cep ? formatCepDisplay(initialClub.cep) : ""
  );
  const [cepLoading, setCepLoading] = useState(false);
  const [stateRegion, setStateRegion] = useState(initialClub.state ?? "");
  const [city, setCity] = useState(initialClub.city ?? "");
  const [address, setAddress] = useState(initialClub.address);
  const [addressComplement, setAddressComplement] = useState(
    initialClub.addressComplement ?? ""
  );
  const [mapsUrl, setMapsUrl] = useState(initialClub.mapsUrl ?? "");
  const [editStatus, setEditStatus] = useState<"ACTIVE" | "INACTIVE" | "ARCHIVED">(
    initialClub.status
  );
  const [description, setDescription] = useState(initialClub.description);

  useEffect(() => {
    let cancelled = false;
    const loadCurrentUser = async () => {
      setHasLoadedCurrentUser(false);
      try {
        const token = await getToken();
        const res = await fetch(`${getApiBaseUrl()}/identity/me`, {
          headers: {
            ...(token ? { Authorization: `Bearer ${token}` } : {})
          },
          cache: "no-store"
        });
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as IdentitySummary;
        if (data.userId && !cancelled) {
          setCurrentUserId(data.userId);
          setCurrentUserRole(data.role ?? "USER");
        }
      } catch {
        // Anonymous visitor
      } finally {
        if (!cancelled) setHasLoadedCurrentUser(true);
      }
    };
    void loadCurrentUser();
    return () => {
      cancelled = true;
    };
  }, [getToken]);

  const syncWalletBadge = async (token: string | null) => {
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
  };

  const refreshClub = async () => {
    const token = await getToken();
    const res = await fetch(`${getApiBaseUrl()}/clubs/${club.id}`, {
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      },
      cache: "no-store"
    });
    if (res.ok) {
      const updated = (await res.json()) as ClubDetailView;
      setClub(updated);
    }
  };

  const myMembership = currentUserId
    ? club.members.find((m) => m.userId === currentUserId)
    : undefined;

  const getMyStatusLabel = (): string => {
    if (!myMembership || myMembership.status === "REMOVED") {
      return t("status.notMember");
    }
    if (myMembership.status === "REQUESTED") {
      return t("status.pending");
    }
    if (myMembership.role === "OWNER") {
      return t("status.owner");
    }
    if (myMembership.role === "ADMIN") {
      return t("status.admin");
    }
    return t("status.member");
  };

  const canManageRoster =
    myMembership?.status === "ACTIVE" &&
    (myMembership.role === "OWNER" || myMembership.role === "ADMIN");

  const isClubOwner = myMembership?.role === "OWNER" || currentUserId === club.ownerId;

  const canEditOrArchive = Boolean(
    currentUserId &&
      (club.ownerId === currentUserId || currentUserRole === "PLATFORM_ADMIN")
  );

  const canManageAnnouncements = Boolean(
    canManageRoster || canEditOrArchive
  );
  const isActiveMember = Boolean(myMembership?.status === "ACTIVE" || canEditOrArchive);

  useEffect(() => {
    if (activeTab === "chat" && hasLoadedCurrentUser && !isActiveMember) {
      setActiveTab("overview");
      router.replace(`/clubs/${encodeURIComponent(club.slug || club.id)}`, {
        scroll: false
      });
    }
  }, [activeTab, club.id, club.slug, hasLoadedCurrentUser, isActiveMember, router]);

  useEffect(() => {
    let cancelled = false;
    const loadPinnedPreview = async () => {
      try {
        const token = await getToken();
        const res = await fetch(
          `${getApiBaseUrl()}/clubs/${encodeURIComponent(club.id)}/announcements?status=PUBLISHED&page=1&limit=5`,
          {
            headers: {
              ...(token ? { Authorization: `Bearer ${token}` } : {})
            },
            cache: "no-store"
          }
        );
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as ListClubAnnouncementsResponseView;
        const firstPinned =
          (data.items ?? []).find((item) => item.isPinned) ?? null;
        if (!cancelled) {
          setPinnedAnnouncement(firstPinned);
        }
      } catch {
        // Ignore preview fetch failures
      }
    };
    void loadPinnedPreview();
    return () => {
      cancelled = true;
    };
  }, [club.id, currentUserId, getToken]);

  const handleJoinRequest = async () => {
    setIsJoining(true);
    setErrorMessage(null);
    try {
      const token = await getToken();
      if (!token && !currentUserId) {
        const redirectUrl = encodeURIComponent(
          `/${locale}/clubs/${encodeURIComponent(club.slug || club.id)}`
        );
        router.push(`/sign-up?redirect_url=${redirectUrl}`);
        return;
      }
      const res = await fetch(`${getApiBaseUrl()}/clubs/${club.id}/join`, {
        method: "POST",
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        }
      });
      if (res.status === 401) {
        const redirectUrl = encodeURIComponent(
          `/${locale}/clubs/${encodeURIComponent(club.slug || club.id)}`
        );
        router.push(`/sign-up?redirect_url=${redirectUrl}`);
        return;
      }
      if (!res.ok) {
        setErrorMessage(t("joinError"));
        return;
      }
      await refreshClub();
    } catch {
      setErrorMessage(t("joinError"));
    } finally {
      setIsJoining(false);
    }
  };

  const handleMemberUpdate = async (
    targetUserId: string,
    payload: {
      action?: "ACCEPT" | "REJECT" | "REMOVE";
      role?: "ADMIN" | "MEMBER";
    }
  ) => {
    setUpdatingUserId(targetUserId);
    setErrorMessage(null);
    try {
      const token = await getToken();
      const res = await fetch(
        `${getApiBaseUrl()}/clubs/${club.id}/members/${encodeURIComponent(targetUserId)}`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {})
          },
          body: JSON.stringify(payload)
        }
      );
      if (!res.ok) {
        setErrorMessage(t("actionError"));
        return;
      }
      await refreshClub();
    } catch {
      setErrorMessage(t("actionError"));
    } finally {
      setUpdatingUserId(null);
    }
  };

  const handleEditCepChange = async (raw: string) => {
    const formatted = formatCepDisplay(raw);
    setCep(formatted);
    const digits = normalizeCepDigits(raw);
    if (digits.length === 8) {
      setCepLoading(true);
      const found = await lookupViaCep(digits);
      setCepLoading(false);
      if (found) {
        if (found.state) setStateRegion(found.state);
        if (found.city) setCity(found.city);
        if (found.street && !address.trim()) setAddress(found.street);
      }
    }
  };

  const handleUpdateClub = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsSavingEdit(true);
    setUpdateError(null);
    setUpdateSuccess(false);

    try {
      const token = await getToken();
      const res = await fetch(
        `${getApiBaseUrl()}/clubs/${encodeURIComponent(club.id)}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {})
          },
          body: JSON.stringify({
            name: name.trim(),
            logoUrl: logoUrl.trim() ? logoUrl.trim() : null,
            backgroundImageUrl:
              coverMode === "image" && backgroundImageUrl.trim()
                ? backgroundImageUrl.trim()
                : null,
            backgroundColorHex:
              coverMode === "color" && backgroundColorHex.trim()
                ? backgroundColorHex.trim()
                : null,
            email: email.trim(),
            phone: phone.trim() ? phone.trim() : null,
            instagramUrl: buildInstagramUrlFromHandle(instagramHandle),
            otherContacts: otherContacts.trim() ? otherContacts.trim() : null,
            pricesDescription: pricesDescription.trim()
              ? pricesDescription.trim()
              : null,
            trainingTimes: serializeTrainingTimes(trainingTimes) || null,
            country: country.trim(),
            cep:
              isBrazilCountry(country) && normalizeCepDigits(cep)
                ? normalizeCepDigits(cep)
                : null,
            state: stateRegion.trim() ? stateRegion.trim() : null,
            city: city.trim() ? city.trim() : null,
            address: address.trim(),
            addressComplement: addressComplement.trim()
              ? addressComplement.trim()
              : null,
            mapsUrl: mapsUrl.trim() ? mapsUrl.trim() : null,
            description: description.trim(),
            ...(editStatus !== club.status ? { status: editStatus } : {}),
            idempotencyKey: crypto.randomUUID()
          })
        }
      );

      if (!res.ok) {
        setUpdateError(t("updateError"));
        return;
      }

      const updated = (await res.json()) as ClubDetailView;
      setClub(updated);
      setEditStatus(updated.status);
      setShowEditForm(false);
      setUpdateSuccess(true);
      await syncWalletBadge(token);
    } catch {
      setUpdateError(t("updateError"));
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleDeactivateClub = async () => {
    setIsDeactivating(true);
    setErrorMessage(null);
    try {
      const token = await getToken();
      const res = await fetch(
        `${getApiBaseUrl()}/clubs/${encodeURIComponent(club.id)}/deactivate`,
        {
          method: "POST",
          headers: {
            ...(token ? { Authorization: `Bearer ${token}` } : {})
          }
        }
      );
      if (!res.ok) {
        setErrorMessage(t("deactivateError"));
        return;
      }
      const updated = (await res.json()) as ClubDetailView;
      setClub(updated);
      setEditStatus(updated.status);
      setShowDeactivateConfirm(false);
    } catch {
      setErrorMessage(t("deactivateError"));
    } finally {
      setIsDeactivating(false);
    }
  };

  const handleChangeClubPlan = async (targetTier: ClubTier) => {
    setIsChangingPlan(true);
    setPlanError(null);
    setPlanInsufficientCoins(false);
    setPlanSuccess(null);

    try {
      const token = await getToken();
      const res = await fetch(
        `${getApiBaseUrl()}/clubs/${encodeURIComponent(club.id)}/plan`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {})
          },
          body: JSON.stringify({
            targetTier,
            idempotencyKey: crypto.randomUUID()
          })
        }
      );

      if (!res.ok) {
        if (res.status === 409) {
          const errBody = (await res.json().catch(() => null)) as {
            error?: { code?: string };
          } | null;
          if (errBody?.error?.code === "INSUFFICIENT_BALANCE") {
            setPlanInsufficientCoins(true);
            setPlanError(t("planInsufficientCoins"));
            return;
          }
        }
        setPlanError(t("planChangeError"));
        return;
      }

      const updated = (await res.json()) as ClubDetailView;
      setClub(updated);
      setPendingPlanTarget(null);
      if (targetTier === updated.tier && !updated.pendingTier) {
        setPlanSuccess(t("planUpdatedSuccess"));
      } else {
        setPlanSuccess(t("planDowngradeScheduledSuccess"));
      }
      await syncWalletBadge(token);
    } catch {
      setPlanError(t("planChangeError"));
    } finally {
      setIsChangingPlan(false);
    }
  };

  const locationParts = [club.city, club.state, club.country].filter(Boolean);

  const pinnedBanner = pinnedAnnouncement ? (
    <div
      data-testid="club-pinned-announcement-banner"
      className="flex flex-col justify-between gap-3 rounded-xl border border-primary/35 bg-primary/10 p-4 sm:flex-row sm:items-center"
    >
      <div className="min-w-0 space-y-1">
        <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-primary">
          <Pin className="h-3.5 w-3.5" />
          <span>{t("announcements.pinnedBannerLabel")}</span>
        </div>
        <p className="truncate font-semibold text-sm text-foreground">
          {pinnedAnnouncement.title}
        </p>
        <p className="line-clamp-2 break-words text-xs text-muted-foreground">
          {pinnedAnnouncement.content}
        </p>
      </div>
      <Button
        type="button"
        size="sm"
        variant="outline"
        className="shrink-0 gap-1.5"
        data-testid="club-pinned-banner-cta"
        onClick={() => selectTab("announcements", pinnedAnnouncement.id)}
      >
        <Megaphone className="h-3.5 w-3.5" />
        <span>{t("announcements.viewAllCta")}</span>
      </Button>
    </div>
  ) : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/clubs"
          className={cn(
            buttonVariants({ variant: "ghost", size: "sm" }),
            "gap-2"
          )}
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{t("backToClubs")}</span>
        </Link>

        {canEditOrArchive ? (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant={showEditForm ? "outline" : "default"}
              size="sm"
              onClick={() => {
                setShowEditForm((prev) => {
                  const next = !prev;
                  if (next) setEditStatus(club.status);
                  return next;
                });
                setUpdateError(null);
              }}
              data-testid="club-edit-toggle"
              className="gap-1.5"
            >
              {showEditForm ? (
                <X className="w-4 h-4" />
              ) : (
                <Pencil className="w-4 h-4" />
              )}
              <span>{showEditForm ? t("cancelAction") : t("editToggle")}</span>
            </Button>

            {club.status === "ACTIVE" ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowDeactivateConfirm(true)}
                data-testid="club-deactivate-btn"
                className="gap-1.5 border-amber-500/40 text-amber-400 hover:bg-amber-500/10"
              >
                <PowerOff className="w-4 h-4" />
                <span>{t("deactivateButton")}</span>
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>

      {club.status === "INACTIVE" ? (
        <div className="flex items-center gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
          <span>{t("inactiveNotice")}</span>
        </div>
      ) : null}

      {updateSuccess ? (
        <p
          className="flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-2 text-sm text-emerald-700 dark:text-emerald-300"
          data-testid="club-update-success"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {t("updateSuccess")}
        </p>
      ) : null}

      {showDeactivateConfirm ? (
        <Card
          className="border-amber-500/40 bg-amber-500/5 p-5"
          data-testid="club-deactivate-confirm-box"
        >
          <h2 className="font-semibold text-foreground">
            {t("deactivateConfirmTitle")}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("deactivateConfirmDescription")}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={isDeactivating}
              onClick={() => void handleDeactivateClub()}
              data-testid="club-deactivate-confirm-btn"
            >
              {isDeactivating ? t("deactivating") : t("deactivateConfirmAction")}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isDeactivating}
              onClick={() => setShowDeactivateConfirm(false)}
            >
              {t("cancelAction")}
            </Button>
          </div>
        </Card>
      ) : null}

      {showEditForm ? (
        <Card className="overflow-hidden p-5 sm:p-8">
          <h2 className="font-semibold text-foreground text-xl">
            {t("editTitle")}
          </h2>
          <form
            onSubmit={handleUpdateClub}
            className="mt-4 space-y-5"
            data-testid="club-edit-form"
          >
            {club.status !== "ACTIVE" ? (
              <div
                className="space-y-2 rounded-xl border border-amber-500/50 bg-amber-500/10 p-4"
                data-testid="club-edit-reactivate-callout"
              >
                <p className="text-xs font-medium text-amber-200">
                  {t("reactivateCalloutHint")}
                </p>
                <label className="block min-w-0 space-y-1.5">
                  <span className="text-sm font-semibold text-foreground">
                    {t("statusLabel")}
                  </span>
                  <select
                    value={editStatus}
                    onChange={(e) =>
                      setEditStatus(
                        e.target.value as "ACTIVE" | "INACTIVE" | "ARCHIVED"
                      )
                    }
                    className="flex h-10 w-full rounded-lg border border-amber-500/50 bg-background px-3 py-2 text-sm"
                    data-testid="club-edit-status-select"
                  >
                    <option value="ACTIVE">{t("statusActive")}</option>
                    <option value="INACTIVE">{t("inactiveBadge")}</option>
                    {club.status === "ARCHIVED" ? (
                      <option value="ARCHIVED">{t("archivedBadge")}</option>
                    ) : null}
                  </select>
                </label>
              </div>
            ) : null}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="min-w-0 space-y-1.5 sm:col-span-2">
                <span className="text-sm font-medium">{t("logoLabel")}</span>
                <ClubImageUpload
                  endpoint="clubLogo"
                  value={logoUrl}
                  onChange={setLogoUrl}
                  previewVariant="square"
                />
              </div>

              <div className="min-w-0 space-y-2 sm:col-span-2">
                <span className="text-sm font-medium">{t("coverLabel")}</span>
                <div className="flex items-center gap-4 text-sm">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="edit-cover-mode"
                      checked={coverMode === "image"}
                      onChange={() => setCoverMode("image")}
                      className="accent-primary"
                    />
                    <span>{t("coverImageOption")}</span>
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="edit-cover-mode"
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
                  <StandaloneColorPicker
                    value={backgroundColorHex}
                    onChange={setBackgroundColorHex}
                    presets={COVER_COLOR_PRESETS}
                    ariaLabel={t("coverColorLabel")}
                  />
                )}
              </div>

              <label className="min-w-0 space-y-1.5">
                <span className="text-sm font-medium">{t("nameLabel")}</span>
                <Input
                  required
                  minLength={2}
                  maxLength={120}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  data-testid="club-edit-name"
                />
              </label>

              <label className="min-w-0 space-y-1.5">
                <span className="text-sm font-medium">{t("emailLabel")}</span>
                <Input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  data-testid="club-edit-email"
                />
              </label>

              <label className="min-w-0 space-y-1.5">
                <span className="text-sm font-medium">{t("phoneLabel")}</span>
                <Input
                  maxLength={30}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  data-testid="club-edit-phone"
                />
              </label>

              <label className="min-w-0 space-y-1.5">
                <span className="text-sm font-medium">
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
                    data-testid="club-edit-instagram"
                  />
                </div>
              </label>

              <label className="min-w-0 space-y-1.5">
                <span className="text-sm font-medium">
                  {t("otherContactsLabel")}
                </span>
                <Input
                  maxLength={1000}
                  value={otherContacts}
                  onChange={(e) => setOtherContacts(e.target.value)}
                />
              </label>

              <label className="min-w-0 space-y-1.5">
                <span className="text-sm font-medium">{t("countryLabel")}</span>
                <Input
                  required
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  data-testid="club-edit-country"
                />
              </label>

              {isBrazilCountry(country) ? (
                <label className="space-y-1.5">
                  <span className="text-sm font-medium">{t("cepLabel")}</span>
                  <div className="relative">
                    <Input
                      value={cep}
                      onChange={(e) => void handleEditCepChange(e.target.value)}
                      maxLength={9}
                    />
                    {cepLoading ? (
                      <Loader2 className="absolute right-3 top-3 h-4 w-4 animate-spin text-primary" />
                    ) : null}
                  </div>
                </label>
              ) : null}

              <label className="space-y-1.5">
                <span className="text-sm font-medium">{t("stateLabel")}</span>
                <Input
                  value={stateRegion}
                  onChange={(e) => setStateRegion(e.target.value)}
                  data-testid="club-edit-state"
                />
              </label>

              <label className="space-y-1.5">
                <span className="text-sm font-medium">{t("cityLabel")}</span>
                <Input
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  data-testid="club-edit-city"
                />
              </label>

              <label className="space-y-1.5">
                <span className="text-sm font-medium">{t("addressLabel")}</span>
                <Input
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  data-testid="club-edit-address"
                />
              </label>

              <label className="space-y-1.5">
                <span className="text-sm font-medium">
                  {t("complementLabel")}
                </span>
                <Input
                  value={addressComplement}
                  onChange={(e) => setAddressComplement(e.target.value)}
                />
              </label>

              <label className="space-y-1.5 sm:col-span-2">
                <span className="text-sm font-medium">{t("mapsUrlLabel")}</span>
                <Input
                  type="url"
                  value={mapsUrl}
                  onChange={(e) => setMapsUrl(e.target.value)}
                  data-testid="club-edit-maps"
                />
              </label>
            </div>

            <label className="block space-y-1.5">
              <span className="text-sm font-medium">
                {t("pricesDescriptionLabel")}
              </span>
              <textarea
                rows={2}
                maxLength={2000}
                value={pricesDescription}
                onChange={(e) => setPricesDescription(e.target.value)}
                className="flex w-full rounded-lg border border-input bg-background px-3.5 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </label>

            <TrainingTimesEditor
              entries={trainingTimes}
              onChange={setTrainingTimes}
            />

            <label className="block space-y-1.5">
              <span className="text-sm font-medium">
                {t("descriptionLabel")}
              </span>
              <textarea
                required
                rows={4}
                maxLength={4000}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="flex w-full rounded-lg border border-input bg-background px-3.5 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                data-testid="club-edit-description"
              />
            </label>

            {updateError ? (
              <p className="text-destructive text-sm">{updateError}</p>
            ) : null}

            <div className="flex flex-wrap gap-2">
              <Button
                type="submit"
                disabled={isSavingEdit}
                className="gap-2"
                data-testid="club-edit-save-btn"
              >
                <Save className="h-4 w-4" />
                {isSavingEdit ? t("savingChanges") : t("saveChanges")}
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={isSavingEdit}
                onClick={() => setShowEditForm(false)}
              >
                {t("cancelAction")}
              </Button>
            </div>
          </form>
        </Card>
      ) : null}

      {/* Hero banner + header */}
      <Card className="overflow-hidden">
        <ClubCoverBanner
          name={club.name}
          slug={club.slug}
          backgroundImageUrl={club.backgroundImageUrl}
          backgroundColorHex={club.backgroundColorHex}
          className="h-36 sm:h-48"
        />

        <div className="p-6 sm:p-8 pt-0">
          <div className="flex flex-wrap justify-between items-start gap-4">
            <div className="flex flex-wrap items-start gap-4">
              <div className="relative z-10 -mt-10 sm:-mt-12 flex h-20 w-20 sm:h-24 sm:w-24 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-4 border-card bg-background shadow-md">
                {club.logoUrl ? (
                  <img
                    src={club.logoUrl}
                    alt={club.name}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span className="font-bold text-primary text-2xl">
                    {club.name.slice(0, 2).toUpperCase()}
                  </span>
                )}
              </div>

              <div className="space-y-1.5 pt-4">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="secondary">{getMyStatusLabel()}</Badge>
                  <Badge
                    variant={club.tier === "SUPER" ? "default" : "outline"}
                    className={cn(
                      club.tier === "SUPER" && "gap-1 bg-amber-400 text-slate-950"
                    )}
                  >
                    {club.tier === "SUPER" ? (
                      <Sparkles className="h-3 w-3" />
                    ) : null}
                    {t(`tierBadge${club.tier ?? "FREE"}`)}
                  </Badge>
                  {club.status === "INACTIVE" ? (
                    <Badge variant="secondary">{t("inactiveBadge")}</Badge>
                  ) : null}
                  {club.status === "ARCHIVED" ? (
                    <Badge variant="destructive">{t("archivedBadge")}</Badge>
                  ) : null}
                  <span className="inline-flex items-center gap-1 text-muted-foreground text-sm">
                    <Users className="w-4 h-4" />
                    {club.maxMembers
                      ? t("membersCapacity", {
                          count: club.memberCount,
                          max: club.maxMembers
                        })
                      : t("membersCount", { count: club.memberCount })}
                  </span>
                </div>
                <h1 className="font-bold text-foreground text-2xl sm:text-3xl tracking-tight">
                  {club.name}
                </h1>
                <p className="flex items-center gap-1.5 text-muted-foreground text-sm">
                  <MapPin className="w-4 h-4 shrink-0" />
                  <span>
                    {club.address}
                    {locationParts.length > 0
                      ? ` — ${locationParts.join(", ")}`
                      : ""}
                  </span>
                </p>
              </div>
            </div>

            {(!myMembership || myMembership.status === "REMOVED") &&
            club.status === "ACTIVE" ? (
              <Button
                onClick={handleJoinRequest}
                disabled={isJoining}
                className="mt-4 gap-2"
              >
                <UserPlus className="w-4 h-4" />
                <span>
                  {isJoining ? t("requestingJoin") : t("joinRequest")}
                </span>
              </Button>
            ) : null}
          </div>

          {errorMessage ? (
            <p className="mt-4 text-destructive text-sm">{errorMessage}</p>
          ) : null}

          {/* Tabs */}
          <div className="mt-6 flex flex-wrap gap-2 border-b border-border pb-3">
            {(
              [
                { key: "overview", label: t("tabOverview") },
                ...(isActiveMember
                  ? [{ key: "chat" as const, label: t("chat.tab") }]
                  : []),
                { key: "announcements", label: t("tabAnnouncements") },
                { key: "location", label: t("tabLocation") },
                {
                  key: "members",
                  label: `${t("tabMembers")} (${club.members.length})`
                },
                ...(canEditOrArchive
                  ? [{ key: "plan" as const, label: t("tabPlan") }]
                  : [])
              ] as const
            ).map((tab) => (
              <Button
                key={tab.key}
                type="button"
                variant={activeTab === tab.key ? "default" : "ghost"}
                size="sm"
                onClick={() => selectTab(tab.key)}
                data-testid={`club-tab-${tab.key}`}
              >
                {tab.label}
              </Button>
            ))}
          </div>
        </div>
      </Card>

      {activeTab === "overview" || (activeTab === "plan" && !canEditOrArchive) ? (
        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-6 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <Card className="min-w-0 space-y-6 p-6 sm:p-8">
            {pinnedBanner}
            <div>
              <h2 className="font-semibold text-foreground text-lg">
                {t("tabOverview")}
              </h2>
              <p className="mt-3 break-words text-foreground/90 text-sm leading-relaxed whitespace-pre-wrap">
                {club.description}
              </p>
            </div>

            {club.pricesDescription ? (
              <div className="border-t border-border pt-5">
                <h3 className="flex items-center gap-2 font-semibold text-foreground text-base">
                  <Coins className="h-4 w-4 text-brand-lime [.light_&]:text-brand-lime-ink" />
                  <span>{t("pricesSectionTitle")}</span>
                </h3>
                <p className="mt-2 break-words text-foreground/90 text-sm whitespace-pre-wrap">
                  {club.pricesDescription}
                </p>
              </div>
            ) : null}

            {club.trainingTimes ? (() => {
              const parsed = parseTrainingTimes(club.trainingTimes);
              if (parsed.entries.length === 0 && parsed.fallbackLines.length === 0) {
                return null;
              }
              return (
                <div className="border-t border-border pt-5">
                  <h3 className="flex items-center gap-2 font-semibold text-foreground text-base">
                    <Clock className="h-4 w-4 text-brand-lime [.light_&]:text-brand-lime-ink" />
                    <span>{t("trainingTimesSectionTitle")}</span>
                  </h3>
                  <div className="mt-3 space-y-2">
                    {parsed.entries.map((entry, idx) => (
                      <div
                        key={idx}
                        className="flex flex-wrap items-center gap-2.5 rounded-lg border border-border bg-muted px-3 py-2 text-sm"
                      >
                        <Badge variant="secondary">{t(`days.${entry.day}`)}</Badge>
                        <span className="font-medium text-foreground">
                          {entry.start} – {entry.end}
                        </span>
                        {entry.description ? (
                          <span className="text-muted-foreground">
                            · {entry.description}
                          </span>
                        ) : null}
                      </div>
                    ))}
                    {parsed.fallbackLines.map((line, idx) => (
                      <p key={`raw-${idx}`} className="text-foreground/90 text-sm">
                        {line}
                      </p>
                    ))}
                  </div>
                </div>
              );
            })() : null}
          </Card>

          <Card className="min-w-0 space-y-4 p-6">
            <h3 className="font-semibold text-foreground text-base">
              {t("contactSectionTitle")}
            </h3>
            <div className="space-y-3 text-sm">
              <div className="flex items-center gap-2.5 text-muted-foreground">
                <Mail className="h-4 w-4 shrink-0 text-brand-lime [.light_&]:text-brand-lime-ink" />
                <a
                  href={`mailto:${club.email}`}
                  className="truncate text-foreground hover:underline"
                >
                  {club.email}
                </a>
              </div>
              {club.phone ? (
                <div className="flex items-center gap-2.5 text-muted-foreground">
                  <Phone className="h-4 w-4 shrink-0 text-brand-lime [.light_&]:text-brand-lime-ink" />
                  <span className="text-foreground">{club.phone}</span>
                </div>
              ) : null}
              {club.instagramUrl ? (
                <div className="flex items-center gap-2.5 text-muted-foreground">
                  <Globe className="h-4 w-4 shrink-0 text-brand-lime [.light_&]:text-brand-lime-ink" />
                  <a
                    href={club.instagramUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="truncate text-primary hover:underline"
                  >
                    {club.instagramUrl}
                  </a>
                </div>
              ) : null}
              {club.otherContacts ? (
                <div className="rounded-lg border border-border bg-muted p-3">
                  <p className="font-medium text-muted-foreground text-xs">
                    {t("otherContactsLabel")}
                  </p>
                  <p className="mt-1 text-foreground text-xs whitespace-pre-wrap">
                    {club.otherContacts}
                  </p>
                </div>
              ) : null}
            </div>
            <ContactMascot />
          </Card>
        </div>
      ) : null}

      {activeTab === "chat" && isActiveMember ? (
        <ClubChatPanel
          key={club.id + ":" + currentUserId}
          clubId={club.id}
          userId={currentUserId}
          pinnedBanner={pinnedBanner}
        />
      ) : null}

      {activeTab === "announcements" ? (
        <ClubAnnouncementsPanel
          clubId={club.id}
          canManage={canManageAnnouncements}
          isActiveMember={isActiveMember}
          highlightedAnnouncementId={highlightedAnnouncementId}
          onPinnedChange={setPinnedAnnouncement}
        />
      ) : null}

      {activeTab === "location" ? (
        <Card className="space-y-4 p-6 sm:p-8">
          <h2 className="font-semibold text-foreground text-xl">
            {t("tabLocation")}
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 text-sm">
            <div>
              <p className="text-muted-foreground text-xs">
                {t("countryLabel")}
              </p>
              <p className="mt-0.5 font-medium text-foreground">
                {club.country}
              </p>
            </div>
            {club.cep ? (
              <div>
                <p className="text-muted-foreground text-xs">CEP</p>
                <p className="mt-0.5 font-medium text-foreground">
                  {formatCepDisplay(club.cep)}
                </p>
              </div>
            ) : null}
            {club.state ? (
              <div>
                <p className="text-muted-foreground text-xs">
                  {t("stateLabel")}
                </p>
                <p className="mt-0.5 font-medium text-foreground">
                  {club.state}
                </p>
              </div>
            ) : null}
            {club.city ? (
              <div>
                <p className="text-muted-foreground text-xs">
                  {t("cityLabel")}
                </p>
                <p className="mt-0.5 font-medium text-foreground">
                  {club.city}
                </p>
              </div>
            ) : null}
            <div className="sm:col-span-2">
              <p className="text-muted-foreground text-xs">
                {t("addressLabel")}
              </p>
              <p className="mt-0.5 font-medium text-foreground">
                {club.address}
                {club.addressComplement ? ` (${club.addressComplement})` : ""}
              </p>
            </div>
          </div>

          {club.mapsUrl ? (
            <div className="pt-2">
              <a
                href={club.mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(
                  buttonVariants({ variant: "outline", size: "sm" }),
                  "gap-2"
                )}
              >
                <MapPin className="h-4 w-4 text-brand-lime [.light_&]:text-brand-lime-ink" />
                <span>{t("mapsOpenLink")}</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          ) : null}
        </Card>
      ) : null}

      {activeTab === "members" ? (
        <Card className="p-6 sm:p-8">
          <h2 className="font-semibold text-foreground text-xl">
            {t("roster")}
          </h2>
          <div className="space-y-3 mt-4">
            {club.members.map((member) => {
              const displayName = member.fullName || member.userId;
              const isSelf = member.userId === currentUserId;
              const canOwnerPromoteOrDemote =
                isClubOwner &&
                !isSelf &&
                member.status === "ACTIVE" &&
                member.role !== "OWNER";
              const canRemoveMember =
                canManageRoster &&
                !isSelf &&
                member.status === "ACTIVE" &&
                member.role !== "OWNER" &&
                (isClubOwner || member.role === "MEMBER");

              return (
                <div
                  key={member.id}
                  data-testid={`club-member-${member.userId}`}
                  className="flex flex-wrap justify-between items-center gap-3 p-3.5 border border-border rounded-xl bg-background"
                >
                  <div className="flex items-center gap-3.5">
                    {member.avatarUrl ? (
                      <img
                        src={member.avatarUrl}
                        alt={displayName}
                        className="h-11 w-11 shrink-0 rounded-full object-cover border border-border"
                      />
                    ) : (
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary/15 font-semibold text-primary text-xs border border-primary/30">
                        {getMemberInitials(displayName)}
                      </div>
                    )}

                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        {member.username ? (
                          <Link
                            href={`/profiles/${encodeURIComponent(member.username)}`}
                            className="font-semibold text-foreground text-sm hover:text-primary hover:underline"
                          >
                            {displayName}
                          </Link>
                        ) : (
                          <p className="font-semibold text-foreground text-sm">
                            {displayName}
                          </p>
                        )}
                        {member.username ? (
                          <Link
                            href={`/profiles/${encodeURIComponent(member.username)}`}
                            className="text-muted-foreground text-xs hover:text-primary hover:underline"
                          >
                            @{member.username}
                          </Link>
                        ) : null}
                      </div>

                      <div className="flex items-center gap-2 mt-1.5">
                        <Badge variant="outline">
                          {t(`roles.${member.role}`)}
                        </Badge>
                        <Badge
                          variant={
                            member.status === "ACTIVE" ? "default" : "secondary"
                          }
                        >
                          {t(`memberStatuses.${member.status}`)}
                        </Badge>
                      </div>
                    </div>
                  </div>

                  {canManageRoster && !isSelf && (
                    <div className="flex flex-wrap items-center gap-2">
                      {member.status === "REQUESTED" && (
                        <>
                          <Button
                            size="sm"
                            disabled={updatingUserId === member.userId}
                            onClick={() =>
                              handleMemberUpdate(member.userId, {
                                action: "ACCEPT"
                              })
                            }
                            className="gap-1.5"
                          >
                            <UserCheck className="w-3.5 h-3.5" />
                            <span>{t("acceptMember")}</span>
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={updatingUserId === member.userId}
                            onClick={() =>
                              handleMemberUpdate(member.userId, {
                                action: "REJECT"
                              })
                            }
                          >
                            {t("rejectMember")}
                          </Button>
                        </>
                      )}

                      {canOwnerPromoteOrDemote && member.role === "MEMBER" && (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={updatingUserId === member.userId}
                          onClick={() =>
                            handleMemberUpdate(member.userId, { role: "ADMIN" })
                          }
                        >
                          {t("promoteAdmin")}
                        </Button>
                      )}

                      {canOwnerPromoteOrDemote && member.role === "ADMIN" && (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={updatingUserId === member.userId}
                          onClick={() =>
                            handleMemberUpdate(member.userId, {
                              role: "MEMBER"
                            })
                          }
                        >
                          {t("demoteMember")}
                        </Button>
                      )}

                      {canRemoveMember && (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={updatingUserId === member.userId}
                          onClick={() =>
                            handleMemberUpdate(member.userId, {
                              action: "REMOVE"
                            })
                          }
                          className="gap-1.5 border-destructive/40 text-destructive hover:bg-destructive/10"
                        >
                          <UserMinus className="w-3.5 h-3.5" />
                          <span>{t("removeMember")}</span>
                        </Button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </Card>
      ) : null}

      {activeTab === "plan" && canEditOrArchive ? (() => {
        const tierOrder: Record<ClubTier, number> = {
          FREE: 0,
          STANDARD: 1,
          SUPER: 2
        };
        const currentTier: ClubTier = club.tier ?? "FREE";
        const currentRank = tierOrder[currentTier];
        const formattedNextBill = club.nextBillingAt
          ? new Intl.DateTimeFormat(locale === "pt-BR" ? "pt-BR" : "en-US", {
              dateStyle: "medium"
            }).format(new Date(club.nextBillingAt))
          : null;

        const getImmediateCharge = (target: ClubTier): number => {
          if (tierOrder[target] <= currentRank) return 0;
          if (currentTier === "FREE") {
            return CLUB_TIER_META[target].monthlyCoinCost;
          }
          return Math.max(
            0,
            CLUB_TIER_META[target].monthlyCoinCost -
              CLUB_TIER_META[currentTier].monthlyCoinCost
          );
        };

        return (
          <Card className="space-y-6 p-5 sm:p-8" data-testid="club-plan-panel">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="flex items-center gap-2 font-semibold text-foreground text-xl">
                  <Crown className="h-5 w-5 text-amber-400" />
                  <span>{t("planPanelTitle")}</span>
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  {t("planPanelSubtitle")}
                </p>
              </div>
              <Badge variant="default" className="self-start text-xs">
                {t("currentPlanLabel")}: {t(`tierBadge${currentTier}`)}
              </Badge>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-border bg-muted p-4">
                <p className="text-xs text-muted-foreground">{t("membersCapacityLabel")}</p>
                <p className="mt-1 font-display text-2xl font-bold tabular-nums text-foreground">
                  {club.memberCount} / {club.maxMembers ?? CLUB_TIER_META[currentTier].maxMembers}
                </p>
              </div>
              <div className="rounded-xl border border-border bg-muted p-4">
                <p className="text-xs text-muted-foreground">{t("nextBillingLabel")}</p>
                <p className="mt-1 flex items-center gap-2 font-semibold text-foreground">
                  <CalendarClock className="h-4 w-4 text-brand-lime [.light_&]:text-brand-lime-ink" />
                  <span>
                    {formattedNextBill
                      ? `${formattedNextBill} (${CLUB_TIER_META[club.pendingTier ?? currentTier].monthlyCoinCost} ${t("coinsUnit")})`
                      : t("noBillingScheduled")}
                  </span>
                </p>
              </div>
            </div>

            {club.pendingTier ? (
              <div
                className="flex flex-col gap-3 rounded-xl border border-amber-500/50 bg-amber-500/10 p-4 sm:flex-row sm:items-center sm:justify-between"
                data-testid="club-pending-downgrade-banner"
              >
                <p className="text-sm text-amber-200">
                  {t("planPendingDowngradeBanner", {
                    tier: t(`tierBadge${club.pendingTier}`),
                    date: formattedNextBill ?? "—",
                    maxMembers: CLUB_TIER_META[club.pendingTier].maxMembers
                  })}
                </p>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={isChangingPlan}
                  onClick={() => void handleChangeClubPlan(currentTier)}
                  className="shrink-0"
                  data-testid="club-cancel-downgrade-btn"
                >
                  {t("keepCurrentPlanCta")}
                </Button>
              </div>
            ) : null}

            {planSuccess ? (
              <p className="flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-300">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                {planSuccess}
              </p>
            ) : null}

            {planError ? (
              <div className="space-y-1.5 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                <p>{planError}</p>
                {planInsufficientCoins ? (
                  <Link href="/wallet" className="font-semibold underline">
                    {t("goToWallet")}
                  </Link>
                ) : null}
              </div>
            ) : null}

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {(["FREE", "STANDARD", "SUPER"] as ClubTier[]).map((optionTier) => {
                const meta = CLUB_TIER_META[optionTier];
                const isCurrent = optionTier === currentTier;
                const isPending = optionTier === club.pendingTier;
                const isUpgrade = tierOrder[optionTier] > currentRank;
                const immediateCharge = getImmediateCharge(optionTier);

                return (
                  <div
                    key={optionTier}
                    className={cn(
                      "flex flex-col justify-between rounded-xl border p-5",
                      isCurrent
                        ? "border-primary bg-primary/5"
                        : isPending
                          ? "border-amber-500/50 bg-amber-500/5"
                          : "border-border bg-card"
                    )}
                    data-testid={`club-plan-card-${optionTier}`}
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-semibold text-foreground text-base">
                          {t(`tierBadge${optionTier}`)}
                        </h3>
                        {isCurrent ? (
                          <Badge variant="default">{t("planCurrentBadge")}</Badge>
                        ) : isPending ? (
                          <Badge variant="secondary">{t("planScheduledBadge")}</Badge>
                        ) : null}
                      </div>
                      <p className="font-display text-2xl font-bold tabular-nums text-foreground">
                        {meta.monthlyCoinCost === 0
                          ? t("planFreePrice")
                          : `${meta.monthlyCoinCost} ${t("coinsPerMonth")}`}
                      </p>
                      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                        <span>{t("planMembersLimit", { max: meta.maxMembers })}</span>
                      </p>
                      {optionTier === "SUPER" ? (
                        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                          <Sparkles className="h-3.5 w-3.5 text-amber-400" />
                          <span>{t("planExtraVisibility")}</span>
                        </p>
                      ) : null}
                    </div>

                    <div className="mt-5">
                      {isCurrent ? (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={!club.pendingTier || isChangingPlan}
                          onClick={() => void handleChangeClubPlan(optionTier)}
                          className="w-full"
                        >
                          {club.pendingTier ? t("keepCurrentPlanCta") : t("planCurrentBadge")}
                        </Button>
                      ) : isPending ? (
                        <Button type="button" variant="outline" size="sm" disabled className="w-full">
                          {t("planScheduledBadge")}
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          variant={isUpgrade ? "default" : "outline"}
                          size="sm"
                          disabled={club.status !== "ACTIVE" || isChangingPlan}
                          onClick={() => {
                            setPlanError(null);
                            setPlanInsufficientCoins(false);
                            setPendingPlanTarget(optionTier);
                          }}
                          className="w-full"
                          data-testid={`club-plan-select-${optionTier}`}
                        >
                          {isUpgrade
                            ? t("planUpgradeCta", { coins: immediateCharge })
                            : t("planDowngradeCta")}
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {pendingPlanTarget ? (() => {
              const isUpgrade = tierOrder[pendingPlanTarget] > currentRank;
              const immediateCharge = getImmediateCharge(pendingPlanTarget);
              const nextLimit = CLUB_TIER_META[pendingPlanTarget].maxMembers;
              const nextCost = CLUB_TIER_META[pendingPlanTarget].monthlyCoinCost;

              return (
                <div
                  className="fixed inset-0 z-[100] flex items-center justify-center bg-background/80 p-4 backdrop-blur-sm"
                  role="dialog"
                  aria-modal="true"
                  data-testid="club-plan-confirm-modal"
                >
                  <Card className="w-full max-w-md space-y-4 p-6">
                    <h3 className="font-semibold text-foreground text-lg">
                      {t("planConfirmTitle", {
                        tier: t(`tierBadge${pendingPlanTarget}`)
                      })}
                    </h3>
                    <p className="text-sm text-muted-foreground">
                      {isUpgrade
                        ? currentTier === "STANDARD" && pendingPlanTarget === "SUPER"
                          ? t("planConfirmUpgradeDiff", {
                              diff: immediateCharge,
                              fullPrice: nextCost
                            })
                          : t("planConfirmUpgradeFull", {
                              coins: immediateCharge
                            })
                        : pendingPlanTarget === "FREE"
                          ? t("planConfirmDowngradeFree", {
                              date: formattedNextBill ?? "—",
                              maxMembers: nextLimit
                            })
                          : t("planConfirmDowngradePaid", {
                              date: formattedNextBill ?? "—",
                              maxMembers: nextLimit,
                              coins: nextCost
                            })}
                    </p>
                    <div className="flex flex-wrap justify-end gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isChangingPlan}
                        onClick={() => setPendingPlanTarget(null)}
                      >
                        {t("cancelAction")}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        disabled={isChangingPlan}
                        onClick={() => void handleChangeClubPlan(pendingPlanTarget)}
                        data-testid="club-plan-confirm-btn"
                      >
                        {isChangingPlan ? t("planSaving") : t("planConfirmAction")}
                      </Button>
                    </div>
                  </Card>
                </div>
              );
            })() : null}
          </Card>
        );
      })() : null}
    </div>
  );
};
