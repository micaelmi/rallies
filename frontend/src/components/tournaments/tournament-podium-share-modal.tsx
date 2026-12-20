"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Share2,
  X
} from "lucide-react";
import { useTranslations } from "next-intl";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import {
  renderPodiumCardAsset,
  type PodiumShareData,
  type PodiumShareFormat
} from "./podium-share-card";

type TournamentPodiumShareModalProps = {
  open: boolean;
  onClose: () => void;
  data: PodiumShareData;
};

function toFileSlug(value: string): string {
  return (
    value
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "tournament"
  );
}

export function TournamentPodiumShareModal({
  open,
  onClose,
  data
}: TournamentPodiumShareModalProps) {
  const t = useTranslations("leagues.bracket");
  const [format, setFormat] = useState<PodiumShareFormat>("post");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [pngBlob, setPngBlob] = useState<Blob | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    if (!open) return;
    let active = true;
    void renderPodiumCardAsset(data, format).then(({ blob, dataUrl }) => {
      if (!active) return;
      setPngBlob(blob);
      setPreviewUrl(dataUrl);
    });
    return () => {
      active = false;
    };
  }, [data, format, open]);

  const canNativeShareFiles = useMemo(() => {
    if (typeof navigator === "undefined") return false;
    return typeof navigator.share === "function";
  }, []);

  const shareSummaryText = useMemo(() => {
    const podiumText = data.entries
      .map((e) => `#${e.placement} ${e.name}`)
      .join(" | ");
    return t("shareMessageTemplate", {
      tournament: data.tournamentName,
      category: data.categoryName,
      podium: podiumText
    });
  }, [data.categoryName, data.entries, data.tournamentName, t]);

  if (!open) return null;

  const filename = `rallies-podium-${toFileSlug(data.tournamentName)}-${format}.png`;

  const handleNativeShare = async () => {
    if (typeof navigator === "undefined" || typeof navigator.share !== "function") {
      return;
    }
    try {
      if (pngBlob && typeof File !== "undefined") {
        const file = new File([pngBlob], filename, { type: "image/png" });
        const navWithCanShare = navigator as Navigator & {
          canShare?: (d: ShareData) => boolean;
        };
        if (
          typeof navWithCanShare.canShare === "function" &&
          navWithCanShare.canShare({ files: [file] })
        ) {
          await navigator.share({
            files: [file],
            title: data.tournamentName,
            text: shareSummaryText,
            url: data.shareUrl
          });
          return;
        }
      }
      await navigator.share({
        title: data.tournamentName,
        text: shareSummaryText,
        url: data.shareUrl
      });
    } catch {
      // User dismissed native share sheet or browser blocked call
    }
  };

  const handleDownloadPng = () => {
    if (!previewUrl) return;
    const anchor = document.createElement("a");
    anchor.href = previewUrl;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(data.shareUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      setCopiedLink(false);
    }
  };

  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(
    `${shareSummaryText}\n${data.shareUrl}`
  )}`;
  const xUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(
    shareSummaryText
  )}&url=${encodeURIComponent(data.shareUrl)}`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      data-testid="podium-share-modal"
    >
      <Card
        data-lenis-prevent
        className="relative flex max-h-[92vh] w-full max-w-xl flex-col gap-4 overflow-y-auto border-border/80 bg-card p-5 sm:p-6"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <h3 className="flex items-center gap-2 font-semibold text-foreground text-base">
              <Share2 className="h-4 w-4 text-brand-lime [.light_&]:text-brand-lime-ink" />
              <span>{t("shareModalTitle")}</span>
            </h3>
            <p className="text-muted-foreground text-xs">
              {t("shareModalSubtitle")}
            </p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onClose}
            aria-label={t("closeModal")}
            data-testid="close-podium-share-modal-btn"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        {/* Format Switcher */}
        <div className="flex items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant={format === "post" ? "default" : "outline"}
            onClick={() => setFormat("post")}
            data-testid="share-format-post"
          >
            {t("shareFormatPost")}
          </Button>
          <Button
            type="button"
            size="sm"
            variant={format === "story" ? "default" : "outline"}
            onClick={() => setFormat("story")}
            data-testid="share-format-story"
          >
            {t("shareFormatStory")}
          </Button>
        </div>

        {/* Live Rendered Image Preview */}
        <div className="flex items-center justify-center rounded-xl border border-border bg-muted p-3">
          {previewUrl ? (
            <img
              src={previewUrl}
              alt={data.tournamentName}
              className={cn(
                "rounded-lg border border-border/60 object-contain shadow-lg",
                format === "story" ? "max-h-[380px]" : "max-h-[340px]"
              )}
              data-testid="podium-share-preview-img"
            />
          ) : (
            <div className="flex h-60 items-center justify-center text-muted-foreground text-xs">
              ...
            </div>
          )}
        </div>

        {/* Share & Download Actions */}
        <div className="flex flex-wrap items-center gap-2">
          {canNativeShareFiles ? (
            <Button
              type="button"
              size="sm"
              onClick={() => void handleNativeShare()}
              className="gap-1.5"
              data-testid="share-native-btn"
            >
              <Share2 className="h-3.5 w-3.5" />
              <span>{t("shareNativeCta")}</span>
            </Button>
          ) : null}

          <Button
            type="button"
            size="sm"
            variant={canNativeShareFiles ? "outline" : "default"}
            disabled={!previewUrl}
            onClick={handleDownloadPng}
            className="gap-1.5"
            data-testid="share-download-btn"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{t("shareDownloadCta")}</span>
          </Button>

          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => void handleCopyLink()}
            className="gap-1.5"
            data-testid="share-copy-link-btn"
          >
            {copiedLink ? (
              <Check className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            <span>{copiedLink ? t("shareLinkCopied") : t("shareCopyLinkCta")}</span>
          </Button>

          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(
              buttonVariants({ variant: "outline", size: "sm" }),
              "gap-1.5"
            )}
            data-testid="share-whatsapp-link"
          >
            <span>{t("shareWhatsAppCta")}</span>
            <ExternalLink className="h-3 w-3" />
          </a>

          <a
            href={xUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(
              buttonVariants({ variant: "outline", size: "sm" }),
              "gap-1.5"
            )}
            data-testid="share-x-link"
          >
            <span>{t("shareXCta")}</span>
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      </Card>
    </div>
  );
}
