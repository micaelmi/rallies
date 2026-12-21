import { expect, test } from "@playwright/test";

const MOCK_API_BASE = "http://127.0.0.1:4344/api/v1";

test.describe.serial("Club Announcements V1", () => {
  test.beforeEach(() => {
    test.setTimeout(90_000);
  });

  test("supports announcement creation, overview pinned banner, member notification deep-link, /app feed, visibility, archive, and delete", async ({
    page,
    request
  }) => {
    await request.post(`${MOCK_API_BASE}/e2e/community/reset`);

    // 1. Seed a club owned by user_e2e_1
    const clubRes = await request.post(`${MOCK_API_BASE}/clubs`, {
      data: {
        name: "Tigers Table Tennis",
        slug: "tigers-tt",
        description: "Competitive training and leagues.",
        email: "tigers@rallies.gg",
        country: "Brazil",
        state: "SP",
        city: "Sao Paulo",
        address: "Rua Vergueiro, 500"
      }
    });
    expect(clubRes.ok()).toBeTruthy();
    const club = (await clubRes.json()) as { id: string; slug: string };

    // 2. Second user (user_seed_2 / taken_player) joins and gets approved by owner
    await request.post(`${MOCK_API_BASE}/e2e/auth/switch-user`, {
      data: { userId: "user_seed_2" }
    });
    const joinRes = await request.post(`${MOCK_API_BASE}/clubs/${club.id}/join`);
    expect(joinRes.ok()).toBeTruthy();

    await request.post(`${MOCK_API_BASE}/e2e/auth/switch-user`, {
      data: { userId: "user_e2e_1" }
    });
    const approveRes = await request.put(
      `${MOCK_API_BASE}/clubs/${club.id}/members/user_seed_2`,
      {
        data: { action: "ACCEPT" }
      }
    );
    expect(approveRes.ok()).toBeTruthy();

    // 3. Owner posts a pinned MEMBERS_ONLY announcement (notifyMembers checked by default)
    await page.goto(`/en/clubs/${club.slug}`);
    await page.getByTestId("club-tab-announcements").click();
    await expect(page.getByTestId("club-announcement-composer")).toBeVisible();
    await page.getByTestId("announcement-composer-toggle").click();

    await page.getByTestId("announcement-title-input").fill("Friday Practice Moved");
    await page
      .getByTestId("announcement-content-input")
      .fill("Training starts at 19:00 https://rallies.gg/info");
    await page.getByTestId("announcement-pin-checkbox").check();
    await page.getByTestId("announcement-submit-btn").click();

    await expect(page.getByTestId("announcement-success")).toBeVisible();
    await expect(page.getByTestId("announcement-title-input")).toHaveCount(0);
    const firstCard = page.getByTestId("announcement-card-cann_1");
    await expect(firstCard).toBeVisible();
    await expect(firstCard).toContainText("Friday Practice Moved");
    await expect(firstCard.getByText("Members Only", { exact: true })).toBeVisible();
    await expect(firstCard.getByText("Pinned", { exact: true })).toBeVisible();

    // 4. Owner also posts a PUBLIC announcement
    await page.getByTestId("announcement-composer-toggle").click();
    await page.getByTestId("announcement-title-input").fill("Open Saturday Friendly");
    await page
      .getByTestId("announcement-content-input")
      .fill("Visitors welcome from 10:00.");
    await page.getByTestId("announcement-visibility-select").selectOption("PUBLIC");
    await page.getByTestId("announcement-notify-checkbox").uncheck();
    await page.getByTestId("announcement-submit-btn").click();
    await expect(page.getByText("Open Saturday Friendly")).toBeVisible();

    // 5. Switch to Overview tab -> pinned announcement banner appears and links back
    await page.getByTestId("club-tab-overview").click();
    const banner = page.getByTestId("club-pinned-announcement-banner");
    await expect(banner).toBeVisible();
    await expect(banner).toContainText("Friday Practice Moved");
    await page.getByTestId("club-pinned-banner-cta").click();
    await expect(page.getByTestId("club-announcements-panel")).toBeVisible();
    await expect(page).toHaveURL(/\?tab=announcements&announcementId=.+/);

    // 6. Active member (user_seed_2) sees notification, deep-links to Announcements tab, and sees /app 2-column layout + /clubs My Club section
    await request.post(`${MOCK_API_BASE}/e2e/auth/switch-user`, {
      data: { userId: "user_seed_2" }
    });
    await page.goto("/en/app");
    const myClubsSection = page.getByTestId("app-my-clubs-section");
    await expect(myClubsSection).toBeVisible();
    await expect(myClubsSection).toContainText("Tigers Table Tennis");

    const appFeed = page.getByTestId("app-club-announcements-section");
    await expect(appFeed).toBeVisible();
    await expect(page.getByTestId("app-club-announcements-scroll")).toBeVisible();
    await expect(appFeed).toContainText("Friday Practice Moved");
    await expect(appFeed).toContainText("Open Saturday Friendly");

    // Verify /clubs renders highlighted My Club section before Discover Table Tennis Clubs
    await page.goto("/en/clubs");
    const myClubDirectorySection = page.getByTestId("my-clubs-section");
    await expect(myClubDirectorySection).toBeVisible();
    await expect(myClubDirectorySection).toContainText("My Club");
    await expect(page.getByTestId(`my-club-card-${club.slug}`)).toBeVisible();

    await page.goto("/en/app");

    await expect(page.getByTestId("notification-unread-badge")).toHaveText("2");
    await page.getByTestId("notification-bell-trigger").click();
    const popover = page.getByTestId("notification-popover");
    await expect(popover).toContainText("Friday Practice Moved");
    await popover
      .getByRole("link", { name: /Club announcement from Tigers Table Tennis/i })
      .click();

    await expect(page.getByTestId("club-announcements-panel")).toBeVisible();
    await expect(page.getByTestId("club-announcement-composer")).toHaveCount(0);
    await expect(page.getByText("Friday Practice Moved")).toBeVisible();
    await expect(page.getByText("Open Saturday Friendly")).toBeVisible();

    // 7. Non-member visitor (user_seed_1) sees ONLY PUBLIC announcement
    await request.post(`${MOCK_API_BASE}/e2e/auth/switch-user`, {
      data: { userId: "user_seed_1" }
    });
    await page.goto(`/en/clubs/${club.slug}?tab=announcements`);
    await expect(page.getByText("Open Saturday Friendly")).toBeVisible();
    await expect(page.getByText("Friday Practice Moved")).toHaveCount(0);

    // 8. Owner edits, archives, unarchives, and permanently deletes an announcement
    await request.post(`${MOCK_API_BASE}/e2e/auth/switch-user`, {
      data: { userId: "user_e2e_1" }
    });
    await page.goto(`/en/clubs/${club.slug}?tab=announcements`);

    await page.getByTestId("announcement-edit-btn-cann_1").click();
    await page
      .getByTestId("announcement-edit-title-cann_1")
      .fill("Friday Practice at 19:30");
    await page.getByTestId("announcement-edit-save-cann_1").click();
    await expect(page.getByText("Friday Practice at 19:30")).toBeVisible();

    // Archive cann_1 -> disappears from Published, visible under Archived filter
    await page.getByTestId("announcement-archive-btn-cann_1").click();
    await expect(page.getByText("Friday Practice at 19:30")).toHaveCount(0);

    await page.getByTestId("announcement-filter-archived").click();
    await expect(page.getByText("Friday Practice at 19:30")).toBeVisible();

    // Delete archived announcement
    await page.getByTestId("announcement-delete-btn-cann_1").click();
    await page.getByTestId("announcement-confirm-delete-btn-cann_1").click();
    await expect(page.getByText("Friday Practice at 19:30")).toHaveCount(0);
  });
});
