import { expect, test } from "@playwright/test";

const MOCK_API_BASE = "http://127.0.0.1:4344/api/v1";

test.describe.serial("Leagues Full CRUD, Player Roster Search/Guards, and Navigation", () => {
  test.beforeEach(() => {
    test.setTimeout(120_000);
  });

  test("supports back button, Player Roster search/edit/unlinked-only delete, Season/Category/Stage/League CRUD with confirmation modals", async ({
    page,
    request
  }) => {
    await request.post(`${MOCK_API_BASE}/e2e/leagues/reset`, {
      data: { walletBalance: 1000 }
    });

    // Link Rafael Mendes to @e2e_player and accept so Rafael is PROTECTED from deletion
    const invRes = await request.post(
      `${MOCK_API_BASE}/leagues/league_nipo/players/lp_rafael/invite`,
      { data: { username: "e2e_player" } }
    );
    expect(invRes.ok()).toBeTruthy();
    const invBody = (await invRes.json()) as { invite: { id: string } };
    const accRes = await request.post(
      `${MOCK_API_BASE}/leagues/invites/${invBody.invite.id}/respond`,
      { data: { action: "ACCEPT" } }
    );
    expect(accRes.ok()).toBeTruthy();

    // 1. Back button on league detail returns to /leagues
    await page.goto("/en/leagues/liga-nipo-brasileira");
    await expect(page.getByTestId("league-detail-header")).toBeVisible();
    await expect(page.getByTestId("back-to-leagues-link")).toBeVisible();
    await page.getByTestId("back-to-leagues-link").click();
    await expect(page).toHaveURL(/\/en\/leagues$/, { timeout: 20_000 });

    // Return to league detail and open Organizer Console
    await page.goto("/en/leagues/liga-nipo-brasileira");
    await page.getByTestId("league-tab-organizer").click();
    await expect(page.getByTestId("organizer-setup-panel")).toBeVisible();

    // 2. Player Roster heading + Search + Edit + Linked Delete Guard + Unlinked Delete Modal
    await page.getByTestId("toggle-organizer-merge-card").click();
    await expect(
      page.getByRole("heading", { name: "Player Roster" })
    ).toBeVisible();

    await page.getByTestId("roster-search-input").fill("Rafael");
    await expect(page.getByTestId("roster-player-row-lp_rafael")).toBeVisible();
    await expect(
      page.getByTestId("roster-player-row-lp_kenji_dup")
    ).toHaveCount(0);
    await page.getByTestId("roster-search-input").fill("");

    // Linked player's delete button must be disabled
    await expect(
      page.getByTestId("roster-delete-btn-lp_rafael")
    ).toBeDisabled();

    // Unlinked player edit + delete with ConfirmDeleteModal
    await page.getByTestId("roster-edit-btn-lp_kenji_dup").click();
    await page
      .getByTestId("roster-edit-name-input-lp_kenji_dup")
      .fill("Kenji Duplicado");
    await page
      .getByTestId("roster-edit-club-input-lp_kenji_dup")
      .fill("Santos TM");
    await page.getByTestId("roster-save-btn-lp_kenji_dup").click();
    await expect(page.getByTestId("roster-player-row-lp_kenji_dup")).toContainText(
      "Kenji Duplicado"
    );

    await page.getByTestId("roster-delete-btn-lp_kenji_dup").click();
    await expect(page.getByTestId("confirm-delete-modal")).toBeVisible();
    await expect(page.getByTestId("confirm-delete-target-name")).toContainText(
      "Kenji Duplicado"
    );
    await page.getByTestId("confirm-delete-confirm-btn").click();
    await expect(
      page.getByTestId("roster-player-row-lp_kenji_dup")
    ).toHaveCount(0);

    // 3. Season CRUD (Create -> Edit -> Delete)
    await page.getByTestId("toggle-organizer-card-seasons").click();
    await page.getByTestId("new-season-name-input").fill("2027");
    await page.getByTestId("add-season-btn").click();
    const seasonsList = page.getByTestId("seasons-management-list");
    await expect(seasonsList).toContainText("2027");

    const newSeasonRow = seasonsList
      .locator('[data-testid^="season-row-"]')
      .filter({ hasText: "2027" })
      .first();
    const newSeasonTestId = await newSeasonRow.getAttribute("data-testid");
    const newSeasonId = newSeasonTestId!.replace("season-row-", "");

    await page.getByTestId(`edit-season-btn-${newSeasonId}`).click();
    await page
      .getByTestId(`edit-season-name-input-${newSeasonId}`)
      .fill("2027 Temporada");
    await page.getByTestId(`save-season-btn-${newSeasonId}`).click();
    await expect(seasonsList).toContainText("2027 Temporada");

    await page.getByTestId(`delete-season-btn-${newSeasonId}`).click();
    await expect(page.getByTestId("confirm-delete-modal")).toBeVisible();
    await page.getByTestId("confirm-delete-confirm-btn").click();
    await expect(
      page.getByTestId(`season-row-${newSeasonId}`)
    ).toHaveCount(0);

    // 4. Category CRUD (Create -> Edit -> Delete)
    await page.getByTestId("new-category-code-input").fill("VET_40");
    await page.getByTestId("new-category-name-input").fill("Veteranos 40+");
    await page.getByTestId("add-category-btn").click();

    const catsList = page.getByTestId("categories-management-list");
    await expect(catsList).toContainText("Veteranos 40+");
    const newCatRow = catsList
      .locator('[data-testid^="category-row-"]')
      .filter({ hasText: "Veteranos 40+" })
      .first();
    const newCatId = (await newCatRow.getAttribute("data-testid"))!.replace(
      "category-row-",
      ""
    );

    await page.getByTestId(`edit-category-btn-${newCatId}`).click();
    await page
      .getByTestId(`edit-category-name-input-${newCatId}`)
      .fill("Veteranos 45+");
    await page.getByTestId(`save-category-btn-${newCatId}`).click();
    await expect(catsList).toContainText("Veteranos 45+");

    await page.getByTestId(`delete-category-btn-${newCatId}`).click();
    await expect(page.getByTestId("confirm-delete-modal")).toBeVisible();
    await page.getByTestId("confirm-delete-confirm-btn").click();
    await expect(page.getByTestId(`category-row-${newCatId}`)).toHaveCount(0);

    // 5. Stage CRUD + Quick Jump to Brackets & Groups
    await page.getByTestId("toggle-organizer-card-stages").click();
    await page.getByTestId("create-stage-number-input").fill("3");
    await page.getByTestId("create-stage-name-input").fill("Copa Litoral");
    await page
      .getByTestId("create-stage-mode-select")
      .selectOption("MANAGED_BRACKET");
    await page.getByTestId("create-stage-submit-btn").click();
    await expect(page.getByTestId("stage-created-banner")).toBeVisible();

    const stagesList = page.getByTestId("stages-management-list");
    await expect(stagesList).toContainText("Copa Litoral");
    const newStageRow = stagesList
      .locator('[data-testid^="stage-row-"]')
      .filter({ hasText: "Copa Litoral" })
      .first();
    const newStageId = (await newStageRow.getAttribute("data-testid"))!.replace(
      "stage-row-",
      ""
    );

    await page.getByTestId(`edit-stage-btn-${newStageId}`).click();
    await page
      .getByTestId(`edit-stage-name-input-${newStageId}`)
      .fill("Copa Litoral Editada");
    await page.getByTestId(`save-stage-btn-${newStageId}`).click();
    await expect(stagesList).toContainText("Copa Litoral Editada");

    // Quick jump to Brackets workspace
    await page.getByTestId(`open-stage-brackets-btn-${newStageId}`).click();
    await expect(page.getByTestId("tournament-bracket-workspace")).toBeVisible();
    await expect(page.getByTestId("bracket-stage-select")).toHaveValue(
      newStageId
    );

    // Back to Organizer Console to delete stage
    await page.getByTestId("league-tab-organizer").click();
    await page.getByTestId("toggle-organizer-card-stages").click();
    await page.getByTestId(`delete-stage-btn-${newStageId}`).click();
    await expect(page.getByTestId("confirm-delete-modal")).toBeVisible();
    await page.getByTestId("confirm-delete-confirm-btn").click();
    await expect(page.getByTestId(`stage-row-${newStageId}`)).toHaveCount(0);

    // 6. League Edit + Delete with confirmation modal
    await page.getByTestId("toggle-organizer-card-billing").click();
    await page.getByTestId("edit-league-toggle-btn").click();
    await page
      .getByTestId("edit-league-name-input")
      .fill("Liga Nipo Renovada");
    await page.getByTestId("edit-league-save-btn").click();
    await expect(page.getByTestId("league-detail-header")).toContainText(
      "Liga Nipo Renovada"
    );

    await page.getByTestId("delete-league-btn").click();
    await expect(page.getByTestId("confirm-delete-modal")).toBeVisible();
    await expect(page.getByTestId("confirm-delete-target-name")).toContainText(
      "Liga Nipo Renovada"
    );
    await page.getByTestId("confirm-delete-confirm-btn").click();
    await expect(page).toHaveURL(/\/en\/leagues$/, { timeout: 20_000 });
  });
});
