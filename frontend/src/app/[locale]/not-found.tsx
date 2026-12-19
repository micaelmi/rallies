import { getLocale, getTranslations } from "next-intl/server";
import { NotFoundView } from "@/components/shared/not-found-view";

export default async function LocaleNotFound() {
  const [locale, t] = await Promise.all([
    getLocale(),
    getTranslations("notFound")
  ]);

  return (
    <NotFoundView
      copy={{
        badge: t("badge"),
        title: t("title"),
        description: t("description"),
        primaryCta: t("primaryCta"),
        secondaryCta: t("secondaryCta"),
        errorLabel: t("errorLabel"),
        mascotAlt: t("mascotAlt")
      }}
      homeHref={`/${locale}`}
      appHref={`/${locale}/app`}
    />
  );
}
