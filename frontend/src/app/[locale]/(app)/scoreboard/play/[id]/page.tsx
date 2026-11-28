import { Suspense } from "react";
import { auth } from "@clerk/nextjs/server";
import { setRequestLocale } from "next-intl/server";
import { PageFrame } from "@/components/shared/page-frame";
import { ScoreboardPlayClient } from "@/components/scoreboard/scoreboard-play-client";

type Props = {
  params: Promise<{ locale: string; id: string }>;
};

async function ScoreboardPlayContent({ locale, id }: { locale: string; id: string }) {
  if (process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) {
    await auth.protect();
  }
  setRequestLocale(locale);

  return (
    <PageFrame>
      <ScoreboardPlayClient sessionId={id} />
    </PageFrame>
  );
}

export default async function ScoreboardPlayPage({ params }: Props) {
  const { locale, id } = await params;

  return (
    <Suspense fallback={null}>
      <ScoreboardPlayContent locale={locale} id={id} />
    </Suspense>
  );
}
