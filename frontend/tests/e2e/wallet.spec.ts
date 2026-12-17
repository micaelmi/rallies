import { expect, test, type Page } from "@playwright/test";

const MOCK_API_BASE = "http://127.0.0.1:4344/api/v1";

const stubStripeEndiveJs = async (page: Page) => {
  await page.route("https://js.stripe.com/**", async (route) => {
    const mockScript = `
      window.Stripe = function () {
        return {
          initCheckoutFormSdk: function (opts) {
            return {
              createForm: function () {
                var confirmHandler = null;
                var containerEl = null;
                return {
                  mount: function (target) {
                    containerEl = typeof target === "string"
                      ? document.querySelector(target)
                      : target;
                    if (!containerEl) return;
                    var spacer = document.createElement("div");
                    spacer.style.height = "720px";
                    spacer.style.borderRadius = "8px";
                    spacer.style.border = "1px dashed rgba(148,163,184,0.25)";
                    spacer.style.marginBottom = "12px";
                    spacer.style.padding = "12px";
                    spacer.style.color = "#cbd5e1";
                    spacer.textContent = "Mock Stripe Form Fields";
                    containerEl.appendChild(spacer);
                    var btn = document.createElement("button");
                    btn.type = "button";
                    btn.setAttribute("data-testid", "mock-stripe-pay-button");
                    btn.textContent = "Pay now (E2E Mock)";
                    btn.style.width = "100%";
                    btn.style.padding = "12px 16px";
                    btn.style.borderRadius = "8px";
                    btn.style.background = "#2563EB";
                    btn.style.color = "#fff";
                    btn.addEventListener("click", function () {
                      if (confirmHandler) {
                        confirmHandler({ preventDefault: function () {} });
                      }
                    });
                    containerEl.appendChild(btn);
                  },
                  on: function (eventName, cb) {
                    if (eventName === "confirm") {
                      confirmHandler = cb;
                    }
                  },
                  unmount: function () {
                    if (containerEl) containerEl.innerHTML = "";
                  },
                  destroy: function () {
                    if (containerEl) containerEl.innerHTML = "";
                  }
                };
              },
              loadActions: async function () {
                await opts.clientSecret;
                return {
                  type: "success",
                  actions: {
                    confirm: async function () {
                      return { type: "success" };
                    }
                  }
                };
              }
            };
          }
        };
      };
    `;

    await route.fulfill({
      status: 200,
      contentType: "application/javascript",
      body: mockScript
    });
  });
};

const openPackCheckout = async (page: Page, packId: string) => {
  const checkoutModal = page.getByTestId("wallet-checkout-modal");
  await expect(async () => {
    if (!(await checkoutModal.isVisible())) {
      await page.getByTestId(`wallet-select-pack-${packId}`).click();
    }
    await expect(checkoutModal).toBeVisible({ timeout: 1500 });
  }).toPass({ timeout: 10_000 });
};

test.describe("Wallet & Credit Purchase E2E journey", () => {
  test.describe.configure({ mode: "serial" });

  test.beforeEach(async ({ request }) => {
    await request.post(`${MOCK_API_BASE}/e2e/wallet/reset`);
  });

  test("selects a coin package, completes embedded checkout, and updates wallet balance on desktop", async ({
    page
  }) => {
    await stubStripeEndiveJs(page);

    await page.goto("/en/wallet", { waitUntil: "networkidle" });
    await expect(
      page.getByRole("heading", { name: "Top up your Rallies Coins" })
    ).toBeVisible();
    await expect(page.getByText("0 Coins", { exact: true })).toBeVisible();

    await expect(page.getByTestId("wallet-cost-reference-strip")).toContainText(
      "Broadcast: 20c"
    );
    await expect(page.getByTestId("wallet-pack-starter_pack")).toContainText(
      "Starter Serve"
    );
    await expect(page.getByTestId("wallet-pack-pro_pack")).toContainText(
      "-20%"
    );
    await expect(page.getByTestId("wallet-pack-organizer_pack")).toContainText(
      "-33%"
    );
    await expect(page.getByTestId("wallet-pack-club_pass_monthly")).toContainText(
      "-40%"
    );
    await expect(page.getByTestId("wallet-best-value-ribbon")).toHaveText(
      "BEST VALUE"
    );
    await expect(page.getByTestId("wallet-trust-footer")).toContainText(
      "One-time coins never expire"
    );
    await expect(page.getByTestId("wallet-support-note")).toContainText(
      "open a ticket in Support"
    );
    await expect(
      page.getByTestId("wallet-support-note").locator('a[href="/en/support"]')
    ).toBeVisible();

    const checkoutReqPromise = page.waitForRequest(
      (req) =>
        req.url().includes("/api/v1/billing/checkout-sessions") &&
        req.method() === "POST"
    );
    await page.getByTestId("wallet-select-pack-starter_pack").click();

    const checkoutReq = await checkoutReqPromise;
    expect(checkoutReq.postDataJSON()).toEqual({
      priceId: "price_e2e_starter",
      locale: "en"
    });
    await expect(page.getByTestId("wallet-checkout-modal")).toBeVisible();
    await expect(page.getByTestId("wallet-checkout-account-banner")).toContainText(
      "Micael E2E (e2e@rallies.test)"
    );

    const payBtn = page.getByTestId("mock-stripe-pay-button");
    await expect(payBtn).toBeVisible({ timeout: 10_000 });
    await payBtn.click();

    await expect(
      page.getByText("Payment confirmed! Your wallet balance has been updated.")
    ).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText("100 Coins", { exact: true }).first()).toBeVisible();
    await expect(page.getByTestId("wallet-manage-billing-button")).toBeVisible();

    const paymentsList = page.getByTestId("wallet-payments-list");
    await expect(paymentsList).toContainText("Starter Serve");
    await expect(paymentsList).toContainText("Paid");
    await expect(
      page.getByTestId("wallet-payment-receipt-pay_e2e_1")
    ).toHaveAttribute("href", "https://pay.stripe.com/receipts/e2e_1");

    // Submit refund request via dialog and verify status transitions
    await page.getByTestId("wallet-payment-refund-btn-pay_e2e_1").click();
    await expect(page.getByTestId("wallet-refund-modal")).toBeVisible();
    await page.getByTestId("wallet-refund-reason").fill("Bought wrong pack");
    await page.getByTestId("wallet-refund-confirm").click();
    await expect(
      page.getByTestId("wallet-payment-status-pay_e2e_1")
    ).toHaveText("Refund requested");
  });

  test("renders and completes credit purchase cleanly on mobile viewport", async ({
    page
  }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await stubStripeEndiveJs(page);

    await page.goto("/en/wallet", { waitUntil: "networkidle" });
    await expect(page.getByText("0 Coins", { exact: true })).toBeVisible();

    await openPackCheckout(page, "pro_pack");

    const modal = page.getByTestId("wallet-checkout-modal");
    await expect(modal).toHaveAttribute("data-lenis-prevent", "true");
    await expect(modal).toHaveCSS("overflow-y", "auto");
    await expect(page.getByTestId("wallet-checkout-modal-card")).toHaveCSS(
      "overflow",
      "visible"
    );
    await expect(page.getByTestId("wallet-checkout-modal-body")).toHaveCSS(
      "overflow",
      "visible"
    );

    const modalBox = await modal.boundingBox();
    expect(modalBox).not.toBeNull();
    expect(modalBox!.y).toBe(0);
    expect(modalBox!.width).toBe(375);

    const noHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth
    );
    expect(noHorizontalOverflow).toBe(true);

    const payBtn = page.getByTestId("mock-stripe-pay-button");
    await payBtn.scrollIntoViewIfNeeded();
    await expect(payBtn).toBeVisible({ timeout: 10_000 });

    await page.screenshot({
      path: "C:/Users/micae/.gemini/antigravity/brain/625fcb3a-2082-495a-8151-dfdb0bff4ccd/scratch/wallet-mobile-375-fixed.png"
    });

    await payBtn.click();

    await expect(
      page.getByText("Payment confirmed! Your wallet balance has been updated.")
    ).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText("350 Coins", { exact: true }).first()).toBeVisible();
  });

  test("syncs balance automatically on pt-BR redirect return with session_id", async ({
    page,
    request
  }) => {
    const createRes = await request.post(
      `${MOCK_API_BASE}/billing/checkout-sessions`,
      {
        data: { priceId: "price_e2e_club_pass" }
      }
    );
    expect(createRes.ok()).toBe(true);
    const { sessionId } = (await createRes.json()) as { sessionId: string };

    await page.goto(`/pt-BR/wallet?session_id=${encodeURIComponent(sessionId)}`, {
      waitUntil: "networkidle"
    });

    await expect(
      page.getByRole("heading", { name: "Adicione Moedas Rallies" })
    ).toBeVisible();
    await expect(page.getByTestId("wallet-best-value-ribbon")).toHaveText(
      "MAIS VANTAJOSO"
    );
    await expect(page.getByTestId("wallet-pack-starter_pack")).toContainText(
      /R\$\s*15,00/
    );
    await expect(page.getByTestId("wallet-pack-pro_pack")).toContainText(
      /R\$\s*42,00/
    );
    await expect(page.getByTestId("wallet-pack-organizer_pack")).toContainText(
      /R\$\s*80,00/
    );
    await expect(page.getByTestId("wallet-pack-club_pass_monthly")).toContainText(
      /R\$\s*45,00/
    );
    await expect(
      page.getByText("Pagamento confirmado! Seu saldo foi atualizado.")
    ).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText("500 Moedas", { exact: true }).first()).toBeVisible();
    await expect(page.getByTestId("wallet-subscription-active-badge")).toHaveText(
      "ATIVO"
    );
    await expect(page.getByTestId("wallet-subscription-period")).toContainText(
      "Renova em"
    );
    await expect(page.getByTestId("wallet-manage-subscription-button")).toContainText(
      "Gerenciar Assinatura"
    );
    await expect(page.getByTestId("wallet-manage-billing-button")).toContainText(
      "Gerenciar Pagamentos e Assinatura"
    );
    // One-time coin packs remain purchasable while subscribed
    await expect(page.getByTestId("wallet-select-pack-starter_pack")).toBeEnabled();

    // Clicking Manage Subscription sends active pt-BR locale to portal-session and navigates
    const portalReqPromise = page.waitForRequest(
      (req) =>
        req.url().includes("/api/v1/billing/portal-session") &&
        req.method() === "POST"
    );
    await page.getByTestId("wallet-manage-subscription-button").click();
    const portalReq = await portalReqPromise;
    expect(portalReq.postDataJSON()).toEqual({ locale: "pt-BR" });
    await expect(page.getByTestId("mock-stripe-portal")).toContainText("pt-BR", {
      timeout: 10_000
    });
  });

  test("transfers coins with irreversible text confirmation, updates history, and handles missing recipient", async ({
    page
  }) => {
    await stubStripeEndiveJs(page);

    await page.goto("/en/wallet", { waitUntil: "networkidle" });
    await expect(page.getByTestId("wallet-history-empty")).toBeVisible();

    // Top up 100 coins first
    await openPackCheckout(page, "starter_pack");
    const payBtn = page.getByTestId("mock-stripe-pay-button");
    await expect(payBtn).toBeVisible({ timeout: 10_000 });
    await payBtn.click();

    await expect(
      page.getByText("Payment confirmed! Your wallet balance has been updated.")
    ).toBeVisible({ timeout: 10_000 });

    const historyScroll = page.getByTestId("wallet-history-scroll");
    await expect(historyScroll).toHaveCSS("overflow-y", /^(auto|scroll)$/);
    await expect(historyScroll).toHaveCSS("max-height", "360px");

    const historyList = page.getByTestId("wallet-history-list");
    await expect(historyList).toBeVisible();
    await expect(historyList).toContainText("Coin pack purchase");
    await expect(historyList).toContainText("+100");

    // Fill recipient and amount -> warning visible, submit stays disabled until TRANSFER is typed
    await page
      .getByTestId("wallet-transfer-recipient-input")
      .fill("hugo_calderano");
    await page.getByTestId("wallet-transfer-amount").fill("40");

    await expect(
      page.getByTestId("wallet-transfer-irreversible-warning")
    ).toBeVisible();
    await expect(
      page.getByTestId("wallet-transfer-irreversible-warning")
    ).toContainText("Coin transfers cannot be undone or refunded.");

    const submitBtn = page.getByTestId("wallet-transfer-submit");
    await expect(submitBtn).toBeDisabled();

    await page.getByTestId("wallet-transfer-confirm-input").fill("WRONG");
    await expect(submitBtn).toBeDisabled();

    await page.getByTestId("wallet-transfer-confirm-input").fill("TRANSFER");
    await expect(submitBtn).toBeEnabled();
    await submitBtn.click();

    await expect(page.getByTestId("wallet-transfer-success")).toContainText(
      "Successfully transferred 40 Coins to @hugo_calderano."
    );
    await expect(page.getByText("60 Coins", { exact: true }).first()).toBeVisible();
    await expect(historyList).toContainText("Transfer to @hugo_calderano");
    await expect(historyList).toContainText("-40");

    // Unknown recipient shows error and preserves 60 Coins balance
    await page
      .getByTestId("wallet-transfer-recipient-input")
      .fill("missing_player_xyz");
    await page.getByTestId("wallet-transfer-amount").fill("10");
    await page.getByTestId("wallet-transfer-confirm-input").fill("TRANSFER");
    await submitBtn.click();

    await expect(page.getByTestId("wallet-transfer-error")).toContainText(
      "Recipient user not found."
    );
    await expect(page.getByText("60 Coins", { exact: true }).first()).toBeVisible();
  });
});
