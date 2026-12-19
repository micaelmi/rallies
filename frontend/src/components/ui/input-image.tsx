"use client";

import {
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type Dispatch,
  type SetStateAction
} from "react";
import { X } from "@phosphor-icons/react/dist/ssr";
import { FolderCheck, Upload } from "lucide-react";
import { useTranslations } from "next-intl";
import { useFormContext } from "react-hook-form";
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";

interface BaseInputImageProps {
  name: string;
  valueControlBy: "state" | "form";
}

interface StateControlledInputImageProps extends BaseInputImageProps {
  valueControlBy: "state";
  setRepresentationFile: Dispatch<SetStateAction<File>>;
}

interface FormControlledInputImageProps extends BaseInputImageProps {
  valueControlBy: "form";
  setRepresentationFile?: never;
}

type InputImageProps =
  | StateControlledInputImageProps
  | FormControlledInputImageProps;

export default function InputImage({
  name,
  valueControlBy,
  setRepresentationFile
}: InputImageProps) {
  const t = useTranslations("ui.imageInput");
  const inputId = useId();
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const {
    control,
    setValue,
    formState: { errors }
  } = useFormContext();

  const handleImageChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setFileName(file.name);
      const reader = new FileReader();
      reader.onloadend = () => {
        setSelectedImage(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const removeImage = () => {
    setSelectedImage(null);
    setFileName(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
    if (valueControlBy === "form") {
      setValue(name, new File([], ""));
    } else {
      setRepresentationFile(new File([], ""));
    }
  };

  return (
    <div>
      <div className="flex items-center gap-3">
        {valueControlBy === "form" ? (
          <FormField
            control={control}
            name={name}
            render={({ field }) => (
              <FormItem className="flex h-9 min-w-0 flex-1 rounded border border-input">
                <FormLabel className="flex min-w-0 flex-1 cursor-pointer items-center justify-center gap-3 overflow-hidden px-3 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground">
                  {selectedImage ? (
                    <>
                      <FolderCheck className="size-4 shrink-0 text-emerald-400" />
                      <p className="min-w-0 truncate">
                        {t("selectedImage")}{" "}
                        {fileName ? <span>({fileName})</span> : null}
                      </p>
                    </>
                  ) : (
                    <>
                      <Upload className="size-4 shrink-0" />
                      <p className="min-w-0 truncate">{t("emptyClickToAdd")}</p>
                    </>
                  )}
                </FormLabel>
                <FormControl>
                  <Input
                    ref={fileInputRef}
                    className="hidden"
                    type="file"
                    accept="image/*"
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
              </FormItem>
            )}
          />
        ) : (
          <label
            htmlFor={inputId}
            className="flex h-9 min-w-0 flex-1 rounded border border-input"
          >
            <div className="flex min-w-0 flex-1 cursor-pointer items-center justify-center gap-3 overflow-hidden px-3 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground">
              {selectedImage ? (
                <>
                  <FolderCheck className="size-4 shrink-0 text-emerald-400" />
                  <p className="min-w-0 truncate">
                    {t("selectedImage")}{" "}
                    {fileName ? <span>({fileName})</span> : null}
                  </p>
                </>
              ) : (
                <>
                  <Upload className="size-4 shrink-0" />
                  <p className="min-w-0 truncate">{t("emptyClickToAdd")}</p>
                </>
              )}
            </div>
            <Input
              id={inputId}
              ref={fileInputRef}
              className="hidden"
              type="file"
              accept="image/*"
              onChange={(e) => {
                handleImageChange(e);
                if (e.target.files && e.target.files[0]) {
                  setRepresentationFile(e.target.files[0]);
                } else {
                  setRepresentationFile(new File([], ""));
                }
              }}
            />
          </label>
        )}

        {selectedImage ? (
          <button
            type="button"
            onClick={removeImage}
            aria-label={t("removeImage")}
            className="flex h-9 items-center rounded border border-input px-3 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            <X size={14} />
          </button>
        ) : null}
      </div>
      {errors[name] ? (
        <span className="text-sm text-destructive">
          {String(errors[name]?.message)}
        </span>
      ) : null}
    </div>
  );
}
