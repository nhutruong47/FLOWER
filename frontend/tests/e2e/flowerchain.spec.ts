import { expect, test } from "@playwright/test";

test.describe("FlowerChain browser demo journeys", () => {
  test("Storefront demo switches branch prices, reconciles delivery quotes, and simulates payment confirmation", async ({
    page,
  }) => {
    await page.goto("/?demo=1");

    // Verify District 1 price for RRB-01 is 450,000 VND
    await expect(page.getByTestId("product-price-RRB-01")).toContainText("450,000 VND");

    // Switch browsing branch to Binh Thanh -> price updates to 470,000 VND (TEST-019)
    await page
      .getByTestId("branch-selector-select")
      .selectOption("aaaaaaaa-bbbb-cccc-dddd-eeeeeeee0002");
    await expect(page.getByTestId("product-price-RRB-01")).toContainText("470,000 VND");

    // Switch back to District 1 and open bag -> checkout
    await page
      .getByTestId("branch-selector-select")
      .selectOption("aaaaaaaa-bbbb-cccc-dddd-eeeeeeee0001");
    await page.getByTestId("open-bag-btn").click();
    await page.getByTestId("proceed-to-checkout-btn").click();

    // Select delivery destination near Binh Thanh -> system auto-allocates Binh Thanh and requires price confirmation
    await page.getByTestId("delivery-zone-preset-select").selectOption("NEAR_BT");
    await expect(page.getByTestId("allocated-processing-branch")).toContainText(
      "Binh Thanh Botanical Garden Shop"
    );
    await expect(page.getByTestId("place-order-submit-btn")).toBeDisabled();

    await page.getByTestId("confirm-updated-branch-price-checkbox").check();
    await expect(page.getByTestId("place-order-submit-btn")).toBeEnabled();
    await page.getByTestId("place-order-submit-btn").click();

    // Verify webhook non-trust screen (REQ-009) and simulate verified server webhook
    await expect(page.getByTestId("payment-webhook-verification-box")).toContainText(
      "Awaiting server payment verification"
    );
    await page.getByTestId("simulate-verified-webhook-btn").click();
    await expect(page.getByTestId("payment-webhook-verification-box")).toContainText(
      "Payment verified by server webhook"
    );
  });

  test("Admin demo shows the selected branch scope and a simulated denial", async ({
    page,
  }) => {
    await page.goto("http://127.0.0.1:15174");

    await page.getByTestId("staff-persona-select").selectOption("BRANCH_A_MANAGER");
    await expect(page.getByTestId("locked-branch-scope-badge")).toContainText(
      "District 1 Flagship Atelier"
    );

    await page.getByTestId("simulate-cross-branch-attempt-btn").click();
    await expect(page.getByTestId("problem-alert-banner")).toContainText("BRANCH_ACCESS_DENIED");
  });
});
