import { ArrowLeft, ArrowRight, FileText, LifeBuoy, Shield } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { PageFrame } from "@/components/shared/page-frame";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type LegalDocumentKind = "privacy" | "terms";

type LegalDocumentPageProps = {
  locale: string;
  kind: LegalDocumentKind;
};

const PRIVACY_LIST_SECTIONS = ["collection", "usage", "sharing", "rights"] as const;
const TERMS_LIST_SECTIONS = ["accounts", "conduct", "coins", "content", "liability"] as const;

export async function LegalDocumentPage({ locale, kind }: LegalDocumentPageProps) {
  const t = await getTranslations({ locale, namespace: "legal" });

  const isPrivacy = kind === "privacy";
  const Icon = isPrivacy ? Shield : FileText;
  const listSectionKeys = isPrivacy ? PRIVACY_LIST_SECTIONS : TERMS_LIST_SECTIONS;
  const switchHref = isPrivacy ? "/terms" : "/privacy";

  return (
    <PageFrame className="max-w-4xl py-8 sm:py-12">
      <div className="space-y-8" data-testid={`legal-${kind}-page`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/"
            className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "gap-2")}
          >
            <ArrowLeft className="h-4 w-4" />
            <span>{t("backHome")}</span>
          </Link>

          <Link
            href={switchHref}
            className={cn(buttonVariants({ variant: "outline", size: "sm" }), "gap-2")}
          >
            <span>{t(`${kind}.switchLabel`)}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <Card className="border-border bg-card p-6 sm:p-8">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <Badge variant="outline" className="gap-1.5 text-primary border-primary/30 bg-primary/10">
                <Icon className="h-3.5 w-3.5" />
                <span>{t("eyebrow")}</span>
              </Badge>
              <span className="text-xs text-muted-foreground">{t("lastUpdated")}</span>
            </div>
            <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              {t(`${kind}.title`)}
            </h1>
            <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
              {t(`${kind}.intro`)}
            </p>
          </div>
        </Card>

        <div className="space-y-4">
          {listSectionKeys.map((sectionKey) => {
            const items = t.raw(`${kind}.sections.${sectionKey}.items`) as string[];
            return (
              <Card key={sectionKey} className="border-border">
                <CardHeader className="pb-3">
                  <CardTitle className="text-lg">
                    {t(`${kind}.sections.${sectionKey}.title`)}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className="list-disc space-y-2.5 pl-5 text-sm leading-relaxed text-muted-foreground">
                    {items.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            );
          })}

          <Card className="border-primary/25 bg-card">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg">
                {t(`${kind}.sections.contact.title`)}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm leading-relaxed text-muted-foreground">
                {t(`${kind}.sections.contact.body`)}
              </p>
              <Link
                href="/support"
                className={cn(buttonVariants({ variant: "outline", size: "sm" }), "gap-2")}
              >
                <LifeBuoy className="h-4 w-4 text-brand-lime [.light_&]:text-brand-lime-ink" />
                <span>{t("contactSupport")}</span>
              </Link>
            </CardContent>
          </Card>
        </div>
      </div>
    </PageFrame>
  );
}
