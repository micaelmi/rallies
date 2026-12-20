"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { ThemeProvider as NextThemesProvider } from "next-themes";

export function ThemeProvider({
  children,
  ...props
}: React.ComponentProps<typeof NextThemesProvider>) {
  const pathname = usePathname();
  const isLandingPage =
    pathname === "/" || pathname === "/en" || pathname === "/pt-BR";

  return (
    <NextThemesProvider
      {...props}
      forcedTheme={isLandingPage ? "dark" : undefined}
    >
      {children}
    </NextThemesProvider>
  );
}
