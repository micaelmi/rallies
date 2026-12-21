import React, { Suspense } from "react";
import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { ProfileSetupWizard } from "@/components/profiles/profile-setup-wizard";
import type { OwnProfileData } from "@/components/profiles/profile-types";
import { getApiBaseUrl } from "@/lib/api/config";

type ProfileSetupPageProps = {
  params: Promise<{
    locale: string;
  }>;
};

async function ProtectedProfileSetup({ locale }: { locale: string }) {
  if (process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) {
    const { getToken } = await auth.protect();
    const token = await getToken();

    if (!token) {
      redirect(`/${locale}/sign-in`);
    }

    const res = await fetch(`${getApiBaseUrl()}/profiles/me`, {
      headers: {
        Authorization: `Bearer ${token}`,
        "x-locale": locale
      },
      cache: "no-store"
    });

    if (res.ok) {
      const profile = (await res.json()) as Pick<OwnProfileData, "status">;
      if (profile.status === "ACTIVE") {
        redirect(`/${locale}/profiles/me`);
      }
    } else if (res.status !== 404) {
      throw new Error(`Could not verify profile status (HTTP ${res.status})`);
    }
  }

  return (
    <div className="page-shell">
      <ProfileSetupWizard />
    </div>
  );
}

export default async function ProfileSetupPage({ params }: ProfileSetupPageProps) {
  const { locale } = await params;

  return (
    <Suspense fallback={null}>
      <ProtectedProfileSetup locale={locale} />
    </Suspense>
  );
}
