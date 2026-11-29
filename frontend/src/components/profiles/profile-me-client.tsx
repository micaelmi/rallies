"use client";

import { useState } from "react";
import { MyCreationsSection } from "./my-creations-section";
import { ProfileEditForm } from "./profile-edit-form";
import { ProfileMeHeader } from "./profile-me-header";
import type { OwnProfileData } from "./profile-types";

type ProfileMeClientProps = {
  initialProfile: OwnProfileData;
  initialClerkName?: string | null;
  initialClerkAvatarUrl?: string | null;
};

export function ProfileMeClient({
  initialProfile,
  initialClerkName,
  initialClerkAvatarUrl
}: ProfileMeClientProps) {
  const [profile, setProfile] = useState<OwnProfileData>(initialProfile);
  const [coinsAwardedJustNow, setCoinsAwardedJustNow] = useState(0);

  return (
    <div className="space-y-6">
      <ProfileMeHeader
        profile={profile}
        initialClerkName={initialClerkName}
        initialClerkAvatarUrl={initialClerkAvatarUrl}
        coinsAwardedJustNow={coinsAwardedJustNow}
      />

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
