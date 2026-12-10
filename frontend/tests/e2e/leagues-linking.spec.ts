import { expect, test } from "@playwright/test";

const MOCK_API_BASE = "http://127.0.0.1:4344/api/v1";

test.describe.serial("Leagues & Tournaments Part 2 — Profile Linking & Invitations", () => {
  test.beforeEach(() => {
    test.setTimeout(90_000);
  });

  test("invites via autocomplete, accepts on /app, and shows verified singles/doubles standings & podiums on /profiles/[username]", async ({
    page,
    request
  }) => {
    await request.post(`${MOCK_API_BASE}/e2e/leagues/reset`, {
      data: { walletBalance: 1000 }
    });

    await page.goto("/en/leagues/liga-nipo-brasileira");
    await page.getByTestId("league-tab-organizer").click();
    await page.getByTestId("toggle-organizer-merge-card").click();
    await expect(page.getByTestId("canonical-roster-list")).toBeVisible();

    // Invite @e2e_player to canonical Rafael Mendes via debounced autocomplete
    const inviteInput = page.getByTestId("roster-invite-lp_rafael-input");
    await inviteInput.click();
    await inviteInput.fill("e2e");
    await expect(
      page.getByTestId("roster-invite-lp_rafael-option-e2e_player")
    ).toBeVisible({ timeout: 10_000 });
    await page.getByTestId("roster-invite-lp_rafael-option-e2e_player").click();
    await page.getByTestId("roster-invite-btn-lp_rafael").click();

    await expect(page.getByTestId("roster-status-badge-lp_rafael")).toContainText(
      "Invite Pending"
    );
    await expect(
      page.getByTestId("roster-linked-username-lp_rafael")
    ).toContainText("@e2e_player");

    // Invited user opens /app dashboard -> sees banner and accepts
    await page.goto("/en/app");
    const banner = page.getByTestId("league-invites-banner");
    await expect(banner).toBeVisible();
    await expect(banner).toContainText("Rafael Mendes");

    await banner.locator('[data-testid^="accept-invite-btn-"]').first().click();
    await expect(page.getByTestId("league-invite-feedback")).toBeVisible();

    // Visit /profiles/e2e_player -> Verified Leagues & Rankings section shows singles + doubles cards & podiums
    await page.goto("/en/profiles/e2e_player");
    const section = page.getByTestId("profile-leagues-section");
    await expect(section).toBeVisible();

    const eliteCard = page.getByTestId(
      "profile-league-card-liga-nipo-brasileira-ELITE_M"
    );
    await expect(eliteCard).toBeVisible();
    await expect(eliteCard).toContainText("255 pts");
    await expect(eliteCard).toContainText("2ª Etapa — Campinas");

    const doublesCard = page.getByTestId(
      "profile-league-card-liga-nipo-brasileira-DUPLAS_MISTA"
    );
    await expect(doublesCard).toBeVisible();
    await expect(doublesCard).toContainText("150 pts");
    await expect(doublesCard).toContainText("Camila Ferreira");
  });

  test("handles 409 already-linked conflict with Prepare Merge prompt, Decline keeping standings, and Unlink/Re-invite", async ({
    page,
    request
  }) => {
    await request.post(`${MOCK_API_BASE}/e2e/leagues/reset`, {
      data: { walletBalance: 1000 }
    });

    // Link & accept lp_rafael cleanly first
    await page.goto("/en/leagues/liga-nipo-brasileira");
    await page.getByTestId("league-tab-organizer").click();
    await page.getByTestId("toggle-organizer-merge-card").click();
    await page.getByTestId("roster-invite-lp_rafael-input").fill("e2e_player");
    await page.getByTestId("roster-invite-btn-lp_rafael").click();
    await expect(page.getByTestId("roster-status-badge-lp_rafael")).toContainText(
      "Invite Pending"
    );

    await page.goto("/en/profiles/me");
    const meBanner = page.getByTestId("league-invites-banner");
    await expect(meBanner).toBeVisible();
    await meBanner.locator('[data-testid^="accept-invite-btn-"]').first().click();
    await expect(page.getByTestId("league-invite-feedback")).toBeVisible();

    // Back in Setup: inviting already-linked @e2e_player on lp_lucas triggers 409 + Prepare Merge button
    await page.goto("/en/leagues/liga-nipo-brasileira");
    await page.getByTestId("league-tab-organizer").click();
    await page.getByTestId("toggle-organizer-merge-card").click();
    await page.getByTestId("roster-invite-lp_lucas-input").fill("e2e_player");
    await page.getByTestId("roster-invite-btn-lp_lucas").click();

    const alertBox = page.getByTestId("already-linked-alert");
    await expect(alertBox).toBeVisible();
    await expect(alertBox).toContainText("Rafael Mendes");

    await page.getByTestId("prepare-merge-from-conflict-btn").click();
    await expect(page.getByTestId("merge-source-select")).toHaveValue("lp_lucas");
    await expect(page.getByTestId("merge-target-select")).toHaveValue("lp_rafael");
    await expect(page.getByTestId("merge-preview-box")).toBeVisible();

    // Unlink lp_rafael -> reverts to Unlinked and allows inviting lp_camila
    await page.getByTestId("roster-unlink-btn-lp_rafael").click();
    await expect(page.getByTestId("roster-status-badge-lp_rafael")).toContainText(
      "Unlinked"
    );

    await page.getByTestId("roster-invite-lp_camila-input").fill("e2e_player");
    await page.getByTestId("roster-invite-btn-lp_camila").click();
    await expect(page.getByTestId("roster-status-badge-lp_camila")).toContainText(
      "Invite Pending"
    );

    // Decline invite on /app -> disappears cleanly without erasing standings
    await page.goto("/en/app");
    const declineBanner = page.getByTestId("league-invites-banner");
    await expect(declineBanner).toContainText("Camila Ferreira");
    await declineBanner.locator('[data-testid^="decline-invite-btn-"]').first().click();
    await expect(page.getByTestId("league-invite-feedback")).toBeVisible();

    await page.goto("/en/leagues/liga-nipo-brasileira");
    await expect(page.getByTestId("standings-row-lp_lucas")).toContainText("Lucas Sato");
    await page.getByTestId("league-tab-organizer").click();
    await page.getByTestId("toggle-organizer-merge-card").click();
    await expect(page.getByTestId("roster-status-badge-lp_camila")).toContainText(
      "Declined"
    );
    await expect(page.getByTestId("roster-invite-btn-lp_camila")).toBeVisible();
  });
});
