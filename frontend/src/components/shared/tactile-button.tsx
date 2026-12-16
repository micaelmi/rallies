"use client";

import * as React from "react";
import { m, type HTMLMotionProps } from "framer-motion";
import { Link } from "@/i18n/navigation";
import {
  tactileButtonClasses,
  type TactileButtonSize,
  type TactileButtonTone
} from "./tactile-button-styles";

export { tactileButtonClasses, type TactileButtonSize, type TactileButtonTone };

type TactileButtonProps = Omit<HTMLMotionProps<"button">, "ref"> & {
  tone?: TactileButtonTone;
  size?: TactileButtonSize;
  href?: string;
  children: React.ReactNode;
};

export const TactileButton = React.forwardRef<
  HTMLButtonElement,
  TactileButtonProps
>(
  (
    {
      tone = "blue",
      size = "default",
      href,
      className,
      children,
      type = "button",
      ...props
    },
    ref
  ) => {
    if (href) {
      return (
        <Link
          href={href}
          className={tactileButtonClasses(tone, size, className)}
          data-testid={
            (props as Record<string, unknown>)["data-testid"] as
              | string
              | undefined
          }
        >
          {children}
        </Link>
      );
    }

    return (
      <m.button
        ref={ref}
        type={type}
        whileTap={{ y: 2 }}
        transition={{ type: "spring", stiffness: 600, damping: 30 }}
        className={tactileButtonClasses(tone, size, className)}
        {...props}
      >
        {children}
      </m.button>
    );
  }
);
TactileButton.displayName = "TactileButton";
