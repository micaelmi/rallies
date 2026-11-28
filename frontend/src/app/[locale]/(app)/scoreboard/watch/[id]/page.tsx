import { Suspense } from "react";
import { setRequestLocale } from "next-intl/server";
import { PageFrame } from "@/components/shared/page-frame";
import { ScoreboardWatchClient } from "@/components/scoreboard/scoreboard-watch-client";

type Props = {
  params: Promise<{ locale: string; id: string }>;
};

async function ScoreboardWatchContent({ locale, id }: { locale: string; id: string }) {
  setRequestLocale(locale);

  return (
    <PageFrame>
      <ScoreboardWatchClient sessionId={id} />
    </PageFrame>
  );
}

export default async function ScoreboardWatchPage({ params }: Props) {
  const { locale, id } = await params;

  return (
    <Suspense fallback={null}>
      <ScoreboardWatchContent locale={locale} id={id} />
    </Suspense>
  );
}
