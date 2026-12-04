import { expect, test, type Page } from "@playwright/test";

// TEST-043 (TASK-035): the redesigned homepage in a real browser, against stubbed storefront APIs. It replaces the
// design kit's own checker scripts as the check of the homepage layout. TEST-030 and TEST-032 cover the copy and the
// live data rules in Vitest.
const shops = [
  { id: "12345678-3000-4000-8000-000000000001", name: "FlowerChain Quận 1", district: "Quận 1" },
  { id: "12345678-3000-4000-8000-000000000002", name: "FlowerChain Bình Thạnh", district: "Bình Thạnh" },
  { id: "12345678-3000-4000-8000-000000000003", name: "FlowerChain Thủ Đức", district: "Thủ Đức" },
].map((shop, index) => ({
  ...shop, code: `TEST-0${index + 1}`, streetAddress: "Đường thử nghiệm", city: "TP. Hồ Chí Minh",
  phone: "028 0000 0000", latitude: 10.77 + index / 100, longitude: 106.7, operatingHours: "08:00–21:00",
}));
const photos = ["crimson-roses.webp", "oriental-lilies.webp", "blue-hydrangeas.webp", "peony-box.jpg", "pastel-basket.jpg"];
const bouquets = photos.map((photo, index) => ({
  productId: `12345678-3000-4000-8000-00000000010${index}`, sku: `TEST-B${index}`, name: `Bó hoa thử ${index + 1}`,
  imageUrl: `/images/sample/${photo}`, categoryId: "12345678-3000-4000-8000-000000000200", branchId: shops[0].id,
  unitPrice: `${450000 + index * 10000}.00`, currencyCode: "VND", availableStock: 5, inStock: true,
}));

async function stubStorefrontApi(page: Page) {
  await page.route("**/api/v1/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/api/v1/storefront/branches") {
      return route.fulfill({ json: shops });
    }
    if (path === `/api/v1/storefront/branches/${shops[0].id}/products`) {
      return route.fulfill({ json: { items: bouquets, page: 0, size: 24, totalPages: 1, totalElements: bouquets.length } });
    }
    return route.abort();
  });
}

/** Every homepage block in page order: the sections of <main> and the footer, with their top and height. */
async function blocks(page: Page) {
  return page.evaluate(() =>
    [...document.querySelectorAll("main > section, body footer")].map((element) => {
      const box = element.getBoundingClientRect();
      return {
        name: element.getAttribute("data-testid") ?? element.className.split(" ")[0],
        top: Math.round(box.top + window.scrollY),
        height: Math.round(box.height),
      };
    })
  );
}

/** Scrolls to the bottom one screen at a time, so that every lazy image starts loading. */
async function scrollThrough(page: Page) {
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  const screen = page.viewportSize()?.height ?? 900;
  for (let y = 0; y <= height; y += screen / 2) {
    await page.evaluate((top) => window.scrollTo(0, top), y);
    await page.waitForTimeout(50);
  }
}

for (const viewport of [
  { name: "desktop", width: 1440, height: 900 },
  { name: "phone", width: 390, height: 844 },
]) {
  test(`TEST-043: homepage at ${viewport.width}x${viewport.height}`, async ({ page }, testInfo) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await stubStorefrontApi(page);
    await page.goto("/");

    // Hero: the headline, the live shop count and the main action.
    await expect(page.getByRole("heading", { level: 1, name: /Hoa tươi cắm tại cửa hàng/ })).toBeVisible();
    await expect(page.locator(".shop-hero-description")).toContainText("3 cửa hàng");
    await expect(page.locator(".shop-hero-actions").getByRole("link", { name: /Đặt giao hoa/ }))
      .toHaveAttribute("href", "/order-delivery");

    // The live data arrived: four bouquets of the first shop with its prices, and the three shops.
    const collection = page.getByTestId("landing-collection");
    await expect(collection.locator(".shop-live-grid > .shop-product")).toHaveCount(4);
    await expect(collection).toContainText("450.000");
    await expect(collection).toContainText("Đang hiện 4 trong 5 mẫu hoa tại FlowerChain Quận 1");
    await expect(page.getByTestId("landing-shop")).toHaveCount(3);

    // The order of the screens, and the close inside the footer.
    const order = (await blocks(page)).map((block) => block.name);
    expect(order).toEqual(["shop-hero", "landing-collection", "landing-delivery-steps", "landing-shops", "landing-faq",
      "shop-footer"]);
    await expect(page.locator("footer").getByTestId("landing-closing")).toHaveCount(1);
    await expect(page.locator("footer").getByRole("heading", { name: /Hoa từ cửa hàng của chúng tôi/ })).toBeVisible();

    // Nothing runs past the screen sideways.
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);

    // Every photograph loads, the lazy ones included.
    await scrollThrough(page);
    await expect
      .poll(() => page.evaluate(() => [...document.images].filter((image) => !image.complete || image.naturalWidth === 0)
        .map((image) => image.currentSrc || image.src)), { timeout: 15_000 })
      .toEqual([]);
    // The hero, four bouquets, four delivery steps, the shops, the questions and the close.
    expect(await page.evaluate(() => document.images.length)).toBe(12);

    // Each block is one screen at 1440x900; on a phone each is at least one screen and at most two.
    const measured = await blocks(page);
    for (const block of measured) {
      if (viewport.name === "desktop") {
        expect(block.height, block.name).toBe(viewport.height);
      } else {
        expect(block.height, block.name).toBeGreaterThanOrEqual(viewport.height - 1);
        expect(block.height, block.name).toBeLessThanOrEqual(2 * viewport.height + 1);
      }
    }
    // Blocks follow on with no gap or overlap. Top and height are each rounded, so they may differ by one pixel
    // (Linux CI: 4231 against 4230 at 390x844).
    for (let index = 1; index < measured.length; index++) {
      const gap = measured[index].top - (measured[index - 1].top + measured[index - 1].height);
      expect(Math.abs(gap), measured[index].name).toBeLessThanOrEqual(1);
    }

    // The one credits line opens the credits page.
    const credits = page.getByRole("link", { name: "Ảnh: Unsplash, Pexels và Wikimedia Commons" });
    const creditsPage = await page.request.get(new URL((await credits.getAttribute("href")) ?? "", page.url()).href);
    expect(creditsPage.status()).toBe(200);
    expect(await creditsPage.text()).toContain("Nguồn ảnh minh họa");

    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: testInfo.outputPath(`home-${viewport.name}.png`), fullPage: true });
    console.log(`[TEST-043 ${viewport.name}] ${JSON.stringify(measured)}`);
    expect(errors).toEqual([]);
  });
}
