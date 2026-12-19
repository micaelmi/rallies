import { expect, test } from "@playwright/test";

const MOCK_API_BASE = "http://127.0.0.1:4344/api/v1";

test.describe("Clubs & Events Community E2E journey", () => {
  test.describe.configure({ mode: "serial" });

  test.beforeEach(async ({ request }) => {
    await request.post(`${MOCK_API_BASE}/e2e/community/reset`);
  });

  test("creates club, requests membership as another user, and owner accepts request", async ({
    page,
    request
  }) => {
    await page.goto("/en/clubs", { waitUntil: "networkidle" });
    await expect(
      page.getByRole("heading", { name: "Discover Table Tennis Clubs" })
    ).toBeVisible();

    await page.getByRole("link", { name: "Create Club" }).click();
    await page.waitForURL("**/en/clubs/create");
    await expect(
      page.getByText("Creating a club costs 50 Coins from your wallet.")
    ).toBeVisible();

    await page
      .getByPlaceholder("e.g. Pinheiros Table Tennis")
      .fill("Pinheiros Spin Club");
    await page
      .getByPlaceholder("club@example.com")
      .fill("contact@pinheiros.example.com");
    await page.getByPlaceholder("SP").fill("SP");
    await page.getByPlaceholder("Sao Paulo").fill("Sao Paulo");
    await page
      .getByPlaceholder("Rua Hans Nobiling, 100")
      .fill("Rua Hans Nobiling, 100");
    await page
      .getByPlaceholder("Describe tables, training schedule, and community vibe...")
      .fill("Competitive table tennis club in Sao Paulo.");

    await page.getByRole("button", { name: "Create Club (50 Coins)" }).click();

    await expect(
      page.getByRole("heading", { name: "Pinheiros Spin Club" })
    ).toBeVisible({ timeout: 10_000 });

    // Switch active E2E user to another player and request membership
    await request.post(`${MOCK_API_BASE}/e2e/auth/switch-user`, {
      data: { userId: "user_e2e_2" }
    });

    await page.getByRole("link", { name: "View Club" }).first().click();
    await page.waitForURL("**/en/clubs/**");
    await expect(page.getByText("Not a Member")).toBeVisible();

    await page.getByRole("button", { name: "Request to Join" }).click();
    await expect(page.getByText("Request Pending")).toBeVisible({
      timeout: 10_000
    });

    // Switch back to owner and accept membership request
    await request.post(`${MOCK_API_BASE}/e2e/auth/switch-user`, {
      data: { userId: "user_e2e_1" }
    });
    await page.reload({ waitUntil: "networkidle" });

    await expect(page.getByText("Owner").first()).toBeVisible();
    await page.getByRole("button", { name: "Accept" }).click();

    await expect(page.getByText("2 members")).toBeVisible({
      timeout: 10_000
    });

    // Discover club via search filter
    await page.goto("/en/clubs", { waitUntil: "networkidle" });
    await page.getByPlaceholder("Filter by club name...").fill("Pinheiros");
    await page.getByRole("button", { name: "Search" }).click();
    await expect(
      page.getByRole("heading", { name: "Pinheiros Spin Club" })
    ).toBeVisible();
  });

  test("organizer drafts, publishes, and boosts an event, then player discovers it by city on mobile", async ({
    page
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });

    await page.goto("/en/events/create", { waitUntil: "networkidle" });
    await expect(
      page.getByRole("heading", { name: "Create & Publish Event" })
    ).toBeVisible();
    await expect(page.getByText("Publish cost: 80 Coins")).toBeVisible();

    await page
      .getByPlaceholder("e.g. Sao Paulo Open 2026")
      .fill("Sao Paulo Masters 2026");
    await page.getByPlaceholder("Sao Paulo", { exact: true }).fill("Sao Paulo");
    await page.getByPlaceholder("SP", { exact: true }).fill("SP");
    await page.getByPlaceholder("Av. Paulista, 1000").fill("Av. Paulista, 1000");
    await page
      .getByPlaceholder("Categories, format, rules, and prize details (up to 2000 characters)...")
      .fill("Open divisions A, B, and C.");
    await page.getByTestId("create-event-tag-OFFICIAL_TOURNAMENT").click();
    await page.getByTestId("create-event-contact-phone").fill("+55 11 98765-4321");
    await page.getByTestId("create-event-whatsapp-toggle").check();
    await page.getByTestId("create-event-whatsapp-message").fill("Hello from E2E");

    await page.getByRole("button", { name: "Save Draft & Continue" }).click();
    await expect(
      page.getByText(
        "Draft saved! Review the coin deduction below before publishing."
      )
    ).toBeVisible({ timeout: 10_000 });

    await page.getByRole("button", { name: "Publish Event (80 Coins)" }).click();
    await expect(
      page.getByText("Event published! It is now visible in the marketplace.")
    ).toBeVisible({ timeout: 10_000 });

    await page.getByRole("button", { name: "Boost Event (150 Coins)" }).click();
    await expect(
      page.getByText(
        "Event boosted! It now appears with Promoted priority."
      )
    ).toBeVisible({ timeout: 10_000 });

    await page.getByRole("link", { name: "Browse Events" }).click();
    await page.waitForURL("**/en/events");

    await expect(page.getByTestId("events-section-promoted")).toBeVisible();
    await expect(page.getByTestId("events-section-upcoming")).toBeVisible();
    await expect(page.getByTestId("events-section-ongoing")).toBeVisible();
    await expect(page.getByTestId("events-section-finished")).toBeVisible();

    await page.getByTestId("events-name-input").fill("Sao Paulo Masters");
    await page.getByTestId("events-location-input").fill("Sao Paulo");
    await page.getByTestId("events-tag-filter-OFFICIAL_TOURNAMENT").click();
    await page.getByRole("button", { name: "Search" }).click();

    await expect(
      page
        .getByTestId("events-section-promoted")
        .getByRole("heading", { name: "Sao Paulo Masters 2026" })
    ).toBeVisible({ timeout: 10_000 });
    await expect(
      page
        .getByTestId("events-section-promoted")
        .getByText("Promoted", { exact: true })
        .first()
    ).toBeVisible();
  });

  test("club owner edits and archives own club, non-owner cannot edit, and event creator edits and archives event", async ({
    page,
    request
  }) => {
    await request.post(`${MOCK_API_BASE}/e2e/auth/role`, {
      data: { role: "USER" }
    });

    // Create club as user_e2e_1
    await page.goto("/en/clubs", { waitUntil: "networkidle" });
    await page.getByRole("link", { name: "Create Club" }).click();
    await page.waitForURL("**/en/clubs/create");
    await page.getByPlaceholder("e.g. Pinheiros Table Tennis").fill("Paulista Spin Club");
    await page.getByPlaceholder("club@example.com").fill("contact@paulista.example.com");
    await page.getByPlaceholder("SP").fill("SP");
    await page.getByPlaceholder("Sao Paulo").fill("Sao Paulo");
    await page.getByPlaceholder("Rua Hans Nobiling, 100").fill("Av. Paulista, 500");
    await page
      .getByPlaceholder("Describe tables, training schedule, and community vibe...")
      .fill("Training sessions every evening.");
    await page.getByRole("button", { name: "Create Club (50 Coins)" }).click();

    await expect(page.getByRole("heading", { name: "Paulista Spin Club" })).toBeVisible({
      timeout: 10_000
    });
    await page.getByRole("link", { name: "View Club" }).first().click();
    await page.waitForURL("**/en/clubs/**");

    // Non-owner regular user cannot see Edit / Archive buttons
    await request.post(`${MOCK_API_BASE}/e2e/auth/switch-user`, {
      data: { userId: "user_e2e_2" }
    });
    await page.reload({ waitUntil: "networkidle" });
    await expect(page.getByTestId("club-edit-toggle")).toHaveCount(0);
    await expect(page.getByTestId("club-archive-btn")).toHaveCount(0);
    await expect(page.getByTestId("club-tab-plan")).toHaveCount(0);

    // Switch back to owner -> Edit, test Plan tab, & Deactivate club
    await request.post(`${MOCK_API_BASE}/e2e/auth/switch-user`, {
      data: { userId: "user_e2e_1" }
    });
    await page.reload({ waitUntil: "networkidle" });
    await page.getByTestId("club-edit-toggle").click();
    await page.getByTestId("club-edit-name").fill("Paulista Spin Club Updated");
    await page.getByTestId("club-edit-save-btn").click();
    await expect(page.getByTestId("club-update-success")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Paulista Spin Club Updated" })).toBeVisible();

    await expect(page.getByTestId("club-tab-plan")).toBeVisible();
    await page.getByTestId("club-tab-plan").click();
    await expect(page.getByTestId("club-plan-panel")).toBeVisible();

    await page.getByTestId("club-deactivate-btn").click();
    await page.getByTestId("club-deactivate-confirm-btn").click();
    await expect(page.getByText("Inactive", { exact: true }).first()).toBeVisible();

    // Create & publish event as user_e2e_1, then edit and archive it
    await page.goto("/en/events/create", { waitUntil: "networkidle" });
    await page.getByPlaceholder("e.g. Sao Paulo Open 2026").fill("Campinas Cup 2026");
    await page.getByPlaceholder("Sao Paulo", { exact: true }).fill("Campinas");
    await page.getByPlaceholder("SP", { exact: true }).fill("SP");
    await page.getByPlaceholder("Av. Paulista, 1000").fill("Rua Barao, 200");
    await page
      .getByPlaceholder("Categories, format, rules, and prize details (up to 2000 characters)...")
      .fill("Singles A and B.");
    await page.getByRole("button", { name: "Save Draft & Continue" }).click();
    await expect(page.getByRole("button", { name: "Publish Event (80 Coins)" })).toBeVisible();
    await page.getByRole("button", { name: "Publish Event (80 Coins)" }).click();
    await expect(
      page.getByText("Event published! It is now visible in the marketplace.")
    ).toBeVisible();

    await page.goto("/en/events", { waitUntil: "networkidle" });
    await page.getByTestId("events-name-input").fill("Campinas Cup 2026");
    await page.getByRole("button", { name: "Search" }).click();
    await page.getByRole("link", { name: "View Event" }).first().click();
    await page.waitForURL("**/en/events/**");

    await page.getByTestId("event-edit-toggle").click();
    await page.getByTestId("event-edit-title").fill("Campinas Cup Updated");
    await page.getByTestId("event-edit-save-btn").click();
    await expect(page.getByTestId("event-update-success")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Campinas Cup Updated" })).toBeVisible();

    await page.getByTestId("event-archive-btn").click();
    await page.getByTestId("event-archive-confirm-btn").click();
    await page.waitForURL("**/en/events");
    await expect(page.getByRole("heading", { name: "Campinas Cup Updated" })).toHaveCount(0);
  });

  test("clicking anywhere on club and event cards navigates to detail pages", async ({
    page,
    request
  }) => {
    const clubRes = await request.post(`${MOCK_API_BASE}/clubs`, {
      data: {
        name: "Click Test Club",
        slug: "click-test-club",
        description: "Club for full card click verification",
        email: "click@rallies.gg",
        country: "Brazil",
        state: "SP",
        city: "Sao Paulo",
        address: "Av. Paulista, 100"
      }
    });
    expect(clubRes.ok()).toBeTruthy();

    await page.goto("/en/clubs", { waitUntil: "networkidle" });
    const clubHeading = page
      .getByTestId("my-club-card-click-test-club")
      .locator("h3");
    await expect(clubHeading).toBeVisible();
    const clubBox = await clubHeading.boundingBox();
    expect(clubBox).not.toBeNull();
    await page.mouse.click(
      clubBox!.x + clubBox!.width / 2,
      clubBox!.y + clubBox!.height / 2
    );
    await expect(page).toHaveURL(/\/en\/clubs\/click-test-club$/, {
      timeout: 15_000
    });

    await page.goto("/en/events", { waitUntil: "networkidle" });
    const firstEventHeading = page
      .locator('[data-testid^="events-section-"] h3')
      .first();
    await expect(firstEventHeading).toBeVisible();
    const eventBox = await firstEventHeading.boundingBox();
    expect(eventBox).not.toBeNull();
    await page.mouse.click(
      eventBox!.x + eventBox!.width / 2,
      eventBox!.y + eventBox!.height / 2
    );
    await expect(page).toHaveURL(/\/en\/events\/.+/, { timeout: 15_000 });
  });
});
