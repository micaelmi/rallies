import { clerkMiddleware } from "@clerk/nextjs/server";
import createIntlMiddleware from "next-intl/middleware";
import type { NextFetchEvent, NextRequest } from "next/server";
import { routing } from "./i18n/routing";

const intlMiddleware = createIntlMiddleware(routing);
const isStaticPwaPath = (pathname: string): boolean =>
  pathname === "/manifest.json" ||
  pathname === "/manifest.webmanifest" ||
  pathname === "/sw.js" ||
  pathname.startsWith("/icons/");

const isStaticPwaOrApiPath = (pathname: string): boolean =>
  pathname.startsWith("/api") ||
  pathname.startsWith("/trpc") ||
  isStaticPwaPath(pathname);

const clerkHandler = clerkMiddleware((_auth, req) => {
  if (isStaticPwaOrApiPath(req.nextUrl.pathname)) {
    return;
  }

  return intlMiddleware(req);
});

export default function proxy(req: NextRequest, event: NextFetchEvent) {
  if (isStaticPwaPath(req.nextUrl.pathname)) {
    return;
  }

  if (
    process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY &&
    process.env.CLERK_SECRET_KEY
  ) {
    return clerkHandler(req, event);
  }

  if (isStaticPwaOrApiPath(req.nextUrl.pathname)) {
    return;
  }

  return intlMiddleware(req);
}

export const config = {
  matcher: [
    "/((?!_next|manifest\\.json|sw\\.js|icons/|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)"
  ]
};
