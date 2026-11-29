import { expect, test } from "@playwright/test";

const MOCK_API_BASE = "http://127.0.0.1:4344/api/v1";

test.describe.serial("Public Landing Page & Free Scoreboard Demo", () => {
  test.beforeEach(() => {
    test.setTimeout(90_000);
  });

  test("renders signed-out minimal navbar, hero animation, max 4 events/clubs with See more to sign-up, and non-persistent scoreboard demo", async ({
    page,
    request
  }) => {
    await request.post(`${MOCK_API_BASE}/e2e/support-admin/reset`);
    await request.post(`${MOCK_API_BASE}/e2e/auth/state`, {
      data: { signedIn: false, role: "USER" }
    });

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/en");

    // Signed-out header shows only logo, language switcher, Sign in, Sign up (no sidebar or burger dropdown)
    await expect(page.getByTestId("desktop-sidebar")).toHaveCount(0);
    await expect(page.getByTestId("mobile-menu-trigger")).toHaveCount(0);
    await expect(page.getByTestId("mobile-bottom-nav")).toHaveCount(0);
    const navActions = page.getByTestId("signed-out-nav-actions");
    await expect(navActions.getByRole("link", { name: "Sign in" })).toBeVisible();
    await expect(navActions.getByRole("link", { name: "Sign up" })).toBeVisible();
    await expect(navActions.getByRole("link", { name: "English" })).toBeVisible();

    // Hero mascot image and floating "Try it now" scoreboard anchor
    const heroMascot = page.getByTestId("landing-hero-mascot");
    await expect(heroMascot).toBeVisible();
    await expect(heroMascot.locator("img")).toHaveAttribute("src", "/mascot-1.svg");
    await expect(page.getByTestId("hero-try-scoreboard-link")).toHaveAttribute(
      "href",
      "#free-scoreboard"
    );

    // Max 4 events and 4 clubs + "See more" pointing to sign-up
    expect(await page.getByTestId("landing-event-card").count()).toBeLessThanOrEqual(4);
    expect(await page.getByTestId("landing-club-card").count()).toBeLessThanOrEqual(4);

    await expect(page.getByTestId("events-see-more-btn")).toHaveAttribute(
      "href",
      "/en/sign-up?redirect_url=/en/events"
    );
    await expect(page.getByTestId("clubs-see-more-btn")).toHaveAttribute(
      "href",
      "/en/sign-up?redirect_url=/en/clubs"
    );

    // Free Scoreboard demo: no player name inputs, counts points & sets, unlocks CTA, clears on reload
    const demo = page.getByTestId("free-scoreboard-demo");
    await expect(demo).toBeVisible();
    await expect(demo.locator("input")).toHaveCount(0);
    await expect(demo).toContainText("Unlock advanced features by signing up for free");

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

    // Reload clears session state back to 0 - 0
    await page.reload();
    await expect(page.getByTestId("demo-score-value-A")).toHaveText("0");
    await expect(page.getByTestId("demo-score-value-B")).toHaveText("0");
    await expect(page.getByTestId("demo-sets-A")).toHaveText("0");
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
