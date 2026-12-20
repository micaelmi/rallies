"use client";

import { useId, useRef, useState, type ChangeEvent } from "react";
import { X } from "@phosphor-icons/react/dist/ssr";
import { FolderCheck, ImageIcon, Loader2, Upload } from "lucide-react";
import { useTranslations } from "next-intl";
import { useFormContext } from "react-hook-form";
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export type ImagePreviewVariant = "square" | "banner";

type ImagePreviewDropzoneProps = {
  previewUrl: string | null;
  fileName: string | null;
  onFileSelect: (file: File) => void;
  onRemove: () => void;
  variant?: ImagePreviewVariant;
  disabled?: boolean;
  isUploading?: boolean;
  alt?: string;
  testId?: string;
  className?: string;
};

/**
 * Shared localized image input with proportional preview (1:1 for logos/avatars,
 * wide & short for banners/covers) and overlay remove button.
 */
export function ImagePreviewDropzone({
  previewUrl,
  fileName,
  onFileSelect,
  onRemove,
  variant = "square",
  disabled = false,
  isUploading = false,
  alt,
  testId,
  className
}: ImagePreviewDropzoneProps) {
  const t = useTranslations("ui.imageInput");
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);

  const isBanner = variant === "banner";
  const isInteractive = !disabled && !isUploading;

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onFileSelect(file);
    }
    e.target.value = "";
  };

  return (
    <div
      className={cn(
        "flex w-full min-w-0 gap-3",
        isBanner ? "flex-col" : "items-center",
        className
      )}
    >
      {/* Proportional Preview Box */}
      <div
        className={cn(
          "relative shrink-0 overflow-hidden rounded-xl border border-border bg-muted/40",
          isBanner
            ? "aspect-[16/5] min-h-[7rem] max-h-40 w-full"
            : "h-20 w-20 aspect-square"
        )}
      >
        {previewUrl ? (
          <>
            <img
              src={previewUrl}
              alt={alt ?? t("previewAlt")}
              className="h-full w-full object-cover"
            />
            {isInteractive ? (
              <button
                type="button"
                onClick={onRemove}
                aria-label={t("removeImage")}
                title={t("removeImage")}
                className="absolute right-1.5 top-1.5 z-10 flex h-6 w-6 items-center justify-center rounded-full bg-rose-600 text-white shadow-md transition-colors hover:bg-rose-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <X className="h-3.5 w-3.5" weight="bold" />
              </button>
            ) : null}
          </>
        ) : (
          <label
            htmlFor={isInteractive ? inputId : undefined}
            className={cn(
              "flex h-full w-full flex-col items-center justify-center gap-1 p-2 text-center text-muted-foreground transition-colors",
              isInteractive && "cursor-pointer hover:bg-accent/50 hover:text-foreground"
            )}
          >
            <ImageIcon className={cn(isBanner ? "h-7 w-7 opacity-60" : "h-6 w-6 opacity-60")} />
            <span className="text-[10px] leading-tight">{t("noImage")}</span>
          </label>
        )}
      </div>

      {/* Dropzone Trigger */}
      <div className="min-w-0 flex-1">
        <label
          htmlFor={isInteractive ? inputId : undefined}
          className={cn(
            "flex w-full min-w-0 items-center justify-center gap-2.5 overflow-hidden rounded-lg border border-dashed border-border bg-background/60 px-3.5 py-3.5 text-sm text-muted-foreground transition-colors",
            isInteractive
              ? "cursor-pointer hover:border-primary/60 hover:bg-accent/40 hover:text-foreground"
              : "cursor-not-allowed opacity-60"
          )}
        >
          {isUploading ? (
            <>
              <Loader2 className="h-4 w-4 shrink-0 animate-spin text-primary" />
              <span className="min-w-0 truncate">{t("uploading")}</span>
            </>
          ) : previewUrl ? (
            <>
              <FolderCheck className="h-4 w-4 shrink-0 text-emerald-400" />
              <span className="min-w-0 truncate text-foreground">
                {t("selectedImage")}
                {fileName ? (
                  <span className="ml-1 text-xs text-muted-foreground">
                    ({fileName})
                  </span>
                ) : null}
              </span>
            </>
          ) : (
            <>
              <Upload className="h-4 w-4 shrink-0 text-brand-lime [.light_&]:text-brand-lime-ink" />
              <span className="min-w-0 truncate">{t("selectImage")}</span>
            </>
          )}
        </label>

        <input
          ref={inputRef}
          id={inputId}
          type="file"
          accept="image/*"
          disabled={!isInteractive}
          onChange={handleChange}
          data-testid={testId}
          className="hidden"
        />
      </div>
    </div>
  );
}

interface InputImageProps {
  image_url?: string;
  name: string;
  aspectVariant?: ImagePreviewVariant;
  formItemClassname?: string;
  parentClassname?: string;
  labelClassname?: string;
  selectedImageParentClassname?: string;
}

export default function InputImageWithPreview({
  image_url,
  name,
  aspectVariant = "square",
  formItemClassname,
  parentClassname,
  labelClassname,
  selectedImageParentClassname
}: InputImageProps) {
  const t = useTranslations("ui.imageInput");
  const inputId = useId();
  const [selectedImage, setSelectedImage] = useState<string | null>(
    image_url ?? null
  );
  const [fileName, setFileName] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { control, setValue } = useFormContext();
  const isBanner = aspectVariant === "banner";

  const handleImageChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setFileName(file.name);
      const reader = new FileReader();
      reader.onloadend = () => {
        setSelectedImage(reader.result as string);
      };
      reader.readAsDataURL(file);
    } else {
      setSelectedImage(null);
      setFileName(null);
    }
  };

  const removeImage = () => {
    setSelectedImage(null);
    setFileName(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
    setValue(name, new File([], ""));
  };

  return (
    <div
      className={cn(
        "flex w-full min-w-0 gap-3",
        isBanner ? "flex-col" : "items-center",
        parentClassname
      )}
    >
      {selectedImage ? (
        <div
          className={cn(
            "relative shrink-0 overflow-hidden rounded-xl border border-border",
            isBanner
              ? "aspect-[16/5] min-h-[7rem] max-h-40 w-full"
              : "h-16 w-16 aspect-square",
            selectedImageParentClassname
          )}
        >
          <button
            type="button"
            onClick={removeImage}
            aria-label={t("removeImage")}
            className="absolute right-1 top-1 z-20 flex h-5 w-5 items-center justify-center rounded-full bg-rose-600 text-white transition-colors hover:bg-rose-500"
          >
            <X className="h-3 w-3" weight="bold" />
          </button>
          <label
            htmlFor={inputId}
            className={cn(
              "block h-full w-full hover:cursor-pointer",
              labelClassname
            )}
          >
            <img
              src={selectedImage}
              alt={t("previewAlt")}
              className="h-full w-full object-cover"
            />
          </label>
        </div>
      ) : (
        <label
          htmlFor={inputId}
          className={cn(
            "flex shrink-0 flex-col items-center justify-center gap-1 rounded-xl border border-border bg-muted/50 p-2 text-center text-muted-foreground transition-colors hover:cursor-pointer hover:bg-accent/50",
            isBanner
              ? "aspect-[16/5] min-h-[7rem] max-h-40 w-full"
              : "h-16 w-16 aspect-square",
            labelClassname
          )}
        >
          <ImageIcon className="h-5 w-5 opacity-60" />
          <p className="text-[10px] leading-tight">{t("noImage")}</p>
        </label>
      )}
      <FormField
        control={control}
        name={name}
        render={({ field }) => (
          <FormItem className={cn("min-w-0 flex-1", formItemClassname)}>
            <FormLabel
              className="flex w-full min-w-0 cursor-pointer items-center justify-center gap-2.5 overflow-hidden rounded-lg border border-dashed border-border px-3 py-4 text-sm font-normal text-muted-foreground transition-colors hover:border-primary/60 hover:bg-accent/40 hover:text-foreground"
              htmlFor={inputId}
            >
              {selectedImage ? (
                <>
                  <FolderCheck className="h-4 w-4 shrink-0 text-emerald-400" />
                  <p className="min-w-0 truncate text-foreground">
                    {t("selectedImage")}{" "}
                    {fileName ? (
                      <span className="text-xs text-muted-foreground">
                        ({fileName})
                      </span>
                    ) : null}
                  </p>
                </>
              ) : (
                <>
                  <Upload className="h-4 w-4 shrink-0 text-brand-lime [.light_&]:text-brand-lime-ink" />
                  <p className="min-w-0 truncate">{t("selectImage")}</p>
                </>
              )}
            </FormLabel>
            <FormControl>
              <Input
                ref={fileInputRef}
                className="hidden"
                type="file"
                accept="image/*"
                id={inputId}
                onChange={(e) => {
                  handleImageChange(e);
                  if (e.target.files && e.target.files[0]) {
                    field.onChange(e.target.files[0]);
                  } else {
                    field.onChange(new File([], ""));
                  }
                }}
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
    </div>
  );
}
