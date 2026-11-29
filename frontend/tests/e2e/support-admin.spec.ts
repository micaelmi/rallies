import { expect, test } from "@playwright/test";

const MOCK_API_BASE = "http://127.0.0.1:4344/api/v1";

test.describe.serial("Support submission & Admin RBAC moderation portal", () => {
  test.beforeEach(() => {
    test.setTimeout(90_000);
  });

  test("standard user is redirected from /admin, submits support ticket, admin answers it and moderates a club, user sees Answered status", async ({
    page,
    request
  }) => {
    const resetRes = await request.post(`${MOCK_API_BASE}/e2e/support-admin/reset`);
    expect(resetRes.ok()).toBeTruthy();

    // Standard USER role cannot access /admin -> redirected to /en/app
    await page.goto("/en/admin");
    await expect(page).toHaveURL("/en/app", { timeout: 15000 });

    // Standard user submits feedback ticket on /en/support
    await page.goto("/en/support");
    await page.getByTestId("ticket-type-FEEDBACK").click();
    await page.getByTestId("support-subject").fill("Mobile touch zone feedback");
    await page
      .getByTestId("support-message")
      .fill("Would love an audible chime when deuce starts in singles.");
    await page.getByTestId("support-submit-btn").click();

    await expect(page.getByTestId("support-success-banner")).toBeVisible();
    const userTickets = page.getByTestId("support-tickets-list");
    await expect(userTickets).toContainText("Mobile touch zone feedback");
    await expect(userTickets).toContainText("Open");

    // Promote active mock user to PLATFORM_ADMIN and triage ticket + moderate club
    const roleRes = await request.post(`${MOCK_API_BASE}/e2e/auth/role`, {
      data: { role: "PLATFORM_ADMIN" }
    });
    expect(roleRes.ok()).toBeTruthy();

    await page.goto("/en/admin");
    await expect(page.getByTestId("admin-tickets-table")).toBeVisible({ timeout: 15000 });
    await expect(page.getByTestId("admin-tickets-table")).toContainText("Mobile touch zone feedback");

    await page.getByTestId("admin-ticket-status-ticket_e2e_1").selectOption("ANSWERED");
    await page
      .getByTestId("admin-ticket-note-ticket_e2e_1")
      .fill("Deuce cue added to the upcoming release.");
    await page.getByTestId("admin-ticket-save-ticket_e2e_1").click();

    await expect(page.getByTestId("admin-feedback-banner")).toContainText(
      "Ticket status updated."
    );

    // Moderate a club inside Admin Moderation tab
    await page.getByTestId("admin-tab-moderation").click();
    await expect(page.getByTestId("admin-moderation-list")).toContainText(
      "Clube Paulistano de Tênis de Mesa"
    );
    await page.getByTestId("admin-moderation-reason").fill("Duplicate club submission");
    await page.getByTestId("moderate-action-club_mod_e2e_1").click();
    await expect(page.getByTestId("moderate-entity-club_mod_e2e_1")).toContainText("ARCHIVED");

    // Verify audit log recorded both actions
    await page.getByTestId("admin-tab-audit").click();
    await expect(page.getByTestId("admin-audit-logs-list")).toContainText("CLUB_ARCHIVE");

    // Switch back to standard user and verify Answered status & note appear on /en/support
    await request.post(`${MOCK_API_BASE}/e2e/auth/role`, {
      data: { role: "USER" }
    });

    await page.goto("/en/support");
    const refreshedTickets = page.getByTestId("support-tickets-list");
    await expect(refreshedTickets).toContainText("Answered");
    await expect(refreshedTickets).toContainText("Deuce cue added to the upcoming release.");
  });

  test("user can unsend/cancel their own support ticket, hiding it from /support while admin sees Removed by User alert", async ({
    page,
    request
  }) => {
    await request.post(`${MOCK_API_BASE}/e2e/support-admin/reset`);

    await page.goto("/en/support");
    await page.getByTestId("support-subject").fill("Accidental duplicate question");
    await page
      .getByTestId("support-message")
      .fill("Please ignore this duplicate support request sent by mistake.");
    await page.getByTestId("support-submit-btn").click();

    await expect(page.getByTestId("support-success-banner")).toBeVisible();
    await expect(page.getByTestId("support-tickets-list")).toContainText(
      "Accidental duplicate question"
    );

    await page.getByTestId("support-cancel-btn-ticket_e2e_1").click();
    await page.getByTestId("support-cancel-confirm-ticket_e2e_1").click();

    await expect(page.getByTestId("support-cancelled-banner")).toBeVisible();
    await expect(page.getByTestId("support-ticket-card-ticket_e2e_1")).toHaveCount(0);

    // Promote to admin and inspect /en/admin
    await request.post(`${MOCK_API_BASE}/e2e/auth/role`, {
      data: { role: "PLATFORM_ADMIN" }
    });

    await page.goto("/en/admin");
    const adminTicket = page.getByTestId("admin-ticket-ticket_e2e_1");
    await expect(adminTicket).toBeVisible({ timeout: 15000 });
    await expect(adminTicket).toContainText("Accidental duplicate question");
    await expect(adminTicket).toContainText("Removed by User");
    await expect(page.getByTestId("admin-ticket-removed-notice-ticket_e2e_1")).toBeVisible();
  });
});
