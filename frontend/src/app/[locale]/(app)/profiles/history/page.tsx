import { Suspense } from "react";
import { auth } from "@clerk/nextjs/server";
import { setRequestLocale } from "next-intl/server";
import { PageFrame } from "@/components/shared/page-frame";
import { MatchHistoryClient } from "@/components/scoreboard/match-history-client";
import { PageCardsSkeleton } from "@/components/ui/skeleton";

type Props = {
  params: Promise<{ locale: string }>;
};

async function ProfileHistoryContent({ locale }: { locale: string }) {
  if (process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) {
    await auth.protect();
  }
  setRequestLocale(locale);

  return (
    <PageFrame>
      <MatchHistoryClient />
    </PageFrame>
  );
}

export default async function ProfileHistoryPage({ params }: Props) {
  const { locale } = await params;

  return (
    <Suspense fallback={<PageCardsSkeleton />}>
      <ProfileHistoryContent locale={locale} />
    </Suspense>
  );
}
