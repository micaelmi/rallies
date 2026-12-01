"use client";

import React, { useRef, useState } from "react";
import { ImageIcon, Loader2, Trash2, Upload } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { useUploadThing } from "@/lib/uploadthing";
import { cn } from "@/lib/utils";

type ClubImageUploadProps = {
  endpoint: "clubLogo" | "clubCover";
  value: string;
  onChange: (url: string) => void;
  disabled?: boolean;
  previewVariant?: "square" | "banner";
};

export const ClubImageUpload: React.FC<ClubImageUploadProps> = ({
  endpoint,
  value,
  onChange,
  disabled = false,
  previewVariant = "square"
}) => {
  const t = useTranslations("clubs");
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFileName, setSelectedFileName] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const { startUpload, isUploading } = useUploadThing(endpoint, {
    onClientUploadComplete: (res) => {
      const first = res[0];
      const url = first?.ufsUrl ?? first?.serverData?.url;
      if (url) {
        onChange(url);
        setUploadError(null);
      }
    },
    onUploadError: () => {
      setUploadError(t("uploadError"));
    }
  });

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setSelectedFileName(file.name);
    setUploadError(null);
    await startUpload([file]);
    e.target.value = "";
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

        <div className="flex flex-1 flex-wrap items-center gap-2">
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
              "flex flex-1 min-w-[200px] items-center justify-between gap-2 rounded-lg border border-input bg-background px-3.5 py-2.5 text-left text-sm transition-colors hover:border-primary/60",
              (disabled || isUploading) && "opacity-60 cursor-not-allowed"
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
      </div>

      {uploadError ? (
        <p className="text-destructive text-xs">{uploadError}</p>
      ) : null}
    </div>
  );
};
