"use client";

import React, { useRef, useState } from "react";
import { ImageIcon, Loader2, Trash2, Upload } from "lucide-react";
import { useTranslations } from "next-intl";
import { useOptionalAuthToken } from "@/components/shared/client-auth-token";
import { Button } from "@/components/ui/button";
import { getApiBaseUrl } from "@/lib/api/config";
import { compressImageForUpload } from "@/lib/image-compression";
import { cn } from "@/lib/utils";

type EventBannerUploadProps = {
  value: string;
  onChange: (url: string) => void;
  disabled?: boolean;
};

export const EventBannerUpload: React.FC<EventBannerUploadProps> = ({
  value,
  onChange,
  disabled = false
}) => {
  const t = useTranslations("events");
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
      const optimizedFile = await compressImageForUpload(file, {
        maxWidthOrHeight: 1920
      });

      const formData = new FormData();
      formData.append("file", optimizedFile);

      const token = await getToken();
      const response = await fetch(
        `${getApiBaseUrl()}/uploads/images?purpose=event_banner`,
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
    <div className="space-y-2.5">
      {value ? (
        <div className="relative h-40 w-full overflow-hidden rounded-xl border border-border bg-muted/30">
          <img
            src={value}
            alt="Event banner preview"
            className="h-full w-full object-cover"
          />
        </div>
      ) : (
        <div className="flex h-28 w-full items-center justify-center rounded-xl border border-dashed border-border bg-muted/20 text-muted-foreground">
          <ImageIcon className="h-8 w-8 opacity-60" />
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          disabled={disabled || isUploading}
          onChange={(e) => void handleFileChange(e)}
          className="hidden"
          data-testid="event-banner-input"
        />

        <button
          type="button"
          disabled={disabled || isUploading}
          onClick={() => inputRef.current?.click()}
          className={cn(
            "flex flex-1 min-w-[200px] items-center justify-between gap-2 rounded-lg border border-input bg-background px-3.5 py-2.5 text-left text-sm transition-colors hover:border-primary/60",
            (disabled || isUploading) && "cursor-not-allowed opacity-60"
          )}
        >
          <span className="truncate text-muted-foreground">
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

      {uploadError ? (
        <p className="text-destructive text-xs">{uploadError}</p>
      ) : null}
    </div>
  );
};
