"use client";

import { useState } from "react";
import { CalendarBlank, Clock } from "@phosphor-icons/react/dist/ssr";
import { format } from "date-fns";
import { enUS, ptBR } from "date-fns/locale";
import { useLocale, useTranslations } from "next-intl";
import type { Control, FieldValues, Path } from "react-hook-form";
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage
} from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

function getDateFnsLocale(locale: string) {
  return locale.toLowerCase().startsWith("pt") ? ptBR : enUS;
}

function getDateFormatPattern(locale: string, showTime: boolean): string {
  if (locale.toLowerCase().startsWith("pt")) {
    return showTime ? "dd/MM/yyyy 'às' HH:mm" : "dd/MM/yyyy";
  }
  return showTime ? "PPP 'at' HH:mm" : "PPP";
}

function formatTimeValue(value: Date | undefined): string {
  if (!value || Number.isNaN(value.getTime())) {
    return "12:00";
  }
  const hours = String(value.getHours()).padStart(2, "0");
  const minutes = String(value.getMinutes()).padStart(2, "0");
  return `${hours}:${minutes}`;
}

function parseLocalDateValue(raw?: string | Date | null): Date | undefined {
  if (!raw) return undefined;
  if (typeof raw === "string") {
    const dateOnlyMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw.trim());
    if (dateOnlyMatch) {
      const year = Number(dateOnlyMatch[1]);
      const month = Number(dateOnlyMatch[2]);
      const day = Number(dateOnlyMatch[3]);
      if (year && month && day) {
        return new Date(year, month - 1, day);
      }
    }
  }
  const date = raw instanceof Date ? new Date(raw.getTime()) : new Date(raw);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

function toDateOnlyString(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function toDatetimeLocalString(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function startOfDay(date: Date): Date {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

function endOfDay(date: Date): Date {
  const copy = new Date(date);
  copy.setHours(23, 59, 59, 999);
  return copy;
}

function clampDate(date: Date, minDate?: Date, maxDate?: Date): Date {
  let result = date;
  if (minDate && result.getTime() < minDate.getTime()) {
    result = new Date(minDate.getTime());
  }
  if (maxDate && result.getTime() > maxDate.getTime()) {
    result = new Date(maxDate.getTime());
  }
  return result;
}

export type DateTimePickerInputProps = {
  value: string;
  onChange: (nextValue: string) => void;
  showTime?: boolean;
  min?: string;
  max?: string;
  defaultDate?: string;
  captionLayout?: "label" | "dropdown" | "dropdown-months" | "dropdown-years";
  startMonth?: Date;
  endMonth?: Date;
  buttonClassName?: string;
  disabled?: boolean;
  required?: boolean;
  placeholder?: string;
  id?: string;
  className?: string;
  testId?: string;
};

/**
 * Standalone localized date/time picker built on Calendar + Popover.
 * Accepts and emits `datetime-local` strings (`YYYY-MM-DDTHH:mm`).
 */
export function DateTimePickerInput({
  value,
  onChange,
  showTime = true,
  min,
  max,
  defaultDate,
  captionLayout,
  startMonth,
  endMonth,
  buttonClassName,
  disabled = false,
  required = false,
  placeholder,
  id,
  className,
  testId
}: DateTimePickerInputProps) {
  const locale = useLocale();
  const t = useTranslations("ui.datePicker");
  const dateLocale = getDateFnsLocale(locale);
  const pattern = getDateFormatPattern(locale, showTime);

  const [open, setOpen] = useState(false);

  const selectedDate = parseLocalDateValue(value);
  const fallbackDate = parseLocalDateValue(defaultDate);
  const minDate = parseLocalDateValue(min);
  const maxDate = parseLocalDateValue(max);

  const isDayDisabled = (day: Date): boolean => {
    if (minDate && endOfDay(day).getTime() < minDate.getTime()) return true;
    if (maxDate && startOfDay(day).getTime() > maxDate.getTime()) return true;
    return false;
  };

  const handleDateSelect = (day: Date | undefined) => {
    if (!day) {
      if (!required) {
        onChange("");
      }
      return;
    }

    const next = new Date(day);
    if (showTime) {
      if (selectedDate) {
        next.setHours(selectedDate.getHours(), selectedDate.getMinutes(), 0, 0);
      } else if (fallbackDate) {
        next.setHours(fallbackDate.getHours(), fallbackDate.getMinutes(), 0, 0);
      } else {
        next.setHours(12, 0, 0, 0);
      }
    } else {
      next.setHours(0, 0, 0, 0);
    }

    const clamped = clampDate(next, minDate, maxDate);
    onChange(showTime ? toDatetimeLocalString(clamped) : toDateOnlyString(clamped));
    if (!showTime) {
      setOpen(false);
    }
  };

  const handleTimeChange = (timeValue: string) => {
    if (!timeValue) return;
    const [hoursStr, minutesStr] = timeValue.split(":");
    const hours = Number(hoursStr);
    const minutes = Number(minutesStr);
    if (Number.isNaN(hours) || Number.isNaN(minutes)) return;

    const next = selectedDate
      ? new Date(selectedDate)
      : fallbackDate
        ? new Date(fallbackDate)
        : new Date();
    next.setHours(hours, minutes, 0, 0);
    onChange(toDatetimeLocalString(clampDate(next, minDate, maxDate)));
  };

  return (
    <div className={cn("relative w-full", className)}>
      {required ? (
        <input
          tabIndex={-1}
          aria-hidden="true"
          required
          value={value}
          onChange={() => {}}
          className="pointer-events-none absolute inset-x-0 bottom-0 h-0 opacity-0"
        />
      ) : null}

      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            id={id}
            type="button"
            variant="outline"
            disabled={disabled}
            data-testid={testId}
            className={cn(
              "h-10 w-full justify-start gap-2 overflow-hidden px-3 text-left font-normal",
              !selectedDate && "text-muted-foreground",
              buttonClassName
            )}
          >
            <CalendarBlank className="size-4 shrink-0 text-brand-lime [.light_&]:text-brand-lime-ink" />
            <span className="min-w-0 flex-1 truncate tabular-nums">
              {selectedDate
                ? format(selectedDate, pattern, { locale: dateLocale })
                : (placeholder ??
                  (showTime
                    ? t("placeholderDateTime")
                    : t("placeholderDate")))}
            </span>
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="start">
          <Calendar
            locale={dateLocale}
            mode="single"
            selected={selectedDate ?? fallbackDate}
            defaultMonth={selectedDate ?? fallbackDate ?? minDate}
            captionLayout={captionLayout}
            startMonth={startMonth}
            endMonth={endMonth}
            disabled={isDayDisabled}
            onSelect={handleDateSelect}
            initialFocus
          />
          {showTime ? (
            <div className="flex items-center justify-between gap-3 border-t border-border px-3 py-2.5">
              <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
                <Clock className="size-4" />
                <span>{t("timeLabel")}</span>
              </div>
              <input
                type="time"
                aria-label={t("timeLabel")}
                value={formatTimeValue(selectedDate ?? fallbackDate)}
                onChange={(e) => handleTimeChange(e.target.value)}
                className="h-8 rounded-md border border-input bg-background px-2.5 text-sm font-medium text-foreground tabular-nums [color-scheme:dark] focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
          ) : null}
        </PopoverContent>
      </Popover>
    </div>
  );
}

interface DatePickerProps<TFieldValues extends FieldValues = FieldValues> {
  control: Control<TFieldValues>;
  name: Path<TFieldValues>;
  label?: string;
  showTime?: boolean;
}

export default function DatePicker<
  TFieldValues extends FieldValues = FieldValues
>({ control, name, label, showTime = false }: DatePickerProps<TFieldValues>) {
  const locale = useLocale();
  const t = useTranslations("ui.datePicker");
  const dateLocale = getDateFnsLocale(locale);
  const pattern = getDateFormatPattern(locale, showTime);

  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => {
        const rawValue: unknown = field.value;
        const selectedDate: Date | undefined =
          rawValue instanceof Date ? rawValue : undefined;

        const handleDateSelect = (day: Date | undefined) => {
          if (!day) {
            field.onChange(undefined);
            return;
          }

          const next = new Date(day);
          if (showTime) {
            if (selectedDate) {
              next.setHours(
                selectedDate.getHours(),
                selectedDate.getMinutes(),
                0,
                0
              );
            } else {
              next.setHours(12, 0, 0, 0);
            }
          }
          field.onChange(next);
        };

        const handleTimeChange = (timeValue: string) => {
          if (!timeValue) {
            return;
          }
          const [hoursStr, minutesStr] = timeValue.split(":");
          const hours = Number(hoursStr);
          const minutes = Number(minutesStr);
          if (Number.isNaN(hours) || Number.isNaN(minutes)) {
            return;
          }

          const next = selectedDate ? new Date(selectedDate) : new Date();
          next.setHours(hours, minutes, 0, 0);
          field.onChange(next);
        };

        return (
          <FormItem className="flex flex-col">
            {label ? <FormLabel>{label}</FormLabel> : null}
            <Popover>
              <PopoverTrigger asChild>
                <FormControl>
                  <Button
                    type="button"
                    variant="outline"
                    className={cn(
                      "flex justify-start gap-2 font-normal",
                      !selectedDate && "text-muted-foreground"
                    )}
                  >
                    <CalendarBlank className="size-5 shrink-0" />
                    <span className="truncate">
                      {selectedDate
                        ? format(selectedDate, pattern, { locale: dateLocale })
                        : showTime
                          ? t("placeholderDateTime")
                          : t("placeholderDate")}
                    </span>
                  </Button>
                </FormControl>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                  locale={dateLocale}
                  mode="single"
                  selected={selectedDate}
                  onSelect={handleDateSelect}
                  initialFocus
                />
                {showTime ? (
                  <div className="flex items-center justify-between gap-3 border-t border-border px-3 py-2.5">
                    <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
                      <Clock className="size-4" />
                      <span>{t("timeLabel")}</span>
                    </div>
                    <input
                      type="time"
                      aria-label={t("timeLabel")}
                      value={formatTimeValue(selectedDate)}
                      onChange={(e) => handleTimeChange(e.target.value)}
                      className="h-8 rounded-md border border-input bg-background px-2.5 text-sm font-medium text-foreground tabular-nums [color-scheme:dark] focus:outline-none focus:ring-2 focus:ring-ring"
                    />
                  </div>
                ) : null}
              </PopoverContent>
            </Popover>
            <FormMessage />
          </FormItem>
        );
      }}
    />
  );
}
