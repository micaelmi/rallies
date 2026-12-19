"use client";

import React, { useRef, useState } from "react";
import { ImageIcon, Loader2, Trash2, Upload } from "lucide-react";
import { useTranslations } from "next-intl";
import { useOptionalAuthToken } from "@/components/shared/client-auth-token";
import { Button } from "@/components/ui/button";
import { getApiBaseUrl } from "@/lib/api/config";
import { compressImageForUpload } from "@/lib/image-compression";
import { cn } from "@/lib/utils";

type ClubImageUploadProps = {
  endpoint: "clubLogo" | "clubCover" | "clubAnnouncement";
  value: string;
  onChange: (url: string) => void;
  disabled?: boolean;
  previewVariant?: "square" | "banner";
};

const ENDPOINT_CONFIG: Record<
  ClubImageUploadProps["endpoint"],
  { purpose: "club_logo" | "club_cover" | "club_announcement"; maxWidthOrHeight: number }
> = {
  clubLogo: { purpose: "club_logo", maxWidthOrHeight: 1024 },
  clubCover: { purpose: "club_cover", maxWidthOrHeight: 1920 },
  clubAnnouncement: { purpose: "club_announcement", maxWidthOrHeight: 1600 }
};

export const ClubImageUpload: React.FC<ClubImageUploadProps> = ({
  endpoint,
  value,
  onChange,
  disabled = false,
  previewVariant = "square"
}) => {
  const t = useTranslations("clubs");
  const getToken = useOptionalAuthToken();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFileName, setSelectedFileName] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setSelectedFileName(file.name);
    setUploadError(null);
    setIsUploading(true);

    try {
      const config = ENDPOINT_CONFIG[endpoint];
      const optimizedFile = await compressImageForUpload(file, {
        maxWidthOrHeight: config.maxWidthOrHeight
      });

      const formData = new FormData();
      formData.append("file", optimizedFile);

      const token = await getToken();
      const response = await fetch(
        `${getApiBaseUrl()}/uploads/images?purpose=${encodeURIComponent(config.purpose)}`,
        {
          method: "POST",
          headers: {
            ...(token ? { Authorization: `Bearer ${token}` } : {})
          },
          body: formData
        }
      );

      if (!response.ok) {
        setUploadError(t("uploadError"));
        return;
      }

      const payload = (await response.json()) as { url?: string };
      if (!payload.url) {
        setUploadError(t("uploadError"));
        return;
      }

      onChange(payload.url);
    } catch {
      setUploadError(t("uploadError"));
    } finally {
      setIsUploading(false);
      e.target.value = "";
    }
  };

  return (
    <div className="space-y-2">
      <div
        className={cn(
          "flex gap-3",
          previewVariant === "banner" ? "flex-col" : "items-center"
        )}
      >
        {previewVariant === "square" ? (
          <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border bg-muted/30">
            {value ? (
              <img
                src={value}
                alt="Logo preview"
                className="h-full w-full object-cover"
              />
            ) : (
              <ImageIcon className="h-7 w-7 text-muted-foreground" />
            )}
          </div>
        ) : value ? (
          <div className="relative h-28 w-full overflow-hidden rounded-xl border border-border bg-muted/30">
            <img
              src={value}
              alt="Cover preview"
              className="h-full w-full object-cover"
            />
          </div>
        ) : null}

        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            disabled={disabled || isUploading}
            onChange={(e) => void handleFileChange(e)}
            className="hidden"
          />

          <button
            type="button"
            disabled={disabled || isUploading}
            onClick={() => inputRef.current?.click()}
            className={cn(
              "flex min-w-0 max-w-full flex-1 items-center justify-between gap-2 overflow-hidden rounded-lg border border-input bg-background px-3 py-2.5 text-left text-sm transition-colors hover:border-primary/60",
              (disabled || isUploading) && "opacity-60 cursor-not-allowed"
            )}
          >
            <span className="min-w-0 flex-1 truncate text-muted-foreground">
              {isUploading
                ? t("uploadingFile")
                : selectedFileName ?? (value ? value : t("noFileSelected"))}
            </span>
            {isUploading ? (
              <Loader2 className="h-4 w-4 shrink-0 animate-spin text-primary" />
            ) : (
              <Upload className="h-4 w-4 shrink-0 text-primary" />
            )}
          </button>

          {value && !disabled ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                onChange("");
                setSelectedFileName(null);
                setUploadError(null);
              }}
              className="gap-1 text-muted-foreground hover:text-destructive"
            >
              <Trash2 className="h-4 w-4" />
              <span>{t("removeUploadedImage")}</span>
            </Button>
          ) : null}
        </div>
      </div>

      {uploadError ? (
        <p className="text-destructive text-xs">{uploadError}</p>
      ) : null}
    </div>
  );
};
