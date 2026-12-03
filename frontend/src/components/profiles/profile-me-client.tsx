"use client";

import { useState } from "react";
import { LeagueInvitesBanner } from "@/components/leagues/league-invites-banner";
import { MyCreationsSection } from "./my-creations-section";
import { ProfileEditForm } from "./profile-edit-form";
import { ProfileMeHeader } from "./profile-me-header";
import type { OwnProfileData } from "./profile-types";

type ProfileMeClientProps = {
  initialProfile: OwnProfileData;
  initialClerkAvatarUrl?: string | null;
};

export function ProfileMeClient({
  initialProfile,
  initialClerkAvatarUrl
}: ProfileMeClientProps) {
  const [profile, setProfile] = useState<OwnProfileData>(initialProfile);
  const [coinsAwardedJustNow, setCoinsAwardedJustNow] = useState(0);

  return (
    <div className="space-y-6">
      <ProfileMeHeader
        profile={profile}
        initialClerkAvatarUrl={initialClerkAvatarUrl}
        coinsAwardedJustNow={coinsAwardedJustNow}
      />

      <LeagueInvitesBanner />

      <ProfileEditForm
        mode="self"
        initialProfile={profile}
        onUpdated={(updated) => {
          setProfile(updated);
          if (updated.coinsAwardedNow && updated.coinsAwardedNow > 0) {
            setCoinsAwardedJustNow(updated.coinsAwardedNow);
          }
        }}
      />

      <MyCreationsSection />
    </div>
  );
}
