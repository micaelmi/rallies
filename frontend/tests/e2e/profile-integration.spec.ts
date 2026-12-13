import { expect, test } from "@playwright/test";

const MOCK_API_BASE = "http://127.0.0.1:4344/api/v1";

test.describe.serial("Profile Integration — Leagues, Standalone Tournaments, Clubs & Privacy", () => {
  test.beforeEach(() => {
    test.setTimeout(90_000);
  });

  test("removes Match History card, auto-imports leagues on @username link, displays clubs, and supports owner visibility toggles", async ({
    page,
    request
  }) => {
    await request.post(`${MOCK_API_BASE}/e2e/community/reset`);
    await request.post(`${MOCK_API_BASE}/e2e/leagues/reset`, {
      data: { walletBalance: 1000, autoImportTournamentResults: true, showClubsOnProfile: true }
    });

    // Seed an active club owned by user_e2e_1
    const clubRes = await request.post(`${MOCK_API_BASE}/clubs`, {
      data: {
        name: "Rallies Spin Club",
        slug: "rallies-spin-club",
        description: "E2E table tennis club",
        email: "club@rallies.gg",
        country: "Brazil",
        state: "SP",
        city: "Sao Paulo",
        address: "Av. Paulista, 1000"
      }
    });
    expect(clubRes.ok()).toBeTruthy();
    const club = (await clubRes.json()) as { id: string };

    // Link Rafael Mendes in Liga Nipo-Brasileira with autoImportTournamentResults: true (should auto-accept immediately)
    await page.goto("/en/leagues/liga-nipo-brasileira");
    await page.getByTestId("league-tab-organizer").click();
    await page.getByTestId("toggle-organizer-merge-card").click();
    await page.getByTestId("roster-invite-lp_rafael-input").fill("e2e_player");
    await page.getByTestId("roster-invite-btn-lp_rafael").click();
    await expect(page.getByTestId("roster-status-badge-lp_rafael")).toContainText(
      "Verified Profile"
    );
    await expect(page.getByTestId("roster-linked-username-lp_rafael")).toContainText(
      "@e2e_player"
    );

    // Open public profile for e2e_player
    await page.goto("/en/profiles/e2e_player");

    // Match History card must not exist on the profile activity grid
    await expect(
      page
        .getByTestId("profile-clubs-section")
        .locator("..")
        .getByText("Match History", { exact: true })
    ).toHaveCount(0);
    await expect(page.getByText("No public matches recorded yet.")).toHaveCount(0);

    // Verified League & Club cards render immediately
    const singlesCard = page.getByTestId("profile-league-card-liga-nipo-brasileira-ELITE_M");
    await expect(singlesCard).toBeVisible();
    await expect(singlesCard).toContainText("255 pts");

    const clubCard = page.getByTestId("profile-club-card-rallies-spin-club");
    await expect(clubCard).toBeVisible();
    await expect(clubCard).toContainText("Rallies Spin Club");
    await expect(clubCard).toContainText("Owner");

    // Owner per-item Hide/Show toggle on League card
    await singlesCard.getByTestId("toggle-league-visibility-lp_rafael").click();
    await expect(singlesCard).toContainText("Hidden on profile");
    await page.reload();
    await expect(
      page.getByTestId("profile-league-card-liga-nipo-brasileira-ELITE_M")
    ).toContainText("Hidden on profile");

    // Toggle back to Show on profile
    await page
      .getByTestId("profile-league-card-liga-nipo-brasileira-ELITE_M")
      .getByTestId("toggle-league-visibility-lp_rafael")
      .click();
    await expect(
      page.getByTestId("profile-league-card-liga-nipo-brasileira-ELITE_M")
    ).not.toContainText("Hidden on profile");

    // Owner per-item Hide/Show toggle on Club card
    await page.getByTestId(`toggle-club-visibility-${club.id}`).click();
    await expect(clubCard).toContainText("Hidden on profile");

    // Update profile-level preferences via inline Edit Profile form
    await page.getByTestId("public-profile-edit-toggle").click();
    await expect(page.getByTestId("profile-auto-import-toggle")).toBeChecked();
    await expect(page.getByTestId("profile-show-clubs-toggle")).toBeChecked();

    await page.getByTestId("profile-auto-import-toggle").uncheck();
    await page.getByTestId("profile-show-clubs-toggle").uncheck();
    await page.getByTestId("profile-save-btn").click();
    await expect(page.getByTestId("profile-clubs-hidden-banner")).toBeVisible();

    await page.reload();
    await expect(page.getByTestId("profile-clubs-hidden-banner")).toBeVisible();

    await page.getByTestId("public-profile-edit-toggle").click();
    await expect(page.getByTestId("profile-auto-import-toggle")).not.toBeChecked();
    await expect(page.getByTestId("profile-show-clubs-toggle")).not.toBeChecked();
  });

  test("links @username in standalone tournament setup wizard and shows tournament result on profile", async ({
    page,
    request
  }) => {
    await request.post(`${MOCK_API_BASE}/e2e/tournaments/reset`, {
      data: { walletBalance: 1000, autoImportTournamentResults: true }
    });

    // Create standalone tournament via API for focused wizard linking test
    const createRes = await request.post(`${MOCK_API_BASE}/tournaments`, {
      data: {
        name: "Copinha Rallies E2E",
        location: "Sao Paulo",
        visibility: "PUBLIC",
        initialCategoryName: "Open Singles",
        initialCategoryCode: "OPEN",
        initialMatchFormat: "SINGLES"
      }
    });
    expect(createRes.ok()).toBeTruthy();
    const created = (await createRes.json()) as { id: string };

    await page.goto(`/en/tournaments/${created.id}`);
    await expect(page.getByTestId("standalone-setup-wizard")).toBeVisible();

    // Add first participant linked via @username autocomplete
    await page.getByTestId("standalone-add-name-input").fill("E2E Player");
    await page.getByTestId("standalone-add-club-input").fill("Spin Club");
    const usernameInput = page.getByTestId("standalone-add-username-input");
    await usernameInput.fill("e2e_");
    await expect(page.getByTestId("standalone-add-username-option-e2e_player")).toBeVisible();
    await page.getByTestId("standalone-add-username-option-e2e_player").click();
    await page.getByTestId("standalone-add-participant-btn").click();
    await expect(page.getByTestId("standalone-participant-row-0")).toContainText("@e2e_player");

    // Add second guest participant without @username
    await page.getByTestId("standalone-add-name-input").fill("Guest Rival");
    await page.getByTestId("standalone-add-participant-btn").click();

    await page.getByTestId("standalone-save-participants-btn").click();

    // Check public profile Tournaments card shows linked standalone tournament & toggle works
    await page.goto("/en/profiles/e2e_player");
    const tournamentsSection = page.getByTestId("profile-tournaments-section");
    await expect(tournamentsSection).toBeVisible();
    await expect(tournamentsSection).toContainText("Copinha Rallies E2E");
    await expect(tournamentsSection).toContainText("Open Singles (OPEN)");

    const toggleBtn = tournamentsSection.locator('[data-testid^="toggle-tournament-visibility-"]').first();
    await toggleBtn.click();
    await expect(tournamentsSection).toContainText("Hidden on profile");
  });
});
