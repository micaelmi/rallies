import { expect, test } from "@playwright/test";

const MOCK_API_BASE = "http://127.0.0.1:4344/api/v1";

test.describe.serial("Public Landing Page & Free Scoreboard Demo", () => {
  test.beforeEach(() => {
    test.setTimeout(90_000);
  });

  test("renders signed-out minimal navbar, dark-only theme, SEO signals, 7-section funnel, and victory-converting scoreboard demo", async ({
    page,
    request
  }) => {
    await request.post(`${MOCK_API_BASE}/e2e/support-admin/reset`);
    await request.post(`${MOCK_API_BASE}/e2e/auth/state`, {
      data: { signedIn: false, role: "USER" }
    });

    // Even with light color scheme preference, landing page must force dark mode
    await page.emulateMedia({ colorScheme: "light" });
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/en");

    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.locator("html")).toHaveClass(/\bdark\b/);
    await expect(page).toHaveTitle(/Table Tennis Scoreboard/i);

    const jsonLd = page.locator('script[type="application/ld+json"]');
    await expect(jsonLd).toHaveCount(1);
    const jsonLdText = await jsonLd.textContent();
    expect(jsonLdText).toContain("WebApplication");
    expect(jsonLdText).toContain("FAQPage");

    // Signed-out header shows only logo, language switcher, Sign in, Sign up (no sidebar or burger dropdown)
    await expect(page.getByTestId("desktop-sidebar")).toHaveCount(0);
    await expect(page.getByTestId("mobile-menu-trigger")).toHaveCount(0);
    await expect(page.getByTestId("mobile-bottom-nav")).toHaveCount(0);
    const navActions = page.getByTestId("signed-out-nav-actions");
    await expect(navActions.getByRole("link", { name: "Sign in" })).toBeVisible();
    await expect(navActions.getByRole("link", { name: "Sign up" })).toBeVisible();
    await expect(navActions.getByRole("link", { name: "English" })).toBeVisible();

    // Hero mascot image and "Try live scoreboard" anchor
    const heroMascot = page.getByTestId("landing-hero-mascot");
    await expect(heroMascot).toBeVisible();
    await expect(heroMascot.locator("img")).toHaveAttribute("src", "/mascot-2.png");
    await expect(page.getByTestId("hero-try-scoreboard-link")).toHaveAttribute(
      "href",
      "#free-scoreboard"
    );

    // All 7 funnel sections visible
    await expect(page.getByTestId("free-scoreboard-demo")).toBeVisible();
    await expect(page.getByTestId("landing-pillars-section")).toBeVisible();
    await expect(page.getByTestId("landing-events-section")).toBeVisible();
    await expect(page.getByTestId("landing-clubs-section")).toBeVisible();
    await expect(page.getByTestId("landing-organizers-section")).toBeVisible();
    await expect(page.getByTestId("landing-competition-preview")).toBeVisible();
    await expect(page.getByTestId("landing-competition-preview").locator("img")).toHaveCount(3);
    await expect(page.getByTestId("landing-faq-section")).toBeVisible();
    await expect(page.getByTestId("landing-final-cta")).toBeVisible();

    // 4 rich EventPassCards and 4 ClubPennantCards (padded with examples if < 4 real) + public read-only links
    await expect(page.getByTestId("landing-event-card")).toHaveCount(4);
    await expect(page.getByTestId("landing-club-card")).toHaveCount(4);
    await expect(page.getByTestId("events-see-more-btn")).toHaveAttribute(
      "href",
      "/en/events"
    );
    await expect(page.getByTestId("clubs-see-more-btn")).toHaveAttribute(
      "href",
      "/en/clubs"
    );

    // Free Scoreboard demo: no player name inputs, counts points & sets, shows victory banner, clears on reload
    const demo = page.getByTestId("free-scoreboard-demo");
    await expect(demo).toBeVisible();
    await expect(demo.locator("input")).toHaveCount(0);
    await expect(demo).toContainText("Unlock advanced features by signing up for free");
    await expect(page.getByTestId("demo-victory-banner")).toHaveCount(0);

    await page.getByTestId("demo-best-of-1").click();
    await page.getByTestId("demo-score-zone-A").click();
    await page.getByTestId("demo-score-zone-A").click();
    await page.getByTestId("demo-score-zone-B").click();

    await expect(page.getByTestId("demo-score-value-A")).toHaveText("2");
    await expect(page.getByTestId("demo-score-value-B")).toHaveText("1");

    await page.getByTestId("demo-undo-A").click();
    await expect(page.getByTestId("demo-score-value-A")).toHaveText("1");

    for (let i = 0; i < 10; i += 1) {
      await page.getByTestId("demo-score-zone-A").click();
    }

    await expect(page.getByTestId("demo-sets-A")).toHaveText("1");
    await expect(page.getByTestId("demo-completed-sets")).toContainText("S1: 11-1");
    await expect(page.getByTestId("demo-victory-banner")).toBeVisible();

    // FAQ accordion toggle works cleanly
    const faqItem1Btn = page.getByTestId("landing-faq-item-1").getByRole("button");
    await expect(faqItem1Btn).toHaveAttribute("aria-expanded", "false");
    await faqItem1Btn.click();
    await expect(faqItem1Btn).toHaveAttribute("aria-expanded", "true");

    // Reload clears session state back to 0 - 0
    await page.reload();
    await expect(page.getByTestId("demo-score-value-A")).toHaveText("0");
    await expect(page.getByTestId("demo-score-value-B")).toHaveText("0");
    await expect(page.getByTestId("demo-sets-A")).toHaveText("0");
    await expect(page.getByTestId("demo-victory-banner")).toHaveCount(0);

    // Verify dynamic html lang on pt-BR locale
    await page.goto("/pt-BR");
    await expect(page.locator("html")).toHaveAttribute("lang", "pt-BR");
    await expect(page.locator("html")).toHaveClass(/\bdark\b/);
    await expect(page).toHaveTitle(/Tênis de Mesa/i);
  });

  test("allows signed-out visitors to browse public /events and /clubs read-only without redirecting to /sign-up", async ({
    page,
    request
  }) => {
    await request.post(`${MOCK_API_BASE}/e2e/support-admin/reset`);
    await request.post(`${MOCK_API_BASE}/e2e/auth/state`, {
      data: { signedIn: false, role: "USER" }
    });

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/en", { waitUntil: "networkidle" });
    await expect(page.getByTestId("signed-out-nav-actions")).toBeVisible();

    await page.getByTestId("events-see-more-btn").click();
    await expect(page).toHaveURL(/\/en\/events$/, { timeout: 45_000 });
    await expect(page).not.toHaveURL(/sign-up/);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible({ timeout: 30_000 });

    await page.goto("/en", { waitUntil: "networkidle" });
    await expect(page.getByTestId("signed-out-nav-actions")).toBeVisible();
    await page.getByTestId("clubs-see-more-btn").click();
    await expect(page).toHaveURL(/\/en\/clubs$/, { timeout: 45_000 });
    await expect(page).not.toHaveURL(/sign-up/);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible({ timeout: 30_000 });
  });

  test("renders /app dashboard with Pingo mascots, events & clubs rows, scoreboard link, and browser-persisted location filter", async ({
    page,
    request
  }) => {
    await request.post(`${MOCK_API_BASE}/e2e/support-admin/reset`);
    await request.post(`${MOCK_API_BASE}/e2e/auth/state`, {
      data: { signedIn: true, role: "USER" }
    });

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/en/app");

    const welcomeMascot = page.getByTestId("app-welcome-mascot");
    await expect(welcomeMascot).toBeVisible();
    await expect(welcomeMascot).toHaveAttribute("src", "/mascot-4.png");

    await expect(page.getByTestId("app-events-section")).toBeVisible();
    expect(await page.getByTestId("app-event-card").count()).toBeLessThanOrEqual(4);

    await expect(page.getByTestId("app-clubs-section")).toBeVisible();
    expect(await page.getByTestId("app-club-card").count()).toBeLessThanOrEqual(4);

    await expect(page.getByTestId("app-scoreboard-section")).toBeVisible();
    await expect(page.getByTestId("app-scoreboard-mascot")).toBeVisible();
    await expect(page.getByTestId("app-scoreboard-link")).toHaveAttribute("href", "/en/scoreboard");

    const locationInput = page.getByTestId("app-location-input");
    await locationInput.fill("São Paulo");
    await expect(locationInput).toHaveValue("São Paulo");

    await page.reload();
    await expect(page.getByTestId("app-location-input")).toHaveValue("São Paulo");

    await page.getByTestId("app-location-clear").click();
    await expect(page.getByTestId("app-location-input")).toHaveValue("");

    await page.reload();
    await expect(page.getByTestId("app-location-input")).toHaveValue("");
  });
});
