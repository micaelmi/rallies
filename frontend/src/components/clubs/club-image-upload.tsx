"use client";

import React, { useState } from "react";
import { useTranslations } from "next-intl";
import { useOptionalAuthToken } from "@/components/shared/client-auth-token";
import {
  ImagePreviewDropzone,
  type ImagePreviewVariant
} from "@/components/ui/input-image-with-preview";
import { getApiBaseUrl } from "@/lib/api/config";
import { compressImageForUpload } from "@/lib/image-compression";

type ClubImageUploadProps = {
  endpoint: "clubLogo" | "clubCover" | "clubAnnouncement";
  value: string;
  onChange: (url: string) => void;
  disabled?: boolean;
  previewVariant?: ImagePreviewVariant;
};

const ENDPOINT_CONFIG: Record<
  ClubImageUploadProps["endpoint"],
  {
    purpose: "club_logo" | "club_cover" | "club_announcement";
    maxWidthOrHeight: number;
    alt: string;
  }
> = {
  clubLogo: {
    purpose: "club_logo",
    maxWidthOrHeight: 1024,
    alt: "Logo preview"
  },
  clubCover: {
    purpose: "club_cover",
    maxWidthOrHeight: 1920,
    alt: "Cover preview"
  },
  clubAnnouncement: {
    purpose: "club_announcement",
    maxWidthOrHeight: 1600,
    alt: "Announcement image preview"
  }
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
  const [selectedFileName, setSelectedFileName] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const config = ENDPOINT_CONFIG[endpoint];

  const handleFileSelect = async (file: File) => {
    setSelectedFileName(file.name);
    setUploadError(null);
    setIsUploading(true);

    try {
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
    }
  };

  return (
    <div className="space-y-1.5">
      <ImagePreviewDropzone
        variant={previewVariant}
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
        alt={config.alt}
      />

      {uploadError ? (
        <p className="text-xs text-destructive">{uploadError}</p>
      ) : null}
    </div>
  );
};
