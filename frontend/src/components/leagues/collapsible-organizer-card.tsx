"use client";

import React from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { Card } from "@/components/ui/card";

type CollapsibleOrganizerCardProps = {
  title: string;
  subtitle?: string | undefined;
  icon?: React.ReactNode | undefined;
  headerRight?: React.ReactNode | undefined;
  testId: string;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
};

export function CollapsibleOrganizerCard({
  title,
  subtitle,
  icon,
  headerRight,
  testId,
  open,
  onToggle,
  children
}: CollapsibleOrganizerCardProps) {
  return (
    <Card className="overflow-hidden" data-testid={testId}>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        data-testid={`toggle-${testId}`}
        className="flex w-full items-center justify-between gap-3 p-5 text-left transition-colors hover:bg-muted/20"
      >
        <div className="flex min-w-0 items-start gap-2.5">
          {icon ? <span className="mt-0.5 shrink-0">{icon}</span> : null}
          <div className="min-w-0">
            <h3 className="font-semibold text-foreground text-base">{title}</h3>
            {subtitle ? (
              <p className="mt-0.5 text-xs text-muted-foreground">{subtitle}</p>
            ) : null}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {headerRight}
          {open ? (
            <ChevronDown className="h-4 w-4 text-muted-foreground" />
          ) : (
            <ChevronRight className="h-4 w-4 text-muted-foreground" />
          )}
        </div>
      </button>

      {open ? (
        <div className="space-y-4 border-t border-border/60 p-5">{children}</div>
      ) : null}
    </Card>
  );
}
