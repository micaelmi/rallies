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

    for (let i = 0; i < 10; i += 1) {
      await zoneA.click();
    }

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
});
