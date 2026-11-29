import { expect, test } from "@playwright/test";

const MOCK_API_BASE = "http://127.0.0.1:4344/api/v1";

test.describe.serial("Unified End-to-End Platform Regression (Phases 1-6)", () => {
  test.beforeEach(() => {
    test.setTimeout(90_000);
  });

  test("verifies PWA manifest, HTTP security headers, and Phases 1-5 core flows across desktop and mobile viewports", async ({
    page,
    request
  }) => {
    await request.post(`${MOCK_API_BASE}/e2e/scoreboard/reset`);
    await request.post(`${MOCK_API_BASE}/e2e/support-admin/reset`);

    // 1. PWA Manifest & Security Headers
    const manifestRes = await request.get("/manifest.json");
    expect(manifestRes.status()).toBe(200);
    const manifest = await manifestRes.json();
    expect(manifest.short_name).toBe("Rallies");
    expect(manifest.display).toBe("standalone");

    const landingRes = await request.get("/en");
    expect(landingRes.status()).toBe(200);
    const headers = landingRes.headers();
    expect(headers["content-security-policy"]).toContain("default-src 'self'");
    expect(headers["x-frame-options"]).toBe("DENY");
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");

    // 2. Desktop Viewport: Profiles, Wallet, Clubs & Events Discovery
    await page.setViewportSize({ width: 1280, height: 800 });

    await page.goto("/en/profiles/hugo_calderano");
    await expect(
      page.getByRole("heading", { name: "@hugo_calderano" })
    ).toBeVisible({ timeout: 15000 });

    await page.goto("/en/wallet");
    await expect(
      page.getByRole("heading", { name: "Top up your Rallies Coins" })
    ).toBeVisible({ timeout: 15000 });
    await expect(page.getByText("100 Coins", { exact: true })).toBeVisible();

    await page.goto("/en/clubs");
    await expect(page).toHaveURL(/\/en\/clubs/);

    await page.goto("/en/events");
    await expect(page).toHaveURL(/\/en\/events/);

    // 3. Mobile Viewport: Scoreboard Live Touch Flow & History
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/en/scoreboard");
    await page.getByTestId("input-player-a").fill("Hugo Calderano");
    await page.getByTestId("input-player-b").fill("Harimoto Tomokazu");
    await page.getByTestId("start-match-btn").click();
    await expect(page).toHaveURL(/\/en\/scoreboard\/play\/room_e2e_/, { timeout: 15000 });

    await page.getByTestId("score-zone-A").click();
    await page.getByTestId("score-zone-A").click();
    await page.getByTestId("score-zone-B").click();
    await expect(page.getByTestId("score-value-A")).toHaveText("2");
    await expect(page.getByTestId("score-value-B")).toHaveText("1");

    await page.getByTestId("finish-match-btn").click();
    await expect(page).toHaveURL("/en/profiles/history", { timeout: 15000 });
    await expect(page.getByTestId("match-history-list")).toContainText("Hugo Calderano");

    // 4. Support & Admin RBAC Triage
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/en/support");
    await page.getByTestId("ticket-type-SUPPORT").click();
    await page.getByTestId("support-subject").fill("Regression suite check");
    await page
      .getByTestId("support-message")
      .fill("Automated full regression verification message body.");
    await page.getByTestId("support-submit-btn").click();
    await expect(page.getByTestId("support-tickets-list")).toContainText(
      "Regression suite check"
    );

    await request.post(`${MOCK_API_BASE}/e2e/auth/role`, {
      data: { role: "PLATFORM_ADMIN" }
    });
    await page.goto("/en/admin");
    await expect(page.getByTestId("admin-tickets-table")).toContainText(
      "Regression suite check",
      { timeout: 15000 }
    );
  });
});
