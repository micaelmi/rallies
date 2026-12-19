"use client";

import * as React from "react";
import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { DayPicker } from "react-day-picker";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";

export type CalendarProps = React.ComponentProps<typeof DayPicker> & {
  initialFocus?: boolean;
};

function Calendar({
  className,
  classNames,
  showOutsideDays = true,
  initialFocus,
  autoFocus,
  ...props
}: CalendarProps) {
  const hasDropdownCaption =
    props.captionLayout !== undefined && props.captionLayout !== "label";

  return (
    <DayPicker
      showOutsideDays={showOutsideDays}
      autoFocus={autoFocus ?? initialFocus}
      className={cn("p-3", className)}
      classNames={{
        months: "relative flex flex-col gap-4 sm:flex-row",
        month: "flex w-full flex-col gap-4",
        month_caption: "relative flex h-8 items-center justify-center px-9 pt-1",
        caption_label: hasDropdownCaption
          ? "inline-flex items-center gap-1 select-none text-xs font-medium capitalize text-foreground"
          : "select-none text-sm font-semibold capitalize text-foreground",
        dropdowns: "flex items-center justify-center gap-1.5",
        dropdown_root:
          "relative inline-flex h-7 items-center rounded-md border border-input bg-background px-2 text-xs font-medium text-foreground shadow-xs hover:bg-accent/60 has-[select:focus]:ring-2 has-[select:focus]:ring-ring",
        dropdown:
          "absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0 bg-popover text-popover-foreground [color-scheme:dark]",
        months_dropdown: "",
        years_dropdown: "",
        nav: "pointer-events-none absolute inset-x-0 top-0 z-10 flex items-center justify-between px-1 pt-1",
        button_previous: cn(
          buttonVariants({ variant: "outline" }),
          "pointer-events-auto h-7 w-7 bg-transparent p-0 text-muted-foreground opacity-80 hover:bg-accent hover:text-accent-foreground hover:opacity-100"
        ),
        button_next: cn(
          buttonVariants({ variant: "outline" }),
          "pointer-events-auto h-7 w-7 bg-transparent p-0 text-muted-foreground opacity-80 hover:bg-accent hover:text-accent-foreground hover:opacity-100"
        ),
        month_grid: "w-full border-collapse space-y-1",
        weekdays: "flex",
        weekday:
          "w-9 rounded-md text-center text-[0.75rem] font-medium capitalize text-muted-foreground",
        weeks: "flex flex-col gap-1",
        week: "flex w-full",
        day: "relative h-9 w-9 p-0 text-center text-sm focus-within:relative focus-within:z-20",
        day_button: cn(
          buttonVariants({ variant: "ghost" }),
          "h-9 w-9 p-0 font-normal aria-selected:opacity-100"
        ),
        range_start: "day-range-start",
        range_end: "day-range-end",
        range_middle:
          "aria-selected:bg-accent aria-selected:text-accent-foreground",
        selected:
          "[&>button]:bg-primary [&>button]:text-primary-foreground [&>button]:hover:bg-primary [&>button]:hover:text-primary-foreground [&>button]:focus:bg-primary [&>button]:focus:text-primary-foreground",
        today: "[&>button]:bg-accent [&>button]:text-accent-foreground [&>button]:font-semibold",
        outside: "text-muted-foreground/50 aria-selected:bg-accent/50 aria-selected:text-muted-foreground",
        disabled: "text-muted-foreground opacity-40",
        hidden: "invisible",
        ...classNames
      }}
      components={{
        Chevron: ({ orientation, className: iconClassName, ...iconProps }) => {
          if (orientation === "left") {
            return <ChevronLeft className={cn("h-4 w-4", iconClassName)} {...iconProps} />;
          }
          if (orientation === "down") {
            return (
              <ChevronDown
                className={cn("h-3.5 w-3.5 text-muted-foreground", iconClassName)}
                {...iconProps}
              />
            );
          }
          return <ChevronRight className={cn("h-4 w-4", iconClassName)} {...iconProps} />;
        }
      }}
      {...props}
    />
  );
}
Calendar.displayName = "Calendar";

export { Calendar };
