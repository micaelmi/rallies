"use client";

import type { PropsWithChildren } from "react";
import { NextIntlClientProvider, type AbstractIntlMessages } from "next-intl";
import { MotionProvider } from "@/components/providers/motion-provider";
import { SmoothScrollProvider } from "@/components/providers/smooth-scroll-provider";

type AppProviderProps = PropsWithChildren<{
  locale: string;
  messages: AbstractIntlMessages;
}>;

export const AppProvider = ({ children, locale, messages }: AppProviderProps) => {
  return (
    <NextIntlClientProvider locale={locale} messages={messages} timeZone="UTC">
      <MotionProvider>
        <SmoothScrollProvider>{children}</SmoothScrollProvider>
      </MotionProvider>
    </NextIntlClientProvider>
  );
};
