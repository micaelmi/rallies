"use client";

import React, { useEffect, useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import {
  Archive,
  ArrowLeft,
  CheckCircle2,
  MapPin,
  Pencil,
  Save,
  Shield,
  UserCheck,
  UserPlus,
  Users,
  X
} from "lucide-react";
import { Link, useRouter } from "@/i18n/navigation";
import { useOptionalAuthToken } from "@/components/shared/client-auth-token";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { getApiBaseUrl } from "@/lib/api/config";
import { cn } from "@/lib/utils";

export type ClubMemberView = {
  id: string;
  clubId: string;
  userId: string;
  role: "OWNER" | "ADMIN" | "MEMBER";
  status: "ACTIVE" | "INVITED" | "REQUESTED" | "REMOVED";
  joinedAt: string | null;
};

export type ClubDetailView = {
  id: string;
  name: string;
  slug: string;
  description: string;
  email: string;
  phone: string | null;
  instagramUrl: string | null;
  country: string;
  state: string | null;
  city: string | null;
  address: string;
  mapsUrl: string | null;
  maxMembers: number | null;
  ownerId: string;
  status: "ACTIVE" | "INACTIVE" | "ARCHIVED";
  memberCount: number;
  members: ClubMemberView[];
};

type ClubDetailClientProps = {
  initialClub: ClubDetailView;
};

type IdentitySummary = {
  userId?: string;
  role?: "USER" | "PLATFORM_ADMIN";
};

export const ClubDetailClient: React.FC<ClubDetailClientProps> = ({
  initialClub
}) => {
  const t = useTranslations("clubs");
  const router = useRouter();
  const getToken = useOptionalAuthToken();

  const [club, setClub] = useState<ClubDetailView>(initialClub);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [currentUserRole, setCurrentUserRole] = useState<"USER" | "PLATFORM_ADMIN" | null>(null);
  const [isJoining, setIsJoining] = useState(false);
  const [updatingUserId, setUpdatingUserId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [showEditForm, setShowEditForm] = useState(false);
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [updateSuccess, setUpdateSuccess] = useState(false);
  const [updateError, setUpdateError] = useState<string | null>(null);

  const [showArchiveConfirm, setShowArchiveConfirm] = useState(false);
  const [isArchiving, setIsArchiving] = useState(false);

  const [name, setName] = useState(initialClub.name);
  const [email, setEmail] = useState(initialClub.email);
  const [phone, setPhone] = useState(initialClub.phone ?? "");
  const [instagramUrl, setInstagramUrl] = useState(initialClub.instagramUrl ?? "");
  const [country, setCountry] = useState(initialClub.country);
  const [stateRegion, setStateRegion] = useState(initialClub.state ?? "");
  const [city, setCity] = useState(initialClub.city ?? "");
  const [address, setAddress] = useState(initialClub.address);
  const [mapsUrl, setMapsUrl] = useState(initialClub.mapsUrl ?? "");
  const [maxMembers, setMaxMembers] = useState(
    initialClub.maxMembers ? String(initialClub.maxMembers) : ""
  );
  const [description, setDescription] = useState(initialClub.description);

  useEffect(() => {
    let cancelled = false;
    const loadCurrentUser = async () => {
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
      }
    };
    void loadCurrentUser();
    return () => {
      cancelled = true;
    };
  }, [getToken]);

  const refreshClub = async () => {
    const res = await fetch(`${getApiBaseUrl()}/clubs/${club.id}`, {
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

  const canEditOrArchive = Boolean(
    currentUserId &&
      (club.ownerId === currentUserId || currentUserRole === "PLATFORM_ADMIN")
  );

  const handleJoinRequest = async () => {
    setIsJoining(true);
    setErrorMessage(null);
    try {
      const token = await getToken();
      const res = await fetch(`${getApiBaseUrl()}/clubs/${club.id}/join`, {
        method: "POST",
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        }
      });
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
    payload: { action?: "ACCEPT" | "REJECT"; role?: "ADMIN" | "MEMBER" }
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

  const handleUpdateClub = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsSavingEdit(true);
    setUpdateError(null);
    setUpdateSuccess(false);

    try {
      const token = await getToken();
      const parsedMax = maxMembers.trim() ? Number.parseInt(maxMembers.trim(), 10) : null;
      const res = await fetch(`${getApiBaseUrl()}/clubs/${encodeURIComponent(club.id)}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          phone: phone.trim() ? phone.trim() : null,
          instagramUrl: instagramUrl.trim() ? instagramUrl.trim() : null,
          country: country.trim(),
          state: stateRegion.trim() ? stateRegion.trim() : null,
          city: city.trim() ? city.trim() : null,
          address: address.trim(),
          mapsUrl: mapsUrl.trim() ? mapsUrl.trim() : null,
          maxMembers: Number.isFinite(parsedMax) && parsedMax ? parsedMax : null,
          description: description.trim()
        })
      });

      if (!res.ok) {
        setUpdateError(t("updateError"));
        return;
      }

      const updated = (await res.json()) as ClubDetailView;
      setClub(updated);
      setShowEditForm(false);
      setUpdateSuccess(true);
    } catch {
      setUpdateError(t("updateError"));
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleArchiveClub = async () => {
    setIsArchiving(true);
    setErrorMessage(null);
    try {
      const token = await getToken();
      const res = await fetch(`${getApiBaseUrl()}/clubs/${encodeURIComponent(club.id)}`, {
        method: "DELETE",
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        }
      });
      if (!res.ok) {
        setErrorMessage(t("archiveError"));
        return;
      }
      router.push("/clubs");
    } catch {
      setErrorMessage(t("archiveError"));
    } finally {
      setIsArchiving(false);
    }
  };

  const locationParts = [club.city, club.state, club.country].filter(Boolean);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/clubs"
          className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "gap-2")}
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
                setShowEditForm((prev) => !prev);
                setUpdateError(null);
              }}
              data-testid="club-edit-toggle"
              className="gap-1.5"
            >
              {showEditForm ? <X className="w-4 h-4" /> : <Pencil className="w-4 h-4" />}
              <span>{showEditForm ? t("cancelAction") : t("editToggle")}</span>
            </Button>

            {club.status !== "ARCHIVED" ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowArchiveConfirm(true)}
                data-testid="club-archive-btn"
                className="gap-1.5 border-destructive/40 text-destructive hover:bg-destructive/10"
              >
                <Archive className="w-4 h-4" />
                <span>{t("archiveButton")}</span>
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>

      {updateSuccess ? (
        <p
          className="flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-2 text-sm text-emerald-700 dark:text-emerald-300"
          data-testid="club-update-success"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {t("updateSuccess")}
        </p>
      ) : null}

      {showArchiveConfirm ? (
        <Card
          className="border-destructive/40 bg-destructive/5 p-5"
          data-testid="club-archive-confirm-box"
        >
          <h2 className="font-semibold text-foreground">{t("archiveConfirmTitle")}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{t("archiveConfirmDescription")}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={isArchiving}
              onClick={() => void handleArchiveClub()}
              data-testid="club-archive-confirm-btn"
            >
              {isArchiving ? t("archiving") : t("archiveConfirmAction")}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isArchiving}
              onClick={() => setShowArchiveConfirm(false)}
              data-testid="club-archive-cancel-btn"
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
            onSubmit={handleUpdateClub}
            className="mt-4 space-y-4"
            data-testid="club-edit-form"
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="space-y-1.5">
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

              <label className="space-y-1.5">
                <span className="text-sm font-medium">{t("emailLabel")}</span>
                <Input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  data-testid="club-edit-email"
                />
              </label>

              <label className="space-y-1.5">
                <span className="text-sm font-medium">{t("phoneLabel")}</span>
                <Input
                  maxLength={30}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  data-testid="club-edit-phone"
                />
              </label>

              <label className="space-y-1.5">
                <span className="text-sm font-medium">{t("instagramLabel")}</span>
                <Input
                  type="url"
                  value={instagramUrl}
                  onChange={(e) => setInstagramUrl(e.target.value)}
                  data-testid="club-edit-instagram"
                />
              </label>

              <label className="space-y-1.5">
                <span className="text-sm font-medium">{t("countryLabel")}</span>
                <Input
                  required
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  data-testid="club-edit-country"
                />
              </label>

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
                <span className="text-sm font-medium">{t("mapsUrlLabel")}</span>
                <Input
                  type="url"
                  value={mapsUrl}
                  onChange={(e) => setMapsUrl(e.target.value)}
                  data-testid="club-edit-maps"
                />
              </label>

              <label className="space-y-1.5">
                <span className="text-sm font-medium">{t("maxMembersLabel")}</span>
                <Input
                  type="number"
                  min={1}
                  max={10000}
                  value={maxMembers}
                  onChange={(e) => setMaxMembers(e.target.value)}
                  data-testid="club-edit-max-members"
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

      <Card className="p-6 sm:p-8">
        <div className="flex flex-wrap justify-between items-start gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="secondary">{getMyStatusLabel()}</Badge>
              {club.status === "ARCHIVED" ? (
                <Badge variant="destructive">{t("archivedBadge")}</Badge>
              ) : null}
              <span className="inline-flex items-center gap-1 text-muted-foreground text-sm">
                <Users className="w-4 h-4" />
                {t("membersCount", { count: club.memberCount })}
              </span>
            </div>
            <h1 className="font-bold text-foreground text-3xl tracking-tight">
              {club.name}
            </h1>
            <p className="flex items-center gap-1.5 text-muted-foreground text-sm">
              <MapPin className="w-4 h-4 shrink-0" />
              <span>
                {club.address} — {locationParts.join(", ")}
              </span>
            </p>
          </div>

          {(!myMembership || myMembership.status === "REMOVED") && club.status === "ACTIVE" ? (
            <Button
              onClick={handleJoinRequest}
              disabled={isJoining}
              className="gap-2"
            >
              <UserPlus className="w-4 h-4" />
              <span>{isJoining ? t("requestingJoin") : t("joinRequest")}</span>
            </Button>
          ) : null}
        </div>

        <p className="mt-6 text-foreground/90 text-sm leading-relaxed whitespace-pre-wrap">
          {club.description}
        </p>

        {errorMessage && (
          <p className="mt-4 text-destructive text-sm">{errorMessage}</p>
        )}
      </Card>

      <Card className="p-6 sm:p-8">
        <h2 className="font-semibold text-foreground text-xl">{t("roster")}</h2>
        <div className="space-y-3 mt-4">
          {club.members.map((member) => (
            <div
              key={member.id}
              className="flex flex-wrap justify-between items-center gap-3 p-3 border border-border rounded-lg"
            >
              <div className="flex items-center gap-3">
                <Shield className="w-4 h-4 text-primary shrink-0" />
                <div>
                  <p className="font-medium text-foreground text-sm">
                    {member.userId}
                  </p>
                  <div className="flex items-center gap-2 mt-1">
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

              {canManageRoster && member.userId !== currentUserId && (
                <div className="flex flex-wrap items-center gap-2">
                  {member.status === "REQUESTED" && (
                    <>
                      <Button
                        size="sm"
                        disabled={updatingUserId === member.userId}
                        onClick={() =>
                          handleMemberUpdate(member.userId, { action: "ACCEPT" })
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
                          handleMemberUpdate(member.userId, { action: "REJECT" })
                        }
                      >
                        {t("rejectMember")}
                      </Button>
                    </>
                  )}
                  {member.status === "ACTIVE" &&
                    member.role === "MEMBER" &&
                    myMembership?.role === "OWNER" && (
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
                </div>
              )}
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
};
