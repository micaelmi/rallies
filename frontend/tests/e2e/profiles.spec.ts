import { expect, test } from "@playwright/test";

test.describe("Profiles E2E journey", () => {
  test("exports the rendered player card and a story version", async ({ page, request }) => {
    test.setTimeout(90_000);
    await request.post("http://127.0.0.1:4344/api/v1/e2e/auth/state", {
      data: { signedIn: true, role: "USER" }
    });
    await request.post("http://127.0.0.1:4344/api/v1/e2e/auth/switch-user", {
      data: { userId: "user_e2e_1" }
    });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/pt-BR/profiles/e2e_player", { waitUntil: "networkidle" });
    const card = page.getByTestId("public-player-collectible-card");
    await expect(card).toContainText("CARD DO ATLETA");
    await expect(card.locator('img[alt="Rallies"]')).toHaveAttribute("src", "/logo.svg");
    await expect(card).toContainText("CBTM: 1450 PTS");
    await page.evaluate(() => document.fonts.ready);
    const original = await page.getByTestId("player-card-export").screenshot();
    await page.getByTestId("share-profile-btn").click();
    const preview = page.getByTestId("player-card-share-preview-img");
    await expect(preview).toBeVisible({ timeout: 30_000 });
    const cardSize = await preview.evaluate((img: HTMLImageElement) => ({ width: img.naturalWidth, height: img.naturalHeight }));
    const originalSize = await page.getByTestId("player-card-export").boundingBox();
    expect(originalSize).not.toBeNull();
    expect(cardSize.width).toBe(Math.round(originalSize!.width * 2));
    expect(cardSize.height).toBe(Math.round(originalSize!.height * 2));
    const difference = await preview.evaluate(async (img: HTMLImageElement, screenshot: string) => {
      const originalImage = new Image();
      originalImage.src = `data:image/png;base64,${screenshot}`;
      await originalImage.decode();
      const canvas = document.createElement("canvas");
      canvas.width = originalImage.width;
      canvas.height = originalImage.height;
      const context = canvas.getContext("2d")!;
      context.drawImage(originalImage, 0, 0);
      const originalPixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
      context.clearRect(0, 0, canvas.width, canvas.height);
      context.drawImage(img, 0, 0, canvas.width, canvas.height);
      const exportPixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
      let sum = 0;
      let count = 0;
      // Compare the opaque interior; the surrounding page and card shadow are not part of the PNG.
      for (let y = 30; y < canvas.height - 20; y += 2) {
        for (let x = 20; x < canvas.width - 20; x += 2) {
          const i = (y * canvas.width + x) * 4;
          for (let c = 0; c < 3; c++) sum += Math.abs(originalPixels[i + c] - exportPixels[i + c]);
          count += 3;
        }
      }
      return sum / count;
    }, original.toString("base64"));
    expect(difference).toBeLessThan(12);
    await page.getByTestId("profile-download-card-btn").click();
    await page.getByRole("button", { name: /Story/ }).click();
    await expect.poll(async () => preview.evaluate((img: HTMLImageElement) => img.naturalHeight)).toBe(1920);
    await expect(preview).toHaveJSProperty("naturalWidth", 1080);
  });

  test("completes profile setup wizard and renders the newly published public profile", async ({
    page,
    browserName
  }) => {
    const uniqueHandle = `e2e_${browserName}_${Date.now().toString(36)}`.slice(0, 30);

    await page.goto("/en/profiles/setup", { waitUntil: "networkidle" });
    await expect(
      page.getByRole("heading", { name: "Complete your player card" })
    ).toBeVisible();

    const usernameInput = page.getByPlaceholder("e.g. hugo_calderano");

    // Verify taken handle is detected via debounced API availability check
    await usernameInput.fill("taken_player");
    await expect(
      page.getByText("This handle is already taken. Try another.")
    ).toBeVisible({ timeout: 10_000 });

    // Enter a fresh available handle
    await usernameInput.fill(uniqueHandle);
    await expect(page.getByText("Handle is available!")).toBeVisible({
      timeout: 10_000
    });

    await page.getByPlaceholder("e.g. Hugo Calderano").fill("Bruna Takahashi");
    await page.getByRole("button", { name: "Next step" }).click();

    // Step 2: Sport Identity
    const selects = page.locator("form select");
    await expect(selects).toHaveCount(5);
    await selects.nth(0).selectOption("SHAKEHAND");
    await selects.nth(1).selectOption("RIGHT");
    await selects.nth(2).selectOption("OFFENSIVE");
    await page
      .getByPlaceholder(
        "Tell the community about your playstyle, gear setup, or favorite clubs..."
      )
      .fill("Aggressive loop driver playing out of Sao Paulo.");
    await page.getByRole("button", { name: "Next step" }).click();

    // Step 3: Home Court Location & Social
    await expect(
      page.getByRole("button", { name: "Publish Player Card" })
    ).toBeVisible();
    await page.locator("form select").first().selectOption("Brazil");
    await page.getByPlaceholder("e.g. California or São Paulo").fill("SP");
    await page.getByPlaceholder("e.g. San Jose or Rio de Janeiro").fill("Sao Paulo");
    await page
      .getByPlaceholder("yourhandle")
      .fill(`@${uniqueHandle}`);

    await page.getByRole("button", { name: "Publish Player Card" }).click();

    // Verify success screen and navigate to newly created public profile
    await expect(
      page.getByRole("heading", { name: "Welcome to the court!" })
    ).toBeVisible();

    await page.getByRole("button", { name: "View My Profile" }).click();
    await page.waitForURL(`**/en/profiles/${uniqueHandle}`);

    await expect(page.getByRole("heading", { name: "Bruna Takahashi" })).toBeVisible();
    await expect(page.getByText(`@${uniqueHandle}`)).toBeVisible();
    await expect(page.getByText("Active Player").first()).toBeVisible();
    await expect(page.getByText("Sao Paulo, SP, Brazil")).toBeVisible();
    await expect(
      page.getByText("Aggressive loop driver playing out of Sao Paulo.")
    ).toBeVisible();

    const igLink = page.getByRole("link", { name: "Instagram" });
    await expect(igLink).toHaveAttribute(
      "href",
      `https://www.instagram.com/${uniqueHandle}`
    );
  });

  test("anonymous visitor views public profile with localized English metadata and OpenGraph tags", async ({
    page
  }) => {
    await page.goto("/en/profiles/hugo_calderano");

    await expect(page).toHaveTitle("Hugo Calderano (@hugo_calderano) | Rallies");
    await expect(
      page.locator('meta[property="og:title"]')
    ).toHaveAttribute("content", "Hugo Calderano (@hugo_calderano) | Rallies");
    await expect(
      page.locator('meta[property="og:type"]')
    ).toHaveAttribute("content", "profile");
    await expect(
      page.locator('meta[property="og:url"]')
    ).toHaveAttribute("content", "https://rallies.app/en/profiles/hugo_calderano");

    await expect(page.getByRole("heading", { name: "Hugo Calderano" })).toBeVisible();
    await expect(page.getByText("@hugo_calderano")).toBeVisible();
    const card = page.getByTestId("public-player-collectible-card");
    await expect(card).toContainText("Offensive");
    await expect(card).not.toContainText("Offensive (Attack)");
    await expect(page.getByText("Active Player")).toBeVisible();
    await expect(page.getByText("Rio de Janeiro, RJ, Brazil")).toBeVisible();
    await expect(page.getByText("Player Bio")).toBeVisible();
    await expect(page.getByText(/Member since/)).toBeVisible();
  });

  test("anonymous visitor views public profile with localized pt-BR UI and metadata", async ({
    page
  }) => {
    await page.goto("/pt-BR/profiles/hugo_calderano");

    await expect(page).toHaveTitle("Hugo Calderano (@hugo_calderano) | Rallies");
    await expect(
      page.locator('meta[property="og:url"]')
    ).toHaveAttribute("content", "https://rallies.app/pt-BR/profiles/hugo_calderano");

    await expect(page.getByRole("heading", { name: "Hugo Calderano" })).toBeVisible();
    await expect(page.getByText("@hugo_calderano")).toBeVisible();
    const card = page.getByTestId("public-player-collectible-card");
    await expect(card).toContainText("Clássico");
    await expect(card).toContainText("Ofensivo");
    await expect(page.getByText("Jogador Ativo")).toBeVisible();
    await expect(page.getByText("Biografia do Jogador")).toBeVisible();
    await expect(page.getByText(/Membro desde/)).toBeVisible();
    await expect(page.getByRole("button", { name: "Voltar para Perfis" })).toBeVisible();
  });

  test("renders localized not-found state for private or missing profiles", async ({
    page
  }) => {
    await page.goto("/en/profiles/private_player");
    await expect(page).toHaveTitle("Player Not Found | Rallies");
    await expect(page.getByRole("heading", { name: "Player Not Found" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Back to Profiles" })).toBeVisible();

    await page.goto("/pt-BR/profiles/private_player");
    await expect(page).toHaveTitle("Jogador não encontrado | Rallies");
    await expect(
      page.getByRole("heading", { name: "Jogador não encontrado" })
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Voltar para Perfis" })).toBeVisible();
  });

  test("owner updates own profile on /profiles/me and admin updates another user's public profile", async ({
    page,
    request
  }) => {
    const MOCK_API_BASE = "http://127.0.0.1:4344/api/v1";
    await request.post(`${MOCK_API_BASE}/e2e/auth/switch-user`, {
      data: { userId: "user_e2e_1" }
    });
    await request.post(`${MOCK_API_BASE}/e2e/auth/role`, {
      data: { role: "USER" }
    });

    await page.goto("/en/profiles/me", { waitUntil: "networkidle" });
    await page.getByTestId("profile-edit-toggle").click();
    await expect(page.getByTestId("profile-edit-form")).toBeVisible();
    await page.getByTestId("profile-edit-city").fill("Campinas");
    await page.getByTestId("profile-edit-bio").fill("Updated owner tournament bio.");
    await page.getByTestId("profile-save-btn").click();
    await expect(page.getByTestId("profile-edit-success")).toBeVisible();

    await page.reload({ waitUntil: "networkidle" });
    await page.getByTestId("profile-edit-toggle").click();
    await expect(page.getByTestId("profile-edit-city")).toHaveValue("Campinas");
    await expect(page.getByTestId("profile-edit-bio")).toHaveValue("Updated owner tournament bio.");
    await expect(
      page.getByRole("paragraph").filter({ hasText: "Updated owner tournament bio." })
    ).toBeVisible();

    // Non-owner regular user cannot edit hugo_calderano
    await page.goto("/en/profiles/hugo_calderano", { waitUntil: "networkidle" });
    await expect(page.getByTestId("public-profile-edit-toggle")).toHaveCount(0);

    // PLATFORM_ADMIN can edit hugo_calderano's profile
    await request.post(`${MOCK_API_BASE}/e2e/auth/role`, {
      data: { role: "PLATFORM_ADMIN" }
    });
    await page.reload({ waitUntil: "networkidle" });
    await page.getByTestId("public-profile-edit-toggle").click();
    await page.getByTestId("profile-edit-city").fill("Florianopolis");
    await page.getByTestId("profile-save-btn").click();
    await expect(page.getByText("Florianopolis, RJ, Brazil")).toBeVisible({ timeout: 10_000 });

    await request.post(`${MOCK_API_BASE}/e2e/auth/role`, {
      data: { role: "USER" }
    });
  });

  test("directory on /profiles hides the signed-in user's own profile card", async ({
    page,
    request
  }) => {
    const MOCK_API_BASE = "http://127.0.0.1:4344/api/v1";
    await request.post(`${MOCK_API_BASE}/e2e/auth/switch-user`, {
      data: { userId: "user_e2e_1" }
    });

    await page.goto("/en/profiles", { waitUntil: "networkidle" });
    await expect(page.getByTestId("profile-card-hugo_calderano")).toBeVisible();
    await expect(page.getByTestId("profile-card-e2e_player")).toHaveCount(0);

    await page.getByTestId("profiles-directory-search").fill("e2e_player");
    await expect(page.getByTestId("profiles-directory-count")).toContainText("0");
    await expect(page.getByTestId("profile-card-e2e_player")).toHaveCount(0);
  });

  test("clicking anywhere on a profile card navigates to the player profile", async ({
    page
  }) => {
    await page.goto("/en/profiles", { waitUntil: "networkidle" });
    const card = page.getByTestId("profile-card-hugo_calderano");
    await expect(card).toBeVisible();

    const heading = card.getByRole("heading", { name: "Hugo Calderano" });
    const box = await heading.boundingBox();
    expect(box).not.toBeNull();
    await page.mouse.click(box!.x + box!.width / 2, box!.y + box!.height / 2);
    await expect(page).toHaveURL(/\/en\/profiles\/hugo_calderano$/, {
      timeout: 15_000
    });
  });
});
