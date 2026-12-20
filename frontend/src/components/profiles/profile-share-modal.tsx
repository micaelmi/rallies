"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Share2,
  Sparkles,
  X
} from "lucide-react";
import { useTranslations } from "next-intl";
import { TactileButton } from "@/components/shared/tactile-button";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import {
  renderPlayerCardAsset,
  type PlayerCardCanvasData,
  type PlayerCardShareFormat
} from "./player-card-canvas";

type ProfileShareButtonProps = {
  cardData: PlayerCardCanvasData;
  isOwnProfile: boolean;
  shareUrl: string;
};

export function ProfileShareButton({
  cardData,
  isOwnProfile,
  shareUrl
}: ProfileShareButtonProps) {
  const t = useTranslations("profiles.public");
  const [open, setOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [format, setFormat] = useState<PlayerCardShareFormat>("card");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [pngBlob, setPngBlob] = useState<Blob | null>(null);
  const [previewError, setPreviewError] = useState(false);

  const canNativeShare = useMemo(
    () => typeof navigator !== "undefined" && typeof navigator.share === "function",
    []
  );

  const [resolvedShareUrl, setResolvedShareUrl] = useState(shareUrl);

  useEffect(() => {
    try {
      const canonicalPath = new URL(shareUrl).pathname;
      if (typeof window !== "undefined") {
        setResolvedShareUrl(`${window.location.origin}${canonicalPath}`);
        return;
      }
    } catch {
      // Fallback to shareUrl prop as-is
    }
    setResolvedShareUrl(shareUrl);
  }, [shareUrl]);

  useEffect(() => {
    if (!open || !isOwnProfile) {
      return;
    }
    let active = true;
    setPngBlob(null);
    setPreviewUrl(null);
    setPreviewError(false);
    const element = document.querySelector<HTMLElement>('[data-testid="player-card-export"]');
    if (!element) {
      setPreviewError(true);
      return;
    }
    void renderPlayerCardAsset(element, format)
      .then(({ blob, dataUrl }) => {
        if (!active) return;
        setPngBlob(blob);
        setPreviewUrl(dataUrl);
      })
      .catch(() => {
        if (active) setPreviewError(true);
      });
    return () => {
      active = false;
    };
  }, [format, isOwnProfile, open]);

  const shareText = t("shareMessageTemplate", {
    name: cardData.displayName,
    username: cardData.username
  });

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(resolvedShareUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      setCopiedLink(false);
    }
  };

  const handleNativeShare = async (includeImageFile: boolean) => {
    if (typeof navigator === "undefined" || typeof navigator.share !== "function") {
      return;
    }
    try {
      if (includeImageFile && pngBlob && typeof File !== "undefined") {
        const filename = `rallies-${cardData.username}-${format}.png`;
        const file = new File([pngBlob], filename, { type: "image/png" });
        const nav = navigator as Navigator & {
          canShare?: (d: ShareData) => boolean;
        };
        if (typeof nav.canShare === "function" && nav.canShare({ files: [file] })) {
          await navigator.share({
            files: [file],
            title: cardData.displayName,
            text: shareText,
            url: resolvedShareUrl
          });
          return;
        }
      }
      await navigator.share({
        title: cardData.displayName,
        text: shareText,
        url: resolvedShareUrl
      });
    } catch {
      // User dismissed share sheet
    }
  };

  const handleDownloadCard = () => {
    if (!previewUrl) return;
    const anchor = document.createElement("a");
    anchor.href = previewUrl;
    anchor.download = `rallies-${cardData.username}-${format}.png`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  };

  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(
    `${shareText}\n${resolvedShareUrl}`
  )}`;
  const xUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(
    shareText
  )}&url=${encodeURIComponent(resolvedShareUrl)}`;
  const linkedInUrl = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(
    resolvedShareUrl
  )}`;

  return (
    <>
      <TactileButton
        type="button"
        tone="slate"
        size="sm"
        onClick={() => setOpen(true)}
        data-testid="share-profile-btn"
        className="gap-2 border-slate-300/60 border-b-slate-400/80 hover:border-slate-200/85 dark:border-slate-300/60 dark:border-b-slate-400/80 dark:hover:border-slate-200/85 [.light_&]:border-slate-300 [.light_&]:border-b-slate-400"
      >
        <Share2 className="h-4 w-4" />
        <span>{t("shareProfile")}</span>
      </TactileButton>

      {open ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          data-testid="profile-share-modal"
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpen(false);
          }}
        >
          <Card
            data-lenis-prevent
            className="relative flex max-h-[92vh] w-full max-w-xl flex-col gap-5 overflow-y-auto border-border bg-card p-5 shadow-2xl sm:p-6"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-heading flex items-center gap-2 text-lg font-bold text-foreground">
                  <Share2 className="h-4 w-4 text-brand-lime [.light_&]:text-brand-lime-ink" />
                  <span>{t("shareModalTitle")}</span>
                </h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  {t("shareModalSubtitle")}
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-8 w-8 shrink-0"
                onClick={() => setOpen(false)}
                aria-label="Close"
                data-testid="profile-share-close-btn"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>

            {/* Copy link bar */}
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-muted p-2.5">
              <span className="min-w-0 flex-1 truncate px-1.5 font-mono text-xs text-muted-foreground">
                {resolvedShareUrl}
              </span>
              <TactileButton
                type="button"
                tone={copiedLink ? "emerald" : "blue"}
                size="sm"
                onClick={() => void handleCopyLink()}
                data-testid="profile-share-copy-btn"
                className="gap-1.5"
              >
                {copiedLink ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    <span>{t("shareLinkCopied")}</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>{t("shareCopyLink")}</span>
                  </>
                )}
              </TactileButton>
            </div>

            {/* Social quick actions */}
            <div className="flex flex-wrap gap-2">
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(
                  buttonVariants({ variant: "outline", size: "sm" }),
                  "gap-1.5 border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/10"
                )}
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>{t("shareViaWhatsApp")}</span>
              </a>
              <a
                href={xUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(
                  buttonVariants({ variant: "outline", size: "sm" }),
                  "gap-1.5"
                )}
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>{t("shareViaX")}</span>
              </a>
              <a
                href={linkedInUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(
                  buttonVariants({ variant: "outline", size: "sm" }),
                  "gap-1.5"
                )}
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>{t("shareViaLinkedIn")}</span>
              </a>
              {canNativeShare ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void handleNativeShare(false)}
                  className="gap-1.5"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  <span>{t("shareNative")}</span>
                </Button>
              ) : null}
            </div>

            {/* Own Profile: Shareable Player Card Image */}
            {isOwnProfile ? (
              <div
                className="space-y-4 border-t border-border pt-4"
                data-testid="profile-share-card-section"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                      <Sparkles className="h-4 w-4 text-amber-400" />
                      <span>{t("shareCardSectionTitle")}</span>
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {t("shareCardSectionSubtitle")}
                    </p>
                  </div>
                  <div className="inline-flex rounded-lg border border-border bg-muted p-1">
                    <button
                      type="button"
                      onClick={() => setFormat("card")}
                      className={cn(
                        "rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                        format === "card"
                          ? "bg-primary text-primary-foreground"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {t("shareFormatCard")}
                    </button>
                    <button
                      type="button"
                      onClick={() => setFormat("story")}
                      className={cn(
                        "rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                        format === "story"
                          ? "bg-primary text-primary-foreground"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {t("shareFormatStory")}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-center rounded-xl border border-border bg-muted p-3">
                  {previewUrl ? (
                    <img
                      src={previewUrl}
                      alt={cardData.displayName}
                      className="max-h-[340px] rounded-lg border border-amber-400/40 object-contain shadow-lg"
                      data-testid="player-card-share-preview-img"
                    />
                  ) : (
                    <div className="flex h-56 items-center justify-center text-center text-sm text-muted-foreground" role={previewError ? "alert" : undefined}>
                      {previewError ? t("shareImageError") : "..."}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  <TactileButton
                    type="button"
                    tone="amber"
                    size="sm"
                    disabled={!previewUrl}
                    onClick={handleDownloadCard}
                    data-testid="profile-download-card-btn"
                    className="gap-1.5"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>{t("downloadPlayerCard")}</span>
                  </TactileButton>
                  {canNativeShare ? (
                    <TactileButton
                      type="button"
                      tone="blue"
                      size="sm"
                      disabled={!pngBlob}
                      onClick={() => void handleNativeShare(true)}
                      data-testid="profile-share-card-image-btn"
                      className="gap-1.5"
                    >
                      <Share2 className="h-3.5 w-3.5" />
                      <span>{t("shareCardImage")}</span>
                    </TactileButton>
                  ) : null}
                </div>
              </div>
            ) : null}
          </Card>
        </div>
      ) : null}
    </>
  );
}
