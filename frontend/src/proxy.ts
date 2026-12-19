import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import createIntlMiddleware from "next-intl/middleware";
import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";
import { routing } from "./i18n/routing";

const intlMiddleware = createIntlMiddleware(routing);

const isPublicRoute = createRouteMatcher([
  "/",
  "/(en|pt-BR)",
  "/sign-in(.*)",
  "/sign-up(.*)",
  "/terms",
  "/privacy",
  "/preview",
  "/scoreboard/watch(.*)",
  "/(en|pt-BR)/sign-in(.*)",
  "/(en|pt-BR)/sign-up(.*)",
  "/(en|pt-BR)/terms",
  "/(en|pt-BR)/privacy",
  "/(en|pt-BR)/preview",
  "/(en|pt-BR)/scoreboard/watch(.*)"
]);

const isStaticPwaPath = (pathname: string): boolean =>
  pathname === "/manifest.json" ||
  pathname === "/manifest.webmanifest" ||
  pathname === "/sw.js" ||
  pathname.startsWith("/icons/");

const isStaticPwaOrApiPath = (pathname: string): boolean =>
  pathname.startsWith("/api") ||
  pathname.startsWith("/trpc") ||
  isStaticPwaPath(pathname);

const resolveLocaleFromPath = (pathname: string): "en" | "pt-BR" =>
  pathname === "/pt-BR" || pathname.startsWith("/pt-BR/") ? "pt-BR" : "en";

const clerkHandler = clerkMiddleware(async (auth, req) => {
  if (isStaticPwaOrApiPath(req.nextUrl.pathname)) {
    return;
  }

  if (!isPublicRoute(req)) {
    const { userId } = await auth();
    if (!userId) {
      const locale = resolveLocaleFromPath(req.nextUrl.pathname);
      const redirectTarget = `${req.nextUrl.pathname}${req.nextUrl.search}`;
      const signUpUrl = new URL(`/${locale}/sign-up`, req.url);
      signUpUrl.searchParams.set("redirect_url", redirectTarget);
      return NextResponse.redirect(signUpUrl);
    }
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
