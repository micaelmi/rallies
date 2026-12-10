"use client";

import React from "react";
import { AlertTriangle, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

type ConfirmDeleteModalProps = {
  open: boolean;
  title: string;
  description: string;
  targetName: string;
  cancelLabel: string;
  confirmLabel: string;
  deletingLabel?: string;
  isDeleting?: boolean;
  onCancel: () => void;
  onConfirm: () => Promise<void> | void;
};

export function ConfirmDeleteModal({
  open,
  title,
  description,
  targetName,
  cancelLabel,
  confirmLabel,
  deletingLabel,
  isDeleting = false,
  onCancel,
  onConfirm
}: ConfirmDeleteModalProps) {
  if (!open) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      data-testid="confirm-delete-modal"
    >
      <Card className="w-full max-w-md border-destructive/40 p-5 sm:p-6 space-y-4 shadow-2xl">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-destructive/40 bg-destructive/15 text-destructive">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div className="space-y-1.5 min-w-0">
            <h3 className="font-semibold text-foreground text-base leading-snug">
              {title}
            </h3>
            <p className="text-xs text-muted-foreground leading-relaxed">
              {description}
            </p>
            {targetName ? (
              <p
                className="truncate rounded-md border border-destructive/30 bg-destructive/10 px-2.5 py-1 text-xs font-semibold text-destructive"
                data-testid="confirm-delete-target-name"
              >
                {targetName}
              </p>
            ) : null}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-border/60 pt-3">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isDeleting}
            onClick={onCancel}
            data-testid="confirm-delete-cancel-btn"
          >
            {cancelLabel}
          </Button>
          <Button
            type="button"
            variant="destructive"
            size="sm"
            disabled={isDeleting}
            onClick={() => void onConfirm()}
            className="gap-1.5"
            data-testid="confirm-delete-confirm-btn"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>{isDeleting && deletingLabel ? deletingLabel : confirmLabel}</span>
          </Button>
        </div>
      </Card>
    </div>
  );
}
