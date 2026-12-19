import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { UiComponentsPreviewForm } from "@/components/preview/ui-components-preview-form";

type PreviewPageProps = {
  params: Promise<{
    locale: string;
  }>;
};

export async function generateMetadata({ params }: PreviewPageProps): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "preview" });

  return {
    title: t("metaTitle"),
    description: t("metaDescription")
  };
}

export default async function PreviewPage({ params }: PreviewPageProps) {
  const { locale } = await params;
  setRequestLocale(locale);

  return <UiComponentsPreviewForm />;
}
