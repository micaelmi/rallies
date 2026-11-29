import { Suspense } from "react";
import { auth, currentUser } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { ProfileMeClient } from "@/components/profiles/profile-me-client";
import type { OwnProfileData } from "@/components/profiles/profile-types";
import { PageFrame } from "@/components/shared/page-frame";
import { PageCardsSkeleton } from "@/components/ui/skeleton";
import { getApiBaseUrl } from "@/lib/api/config";

type ProfileMePageProps = {
  params: Promise<{
    locale: string;
  }>;
};

async function AuthenticatedProfileMe({ locale }: { locale: string }) {
  const headers: Record<string, string> = {
    "x-locale": locale
  };
  let initialClerkName: string | null = null;
  let initialClerkAvatarUrl: string | null = null;

  if (process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) {
    const { getToken } = await auth.protect();
    const [token, clerkUser] = await Promise.all([
      getToken(),
      currentUser().catch(() => null)
    ]);

    if (!token) {
      redirect(`/${locale}/sign-in`);
    }

    headers.Authorization = `Bearer ${token}`;
    if (clerkUser) {
      initialClerkName =
        [clerkUser.firstName, clerkUser.lastName]
          .filter(Boolean)
          .join(" ")
          .trim() || null;
      initialClerkAvatarUrl = clerkUser.imageUrl ?? null;
    }
  }

  const res = await fetch(`${getApiBaseUrl()}/profiles/me`, {
    headers,
    cache: "no-store"
  }).catch(() => null);

  if (!res || res.status === 404) {
    redirect(`/${locale}/profiles/setup`);
  }

  if (!res.ok) {
    redirect(`/${locale}/app`);
  }

  const profile = (await res.json()) as OwnProfileData;

  return (
    <PageFrame className="py-10">
      <ProfileMeClient
        initialProfile={profile}
        initialClerkName={initialClerkName}
        initialClerkAvatarUrl={initialClerkAvatarUrl}
      />
    </PageFrame>
  );
}

export default async function ProfileMePage({ params }: ProfileMePageProps) {
  const { locale } = await params;

  return (
    <Suspense fallback={<PageCardsSkeleton />}>
      <AuthenticatedProfileMe locale={locale} />
    </Suspense>
  );
}
