"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

const FAQ_KEYS = ["q1", "q2", "q3", "q4", "q5"] as const;

export function LandingFaqSection() {
  const t = useTranslations("landing.faq");
  const [openIndex, setOpenIndex] = useState<number>(0);

  return (
    <section
      data-testid="landing-faq-section"
      className="space-y-8"
      aria-labelledby="landing-faq-heading"
    >
      <div className="mx-auto max-w-2xl text-center">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-amber-300">
          {t("eyebrow")}
        </p>
        <h2
          id="landing-faq-heading"
          className="mt-2 font-heading text-2xl font-bold tracking-tight text-foreground sm:text-3xl"
        >
          {t("title")}
        </h2>
        <p className="mt-2 text-sm text-muted-foreground sm:text-base">
          {t("subtitle")}
        </p>
      </div>

      <div className="mx-auto max-w-3xl space-y-3">
        {FAQ_KEYS.map((key, index) => {
          const isOpen = openIndex === index;
          const panelId = `landing-faq-panel-${key}`;
          const buttonId = `landing-faq-button-${key}`;

          return (
            <div
              key={key}
              data-testid={`landing-faq-item-${index}`}
              className={cn(
                "overflow-hidden rounded-2xl border bg-[#0F1E36] transition-colors",
                isOpen ? "border-blue-500/50" : "border-[#1E3354] hover:border-blue-500/30"
              )}
            >
              <h3>
                <button
                  id={buttonId}
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  onClick={() => setOpenIndex(isOpen ? -1 : index)}
                  className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left font-heading text-base font-semibold text-foreground transition-colors hover:bg-[#152847]/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:px-6"
                >
                  <span>{t(`items.${key}.question`)}</span>
                  <ChevronDown
                    className={cn(
                      "h-5 w-5 shrink-0 text-amber-300 transition-transform duration-200",
                      isOpen && "rotate-180"
                    )}
                    aria-hidden="true"
                  />
                </button>
              </h3>

              {isOpen ? (
                <div
                  id={panelId}
                  role="region"
                  aria-labelledby={buttonId}
                  className="border-t border-[#1E3354]/80 px-5 pb-5 pt-3 text-sm leading-relaxed text-muted-foreground sm:px-6"
                >
                  {t(`items.${key}.answer`)}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </section>
  );
}
