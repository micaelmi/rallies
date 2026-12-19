"use client";

import React, { useState } from "react";
import { useTranslations } from "next-intl";
import { useOptionalAuthToken } from "@/components/shared/client-auth-token";
import { ImagePreviewDropzone } from "@/components/ui/input-image-with-preview";
import { getApiBaseUrl } from "@/lib/api/config";
import { compressImageForUpload } from "@/lib/image-compression";

type TournamentImageUploadProps = {
  value: string | null;
  onChange: (url: string | null) => void;
  label?: string;
  hint?: string;
  testId?: string;
  disabled?: boolean;
};

export const TournamentImageUpload: React.FC<TournamentImageUploadProps> = ({
  value,
  onChange,
  label,
  hint,
  testId = "tournament-image-input",
  disabled = false
}) => {
  const t = useTranslations("tournaments");
  const getToken = useOptionalAuthToken();
  const [selectedFileName, setSelectedFileName] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const handleFileSelect = async (file: File) => {
    setSelectedFileName(file.name);
    setUploadError(null);
    setIsUploading(true);

    try {
      const optimizedFile = await compressImageForUpload(file, {
        maxWidthOrHeight: 1024
      });

      const formData = new FormData();
      formData.append("file", optimizedFile);

      const token = await getToken();
      const response = await fetch(
        `${getApiBaseUrl()}/uploads/images?purpose=tournament_image`,
        {
          method: "POST",
          headers: {
            ...(token ? { Authorization: `Bearer ${token}` } : {})
          },
          body: formData
        }
      );

      if (!response.ok) {
        setUploadError(t("imageUploadError"));
        return;
      }

      const payload = (await response.json()) as { url?: string };
      if (!payload.url) {
        setUploadError(t("imageUploadError"));
        return;
      }

      onChange(payload.url);
    } catch {
      setUploadError(t("imageUploadError"));
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="space-y-1.5">
      {label ? (
        <span className="text-xs font-medium text-muted-foreground">
          {label}
        </span>
      ) : null}
      <ImagePreviewDropzone
        variant="square"
        previewUrl={value || null}
        fileName={selectedFileName}
        onFileSelect={(file) => void handleFileSelect(file)}
        onRemove={() => {
          onChange(null);
          setSelectedFileName(null);
          setUploadError(null);
        }}
        disabled={disabled}
        isUploading={isUploading}
        alt="Tournament image preview"
        testId={testId}
      />
      {hint ? (
        <p className="text-[11px] text-muted-foreground">{hint}</p>
      ) : null}
      {uploadError ? (
        <p className="text-xs text-destructive">{uploadError}</p>
      ) : null}
    </div>
  );
};
