"use client";

import React, { useState } from "react";
import { useTranslations } from "next-intl";
import { useOptionalAuthToken } from "@/components/shared/client-auth-token";
import { ImagePreviewDropzone } from "@/components/ui/input-image-with-preview";
import { getApiBaseUrl } from "@/lib/api/config";
import { compressImageForUpload } from "@/lib/image-compression";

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
  const [selectedFileName, setSelectedFileName] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const handleFileSelect = async (file: File) => {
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
    }
  };

  return (
    <div className="space-y-1.5">
      <ImagePreviewDropzone
        variant="banner"
        previewUrl={value || null}
        fileName={selectedFileName}
        onFileSelect={(file) => void handleFileSelect(file)}
        onRemove={() => {
          onChange("");
          setSelectedFileName(null);
          setUploadError(null);
        }}
        disabled={disabled}
        isUploading={isUploading}
        alt="Event banner preview"
        testId="event-banner-input"
      />

      {uploadError ? (
        <p className="text-xs text-destructive">{uploadError}</p>
      ) : null}
    </div>
  );
};
