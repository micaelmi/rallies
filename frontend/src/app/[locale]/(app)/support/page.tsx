import { Suspense } from "react";
import { auth } from "@clerk/nextjs/server";
import { setRequestLocale } from "next-intl/server";
import { PageFrame } from "@/components/shared/page-frame";
import { SupportPortalClient } from "@/components/support/support-portal-client";

type Props = {
  params: Promise<{ locale: string }>;
};

async function SupportContent({ locale }: { locale: string }) {
  if (process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) {
    await auth.protect();
  }
  setRequestLocale(locale);

  return (
    <PageFrame>
      <SupportPortalClient />
    </PageFrame>
  );
}

export default async function SupportPage({ params }: Props) {
  const { locale } = await params;

  return (
    <Suspense fallback={null}>
      <SupportContent locale={locale} />
    </Suspense>
  );
}
