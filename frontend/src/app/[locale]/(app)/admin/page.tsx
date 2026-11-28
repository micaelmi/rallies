import { Suspense } from "react";
import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { PageFrame } from "@/components/shared/page-frame";
import { AdminDashboardClient } from "@/components/admin/admin-dashboard-client";
import { getApiBaseUrl } from "@/lib/api/config";

type Props = {
  params: Promise<{ locale: string }>;
};

async function AdminContent({ locale }: { locale: string }) {
  if (process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) {
    const { getToken } = await auth.protect();
    const token = await getToken();
    if (!token) {
      redirect(`/${locale}/app`);
    }

    const verifyResponse = await fetch(`${getApiBaseUrl()}/admin/tickets?page=1&limit=1`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store"
    }).catch(() => null);

    if (!verifyResponse || !verifyResponse.ok) {
      redirect(`/${locale}/app`);
    }
  }

  setRequestLocale(locale);

  return (
    <PageFrame>
      <AdminDashboardClient />
    </PageFrame>
  );
}

export default async function AdminPage({ params }: Props) {
  const { locale } = await params;

  return (
    <Suspense fallback={null}>
      <AdminContent locale={locale} />
    </Suspense>
  );
}
