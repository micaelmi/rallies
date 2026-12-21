import { expect, test } from "@playwright/test";

const api = "http://127.0.0.1:4344/api/v1";

test("club chat retries, polls, paginates and revokes access", async ({
  page,
  request
}, info) => {
  test.setTimeout(150000);
  await request.post(api + "/e2e/community/reset");
  const slug = "chat-" + info.project.name;
  const created = await request.post(api + "/clubs", {
    data: {
      name: "Club Chat",
      slug,
      description: "Practice",
      email: "chat@example.org",
      country: "Brazil",
      state: "SP",
      city: "Sao Paulo",
      address: "Rua Vergueiro, 500"
    }
  });
  expect(created.ok()).toBeTruthy();
  const { id } = await created.json();
  const row = (body: string, key: string | null = null) => ({
    body,
    id: body,
    createdAt: new Date().toISOString(),
    clientMessageId: key,
    author: { id: key ? "user_e2e_1" : "other", name: "Alex", avatarUrl: null },
    canDelete: !!key
  });
  let items: ReturnType<typeof row>[] = [];
  let denied = false;
  const attempts: string[] = [];
  await page.route(api + "/clubs/" + id + "/messages**", async (route) => {
    const req = route.request();
    if (denied) return route.fulfill({ status: 403, json: {} });
    if (req.method() === "POST") {
      const { body, clientMessageId } = req.postDataJSON();
      attempts.push(clientMessageId);
      if (attempts.length === 1)
        return route.fulfill({
          status: 429,
          headers: {
            "Retry-After": "1",
            "Access-Control-Expose-Headers": "Retry-After"
          },
          json: {}
        });
      const message = row(body, clientMessageId);
      items.unshift(message);
      return route.fulfill({ status: 201, json: message });
    }
    if (req.method() === "DELETE") {
      items = items.filter((item) => !item.canDelete);
      return route.fulfill({ status: 204 });
    }
    const params = new URL(req.url()).searchParams;
    const start = Number(params.get("cursor"));
    const end = start + Number(params.get("limit"));
    return route.fulfill({
      json: {
        items: items.slice(start, end),
        canSend: true,
        nextCursor: end < items.length ? String(end) : null
      }
    });
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/en/clubs/" + slug + "?tab=chat");
  const chat = page.getByTestId("club-chat");
  await expect(chat.getByText("No messages yet.")).toBeVisible({
    timeout: 30000
  });
  const body = "<b>Practice?</b>";
  await chat.getByRole("textbox").fill(body);
  await chat.getByRole("button", { name: "Send", exact: true }).click();
  await expect(chat.getByText(/Too many messages/)).toBeVisible();
  await chat.getByRole("button", { name: "Retry" }).click({ timeout: 20000 });
  await expect(chat.locator("article")).toHaveText(/<b>Practice\?<\/b>/);
  expect(attempts).toEqual([attempts[0], attempts[0]]);
  expect(
    await chat.evaluate(
      (el) =>
        el.scrollWidth <= el.clientWidth &&
        el.getBoundingClientRect().right <= innerWidth
    )
  ).toBe(true);
  await chat.getByRole("button", { name: "Delete message" }).click();
  await page.getByTestId("confirm-delete-cancel-btn").click();
  await expect(chat.getByText(body)).toBeVisible();
  await chat.getByRole("button", { name: "Delete message" }).click();
  await page.getByTestId("confirm-delete-confirm-btn").click();
  await expect(chat.getByText(body)).toHaveCount(0);
  items = Array.from({ length: 75 }, (_, i) => row("Practice " + i));
  await expect(chat.getByText("Practice 0", { exact: true })).toBeVisible({
    timeout: 15000
  });
  const log = chat.getByRole("log");
  await log.evaluate((el) => {
    el.scrollTop = 0;
    el.dispatchEvent(new Event("scroll"));
  });
  const anchor = chat.getByText("Practice 29", { exact: true });
  const before = await anchor.evaluate((el) => el.getBoundingClientRect().top);
  await chat.getByText("Load older messages").click();
  await expect(chat.getByText("Practice 34")).toBeVisible();
  expect(
    Math.abs(
      (await anchor.evaluate((el) => el.getBoundingClientRect().top)) - before
    )
  ).toBeLessThan(3);
  await chat.getByText("Load older messages").click();
  await expect(chat.getByText("Practice 74")).toBeVisible();
  items.pop();
  await expect(chat.getByText("Practice 74")).toHaveCount(0, { timeout: 20000 });
  await expect(chat.locator("article")).toHaveCount(74);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/pt-BR/clubs/" + slug + "?tab=chat");
  await expect(chat.getByText("Carregar mensagens anteriores")).toBeVisible({
    timeout: 20000
  });
  expect(await chat.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
    true
  );
  items.shift();
  await expect(chat.getByText("Practice 0", { exact: true })).toHaveCount(0, {
    timeout: 15000
  });
  denied = true;
  await expect(
    page.getByText("Só membros ativos do clube podem participar deste chat.")
  ).toBeVisible({ timeout: 15000 });
  await expect(chat).toHaveCount(0);
});
