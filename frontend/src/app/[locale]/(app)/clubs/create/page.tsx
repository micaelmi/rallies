"use client";

import React from "react";
import { ArrowLeft } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { CreateClubWizard } from "@/components/clubs/create-club-wizard";
import { PageFrame } from "@/components/shared/page-frame";
import { Button } from "@/components/ui/button";

export default function CreateClubPage() {
  const t = useTranslations("clubs");
  const router = useRouter();

  return (
    <PageFrame className="py-8 sm:py-10">
      <div className="mx-auto max-w-2xl space-y-6">
        <Link href="/clubs">
          <Button variant="ghost" size="sm" className="gap-2 text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" />
            {t("backToClubs")}
          </Button>
        </Link>

        <CreateClubWizard
          onCancel={() => router.push("/clubs")}
          onSuccess={(createdSlug) => {
            if (createdSlug) {
              router.push(`/clubs/${encodeURIComponent(createdSlug)}`);
              return;
            }
            router.push("/clubs");
          }}
        />
      </div>
    </PageFrame>
  );
}
