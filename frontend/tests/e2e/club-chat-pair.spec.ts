import { test, expect, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";

test("two authenticated club members exchange and moderate messages", async ({
  browser,
  request
}) => {
  test.skip(
    !process.env.CHAT_TEST_DATABASE_URL || !process.env.CHAT_TEST_REDIS_URL
  );
  test.setTimeout(180000);
  const { chatPair } = await import("../../../backend/tests/chat-pair");
  const api = "http://127.0.0.1:4344/api/v1";
  await request.post(api + "/e2e/community/reset");
  const club = await request.post(api + "/clubs", {
    data: {
      slug: "pair",
      name: "Chat pair",
      description: "Practice",
      email: "chat@example.org",
      country: "Brazil",
      address: "Court"
    }
  });
  expect(club.ok()).toBeTruthy();
  const { id } = await club.json();
  const pair = await chatPair();
  const coach = await browser.newPage(),
    player = await browser.newPage();
  async function open(page: Page, userId: string) {
    await page.route(api + "/identity/me", (route) =>
      route.fulfill({ json: { userId, role: "USER" } })
    );
    const path = api + "/clubs/" + id + "/messages";
    await page.route(path + "**", async (route) => {
      const req = route.request();
      const res = await pair.request(
        userId,
        req.method() as "GET" | "POST" | "DELETE",
        req.url().slice(path.length),
        req.postData() ?? undefined
      );
      await route.fulfill({
        status: res.statusCode,
        body: res.body,
        headers: {
          "content-type": "application/json",
          "access-control-expose-headers": "Retry-After",
          "retry-after": String(res.headers["retry-after"] ?? "")
        }
      });
    });
    await page.goto("/en/clubs/pair?tab=chat");
    await expect(page.getByText("No messages yet.")).toBeVisible({
      timeout: 30000
    });
    return page.getByTestId("club-chat");
  }
  try {
    const a = await open(coach, pair.owner),
      b = await open(player, pair.member);
    async function send(room: typeof a, text: string) {
      await room.getByRole("textbox").fill(text);
      await room.getByRole("button", { name: "Send", exact: true }).click();
    }
    const wait = { timeout: 15000 };
    await send(a, "Court one");
    await expect(b.getByText("Court one")).toBeVisible(wait);
    await expect(b.getByLabel("Delete message")).toHaveCount(0);
    const message = (await pair.request(pair.member, "GET")).json().items[0];
    expect(
      (await pair.request(pair.member, "DELETE", "/" + message.id)).statusCode
    ).toBe(403);
    await send(b, "Ready");
    await expect(a.getByText("Ready", { exact: true })).toBeVisible(wait);
    await a
      .locator("article")
      .filter({ hasText: "Ready" })
      .getByLabel("Delete message")
      .click();
    await coach.getByTestId("confirm-delete-confirm-btn").click();
    await expect(b.getByText("Ready", { exact: true })).toHaveCount(0, wait);
    await a.getByLabel("Delete message").click();
    await coach.getByTestId("confirm-delete-confirm-btn").click();
    await expect(b.getByText("Court one")).toHaveCount(0, wait);
    const post = (user: string) =>
      pair.request(
        user,
        "POST",
        "",
        JSON.stringify({ body: "quota", clientMessageId: randomUUID() })
      );
    // Begin with a fresh sliding window after the conversation.
    await new Promise((resolve) => setTimeout(resolve, 15100));
    const burst = await Promise.all(
      Array.from({ length: 10 }, () => post(pair.member))
    );
    expect(burst.every((res) => res.statusCode === 201)).toBe(true);
    await send(b, "Retry after cooldown");
    await expect(b.getByText(/Too many messages/)).toBeVisible();
    expect((await post(pair.owner)).statusCode).toBe(201);
    await b.getByRole("button", { name: "Retry" }).click({ timeout: 25000 });
    await expect(a.getByText("Retry after cooldown")).toHaveCount(1, wait);
    await pair.revoke();
    await expect(player.getByText(/Only active club members/)).toBeVisible(
      wait
    );
    expect((await post(pair.member)).statusCode).toBe(403);
  } finally {
    await Promise.all([coach.close(), player.close()]);
    await pair.close();
  }
});
