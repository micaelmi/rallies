import { expect, test } from "@playwright/test";

const MOCK_API_BASE = "http://127.0.0.1:4344/api/v1";

test.describe.serial("Scoreboard touch controls & real-time spectator sync", () => {
  test.beforeEach(() => {
    test.setTimeout(90_000);
  });

  test("creator scores points, uses undo, completes a set, finishes match, and sees match history", async ({
    page,
    request
  }) => {
    const resetResponse = await request.post(`${MOCK_API_BASE}/e2e/scoreboard/reset`);
    expect(resetResponse.ok()).toBeTruthy();

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/en/scoreboard");

    await page.getByTestId("input-player-a").fill("Hugo Calderano");
    await page.getByTestId("input-player-b").fill("Lin Yun-Ju");
    await page.getByRole("button", { name: "1", exact: true }).click();
    await page.getByTestId("start-match-btn").click();

    await expect(page).toHaveURL(/\/en\/scoreboard\/play\/room_e2e_/, { timeout: 15000 });

    const zoneA = page.getByTestId("score-zone-A");
    const zoneB = page.getByTestId("score-zone-B");

    await zoneA.click();
    await zoneA.click();
    await zoneB.click();

    await expect(page.getByTestId("score-value-A")).toHaveText("2");
    await expect(page.getByTestId("score-value-B")).toHaveText("1");

    await page.getByTestId("undo-A").click();
    await expect(page.getByTestId("score-value-A")).toHaveText("1");

    for (let i = 0; i < 9; i += 1) {
      await zoneA.click();
    }
    await expect(page.getByTestId("score-value-A")).toHaveText("10");

    // 11th point triggers set confirmation modal; denying removes the last point (11-1 -> 10-1)
    await zoneA.click();
    await expect(page.getByTestId("set-confirm-modal")).toBeVisible();
    await expect(page.getByTestId("set-confirm-score")).toHaveText("11 - 1");
    await page.getByTestId("deny-set-score-btn").click();

    await expect(page.getByTestId("set-confirm-modal")).toHaveCount(0);
    await expect(page.getByTestId("score-value-A")).toHaveText("10");
    await expect(page.getByTestId("score-value-B")).toHaveText("1");

    // Score again and confirm to finish the set
    await zoneA.click();
    await expect(page.getByTestId("set-confirm-modal")).toBeVisible();
    await page.getByTestId("confirm-set-score-btn").click();
    await expect(page.getByTestId("set-confirm-modal")).toHaveCount(0);

    await expect(page.getByTestId("sets-A")).toHaveText("1");
    await expect(page.getByTestId("sets-B")).toHaveText("0");

    await page.getByTestId("finish-match-btn").click();
    await expect(page).toHaveURL("/en/profiles/history", { timeout: 15000 });

    const historyList = page.getByTestId("match-history-list");
    await expect(historyList).toContainText("Hugo Calderano");
    await expect(historyList).toContainText("Lin Yun-Ju");
    await expect(historyList).toContainText("1 - 0");
    await expect(historyList).toContainText("S1: 11-1");
  });

  test("spectator receives real-time WebSocket score updates from creator browser context", async ({
    browser,
    request
  }) => {
    const resetResponse = await request.post(`${MOCK_API_BASE}/e2e/scoreboard/reset`);
    expect(resetResponse.ok()).toBeTruthy();

    const creatorContext = await browser.newContext();
    const spectatorContext = await browser.newContext();

    try {
      const creatorPage = await creatorContext.newPage();
      const spectatorPage = await spectatorContext.newPage();

      await creatorPage.goto("/en/scoreboard");
      await expect(creatorPage.getByTestId("private-session-checkbox")).toBeChecked();
      await creatorPage.getByTestId("private-session-checkbox").uncheck();
      await expect(creatorPage.getByTestId("public-broadcast-cost-notice")).toBeVisible();
      await creatorPage.getByTestId("input-player-a").fill("Bruna Takahashi");
      await creatorPage.getByTestId("input-player-b").fill("Mima Ito");
      await creatorPage.getByTestId("start-match-btn").click();

      await expect(creatorPage).toHaveURL(/\/en\/scoreboard\/play\/room_e2e_/, { timeout: 15000 });
      const sessionId = creatorPage.url().split("/scoreboard/play/")[1];
      expect(sessionId).toBeTruthy();

      await spectatorPage.goto(`/en/scoreboard/watch/${sessionId}`);
      await expect(spectatorPage.getByText("Bruna Takahashi")).toBeVisible({ timeout: 15000 });
      await expect(spectatorPage.getByText("Mima Ito")).toBeVisible();
      await expect(spectatorPage.getByText("Live Sync Connected")).toBeVisible();

      await creatorPage.getByTestId("score-zone-A").click();
      await creatorPage.getByTestId("score-zone-A").click();
      await creatorPage.getByTestId("score-zone-B").click();

      await expect(spectatorPage.getByTestId("watch-score-A")).toHaveText("2");
      await expect(spectatorPage.getByTestId("watch-score-B")).toHaveText("1");

      await creatorPage.getByTestId("finish-match-btn").click();
      await expect(spectatorPage.getByTestId("watch-finished-banner")).toBeVisible();
    } finally {
      await creatorContext.close();
      await spectatorContext.close();
    }
  });

  test("confirming a non-final set in best-of-5 finishes the set and starts the next set at 0-0", async ({
    page,
    request
  }) => {
    await request.post(`${MOCK_API_BASE}/e2e/scoreboard/reset`);

    await page.goto("/en/scoreboard");
    await page.getByTestId("input-player-a").fill("Player One");
    await page.getByTestId("input-player-b").fill("Player Two");
    await page.getByTestId("start-match-btn").click();

    await expect(page).toHaveURL(/\/en\/scoreboard\/play\/room_e2e_/, { timeout: 15000 });

    // Verify initial Set 1 orientation (A left, B right) and serve on A
    const gridZones = page
      .getByTestId("scoreboard-sides-grid")
      .locator('[data-testid^="score-zone-"]');
    await expect(gridZones.nth(0)).toHaveAttribute("data-testid", "score-zone-A");
    await expect(gridZones.nth(1)).toHaveAttribute("data-testid", "score-zone-B");
    await expect(page.getByTestId("serve-badge-A")).toBeVisible();

    // Manual Switch Sides and Switch Server toggle cleanly
    await page.getByTestId("switch-sides-btn").click();
    await expect(gridZones.nth(0)).toHaveAttribute("data-testid", "score-zone-B");
    await expect(gridZones.nth(1)).toHaveAttribute("data-testid", "score-zone-A");
    await page.getByTestId("switch-sides-btn").click();
    await expect(gridZones.nth(0)).toHaveAttribute("data-testid", "score-zone-A");

    await page.getByTestId("switch-server-btn").click();
    await expect(page.getByTestId("serve-badge-B")).toBeVisible();
    await page.getByTestId("switch-server-btn").click();
    await expect(page.getByTestId("serve-badge-A")).toBeVisible();

    const zoneA = page.getByTestId("score-zone-A");
    for (let i = 0; i < 11; i += 1) {
      await zoneA.click();
    }

    await expect(page.getByTestId("set-confirm-modal")).toBeVisible();
    await expect(page.getByTestId("set-confirm-score")).toHaveText("11 - 0");
    await page.getByTestId("confirm-set-score-btn").click();
    await expect(page.getByTestId("set-confirm-modal")).toHaveCount(0);

    await expect(page.getByTestId("sets-A")).toHaveText("1");
    await expect(page.getByTestId("score-value-A")).toHaveText("0");
    await expect(page.getByTestId("score-value-B")).toHaveText("0");
    await expect(page.getByText("Set 2 of 5")).toBeVisible();

    // Set 2 automatically swaps court sides (B left, A right) and alternates serve to Side B
    await expect(gridZones.nth(0)).toHaveAttribute("data-testid", "score-zone-B");
    await expect(gridZones.nth(1)).toHaveAttribute("data-testid", "score-zone-A");
    await expect(page.getByTestId("serve-badge-B")).toBeVisible();

    // Score 5-2 mid-set in Set 2 and click Switch Sides + Switch Server -> score must stay 5 and 2
    const zoneB = page.getByTestId("score-zone-B");
    for (let i = 0; i < 5; i += 1) {
      await zoneA.click();
    }
    await zoneB.click();
    await zoneB.click();
    await expect(page.getByTestId("score-value-A")).toHaveText("5");
    await expect(page.getByTestId("score-value-B")).toHaveText("2");

    await page.getByTestId("switch-sides-btn").click();
    await expect(gridZones.nth(0)).toHaveAttribute("data-testid", "score-zone-A");
    await expect(gridZones.nth(1)).toHaveAttribute("data-testid", "score-zone-B");
    await expect(page.getByTestId("score-value-A")).toHaveText("5");
    await expect(page.getByTestId("score-value-B")).toHaveText("2");

    await page.getByTestId("switch-server-btn").click();
    await expect(page.getByTestId("score-value-A")).toHaveText("5");
    await expect(page.getByTestId("score-value-B")).toHaveText("2");
  });
});
