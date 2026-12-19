"use client";

import { useState, type Dispatch, type SetStateAction } from "react";
import { useTranslations } from "next-intl";
import { HexColorInput, HexColorPicker } from "react-colorful";
import { useFormContext } from "react-hook-form";
import {
  FormControl,
  FormField,
  FormItem,
  FormMessage
} from "../ui/form";
import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover";
import { cn } from "@/lib/utils";

type StandaloneColorPickerProps = {
  value: string;
  onChange: (color: string) => void;
  presets?: readonly string[];
  ariaLabel?: string;
  className?: string;
};

/**
 * Standalone localized hex color picker with optional preset swatches.
 * Safe to use outside react-hook-form.
 */
export function StandaloneColorPicker({
  value,
  onChange,
  presets,
  ariaLabel,
  className
}: StandaloneColorPickerProps) {
  const t = useTranslations("ui.colorPicker");
  const [open, setOpen] = useState(false);

  const normalizedHex = value.startsWith("#") ? value : `#${value}`;

  return (
    <div
      className={cn(
        "space-y-3 rounded-xl border border-input bg-background/60 p-3.5",
        className
      )}
    >
      <div className="flex flex-wrap items-center gap-3">
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <button
              type="button"
              aria-label={ariaLabel ?? t("changeColor")}
              className="group relative flex h-10 w-24 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-white/15 shadow-inner transition-transform hover:scale-[1.02] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              style={{ backgroundColor: normalizedHex }}
            >
              <span className="rounded bg-black/45 px-2 py-0.5 text-[11px] font-medium text-white backdrop-blur-[2px] transition-opacity group-hover:bg-black/65">
                {open ? t("close") : t("changeColor")}
              </span>
            </button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-3" align="start">
            <HexColorPicker color={normalizedHex} onChange={onChange} />
          </PopoverContent>
        </Popover>

        <div className="flex min-w-0 flex-1 items-center gap-2">
          <span className="shrink-0 text-xs text-muted-foreground">
            {t("hexLabel")}
          </span>
          <HexColorInput
            prefixed
            color={normalizedHex}
            onChange={onChange}
            placeholder={t("hexPlaceholder")}
            aria-label={ariaLabel ?? t("hexPlaceholder")}
            className="flex h-9 w-full max-w-[8.5rem] items-center rounded-md border border-input bg-background px-3 py-1 font-mono text-sm uppercase text-foreground transition-colors placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>
      </div>

      {presets && presets.length > 0 ? (
        <div className="space-y-1.5 border-t border-border/60 pt-2.5">
          <p className="text-[11px] font-medium text-muted-foreground">
            {t("presetsLabel")}
          </p>
          <div className="flex flex-wrap gap-2">
            {presets.map((preset) => {
              const isSelected =
                normalizedHex.toLowerCase() === preset.toLowerCase();
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => onChange(preset)}
                  title={preset.toUpperCase()}
                  aria-label={preset.toUpperCase()}
                  aria-pressed={isSelected}
                  className={cn(
                    "h-7 w-7 rounded-full border-2 shadow-sm transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    isSelected
                      ? "scale-110 border-white ring-2 ring-primary/60"
                      : "border-white/15"
                  )}
                  style={{ backgroundColor: preset }}
                />
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}

interface BaseColorPickerProps {
  name: string;
  defaultValue?: string;
  valueControlBy: "state" | "form";
}

interface StateControlledColorPickerProps extends BaseColorPickerProps {
  valueControlBy: "state";
  setRepresentationColor: Dispatch<SetStateAction<string>>;
}

interface FormControlledColorPickerProps extends BaseColorPickerProps {
  valueControlBy: "form";
  setRepresentationColor?: never;
}

type ColorPickerProps =
  | StateControlledColorPickerProps
  | FormControlledColorPickerProps;

export default function ColorPicker({
  name = "defaultName",
  defaultValue = "#ffffff",
  valueControlBy,
  setRepresentationColor
}: ColorPickerProps) {
  const t = useTranslations("ui.colorPicker");
  const [showColorPicker, setShowColorPicker] = useState<boolean>(false);
  const [color, setColor] = useState<string>(defaultValue);

  const { control, setValue } = useFormContext();

  const applyColor = (next: string) => {
    setColor(next);
    if (valueControlBy === "form") {
      setValue(name, next);
    } else {
      setRepresentationColor(next);
    }
  };

  return (
    <div className="relative flex flex-1 flex-col gap-2 border-input text-sm md:flex-row md:items-center">
      <span className="text-muted-foreground">{t("hexLabel")}</span>
      <Popover open={showColorPicker} onOpenChange={setShowColorPicker}>
        <PopoverTrigger asChild>
          <button
            type="button"
            className="flex h-9 flex-1 items-center justify-center rounded border border-white/15 transition-opacity hover:opacity-90"
            style={{ backgroundColor: color }}
          >
            <span className="rounded bg-black/45 px-2 py-0.5 text-xs font-medium text-white">
              {showColorPicker ? t("close") : t("changeColor")}
            </span>
          </button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-3" align="start">
          <HexColorPicker color={color} onChange={applyColor} />
        </PopoverContent>
      </Popover>

      {valueControlBy === "form" ? (
        <FormField
          control={control}
          name={name}
          render={({ field }) => (
            <FormItem>
              <FormControl>
                <HexColorInput
                  prefixed
                  color={color}
                  onChange={(value) => {
                    setColor(value);
                    field.onChange(value);
                  }}
                  placeholder={t("hexPlaceholder")}
                  className="flex h-9 w-full items-center rounded-md border border-input bg-transparent px-3 py-1 font-mono text-sm uppercase shadow-sm transition-colors placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      ) : (
        <HexColorInput
          prefixed
          color={color}
          onChange={applyColor}
          placeholder={t("hexPlaceholder")}
          className="flex h-9 w-full items-center rounded-md border border-input bg-transparent px-3 py-1 font-mono text-sm uppercase shadow-sm transition-colors placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
        />
      )}
    </div>
  );
}
