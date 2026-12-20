import type { Metadata } from "next";
import type { ReactNode } from "react";
import { ClerkProvider } from "@clerk/nextjs";
import { enUS, ptBR } from "@clerk/localizations";
import { getMessages, getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { AppProvider } from "@/providers/app-provider";
import { routing, type AppLocale } from "@/i18n/routing";
import { buildLocaleAlternates, getOgLocale, SITE_NAME } from "@/lib/seo";
import { AppShell } from "@/components/shared/app-shell";
import { AuthControls } from "@/components/shared/auth-controls";
import { ClerkAuthTokenProvider } from "@/components/shared/client-auth-token";

type LocaleLayoutProps = {
  children: ReactNode;
  params: Promise<{
    locale: string;
  }>;
};

export async function generateMetadata({ params }: LocaleLayoutProps): Promise<Metadata> {
  const { locale } = await params;

  if (!routing.locales.includes(locale as AppLocale)) {
    notFound();
  }

  const t = await getTranslations({ locale, namespace: "metadata" });
  const title = t("title");
  const description = t("description");
  const keywords = t("keywords")
    .split(",")
    .map((k) => k.trim())
    .filter(Boolean);
  const alternates = buildLocaleAlternates(locale);

  return {
    title,
    description,
    keywords,
    alternates,
    openGraph: {
      title,
      description,
      url: alternates.canonical as string,
      siteName: SITE_NAME,
      locale: getOgLocale(locale),
      alternateLocale: [getOgLocale(locale === "pt-BR" ? "en" : "pt-BR")],
      type: "website"
    },
    twitter: {
      card: "summary_large_image",
      title,
      description
    }
  };
}

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export default async function LocaleLayout({ children, params }: LocaleLayoutProps) {
  const { locale } = await params;

  if (!routing.locales.includes(locale as AppLocale)) {
    notFound();
  }

  setRequestLocale(locale);

  const messages = await getMessages({ locale });
  const hasClerk = Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY);

  const content = (
    <AppProvider locale={locale} messages={messages}>
      <AppShell locale={locale as AppLocale} hasClerk={hasClerk} authSlot={<AuthControls />}>
        {children}
      </AppShell>
    </AppProvider>
  );

  if (!hasClerk) {
    return content;
  }

  return (
    <ClerkProvider
      localization={locale === "pt-BR" ? ptBR : enUS}
      signInUrl={`/${locale}/sign-in`}
      signUpUrl={`/${locale}/sign-up`}
      signInFallbackRedirectUrl={`/${locale}/app`}
      signUpFallbackRedirectUrl={`/${locale}/profiles/setup`}
    >
      <ClerkAuthTokenProvider>{content}</ClerkAuthTokenProvider>
    </ClerkProvider>
  );
}
