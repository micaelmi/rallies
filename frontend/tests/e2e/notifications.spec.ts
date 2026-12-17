import { expect, test } from "@playwright/test";

const MOCK_API_BASE = "http://127.0.0.1:4344/api/v1";

test.describe.serial("Notifications System — Bell Popover & Inbox", () => {
  test.beforeEach(() => {
    test.setTimeout(90_000);
  });

  test("shows unread badge, handles inline club join approval/decline, mark read, mark all read, filter tabs, and dismiss", async ({
    page,
    request
  }) => {
    await request.post(`${MOCK_API_BASE}/e2e/notifications/reset`);

    await request.post(`${MOCK_API_BASE}/e2e/notifications/seed`, {
      data: {
        items: [
          {
            userId: "user_e2e_1",
            actorUserId: "user_seed_2",
            type: "NEW_FOLLOWER",
            actionStatus: "NONE",
            entityType: "USER_FOLLOW",
            entityId: "user_seed_2",
            dedupeKey: "follow:user_seed_2->user_e2e_1",
            payload: { targetUsername: "e2e_player" }
          },
          {
            userId: "user_e2e_1",
            actorUserId: "user_seed_1",
            type: "CLUB_ANNOUNCEMENT",
            actionStatus: "NONE",
            entityType: "CLUB_ANNOUNCEMENT",
            entityId: "ann_1",
            payload: {
              clubId: "club_mod_e2e_1",
              clubSlug: "clube-paulistano",
              clubName: "Clube Paulistano",
              announcementTitle: "Saturday training schedule updated"
            }
          },
          {
            userId: "user_e2e_1",
            actorUserId: "user_seed_2",
            type: "CLUB_JOIN_REQUEST",
            actionStatus: "PENDING",
            entityType: "CLUB_MEMBER",
            entityId: "club_mod_e2e_1:user_seed_2",
            dedupeKey: "club_join_req:club_mod_e2e_1:user_seed_2",
            payload: {
              clubId: "club_mod_e2e_1",
              clubSlug: "clube-paulistano",
              clubName: "Clube Paulistano",
              requesterUserId: "user_seed_2",
              requesterName: "Taken Player",
              requesterUsername: "taken_player"
            }
          }
        ]
      }
    });

    await page.goto("/en/app");

    // Top bar bell badge shows 3 unread
    const badge = page.getByTestId("notification-unread-badge");
    await expect(badge).toHaveText("3");

    // Open bell popover -> see seeded items and approve club join request inline
    await page.getByTestId("notification-bell-trigger").click();
    const popover = page.getByTestId("notification-popover");
    await expect(popover).toBeVisible();
    await expect(popover).toContainText("Taken Player requested to join Clube Paulistano.");
    await expect(popover).toContainText("Saturday training schedule updated");

    await popover.locator('[data-testid^="notification-accept-"]').first().click();
    await expect(popover.getByTestId("notification-feedback")).toBeVisible();
    await expect(badge).toHaveText("2");

    // Navigate to full inbox via "View all"
    await page.getByTestId("notification-view-all").click();
    await expect(page).toHaveURL(/\/en\/notifications$/, { timeout: 15_000 });

    const inbox = page.getByTestId("notifications-inbox");
    await expect(inbox).toBeVisible();

    // Filter Unread -> shows 2 unread items (accepted join request moved to read)
    await page.getByTestId("notifications-filter-unread").click();
    await expect(inbox.locator('[data-testid^="notification-item-"]')).toHaveCount(2);

    // Mark one unread notification read -> disappears from Unread filter and badge updates to 1
    await inbox.locator('[data-testid^="notification-mark-read-"]').first().click();
    await expect(inbox.locator('[data-testid^="notification-item-"]')).toHaveCount(1);
    await expect(badge).toHaveText("1");

    // Mark all read -> empty unread state, badge gone
    await page.getByTestId("notifications-inbox-mark-all-read").click();
    await expect(page.getByTestId("notifications-empty")).toBeVisible();
    await expect(badge).toHaveCount(0);

    // Switch back to All -> shows 3 items and allows dismissing one
    await page.getByTestId("notifications-filter-all").click();
    await expect(inbox.locator('[data-testid^="notification-item-"]')).toHaveCount(3);
    await inbox.locator('[data-testid^="notification-delete-"]').first().click();
    await expect(inbox.locator('[data-testid^="notification-item-"]')).toHaveCount(2);
  });

  test("renders notification popover completely inside mobile viewport bounds", async ({
    page,
    request
  }) => {
    await request.post(`${MOCK_API_BASE}/e2e/notifications/reset`);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/en/app");

    await page.getByTestId("notification-bell-trigger").click();
    const popover = page.getByTestId("notification-popover");
    await expect(popover).toBeVisible();

    const box = await popover.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(390);
  });
});
