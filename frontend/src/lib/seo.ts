import type { Metadata } from "next";

export const SITE_NAME = "Rallies";

export function getSiteUrl(): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configured) {
    return configured.replace(/\/+$/, "");
  }
  return "https://rallies.app";
}

export function buildLocaleAlternates(
  locale: string,
  pathWithoutLocale = ""
): NonNullable<Metadata["alternates"]> {
  const siteUrl = getSiteUrl();
  const normalizedPath =
    !pathWithoutLocale || pathWithoutLocale === "/"
      ? ""
      : pathWithoutLocale.startsWith("/")
        ? pathWithoutLocale
        : `/${pathWithoutLocale}`;

  return {
    canonical: `${siteUrl}/${locale}${normalizedPath}`,
    languages: {
      en: `${siteUrl}/en${normalizedPath}`,
      "pt-BR": `${siteUrl}/pt-BR${normalizedPath}`,
      "x-default": `${siteUrl}/en${normalizedPath}`
    }
  };
}

export function getOgLocale(locale: string): string {
  return locale === "pt-BR" ? "pt_BR" : "en_US";
}
