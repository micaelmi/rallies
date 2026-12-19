"use client";

import { useEffect } from "react";
import { AlertTriangle, Archive, Trash2, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";

type EventArchiveConfirmModalProps = {
  open: boolean;
  eventTitle: string;
  isSubmitting: boolean;
  errorMessage?: string | null;
  onConfirm: () => void;
  onCancel: () => void;
};

export function EventArchiveConfirmModal({
  open,
  eventTitle,
  isSubmitting,
  errorMessage,
  onConfirm,
  onCancel
}: EventArchiveConfirmModalProps) {
  const t = useTranslations("events");

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isSubmitting) {
        onCancel();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, isSubmitting, onCancel]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="event-archive-modal-title"
      data-testid="event-archive-confirm-box"
      onClick={() => {
        if (!isSubmitting) onCancel();
      }}
    >
      <div
        className="w-full max-w-md overflow-hidden rounded-2xl border border-[#1E3354] bg-[#0F1E36] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="h-1 w-full bg-gradient-to-r from-amber-500 via-rose-500 to-rose-600" />
        <div className="space-y-4 p-6">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-400/35 bg-amber-500/15 text-amber-300">
                <AlertTriangle className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h2
                  id="event-archive-modal-title"
                  className="font-heading text-lg font-bold text-white"
                >
                  {t("archiveConfirmTitle")}
                </h2>
                <p className="mt-0.5 text-xs font-medium text-slate-400">
                  {eventTitle}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onCancel}
              disabled={isSubmitting}
              aria-label={t("cancelAction")}
              className="rounded-lg p-1 text-slate-400 transition-colors hover:bg-white/10 hover:text-white disabled:opacity-50"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="space-y-2 rounded-xl border border-rose-400/30 bg-rose-500/10 p-3.5 text-sm leading-relaxed text-rose-100">
            <p>{t("archiveConfirmDescription")}</p>
            <p className="font-semibold text-amber-200">
              {t("archiveConfirmCoinWarning")}
            </p>
          </div>

          {errorMessage ? (
            <p className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {errorMessage}
            </p>
          ) : null}

          <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              disabled={isSubmitting}
              onClick={onCancel}
              className="border-[#243B61] bg-[#152847] text-slate-100 hover:bg-[#1C355C] hover:text-white"
            >
              {t("cancelAction")}
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={isSubmitting}
              onClick={onConfirm}
              data-testid="event-archive-confirm-btn"
              className="gap-1.5"
            >
              <Archive className="h-4 w-4" aria-hidden="true" />
              <span>
                {isSubmitting ? t("archiving") : t("archiveConfirmAction")}
              </span>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

type EventDeleteDraftConfirmModalProps = {
  open: boolean;
  eventTitle: string;
  isSubmitting: boolean;
  errorMessage?: string | null;
  onConfirm: () => void;
  onCancel: () => void;
};

export function EventDeleteDraftConfirmModal({
  open,
  eventTitle,
  isSubmitting,
  errorMessage,
  onConfirm,
  onCancel
}: EventDeleteDraftConfirmModalProps) {
  const t = useTranslations("events");

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isSubmitting) {
        onCancel();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, isSubmitting, onCancel]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="event-delete-modal-title"
      data-testid="event-delete-confirm-box"
      onClick={() => {
        if (!isSubmitting) onCancel();
      }}
    >
      <div
        className="w-full max-w-md overflow-hidden rounded-2xl border border-[#1E3354] bg-[#0F1E36] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="h-1 w-full bg-gradient-to-r from-rose-500 to-rose-700" />
        <div className="space-y-4 p-6">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-rose-400/35 bg-rose-500/15 text-rose-300">
                <Trash2 className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h2
                  id="event-delete-modal-title"
                  className="font-heading text-lg font-bold text-white"
                >
                  {t("deleteDraftConfirmTitle")}
                </h2>
                <p className="mt-0.5 text-xs font-medium text-slate-400">
                  {eventTitle}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onCancel}
              disabled={isSubmitting}
              aria-label={t("cancelAction")}
              className="rounded-lg p-1 text-slate-400 transition-colors hover:bg-white/10 hover:text-white disabled:opacity-50"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <p className="rounded-xl border border-rose-400/30 bg-rose-500/10 p-3.5 text-sm leading-relaxed text-rose-100">
            {t("deleteDraftConfirmDescription")}
          </p>

          {errorMessage ? (
            <p className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {errorMessage}
            </p>
          ) : null}

          <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              disabled={isSubmitting}
              onClick={onCancel}
              className="border-[#243B61] bg-[#152847] text-slate-100 hover:bg-[#1C355C] hover:text-white"
            >
              {t("cancelAction")}
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={isSubmitting}
              onClick={onConfirm}
              data-testid="event-delete-confirm-btn"
              className="gap-1.5"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              <span>
                {isSubmitting ? t("deletingDraft") : t("deleteDraftConfirmAction")}
              </span>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
