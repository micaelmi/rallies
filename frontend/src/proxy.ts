import { clerkMiddleware } from "@clerk/nextjs/server";
import createIntlMiddleware from "next-intl/middleware";
import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";
import { routing } from "./i18n/routing";

const intlMiddleware = createIntlMiddleware(routing);

function stripLocalePrefix(pathname: string): string {
  const stripped = pathname.replace(/^\/(en|pt-BR)(?=\/|$)/, "");
  return stripped || "/";
}

function isPublicPath(pathname: string): boolean {
  const normalized = stripLocalePrefix(pathname);

  if (
    normalized === "/" ||
    normalized === "/terms" ||
    normalized === "/privacy" ||
    normalized === "/preview" ||
    normalized === "/robots.txt" ||
    normalized === "/sitemap.xml" ||
    normalized.includes("/opengraph-image") ||
    normalized.startsWith("/sign-in") ||
    normalized.startsWith("/sign-up") ||
    normalized.startsWith("/scoreboard/watch")
  ) {
    return true;
  }

  // Events read-only directory & detail (keep /events/create and /events/:id/manage protected)
  if (
    normalized === "/events" ||
    (/^\/events\/[^/]+$/.test(normalized) && normalized !== "/events/create")
  ) {
    return true;
  }

  // Clubs read-only directory & detail (keep /clubs/create protected)
  if (
    normalized === "/clubs" ||
    (/^\/clubs\/[^/]+$/.test(normalized) && normalized !== "/clubs/create")
  ) {
    return true;
  }

  // Profiles read-only directory & public player cards
  if (
    normalized === "/profiles" ||
    (/^\/profiles\/[^/]+$/.test(normalized) &&
      normalized !== "/profiles/me" &&
      normalized !== "/profiles/setup" &&
      normalized !== "/profiles/history")
  ) {
    return true;
  }

  // Tournaments & Leagues read-only explorer & detail pages
  if (
    normalized === "/tournaments" ||
    /^\/tournaments\/[^/]+$/.test(normalized) ||
    normalized === "/leagues" ||
    /^\/leagues\/[^/]+$/.test(normalized)
  ) {
    return true;
  }

  return false;
}

const isStaticPwaPath = (pathname: string): boolean =>
  pathname === "/manifest.json" ||
  pathname === "/manifest.webmanifest" ||
  pathname === "/sw.js" ||
  pathname === "/robots.txt" ||
  pathname === "/sitemap.xml" ||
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

  if (!isPublicPath(req.nextUrl.pathname)) {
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
    "/((?!_next|manifest\\.json|sw\\.js|robots\\.txt|sitemap\\.xml|icons/|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)"
  ]
};
