import { Suspense } from "react";
import { auth } from "@clerk/nextjs/server";
import { setRequestLocale } from "next-intl/server";
import { PageFrame } from "@/components/shared/page-frame";
import { ScoreboardLobbyClient } from "@/components/scoreboard/scoreboard-lobby-client";

type Props = {
  params: Promise<{ locale: string }>;
};

async function ScoreboardLobbyContent({ locale }: { locale: string }) {
  if (process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) {
    await auth.protect();
  }
  setRequestLocale(locale);

  return (
    <PageFrame>
      <ScoreboardLobbyClient />
    </PageFrame>
  );
}

export default async function ScoreboardLobbyPage({ params }: Props) {
  const { locale } = await params;

  return (
    <Suspense fallback={null}>
      <ScoreboardLobbyContent locale={locale} />
    </Suspense>
  );
}
