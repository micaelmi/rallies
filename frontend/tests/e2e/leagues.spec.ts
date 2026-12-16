import { expect, test } from "@playwright/test";

const MOCK_API_BASE = "http://127.0.0.1:4344/api/v1";

test.describe.serial("Leagues & Tournaments Part 1", () => {
  test.beforeEach(() => {
    test.setTimeout(90_000);
  });

  test("explores public leagues, enforces 200-coin creation cost, and creates a new league", async ({
    page,
    request
  }) => {
    // Insufficient balance (50 coins) shows insufficient coins banner
    await request.post(`${MOCK_API_BASE}/e2e/leagues/reset`, {
      data: { walletBalance: 50 }
    });

    await page.goto("/en/leagues");
    await expect(
      page
        .getByTestId("public-leagues-section")
        .getByTestId("league-card-liga-nipo-brasileira")
    ).toBeVisible();

    await page.getByTestId("toggle-create-league-btn").click();
    await page.getByTestId("create-league-name-input").fill("Liga Sem Saldo");
    await page.getByTestId("create-league-submit-btn").click();
    await expect(
      page.getByTestId("league-insufficient-coins-banner")
    ).toBeVisible();

    // Reset with 1000 coins -> creates league and deducts 200 coins
    await request.post(`${MOCK_API_BASE}/e2e/leagues/reset`, {
      data: { walletBalance: 1000 }
    });
    await page.reload();

    await page.getByTestId("toggle-create-league-btn").click();
    await page.getByTestId("create-league-name-input").fill("Liga Paulista 2026");
    await page.getByTestId("create-league-slug-input").fill("liga-paulista-2026");
    await page.getByTestId("create-league-submit-btn").click();

    await expect(page.getByTestId("league-created-banner")).toBeVisible();
    await expect(
      page
        .getByTestId("public-leagues-section")
        .getByTestId("league-card-liga-paulista-2026")
    ).toBeVisible();

    const balRes = await request.get(`${MOCK_API_BASE}/wallet/balance`);
    expect((await balRes.json()).balance).toBe(800);
  });

  test("renders animated podium (shared 3rd, doubles, cancelled no quorum), debounced search, and mobile row expansion", async ({
    page,
    request
  }) => {
    await request.post(`${MOCK_API_BASE}/e2e/leagues/reset`, {
      data: { walletBalance: 1000 }
    });

    await page.goto("/en/leagues/liga-nipo-brasileira");
    await expect(page.getByTestId("league-detail-header")).toBeVisible();
    await expect(page.getByTestId("league-podium")).toBeVisible();
    await page.waitForLoadState("networkidle");

    // Stage 1 ELITE_M has shared 3rd places (Lucas Sato & Thiago Costa) and excludes W.O. ghost (Gabriel)
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.getByTestId("filter-stage-select").selectOption("stage_1");
    const firstSlot = page.getByTestId("podium-slot-1");
    const secondSlot = page.getByTestId("podium-slot-2");
    const thirdSlot = page.getByTestId("podium-slot-3");
    await expect(firstSlot).toBeVisible();
    await expect(secondSlot).toBeVisible();
    await expect(thirdSlot).toContainText("Lucas Sato");
    await expect(thirdSlot).toContainText("Thiago Costa");
    await expect(thirdSlot).toContainText("×2");
    await expect(page.getByTestId("standings-row-lp_gabriel")).toHaveCount(0);

    // Wait for entrance animation to finish, then verify stepped pedestal heights (1st > 2nd and 3rd)
    await page.waitForTimeout(800);
    const box1 = await firstSlot.boundingBox();
    const box2 = await secondSlot.boundingBox();
    const box3 = await thirdSlot.boundingBox();
    expect(box1).not.toBeNull();
    expect(box2).not.toBeNull();
    expect(box3).not.toBeNull();
    expect(box1!.height).toBeGreaterThan(box2!.height);
    expect(box1!.height).toBeGreaterThan(box3!.height);

    // Tactile Share Podium modal opens and renders preview
    await page.getByTestId("league-share-podium-btn").click();
    await expect(page.getByTestId("podium-share-preview-img")).toBeVisible();
    await page.getByTestId("close-podium-share-modal-btn").click();

    // Switch to DOUBLES category -> displays both partner names on podium & table on desktop and mobile
    await page.getByTestId("filter-category-select").selectOption("cat_duplas");
    await expect(firstSlot).toContainText(
      "Rafael Mendes / Camila Ferreira"
    );
    await expect(page.getByTestId("standings-row-lp_rafael")).toContainText(
      "Rafael Mendes / Camila Ferreira"
    );
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(firstSlot).toBeVisible();
    await page.setViewportSize({ width: 1280, height: 800 });

    // Reduced-motion mode still renders stepped podium cleanly
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect(firstSlot).toBeVisible();
    await expect(secondSlot).toBeVisible();
    await page.emulateMedia({ reducedMotion: "no-preference" });

    // Switch to INICIANTE Stage 2 -> shows no-prizes notice and CANCELLED_NO_QUORUM banner
    await page.getByTestId("filter-category-select").selectOption("cat_iniciante");
    await page.getByTestId("filter-stage-select").selectOption("stage_2");
    await expect(page.getByTestId("league-no-prizes-badge")).toBeVisible();
    await expect(
      page.getByTestId("league-cancelled-quorum-banner")
    ).toBeVisible();

    // Overall Season ELITE_M + debounced search highlighting by club
    await page.getByTestId("filter-stage-select").selectOption("");
    await page.getByTestId("filter-category-select").selectOption("cat_elite");
    await page.getByTestId("filter-player-search-input").fill("Nikkei");
    await expect(page.getByTestId("standings-row-lp_lucas")).toHaveAttribute(
      "data-highlighted",
      "true",
      { timeout: 5000 }
    );
    await expect(page.getByTestId("league-search-matches-badge")).toBeVisible();

    // Mobile viewport: sticky table + tap row to expand stage breakdown
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByTestId("filter-player-search-input").fill("");
    await page.getByTestId("standings-row-lp_rafael").click();
    await expect(page.getByTestId("standings-expanded-lp_rafael")).toBeVisible();
  });

  test("organizer creates stage (100 coins), prevents duplicate player selection, publishes results, and merges duplicate players", async ({
    page,
    request
  }) => {
    await request.post(`${MOCK_API_BASE}/e2e/leagues/reset`, {
      data: { walletBalance: 1000 }
    });

    await page.goto("/en/leagues/liga-nipo-brasileira");
    await page.getByTestId("league-tab-organizer").click();

    // 1. Create a new stage (deducts 100 coins -> 900 remaining)
    await page.getByTestId("toggle-organizer-card-stages").click();
    await page.getByTestId("create-stage-number-input").fill("3");
    await page
      .getByTestId("create-stage-name-input")
      .fill("3ª Etapa — Santos");
    await page.getByTestId("create-stage-submit-btn").click();
    await expect(page.getByTestId("stage-created-banner")).toBeVisible();

    const balRes = await request.get(`${MOCK_API_BASE}/wallet/balance`);
    expect((await balRes.json()).balance).toBe(900);

    // 2. Publish manual results on Stage 3 for ELITE_M + verify duplicate player guard
    await page.getByTestId("toggle-organizer-results-editor").click();
    await page.getByTestId("editor-stage-select").selectOption("stage_101");
    await page.getByTestId("editor-category-select").selectOption("cat_elite");

    await page.getByTestId("editor-add-row-btn").click();
    await page.getByTestId("editor-row-placement-0").fill("1");
    await page.getByTestId("editor-row-player-0").selectOption("lp_lucas");

    await page.getByTestId("editor-add-row-btn").click();
    // lp_lucas should be disabled in row 1 so organizer cannot select the same player twice
    await expect(
      page
        .getByTestId("editor-row-player-1")
        .locator('option[value="lp_lucas"]')
    ).toBeDisabled();

    await page.getByTestId("editor-row-placement-1").fill("2");
    await page.getByTestId("editor-row-player-1").selectOption("lp_thiago");

    await page.getByTestId("editor-publish-results-btn").click();
    await expect(page.getByTestId("editor-feedback-banner")).toBeVisible();

    // 3. Merge duplicate player (lp_kenji_dup -> lp_kenji) with conflict preview & KEEP_HIGHER_POINTS
    await page.getByTestId("toggle-organizer-merge-card").click();
    await page.getByTestId("merge-source-select").selectOption("lp_kenji_dup");
    await page.getByTestId("merge-target-select").selectOption("lp_kenji");
    await page.getByTestId("preview-merge-btn").click();

    const previewBox = page.getByTestId("merge-preview-box");
    await expect(previewBox).toBeVisible();
    await expect(previewBox).toContainText("2ª Etapa — Campinas");

    await page
      .getByTestId("merge-strategy-select")
      .selectOption("KEEP_HIGHER_POINTS");
    await page.getByTestId("confirm-merge-btn").click();
    await expect(page.getByTestId("merge-success-banner")).toBeVisible();

    // 4. Switch back to Rankings tab -> verify Kenji now has 255 pts (150 from S1 + 105 from S2 kept over 50)
    await page.getByTestId("league-tab-rankings").click();
    await expect(page.getByTestId("standings-row-lp_kenji")).toContainText("255");
  });
});
