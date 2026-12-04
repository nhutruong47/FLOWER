// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { renderStorefrontPage } from "../../storefront/src/entry-server";

// BUG-009: the prerender rendered the homepage body for every public path.
describe("TEST-031: each prerendered storefront page renders its own route", () => {
  it("renders the homepage with its landing sections at /", () => {
    const { markup } = renderStorefrontPage("/");
    expect(markup).toContain("Hoa tươi cắm tại cửa hàng,");
    expect(markup).toContain("Cách chúng tôi <em>giao hoa</em>");
    expect(markup).toContain("Hệ thống <em>cửa hàng</em>");
    expect(markup).toContain("Hoa <em>đang có sẵn</em>");
    expect(markup).toContain("Câu hỏi trước khi <em>đặt hoa</em>");
    expect(markup).toContain("data-testid=\"landing-closing\"");
    // The hero enters from the prerendered page, before any script runs.
    expect(markup).toMatch(/<section class="shop-hero"[^>]*data-enter=""/);
  });

  it("renders the shop directory, not the homepage, at /branches", () => {
    const { markup } = renderStorefrontPage("/branches");
    expect(markup).toMatch(/<h1[^>]*>Hệ thống <em>cửa hàng<\/em><\/h1>/);
    expect(markup).not.toContain("Hoa tươi cắm tại cửa hàng,");
    expect(markup).not.toContain("Cách chúng tôi");
  });

  it("does not render the homepage at /bouquets", () => {
    const { markup } = renderStorefrontPage("/bouquets");
    expect(markup).not.toContain("Hoa tươi cắm tại cửa hàng,");
  });
});

// TASK-032: the storefront is Vietnamese only. Every prerendered page is built from index.html, so the
// template carries the language; the page metadata is Vietnamese and the URL paths are unchanged.
describe("TASK-032: prerendered storefront pages are Vietnamese", () => {
  it("declares Vietnamese in the page template", () => {
    const template = readFileSync(new URL("../../storefront/index.html", import.meta.url), "utf8");
    expect(template).toMatch(/<html lang="vi"/);
    expect(template).toContain('<meta property="og:locale" content="vi_VN" />');
  });

  it("gives Vietnamese titles and structured data on the same URL paths", () => {
    const home = renderStorefrontPage("/", "https://shop.example/");
    expect(home.metadata.title).toBe("FlowerChain | Hoa tươi theo mùa, giao tận nơi");
    expect(home.structuredData).toMatchObject({ "@graph": expect.arrayContaining([expect.objectContaining({ inLanguage: "vi" })]) });

    const product = renderStorefrontPage("/bouquets/rrb-01", "https://shop.example/");
    expect(product.metadata).toMatchObject({ title: "Bó hồng đỏ Đà Lạt | FlowerChain", path: "/bouquets/rrb-01" });
    expect(product.canonical).toBe("https://shop.example/bouquets/rrb-01");
    expect(JSON.stringify(product.structuredData)).toContain('"name":"Danh mục hoa"');
    expect(renderStorefrontPage("/branches").metadata.title).toBe("Hệ thống cửa hàng hoa | FlowerChain");
  });
});
