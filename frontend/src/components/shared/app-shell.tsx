"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useAuth, useClerk } from "@clerk/nextjs";
import {
  Calendar,
  Coins,
  GitMerge,
  History,
  Home,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Medal,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  ShieldCheck,
  Trophy,
  User,
  Users,
  X,
  type LucideIcon
} from "lucide-react";
import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import { Button, buttonVariants } from "@/components/ui/button";
import { getApiBaseUrl } from "@/lib/api/config";
import { cn } from "@/lib/utils";
import { NotificationBell } from "@/components/notifications/notification-bell";
import { tactileButtonClasses } from "./tactile-button-styles";
import { ModeToggle } from "./mode-toggle";
import { LocaleSwitcher } from "./site-locale-switcher";

type NavItem = {
  href: string;
  key:
    | "home"
    | "app"
    | "profiles"
    | "clubs"
    | "events"
    | "scoreboard"
    | "leagues"
    | "tournaments"
    | "myProfile"
    | "matchHistory"
    | "wallet"
    | "support"
    | "admin";
  icon: LucideIcon;
};

type IdentitySummary = {
  role?: "USER" | "PLATFORM_ADMIN";
};

function isRouteActive(pathname: string, href: string): boolean {
  if (href === "/" || href === "/app") {
    return pathname === href;
  }
  if (href === "/profiles/me") {
    return pathname === "/profiles/me" || pathname === "/profiles/setup";
  }
  if (href === "/profiles") {
    return (
      pathname === "/profiles" ||
      (pathname.startsWith("/profiles/") &&
        !pathname.startsWith("/profiles/me") &&
        !pathname.startsWith("/profiles/setup") &&
        !pathname.startsWith("/profiles/history"))
    );
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

function ClerkAuthObserver({
  pathname,
  onAuthChange
}: {
  pathname: string;
  onAuthChange: (signedIn: boolean, admin: boolean) => void;
}) {
  const { isLoaded, isSignedIn, getToken } = useAuth();

  useEffect(() => {
    let active = true;

    async function syncIdentity() {
      if (!isLoaded) {
        return;
      }
      if (!isSignedIn) {
        if (active) {
          onAuthChange(false, false);
        }
        return;
      }

      try {
        const token = await getToken();
        if (!token) {
          if (active) {
            onAuthChange(true, false);
          }
          return;
        }
        const response = await fetch(`${getApiBaseUrl()}/identity/me`, {
          headers: { Authorization: `Bearer ${token}` },
          cache: "no-store"
        });
        if (!response.ok) {
          if (active) {
            onAuthChange(true, false);
          }
          return;
        }
        const data = (await response.json()) as IdentitySummary;
        if (active) {
          onAuthChange(true, data.role === "PLATFORM_ADMIN");
        }
      } catch {
        if (active) {
          onAuthChange(true, false);
        }
      }
    }

    void syncIdentity();
    return () => {
      active = false;
    };
  }, [getToken, isLoaded, isSignedIn, onAuthChange, pathname]);

  return null;
}

function MockAuthObserver({
  pathname,
  onAuthChange
}: {
  pathname: string;
  onAuthChange: (signedIn: boolean, admin: boolean) => void;
}) {
  useEffect(() => {
    let active = true;

    async function syncMockIdentity() {
      try {
        const response = await fetch(`${getApiBaseUrl()}/identity/me`, {
          cache: "no-store"
        });
        if (!response.ok) {
          if (active) {
            onAuthChange(false, false);
          }
          return;
        }
        const data = (await response.json()) as IdentitySummary;
        if (active) {
          onAuthChange(true, data.role === "PLATFORM_ADMIN");
        }
      } catch {
        if (active) {
          onAuthChange(false, false);
        }
      }
    }

    void syncMockIdentity();
    return () => {
      active = false;
    };
  }, [onAuthChange, pathname]);

  return null;
}

function ClerkSignOutButton({
  locale,
  label,
  collapsed = false,
  testId,
  onAfterClick
}: {
  locale: AppLocale;
  label: string;
  collapsed?: boolean;
  testId: string;
  onAfterClick?: () => void;
}) {
  const { signOut } = useClerk();

  return (
    <button
      type="button"
      onClick={() => {
        onAfterClick?.();
        void signOut({ redirectUrl: `/${locale}` });
      }}
      title={collapsed ? label : undefined}
      aria-label={label}
      data-testid={testId}
      className={cn(
        "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive",
        collapsed && "justify-center px-2"
      )}
    >
      <LogOut className="h-4 w-4 shrink-0" />
      {!collapsed ? <span className="truncate">{label}</span> : null}
    </button>
  );
}

function MockSignOutButton({
  label,
  collapsed = false,
  testId,
  onSignOut
}: {
  label: string;
  collapsed?: boolean;
  testId: string;
  onSignOut: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSignOut}
      title={collapsed ? label : undefined}
      aria-label={label}
      data-testid={testId}
      className={cn(
        "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive",
        collapsed && "justify-center px-2"
      )}
    >
      <LogOut className="h-4 w-4 shrink-0" />
      {!collapsed ? <span className="truncate">{label}</span> : null}
    </button>
  );
}

type AppShellProps = {
  locale: AppLocale;
  hasClerk: boolean;
  authSlot: ReactNode;
  children: ReactNode;
};

export function AppShell({ locale, hasClerk, authSlot, children }: AppShellProps) {
  const t = useTranslations("nav");
  const tLegal = useTranslations("legal");
  const tFooter = useTranslations("footer");
  const pathname = usePathname();

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isSignedIn, setIsSignedIn] = useState<boolean>(!hasClerk);
  const [isAdmin, setIsAdmin] = useState(false);

  const handleAuthChange = useState(
    () => (signedIn: boolean, admin: boolean) => {
      setIsSignedIn(signedIn);
      setIsAdmin(admin);
    }
  )[0];

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  const primaryItems: NavItem[] = isSignedIn
    ? [
        { href: "/app", key: "app", icon: LayoutDashboard },
        { href: "/clubs", key: "clubs", icon: Users },
        { href: "/events", key: "events", icon: Calendar },
        { href: "/scoreboard", key: "scoreboard", icon: Trophy },
        { href: "/tournaments", key: "tournaments", icon: GitMerge }
      ]
    : [
        { href: "/", key: "home", icon: Home },
        { href: "/clubs", key: "clubs", icon: Users },
        { href: "/events", key: "events", icon: Calendar },
        { href: "/scoreboard", key: "scoreboard", icon: Trophy }
      ];

  const secondaryItems: NavItem[] = [
    ...(isSignedIn
      ? ([
          { href: "/leagues", key: "leagues", icon: Medal },
          { href: "/profiles/me", key: "myProfile", icon: User },
          { href: "/profiles", key: "profiles", icon: Users },
          { href: "/profiles/history", key: "matchHistory", icon: History },
          { href: "/wallet", key: "wallet", icon: Coins }
        ] as NavItem[])
      : ([{ href: "/tournaments", key: "tournaments", icon: GitMerge }] as NavItem[])),
    { href: "/support", key: "support", icon: LifeBuoy },
    ...(isSignedIn && isAdmin
      ? ([{ href: "/admin", key: "admin", icon: ShieldCheck }] as NavItem[])
      : [])
  ];

  const logoHref = isSignedIn ? "/app" : "/";

  return (
    <div className="page-shell court-grid-bg flex min-h-screen flex-col">
      {hasClerk ? (
        <ClerkAuthObserver pathname={pathname} onAuthChange={handleAuthChange} />
      ) : (
        <MockAuthObserver pathname={pathname} onAuthChange={handleAuthChange} />
      )}

      {/* Minimal sticky top bar */}
      <header className="sticky top-0 z-30 border-b border-border bg-card">
        {isSignedIn ? (
          <div className="flex h-14 items-center justify-between px-4 md:h-16 md:px-6">
            {/* Desktop top bar left: Logo + Sidebar Trigger */}
            <div className="hidden items-center gap-3 md:flex">
              <Link
                href={logoHref}
                className="inline-flex items-center rounded-lg border border-transparent bg-transparent px-2.5 py-1.5 transition-opacity hover:opacity-90 dark:px-1"
                data-testid="navbar-logo-desktop"
              >
                <img
                  src="/logo-light.svg"
                  alt="Rallies"
                  width={112}
                  height={28}
                  className="h-7 w-auto dark:hidden"
                />
                <img src="/logo.svg" alt="Rallies" width={112} height={28} className="hidden h-7 w-auto dark:block" />
              </Link>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setSidebarCollapsed((prev) => !prev)}
                aria-label={t("toggleSidebar")}
                aria-expanded={!sidebarCollapsed}
                data-testid="desktop-sidebar-trigger"
                className="h-9 w-9 text-muted-foreground hover:text-foreground"
              >
                {sidebarCollapsed ? (
                  <PanelLeftOpen className="h-5 w-5" />
                ) : (
                  <PanelLeftClose className="h-5 w-5" />
                )}
              </Button>
            </div>

            {/* Mobile top bar left: Logo only */}
            <div className="flex items-center md:hidden">
              <Link
                href={logoHref}
                className="inline-flex items-center rounded-lg border border-transparent bg-transparent px-2 py-1 transition-opacity hover:opacity-90 dark:px-0.5"
                data-testid="navbar-logo-mobile"
              >
                <img
                  src="/logo-light.svg"
                  alt="Rallies"
                  width={96}
                  height={24}
                  className="h-6 w-auto dark:hidden"
                />
                <img src="/logo.svg" alt="Rallies" width={96} height={24} className="hidden h-6 w-auto dark:block" />
              </Link>
            </div>

            {/* Right side: Notifications + Coins + Clerk profile icon (+ mobile burger trigger on mobile only) */}
            <div className="flex items-center gap-2">
              <NotificationBell hasClerk={hasClerk} />
              <div data-testid="navbar-auth-slot">{authSlot}</div>

              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setMobileMenuOpen((prev) => !prev)}
                aria-label={mobileMenuOpen ? t("closeMenu") : t("openMenu")}
                aria-expanded={mobileMenuOpen}
                data-testid="mobile-menu-trigger"
                className="h-9 w-9 text-muted-foreground hover:text-foreground md:hidden"
              >
                {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              </Button>
            </div>
          </div>
        ) : (
          <div className="mx-auto flex h-14 max-w-content items-center justify-between gap-3 px-4 sm:px-6 lg:px-8 md:h-16">
            <Link
              href="/"
              className="inline-flex items-center rounded-lg border border-[#1E3354] bg-[#0F1E36] px-2.5 py-1.5 transition-opacity hover:opacity-90 dark:border-transparent dark:bg-transparent dark:px-1"
              data-testid="navbar-logo-signed-out"
            >
              <img
                src="/logo.svg"
                alt="Rallies"
                className="h-7 w-auto"
              />
            </Link>

            <div className="flex items-center gap-2 sm:gap-3" data-testid="signed-out-nav-actions">
              <LocaleSwitcher locale={locale} />
              <Link
                href="/sign-in"
                className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "font-medium")}
              >
                {t("signIn")}
              </Link>
              <Link
                href="/sign-up"
                className={tactileButtonClasses("blue", "sm", "rounded-lg px-4 font-semibold")}
              >
                {t("signUp")}
              </Link>
            </div>
          </div>
        )}

        {/* Mobile collapsible burger dropdown (signed-in users only) */}
        {isSignedIn && mobileMenuOpen ? (
          <div
            className="border-t border-border bg-card px-4 py-3 shadow-lg md:hidden"
            data-testid="mobile-burger-menu"
          >
            <nav className="space-y-1">
              {secondaryItems.map((item) => {
                const Icon = item.icon;
                const active = isRouteActive(pathname, item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    aria-current={active ? "page" : undefined}
                    data-active={active ? "true" : "false"}
                    className={cn(
                      "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                      active
                        ? "bg-brand-lime text-[#17230a] shadow-md font-semibold [.light_&]:bg-[#dce8c6] [.light_&]:text-[#29471c] [.light_&]:shadow-none"
                        : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{t(item.key)}</span>
                  </Link>
                );
              })}

              {hasClerk ? (
                <ClerkSignOutButton
                  locale={locale}
                  label={t("signOut")}
                  testId="mobile-signout-btn"
                  onAfterClick={() => setMobileMenuOpen(false)}
                />
              ) : (
                <MockSignOutButton
                  label={t("signOut")}
                  testId="mobile-signout-btn"
                  onSignOut={() => {
                    setMobileMenuOpen(false);
                    handleAuthChange(false, false);
                  }}
                />
              )}
            </nav>

            <div className="mt-3 flex items-center justify-between border-t border-border pt-3">
              <LocaleSwitcher locale={locale} />
              <ModeToggle />
            </div>
          </div>
        ) : null}
      </header>

      <div className="flex flex-1">
        {/* Collapsible Desktop Sidebar (signed-in users only) */}
        {isSignedIn ? (
          <aside
            data-testid="desktop-sidebar"
            data-collapsed={sidebarCollapsed ? "true" : "false"}
            className={cn(
              "sticky top-16 hidden h-[calc(100vh-4rem)] shrink-0 flex-col justify-between border-r border-border bg-card transition-[width] duration-200 md:flex",
              sidebarCollapsed ? "w-16" : "w-60"
            )}
          >
            <nav className="space-y-1 p-2.5">
              {primaryItems.map((item) => {
                const Icon = item.icon;
                const active = isRouteActive(pathname, item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    title={sidebarCollapsed ? t(item.key) : undefined}
                    aria-label={t(item.key)}
                    aria-current={active ? "page" : undefined}
                    data-active={active ? "true" : "false"}
                    className={cn(
                      "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                      sidebarCollapsed && "justify-center px-2",
                      active
                        ? "bg-brand-lime text-[#17230a] shadow-md font-semibold [.light_&]:bg-[#dce8c6] [.light_&]:text-[#29471c] [.light_&]:shadow-none"
                        : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    {!sidebarCollapsed ? <span className="truncate">{t(item.key)}</span> : null}
                  </Link>
                );
              })}

              {secondaryItems.length > 0 ? (
                <div className="my-2 border-t border-border pt-2">
                  {secondaryItems.map((item) => {
                    const Icon = item.icon;
                    const active = isRouteActive(pathname, item.href);
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        title={sidebarCollapsed ? t(item.key) : undefined}
                        aria-label={t(item.key)}
                        aria-current={active ? "page" : undefined}
                        data-active={active ? "true" : "false"}
                        className={cn(
                          "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                          sidebarCollapsed && "justify-center px-2",
                          active
                            ? "bg-brand-lime text-[#17230a] shadow-md font-semibold [.light_&]:bg-[#dce8c6] [.light_&]:text-[#29471c] [.light_&]:shadow-none"
                            : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                        )}
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        {!sidebarCollapsed ? <span className="truncate">{t(item.key)}</span> : null}
                      </Link>
                    );
                  })}
                </div>
              ) : null}
            </nav>

            <div className="space-y-2 border-t border-border p-3">
              {hasClerk ? (
                <ClerkSignOutButton
                  locale={locale}
                  label={t("signOut")}
                  collapsed={sidebarCollapsed}
                  testId="desktop-signout-btn"
                />
              ) : (
                <MockSignOutButton
                  label={t("signOut")}
                  collapsed={sidebarCollapsed}
                  testId="desktop-signout-btn"
                  onSignOut={() => handleAuthChange(false, false)}
                />
              )}
              <div
                className={cn(
                  sidebarCollapsed
                    ? "flex justify-center"
                    : "flex items-center justify-between gap-2"
                )}
              >
                {!sidebarCollapsed ? <LocaleSwitcher locale={locale} /> : null}
                <ModeToggle />
              </div>
            </div>
          </aside>
        ) : null}

        {/* Main Content Area (padded on bottom only when mobile tab bar is visible) */}
        <div
          className={cn(
            "flex min-w-0 flex-1 flex-col",
            isSignedIn ? "pb-20 md:pb-0" : "pb-0"
          )}
        >
          <div className="flex-1">{children}</div>
          {isSignedIn ? (
            <footer className="border-t border-border bg-card px-4 py-5 text-xs text-muted-foreground sm:px-6 lg:px-8">
              <div className="mx-auto flex max-w-content flex-wrap items-center justify-between gap-3">
                <span>{tLegal("footerCopyright", { year: 2026 })}</span>
                <nav className="flex flex-wrap items-center gap-4" aria-label="Legal navigation">
                  <Link href="/privacy" className="transition-colors hover:text-foreground">
                    {t("privacy")}
                  </Link>
                  <Link href="/terms" className="transition-colors hover:text-foreground">
                    {t("terms")}
                  </Link>
                  <Link href="/support" className="transition-colors hover:text-foreground">
                    {t("support")}
                  </Link>
                </nav>
              </div>
            </footer>
          ) : (
            <footer className="border-t border-[#1E3354] bg-[#070D19] px-4 py-12 text-sm text-muted-foreground sm:px-6 lg:px-8">
              <div className="mx-auto max-w-content space-y-10">
                <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="space-y-3">
                    <Link
                      href="/"
                      className="inline-flex items-center rounded-lg"
                    >
                      <img
                        src="/logo.svg"
                        alt="Rallies"
                        width={112}
                        height={28}
                        className="h-7 w-auto"
                      />
                    </Link>
                    <p className="max-w-xs text-xs leading-relaxed text-muted-foreground">
                      {tFooter("tagline")}
                    </p>
                  </div>

                  <div className="space-y-3">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-foreground">
                      {tFooter("discoverTitle")}
                    </h3>
                    <nav className="flex flex-col gap-2 text-xs" aria-label={tFooter("discoverTitle")}>
                      <Link href="/events" className="transition-colors hover:text-foreground">
                        {t("events")}
                      </Link>
                      <Link href="/clubs" className="transition-colors hover:text-foreground">
                        {t("clubs")}
                      </Link>
                      <Link href="/tournaments" className="transition-colors hover:text-foreground">
                        {t("tournaments")}
                      </Link>
                      <Link href="/leagues" className="transition-colors hover:text-foreground">
                        {t("leagues")}
                      </Link>
                      <Link href="/profiles" className="transition-colors hover:text-foreground">
                        {tFooter("players")}
                      </Link>
                    </nav>
                  </div>

                  <div className="space-y-3">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-foreground">
                      {tFooter("productTitle")}
                    </h3>
                    <nav className="flex flex-col gap-2 text-xs" aria-label={tFooter("productTitle")}>
                      <Link href="/#free-scoreboard" className="transition-colors hover:text-foreground">
                        {tFooter("freeScoreboard")}
                      </Link>
                      <Link href="/sign-up" className="transition-colors hover:text-foreground">
                        {t("signUp")}
                      </Link>
                      <Link href="/sign-in" className="transition-colors hover:text-foreground">
                        {t("signIn")}
                      </Link>
                      <Link href="/support" className="transition-colors hover:text-foreground">
                        {t("support")}
                      </Link>
                    </nav>
                  </div>

                  <div className="space-y-3">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-foreground">
                      {tFooter("legalTitle")}
                    </h3>
                    <nav className="flex flex-col gap-2 text-xs" aria-label={tFooter("legalTitle")}>
                      <Link href="/privacy" className="transition-colors hover:text-foreground">
                        {t("privacy")}
                      </Link>
                      <Link href="/terms" className="transition-colors hover:text-foreground">
                        {t("terms")}
                      </Link>
                    </nav>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#1E3354] pt-6 text-xs text-muted-foreground">
                  <span>{tLegal("footerCopyright", { year: 2026 })}</span>
                  <LocaleSwitcher locale={locale} />
                </div>
              </div>
            </footer>
          )}
        </div>
      </div>

      {/* Mobile Bottom Tab Bar (signed-in users only) */}
      {isSignedIn ? (
        <nav
          aria-label="Mobile navigation"
          data-testid="mobile-bottom-nav"
          className={cn(
            "fixed inset-x-0 bottom-0 z-30 grid border-t border-border bg-card pb-[env(safe-area-inset-bottom)] md:hidden",
            primaryItems.length === 5 ? "grid-cols-5" : "grid-cols-4"
          )}
        >
          {primaryItems.map((item) => {
            const Icon = item.icon;
            const active = isRouteActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                data-active={active ? "true" : "false"}
                data-testid={`mobile-nav-${item.key}`}
                className={cn(
                  "relative flex flex-col items-center justify-center gap-1 py-2 text-[11px] font-medium transition-colors",
                  active ? "text-brand-lime [.light_&]:text-brand-lime-ink" : "text-muted-foreground hover:text-foreground"
                )}
              >
                <span
                  className={cn(
                    "absolute top-0 h-0.5 w-7 rounded-full transition-opacity",
                    active ? "bg-brand-lime opacity-100" : "opacity-0"
                  )}
                />
                <span
                  data-testid={`mobile-nav-icon-${item.key}`}
                  data-active={active ? "true" : "false"}
                  className={cn(
                    "flex h-8 w-12 items-center justify-center rounded-full transition-all",
                    active
                      ? "scale-105 bg-brand-lime/[0.15] text-brand-lime ring-1 ring-brand-lime/30 [.light_&]:text-brand-lime-ink"
                      : "text-muted-foreground"
                  )}
                >
                  <Icon className="h-5 w-5" strokeWidth={active ? 2.4 : 1.85} />
                </span>
                <span className="max-w-full truncate px-1">{t(item.key)}</span>
              </Link>
            );
          })}
        </nav>
      ) : null}
    </div>
  );
}
