"use client";

import { useEffect, useState } from "react";
import { Pencil, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { useOptionalAuthToken } from "@/components/shared/client-auth-token";
import { Button } from "@/components/ui/button";
import { getApiBaseUrl } from "@/lib/api/config";
import { ProfileEditForm } from "./profile-edit-form";
import type { EditableProfileData } from "./profile-types";

type PublicProfileEditPanelProps = {
  profile: EditableProfileData;
};

type IdentityMeResponse = {
  userId?: string;
  role?: "USER" | "PLATFORM_ADMIN";
};

type OwnProfileResponse = {
  username?: string;
};

export function PublicProfileEditPanel({ profile }: PublicProfileEditPanelProps) {
  const t = useTranslations("profiles.public");
  const router = useRouter();
  const getToken = useOptionalAuthToken();

  const [canEdit, setCanEdit] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [currentProfile, setCurrentProfile] = useState<EditableProfileData>(profile);

  useEffect(() => {
    let active = true;

    async function checkPermission() {
      try {
        const token = await getToken();
        const headers: Record<string, string> = {};
        if (token) {
          headers.Authorization = `Bearer ${token}`;
        }

        const identityRes = await fetch(`${getApiBaseUrl()}/identity/me`, {
          headers,
          cache: "no-store"
        });
        if (!identityRes.ok || !active) {
          return;
        }

        const identity = (await identityRes.json()) as IdentityMeResponse;
        if (identity.role === "PLATFORM_ADMIN") {
          if (active) setCanEdit(true);
          return;
        }

        const ownRes = await fetch(`${getApiBaseUrl()}/profiles/me`, {
          headers,
          cache: "no-store"
        });
        if (!ownRes.ok || !active) {
          return;
        }

        const own = (await ownRes.json()) as OwnProfileResponse;
        if (active && own.username === profile.username) {
          setCanEdit(true);
        }
      } catch {
        // Anonymous or unauthorized visitor
      }
    }

    void checkPermission();
    return () => {
      active = false;
    };
  }, [getToken, profile.username]);

  if (!canEdit) {
    return null;
  }

  return (
    <div className="mt-6 space-y-4">
      <div className="flex justify-end">
        <Button
          type="button"
          variant={isEditing ? "outline" : "default"}
          size="sm"
          onClick={() => setIsEditing((prev) => !prev)}
          data-testid="public-profile-edit-toggle"
          className="gap-2"
        >
          {isEditing ? <X className="h-4 w-4" /> : <Pencil className="h-4 w-4" />}
          <span>{t("editProfile")}</span>
        </Button>
      </div>

      {isEditing ? (
        <ProfileEditForm
          mode="target"
          initialProfile={currentProfile}
          onCancel={() => setIsEditing(false)}
          onUpdated={(updated) => {
            const previousUsername = currentProfile.username;
            setCurrentProfile(updated);
            setIsEditing(false);
            if (updated.username !== previousUsername) {
              router.replace(`/profiles/${encodeURIComponent(updated.username)}`);
            } else {
              router.refresh();
            }
          }}
        />
      ) : null}
    </div>
  );
}
