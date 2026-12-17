import { expect, test } from "@playwright/test";

const MOCK_API_BASE = "http://127.0.0.1:4344/api/v1";

test.describe.serial("Responsive Navbar, Collapsible Sidebar & Mobile Bottom Nav", () => {
  test.beforeEach(() => {
    test.setTimeout(90_000);
  });

  test("desktop shows minimal top bar and collapsible sidebar, hides Home & Profiles when signed in, and reveals Admin link only for PLATFORM_ADMIN", async ({
    page,
    request
  }) => {
    await request.post(`${MOCK_API_BASE}/e2e/support-admin/reset`);
    await page.setViewportSize({ width: 1280, height: 800 });

    await page.goto("/en/clubs");

    const sidebar = page.getByTestId("desktop-sidebar");
    await expect(sidebar).toBeVisible();
    await expect(sidebar).toHaveAttribute("data-collapsed", "false");

    // Signed-in USER: main links visible; Home, Profiles placeholder, and Admin hidden
    await expect(sidebar.getByRole("link", { name: "Clubs" })).toBeVisible();
    await expect(sidebar.getByRole("link", { name: "Events" })).toBeVisible();
    await expect(sidebar.getByRole("link", { name: "Scoreboard" })).toBeVisible();
    await expect(sidebar.getByRole("link", { name: "My Profile" })).toBeVisible();
    await expect(sidebar.getByRole("link", { name: "Match History" })).toBeVisible();
    await expect(sidebar.getByRole("link", { name: "Wallet" })).toBeVisible();
    await expect(sidebar.getByRole("link", { name: "Support" })).toBeVisible();

    await expect(sidebar.getByRole("link", { name: "Home" })).toHaveCount(0);
    await expect(sidebar.getByRole("link", { name: "Profiles" })).toHaveCount(0);
    await expect(sidebar.getByRole("link", { name: "Admin" })).toHaveCount(0);

    // Collapsible sidebar toggle
    await page.getByTestId("desktop-sidebar-trigger").click();
    await expect(sidebar).toHaveAttribute("data-collapsed", "true");
    await page.getByTestId("desktop-sidebar-trigger").click();
    await expect(sidebar).toHaveAttribute("data-collapsed", "false");

    // Promote user to PLATFORM_ADMIN and verify Admin link appears
    await request.post(`${MOCK_API_BASE}/e2e/auth/state`, {
      data: { signedIn: true, role: "PLATFORM_ADMIN" }
    });
    await page.reload();
    await expect(sidebar.getByRole("link", { name: "Admin" })).toBeVisible();

    // Signed-out user has no sidebar, no bottom nav, no burger dropdown — only logo, locale switcher, Sign in, Sign up
    await request.post(`${MOCK_API_BASE}/e2e/auth/state`, {
      data: { signedIn: false, role: "USER" }
    });
    await page.reload();
    await expect(page.getByTestId("desktop-sidebar")).toHaveCount(0);
    await expect(page.getByTestId("desktop-sidebar-trigger")).toHaveCount(0);
    await expect(page.getByTestId("mobile-menu-trigger")).toHaveCount(0);
    await expect(page.getByTestId("mobile-bottom-nav")).toHaveCount(0);

    const signedOutActions = page.getByTestId("signed-out-nav-actions");
    await expect(signedOutActions).toBeVisible();
    await expect(signedOutActions.getByRole("link", { name: "Sign in" })).toBeVisible();
    await expect(signedOutActions.getByRole("link", { name: "Sign up" })).toBeVisible();
  });

  test("mobile renders bottom tab bar with active icon state and burger dropdown for remaining links", async ({
    page,
    request
  }) => {
    await request.post(`${MOCK_API_BASE}/e2e/support-admin/reset`);
    await page.setViewportSize({ width: 390, height: 844 });

    await page.goto("/en/clubs");

    await expect(page.getByTestId("navbar-logo-mobile")).toBeVisible();
    await expect(page.getByTestId("mobile-menu-trigger")).toBeVisible();
    await expect(page.getByTestId("desktop-sidebar")).toBeHidden();

    const bottomNav = page.getByTestId("mobile-bottom-nav");
    await expect(bottomNav).toBeVisible();
    await expect(page.getByTestId("mobile-nav-clubs")).toHaveAttribute("data-active", "true");
    await expect(page.getByTestId("mobile-nav-icon-clubs")).toHaveAttribute("data-active", "true");
    await expect(page.getByTestId("mobile-nav-events")).toHaveAttribute("data-active", "false");

    // Navigate via bottom nav and verify active icon indicator switches cleanly
    await page.getByTestId("mobile-nav-events").click();
    await expect(page).toHaveURL("/en/events", { timeout: 15000 });
    await expect(page.getByTestId("mobile-nav-events")).toHaveAttribute("data-active", "true");
    await expect(page.getByTestId("mobile-nav-icon-events")).toHaveAttribute("data-active", "true");
    await expect(page.getByTestId("mobile-nav-clubs")).toHaveAttribute("data-active", "false");

    // Burger menu reveals secondary links including Admin when role is PLATFORM_ADMIN
    await request.post(`${MOCK_API_BASE}/e2e/auth/state`, {
      data: { signedIn: true, role: "PLATFORM_ADMIN" }
    });
    await page.reload();

    await page.getByTestId("mobile-menu-trigger").click();
    const burgerMenu = page.getByTestId("mobile-burger-menu");
    await expect(burgerMenu).toBeVisible();
    await expect(burgerMenu.getByRole("link", { name: "Wallet" })).toBeVisible();
    await expect(burgerMenu.getByRole("link", { name: "Support" })).toBeVisible();
    await expect(burgerMenu.getByRole("link", { name: "Admin" })).toBeVisible();
  });

  test("scrolls back to top when navigating to a new page", async ({
    page,
    request
  }) => {
    await request.post(`${MOCK_API_BASE}/e2e/support-admin/reset`);
    await request.post(`${MOCK_API_BASE}/e2e/auth/state`, {
      data: { signedIn: true, role: "USER" }
    });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/en/app", { waitUntil: "networkidle" });

    await page.evaluate(() => window.scrollTo(0, 600));
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(200);

    await page.getByTestId("mobile-nav-clubs").click();
    await expect(page).toHaveURL(/\/en\/clubs$/, { timeout: 15_000 });
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  });
});
