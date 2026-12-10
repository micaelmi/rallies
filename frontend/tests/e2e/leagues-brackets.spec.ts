import { expect, test } from "@playwright/test";

const MOCK_API_BASE = "http://127.0.0.1:4344/api/v1";

test.describe.serial("Leagues & Tournaments Part 3: Automated Tournament Engine", () => {
  test.beforeEach(() => {
    test.setTimeout(120_000);
  });

  test("configures groups+knockout stage, plays groups, syncs live scoreboard in SF2, triggers downstream guard, and publishes to standings", async ({
    page,
    request
  }) => {
    await request.post(`${MOCK_API_BASE}/e2e/leagues/reset`, {
      data: { walletBalance: 1000 }
    });
    await request.post(`${MOCK_API_BASE}/e2e/scoreboard/reset`);

    await page.goto("/en/leagues/liga-nipo-brasileira");
    await expect(page.getByTestId("league-detail-header")).toBeVisible();

    // 1. Create Managed Bracket Stage (costs 100 coins -> 900 remaining)
    await page.getByTestId("league-tab-organizer").click();
    await page.getByTestId("toggle-organizer-card-stages").click();
    await page.getByTestId("create-stage-number-input").fill("3");
    await page
      .getByTestId("create-stage-name-input")
      .fill("3ª Etapa — Bracket Cup");
    await page
      .getByTestId("create-stage-mode-select")
      .selectOption("MANAGED_BRACKET");
    await page.getByTestId("create-stage-submit-btn").click();
    await expect(page.getByTestId("stage-created-banner")).toBeVisible();

    const balRes = await request.get(`${MOCK_API_BASE}/wallet/balance`);
    expect((await balRes.json()).balance).toBe(900);

    // 2. Switch to Brackets & Groups tab and select the managed stage + ELITE_M
    await page.getByTestId("league-tab-brackets").click();
    await expect(page.getByTestId("tournament-bracket-workspace")).toBeVisible();
    await page.getByTestId("bracket-stage-select").selectOption("stage_101");
    await page.getByTestId("bracket-category-select").selectOption("cat_elite");

    // 3. Configure Groups + Knockout in Setup Wizard
    await expect(page.getByTestId("wizard-format-select")).toBeVisible();
    await page
      .getByTestId("wizard-format-select")
      .selectOption("GROUPS_AND_KNOCKOUT");
    await page.getByTestId("wizard-seeding-select").selectOption("SEEDED_SNAKE");
    await page.getByTestId("wizard-ppg-input").fill("3");
    await page.getByTestId("wizard-apg-input").fill("2");
    await page.getByTestId("wizard-sets-group-select").selectOption("3");
    await page.getByTestId("wizard-sets-knockout-select").selectOption("5");
    await page.getByTestId("wizard-third-place-checkbox").check();

    // 4. Register 6 participants (Kenji Seed 1, Rafael Seed 2 + 4 unseeded)
    const playersToAdd = [
      { id: "lp_kenji", seed: "1" },
      { id: "lp_rafael", seed: "2" },
      { id: "lp_lucas", seed: "" },
      { id: "lp_thiago", seed: "" },
      { id: "lp_camila", seed: "" },
      { id: "lp_beatriz", seed: "" }
    ];
    for (const p of playersToAdd) {
      await page.getByTestId("wizard-add-player-select").selectOption(p.id);
      await page.getByTestId("wizard-add-seed-input").fill(p.seed);
      await page.getByTestId("wizard-add-participant-btn").click();
    }

    // 5. Generate Draw -> creates 2 groups of 3 players (matches collapsed by default) + projected knockout
    await page.getByTestId("wizard-generate-draw-btn").click();
    await expect(page.getByTestId("bracket-group-card-1")).toBeVisible();
    await expect(page.getByTestId("bracket-group-card-2")).toBeVisible();

    // Check Projected Knockout Bracket right after draw
    await page.getByTestId("bracket-subtab-knockout").click();
    await expect(page.getByTestId("tournament-bracket-tree")).toBeVisible();
    await expect(page.getByTestId("knockout-projected-banner")).toBeVisible();
    await expect(page.getByTestId("tournament-bracket-tree")).toContainText("1st Group A");
    await expect(page.getByTestId("tournament-bracket-tree")).toContainText("2nd Group B");
    await page.getByTestId("bracket-subtab-groups").click();

    // 6. Regenerate groups works while no games are recorded, then set schedule, then score all 6 matches
    await expect(page.getByTestId("regenerate-groups-btn")).toBeEnabled();
    await page.getByTestId("regenerate-groups-btn").click();
    await expect(page.getByTestId("bracket-group-card-1")).toBeVisible();

    const groupSection = page.getByTestId("tournament-groups-section");
    const groupMatches = groupSection.locator('[data-testid^="bracket-match-card-"]');
    await expect(groupMatches).toHaveCount(0);

    const toggleButtons = groupSection.locator('[data-testid^="toggle-group-matches-"]');
    const toggleCount = await toggleButtons.count();
    for (let tIdx = 0; tIdx < toggleCount; tIdx += 1) {
      await toggleButtons.nth(tIdx).click();
    }
    await expect(groupMatches).toHaveCount(6);

    // Save optional tableNumber & matchTime on first group match
    await groupMatches.nth(0).click();
    await expect(page.getByTestId("match-score-modal")).toBeVisible();
    await page.getByTestId("match-table-number-input").fill("3");
    await page.getByTestId("match-time-input").fill("14:30");
    await page.getByTestId("save-match-schedule-btn").click();
    await expect(page.getByTestId("match-score-modal")).toHaveCount(0);
    await expect(groupMatches.nth(0)).toContainText("Table 3");
    await expect(groupMatches.nth(0)).toContainText("14:30");

    for (let i = 0; i < 6; i += 1) {
      await groupMatches.nth(i).click();
      await expect(page.getByTestId("match-score-modal")).toBeVisible();
      await page.getByTestId("quick-win-p1-btn").click();
      await page.getByTestId("save-match-score-btn").click();
      await expect(page.getByTestId("match-score-modal")).toHaveCount(0);
    }

    await expect(page.getByTestId("regenerate-groups-btn")).toBeDisabled();

    await expect(page.getByTestId("bracket-group-card-1")).toHaveAttribute("data-completed", "true");
    await expect(page.getByTestId("bracket-group-card-2")).toHaveAttribute("data-completed", "true");
    await expect(page.getByTestId("group-completed-badge-1")).toBeVisible();
    await expect(page.getByTestId("group-completed-badge-2")).toBeVisible();

    // 7. Advance Top 2 per group to Crossover Knockout Bracket
    await expect(page.getByTestId("advance-knockout-btn")).toBeVisible();
    await page.getByTestId("advance-knockout-btn").click();

    const tree = page.getByTestId("tournament-bracket-tree");
    await expect(tree).toBeVisible();
    await expect(page.getByTestId("knockout-projected-banner")).toHaveCount(0);
    await expect(page.getByTestId("bracket-third-place-section")).toBeVisible();

    const sf1Card = tree.locator('[data-testid^="bracket-match-card-"]').nth(0);
    const sf2Card = tree.locator('[data-testid^="bracket-match-card-"]').nth(1);
    const finalCard = tree.locator('[data-testid^="bracket-match-card-"]').nth(2);
    const thirdPlaceCard = page
      .getByTestId("bracket-third-place-section")
      .locator('[data-testid^="bracket-match-card-"]')
      .first();

    // 8. Live Scoreboard integration on Semifinal 2
    await sf2Card.click();
    await expect(page.getByTestId("match-score-modal")).toBeVisible();
    await page.getByTestId("launch-scoreboard-btn").click();
    await expect(page.getByTestId("open-live-scoreboard-link")).toBeVisible();
    await expect(page.getByTestId("sync-scoreboard-btn")).toBeVisible();

    const liveHref = await page
      .getByTestId("open-live-scoreboard-link")
      .getAttribute("href");
    expect(liveHref).toBeTruthy();
    const sessionId = decodeURIComponent(liveHref!.split("/").pop()!);

    // Play 3 full sets of 11-0 for Side A in Best-of-5 and finish live scoreboard
    for (let pt = 0; pt < 33; pt += 1) {
      const ptRes = await request.post(
        `${MOCK_API_BASE}/scoreboard/sessions/${encodeURIComponent(sessionId)}/points`,
        { data: { scoringSide: "A", pointsDelta: 1 } }
      );
      expect(ptRes.ok()).toBeTruthy();
    }
    const finishRes = await request.post(
      `${MOCK_API_BASE}/scoreboard/sessions/${encodeURIComponent(sessionId)}/finish`,
      { data: {} }
    );
    expect(finishRes.ok()).toBeTruthy();

    await page.getByTestId("sync-scoreboard-btn").click();
    await expect(page.getByTestId("match-score-modal")).toHaveCount(0);
    await expect(sf2Card).toContainText("3");
    await expect(sf2Card).toContainText("0");

    // 9. Complete Semifinal 1, Final, and 3rd Place Match
    await sf1Card.click();
    await page.getByTestId("quick-win-p1-btn").click();
    await page.getByTestId("save-match-score-btn").click();
    await expect(page.getByTestId("match-score-modal")).toHaveCount(0);

    await finalCard.click();
    await page.getByTestId("quick-win-p1-btn").click();
    await page.getByTestId("save-match-score-btn").click();
    await expect(page.getByTestId("match-score-modal")).toHaveCount(0);

    await thirdPlaceCard.click();
    await page.getByTestId("quick-win-p1-btn").click();
    await page.getByTestId("save-match-score-btn").click();
    await expect(page.getByTestId("match-score-modal")).toHaveCount(0);

    // 10. Downstream correction guard: flip SF1 winner while Final/3rd are COMPLETED -> 409 warning + Reset Downstream
    await sf1Card.click();
    await expect(page.getByTestId("match-score-modal")).toBeVisible();
    await page.getByTestId("quick-win-p2-btn").click();
    await page.getByTestId("save-match-score-btn").click();

    await expect(page.getByTestId("downstream-guard-alert")).toBeVisible();
    await page.getByTestId("confirm-reset-downstream-btn").click();
    await expect(page.getByTestId("match-score-modal")).toHaveCount(0);

    // Final and 3rd Place should now show empty "-" set scores again (reset to PENDING)
    await expect(finalCard.locator(".font-mono")).toHaveText(["-", "-"]);
    await expect(thirdPlaceCard.locator(".font-mono")).toHaveText(["-", "-"]);

    // 11. Re-complete Final & 3rd Place after SF1 correction
    await finalCard.click();
    await page.getByTestId("quick-win-p1-btn").click();
    await page.getByTestId("save-match-score-btn").click();
    await expect(page.getByTestId("match-score-modal")).toHaveCount(0);

    await thirdPlaceCard.click();
    await page.getByTestId("quick-win-p1-btn").click();
    await page.getByTestId("save-match-score-btn").click();
    await expect(page.getByTestId("match-score-modal")).toHaveCount(0);

    // 12. One-click Publish to League Standings
    await expect(page.getByTestId("publish-bracket-banner")).toBeVisible();
    await page.getByTestId("publish-bracket-btn").click();
    await expect(page.getByTestId("publish-bracket-badge")).toBeVisible();

    // 13. Switch to Rankings tab & filter to stage_101 -> verify published podium
    await page.getByTestId("league-tab-rankings").click();
    await page.getByTestId("filter-stage-select").selectOption("stage_101");
    await page.getByTestId("filter-category-select").selectOption("cat_elite");
    await expect(page.getByTestId("league-podium")).toBeVisible();
    await expect(page.getByTestId("podium-slot-1")).toBeVisible();
    await expect(page.getByTestId("podium-slot-2")).toBeVisible();
    await expect(page.getByTestId("podium-slot-3")).toBeVisible();
  });
});
