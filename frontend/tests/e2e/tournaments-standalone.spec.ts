import { expect, test } from "@playwright/test";

const MOCK_API_BASE = "http://127.0.0.1:4344/api/v1";

test.describe.serial("Standalone Tournaments Explorer, Full CRUD & Bracket Engine", () => {
  test.beforeEach(() => {
    test.setTimeout(120_000);
  });

  test("creates standalone tournament (100 coins), manages categories, plays groups+knockout+live scoreboard+podium, and deletes with confirmation", async ({
    page,
    request
  }) => {
    await request.post(`${MOCK_API_BASE}/e2e/tournaments/reset`, {
      data: { walletBalance: 1000 }
    });
    await request.post(`${MOCK_API_BASE}/e2e/scoreboard/reset`);

    // 1. Open /tournaments & verify seeded public tournament
    await page.goto("/en/tournaments");
    await expect(
      page.getByTestId("tournament-card-st_copa_sp")
    ).toBeVisible();

    // 2. Create standalone tournament (100 coins -> 900 remaining)
    await page.getByTestId("toggle-create-tournament-btn").click();
    await page
      .getByTestId("create-tournament-name-input")
      .fill("Torneio Verão 2026");
    await page
      .getByTestId("create-tournament-cat-name-input")
      .fill("Aberto Masculino");
    await page
      .getByTestId("create-tournament-cat-code-input")
      .fill("ABERTO_M");
    await page
      .getByTestId("create-tournament-cat-format-select")
      .selectOption("SINGLES");
    await page.getByTestId("create-tournament-submit-btn").click();

    await expect(page.getByTestId("tournament-created-banner")).toBeVisible();
    const balRes = await request.get(`${MOCK_API_BASE}/wallet/balance`);
    expect((await balRes.json()).balance).toBe(900);

    await page.getByTestId("open-created-tournament-link").click();
    await expect(page.getByTestId("tournament-detail-title")).toContainText(
      "Torneio Verão 2026",
      { timeout: 20_000 }
    );

    const createdUrl = page.url();

    // 3. Test back-to-tournaments link & return
    await page.getByTestId("back-to-tournaments-link").click();
    await expect(page).toHaveURL(/\/en\/tournaments$/, { timeout: 20_000 });
    await page.goto(createdUrl);

    // 4. Inline Edit Tournament
    await page.getByTestId("edit-tournament-toggle-btn").click();
    await page
      .getByTestId("edit-tournament-name-input")
      .fill("Torneio Verão Atualizado");
    await page.getByTestId("edit-tournament-save-btn").click();
    await expect(page.getByTestId("tournament-detail-title")).toContainText(
      "Torneio Verão Atualizado"
    );

    // 5. Categories CRUD (Collapsible section -> Quota & Paid 4th category -> Edit -> Delete)
    await expect(page.getByTestId("new-category-name-input")).toHaveCount(0);
    await page.getByTestId("toggle-categories-management-btn").click();
    await expect(page.getByTestId("categories-quota-banner")).toContainText("1/3 included");

    await page.getByTestId("new-category-name-input").fill("Feminino");
    await page.getByTestId("new-category-code-input").fill("FEM");
    await page.getByTestId("add-category-btn").click();
    await expect(page.getByTestId("categories-quota-banner")).toContainText("2/3 included");

    await page.getByTestId("new-category-name-input").fill("Veterano");
    await page.getByTestId("new-category-code-input").fill("VET");
    await page.getByTestId("add-category-btn").click();
    await expect(page.getByTestId("categories-quota-banner")).toContainText("3/3 included");
    await expect(page.getByTestId("extra-category-cost-badge")).toBeVisible();

    // Balance still 900 after 3 included categories; 4th category charges 25 coins -> 875
    const balBeforeExtra = await request.get(`${MOCK_API_BASE}/wallet/balance`);
    expect((await balBeforeExtra.json()).balance).toBe(900);

    await page.getByTestId("new-category-name-input").fill("Duplas Extra");
    await page.getByTestId("new-category-code-input").fill("DUP_EX");
    await page.getByTestId("add-category-btn").click();
    const catsPanel = page.getByTestId("tournament-categories-panel");
    await expect(catsPanel).toContainText("Duplas Extra");

    const balAfterExtra = await request.get(`${MOCK_API_BASE}/wallet/balance`);
    expect((await balAfterExtra.json()).balance).toBe(875);

    // Edit Feminino and remove temporary extra categories so primary category remains clean
    const femRow = catsPanel
      .locator('[data-testid^="standalone-category-row-"]')
      .filter({ hasText: "Feminino" })
      .first();
    const femId = (await femRow.getAttribute("data-testid"))!.replace(
      "standalone-category-row-",
      ""
    );

    await page.getByTestId(`edit-standalone-category-btn-${femId}`).click();
    await page
      .getByTestId(`edit-standalone-category-name-input-${femId}`)
      .fill("Feminino Absoluto");
    await page.getByTestId(`save-standalone-category-btn-${femId}`).click();
    await expect(catsPanel).toContainText("Feminino Absoluto");

    for (const label of ["Feminino Absoluto", "Veterano", "Duplas Extra"]) {
      const targetRow = catsPanel
        .locator('[data-testid^="standalone-category-row-"]')
        .filter({ hasText: label })
        .first();
      const targetId = (await targetRow.getAttribute("data-testid"))!.replace(
        "standalone-category-row-",
        ""
      );
      await page.getByTestId(`delete-standalone-category-btn-${targetId}`).click();
      await expect(page.getByTestId("confirm-delete-modal")).toBeVisible();
      await page.getByTestId("confirm-delete-confirm-btn").click();
      await expect(
        page.getByTestId(`standalone-category-row-${targetId}`)
      ).toHaveCount(0);
    }

    // Re-select primary category before Setup Wizard
    await page
      .getByTestId("tournament-category-select")
      .selectOption({ index: 0 });

    // 6. Configure Groups + Knockout on primary category & add 6 ad-hoc guest players
    await expect(page.getByTestId("standalone-setup-wizard")).toBeVisible();
    await page
      .getByTestId("standalone-format-select")
      .selectOption("GROUPS_AND_KNOCKOUT");
    await page.getByTestId("standalone-players-per-group-input").fill("3");
    await page.getByTestId("standalone-advancing-per-group-input").fill("2");
    await page.getByTestId("standalone-third-place-checkbox").check();

    const guests = [
      { name: "Alice", seed: "1" },
      { name: "Bruno", seed: "2" },
      { name: "Carla", seed: "" },
      { name: "Diego", seed: "" },
      { name: "Eduardo", seed: "" },
      { name: "Fernanda", seed: "" }
    ];
    for (const g of guests) {
      await page.getByTestId("standalone-add-name-input").fill(g.name);
      await page.getByTestId("standalone-add-seed-input").fill(g.seed);
      await page.getByTestId("standalone-add-participant-btn").click();
    }

    await expect(page.getByTestId("tournament-category-select")).toBeVisible();
    await expect(page.getByTestId("tournament-athlete-search-input")).toBeVisible();

    await page.getByTestId("standalone-generate-draw-btn").click();
    await expect(page.getByTestId("tournament-groups-section")).toBeVisible();

    // Projected Knockout Bracket is immediately visible with 1st/2nd Group placeholders
    await page.getByTestId("bracket-subtab-knockout").click();
    await expect(page.getByTestId("tournament-bracket-tree")).toBeVisible();
    await expect(page.getByTestId("knockout-projected-banner")).toBeVisible();
    await expect(page.getByTestId("tournament-bracket-tree")).toContainText("1st Group A");
    await expect(page.getByTestId("tournament-bracket-tree")).toContainText("2nd Group B");
    await page.getByTestId("bracket-subtab-groups").click();

    // Group matches start collapsed by default
    const groupCards = page
      .getByTestId("tournament-groups-section")
      .locator('[data-testid^="bracket-match-card-"]');
    await expect(groupCards).toHaveCount(0);

    // Check Competitors tab + Athlete Search
    await page.getByTestId("bracket-subtab-competitors").click();
    await expect(page.getByTestId("tournament-competitors-section")).toBeVisible();
    await page.getByTestId("tournament-athlete-search-input").fill("Alice");
    await expect(page.getByTestId("competitors-count-badge")).toContainText("Showing 1 of 6");
    await page.getByTestId("tournament-athlete-search-input").fill("");
    await expect(page.getByTestId("competitors-count-badge")).toContainText("6 competitors");
    await page.getByTestId("bracket-subtab-groups").click();

    // Regenerate groups works while no games are recorded
    await expect(page.getByTestId("regenerate-groups-btn")).toBeEnabled();
    await page.getByTestId("regenerate-groups-btn").click();
    await expect(page.getByTestId("tournament-groups-section")).toBeVisible();

    // Expand collapsible group matches
    const toggleButtons = page
      .getByTestId("tournament-groups-section")
      .locator('[data-testid^="toggle-group-matches-"]');
    const toggleCount = await toggleButtons.count();
    for (let tIdx = 0; tIdx < toggleCount; tIdx += 1) {
      await toggleButtons.nth(tIdx).click();
    }

    // 7. Set optional tableNumber & matchTime on first match, then score all 6 group matches
    expect(await groupCards.count()).toBe(6);

    await groupCards.nth(0).click();
    await expect(page.getByTestId("match-score-modal")).toBeVisible();
    await page.getByTestId("match-table-number-input").fill("3");
    await page.getByTestId("match-time-input").fill("14:30");
    await page.getByTestId("save-match-schedule-btn").click();
    await expect(page.getByTestId("match-score-modal")).toHaveCount(0);
    await expect(groupCards.nth(0)).toContainText("Table 3");
    await expect(groupCards.nth(0)).toContainText("14:30");

    for (let i = 0; i < 6; i += 1) {
      await groupCards.nth(i).click();
      await expect(page.getByTestId("match-score-modal")).toBeVisible();
      await page.getByTestId("quick-win-p1-btn").click();
      await page.getByTestId("save-match-score-btn").click();
      await expect(page.getByTestId("match-score-modal")).toHaveCount(0);
    }

    await expect(page.getByTestId("regenerate-groups-btn")).toBeDisabled();

    const groupContainers = page
      .getByTestId("tournament-groups-section")
      .locator('[data-testid^="bracket-group-card-"]');
    const groupContainerCount = await groupContainers.count();
    for (let gIdx = 0; gIdx < groupContainerCount; gIdx += 1) {
      await expect(groupContainers.nth(gIdx)).toHaveAttribute("data-completed", "true");
    }

    // 8. Advance to Knockout Crossover + 3rd Place
    await expect(page.getByTestId("advance-knockout-btn")).toBeVisible();
    await page.getByTestId("advance-knockout-btn").click();
    await expect(page.getByTestId("tournament-bracket-tree")).toBeVisible();
    await expect(page.getByTestId("knockout-projected-banner")).toHaveCount(0);
    await expect(page.getByTestId("bracket-third-place-section")).toBeVisible();

    const koSection = page.getByTestId("tournament-bracket-tree");
    const sf1Card = koSection
      .locator('[data-testid^="bracket-match-card-"]')
      .nth(0);
    const sf2Card = koSection
      .locator('[data-testid^="bracket-match-card-"]')
      .nth(1);
    const finalCard = koSection
      .locator('[data-testid^="bracket-match-card-"]')
      .nth(2);
    const thirdPlaceCard = page
      .getByTestId("bracket-third-place-section")
      .locator('[data-testid^="bracket-match-card-"]')
      .first();

    // 9. Live Scoreboard launch + finish + sync on SF2
    await sf2Card.click();
    await page.getByTestId("launch-scoreboard-btn").click();
    await expect(page.getByTestId("open-live-scoreboard-link")).toBeVisible();
    const liveHref = await page
      .getByTestId("open-live-scoreboard-link")
      .getAttribute("href");
    const sessionId = decodeURIComponent(liveHref!.split("/").pop()!);

    for (let pt = 0; pt < 33; pt += 1) {
      await request.post(
        `${MOCK_API_BASE}/scoreboard/sessions/${encodeURIComponent(sessionId)}/points`,
        { data: { scoringSide: "A", pointsDelta: 1 } }
      );
    }
    await request.post(
      `${MOCK_API_BASE}/scoreboard/sessions/${encodeURIComponent(sessionId)}/finish`,
      { data: {} }
    );

    await page.getByTestId("sync-scoreboard-btn").click();
    await expect(page.getByTestId("match-score-modal")).toHaveCount(0);

    // 10. Complete SF1, Final, 3rd place, then test downstream 409 guard & reset
    for (const card of [sf1Card, finalCard, thirdPlaceCard]) {
      await card.click();
      await page.getByTestId("quick-win-p1-btn").click();
      await page.getByTestId("save-match-score-btn").click();
      await expect(page.getByTestId("match-score-modal")).toHaveCount(0);
    }

    await sf1Card.click();
    await page.getByTestId("quick-win-p2-btn").click();
    await page.getByTestId("save-match-score-btn").click();
    await expect(page.getByTestId("downstream-guard-alert")).toBeVisible();
    await page.getByTestId("confirm-reset-downstream-btn").click();
    await expect(page.getByTestId("match-score-modal")).toHaveCount(0);

    for (const card of [finalCard, thirdPlaceCard]) {
      await card.click();
      await page.getByTestId("quick-win-p1-btn").click();
      await page.getByTestId("save-match-score-btn").click();
      await expect(page.getByTestId("match-score-modal")).toHaveCount(0);
    }

    // 11. Complete Tournament & verify Final Standings & Podium first tab
    await expect(page.getByTestId("complete-standalone-banner")).toBeVisible();
    await page.getByTestId("complete-standalone-btn").click();
    await expect(page.getByTestId("standalone-completed-badge")).toBeVisible();
    await expect(page.getByTestId("bracket-subtab-standings")).toBeVisible();
    const firstTabTestId = await page
      .locator('[data-testid^="bracket-subtab-"]')
      .first()
      .getAttribute("data-testid");
    expect(firstTabTestId).toBe("bracket-subtab-standings");
    await expect(page.getByTestId("standalone-podium-section")).toBeVisible();
    await expect(page.getByTestId("standalone-podium-row-1")).toBeVisible();
    await expect(page.getByTestId("standalone-podium-row-2")).toBeVisible();
    await expect(page.getByTestId("standalone-podium-row-3")).toBeVisible();
    await expect(page.getByTestId("tournament-standings-table")).toBeVisible();

    // 11b. Share Podium Modal & Canvas PNG preview + Post/Story toggle
    await page.getByTestId("share-podium-btn").click();
    await expect(page.getByTestId("podium-share-modal")).toBeVisible();
    const sharePreviewImg = page.getByTestId("podium-share-preview-img");
    await expect(sharePreviewImg).toBeVisible();
    await expect(sharePreviewImg).toHaveAttribute("src", /^data:image\/png;base64,/);
    await page.getByTestId("share-format-story").click();
    await expect(sharePreviewImg).toHaveAttribute("src", /^data:image\/png;base64,/);
    await expect(page.getByTestId("share-download-btn")).toBeEnabled();
    await expect(page.getByTestId("share-copy-link-btn")).toBeVisible();
    await expect(page.getByTestId("share-whatsapp-link")).toBeVisible();
    await expect(page.getByTestId("share-x-link")).toBeVisible();
    await page.getByTestId("close-podium-share-modal-btn").click();
    await expect(page.getByTestId("podium-share-modal")).toHaveCount(0);

    // Completed tournament locks adding new categories
    await expect(page.getByTestId("categories-locked-notice")).toBeVisible();
    await expect(page.getByTestId("add-category-btn")).toBeDisabled();

    // 12. Delete Standalone Tournament with confirmation modal
    await page.getByTestId("delete-tournament-btn").click();
    await expect(page.getByTestId("confirm-delete-modal")).toBeVisible();
    await expect(page.getByTestId("confirm-delete-target-name")).toContainText(
      "Torneio Verão Atualizado"
    );
    await page.getByTestId("confirm-delete-confirm-btn").click();
    await expect(page).toHaveURL(/\/en\/tournaments$/, { timeout: 20_000 });
  });
});
