// @vitest-environment node
import { describe, expect, it } from "vitest";
import { renderStorefrontPage } from "../../storefront/src/entry-server";

// BUG-009: the prerender rendered the homepage body for every public path.
describe("TEST-031: each prerendered storefront page renders its own route", () => {
  it("renders the homepage with its landing sections at /", () => {
    const { markup } = renderStorefrontPage("/");
    expect(markup).toContain("Flowers for");
    expect(markup).toContain("How delivery <em>works</em>");
    expect(markup).toContain("Our flower <em>shops</em>");
    expect(markup).toContain("Bouquets in <em>stock now</em>");
    expect(markup).toContain("Questions before you <em>order</em>");
    expect(markup).toContain("data-testid=\"landing-closing\"");
    // The hero enters from the prerendered page, before any script runs.
    expect(markup).toMatch(/<section class="shop-hero"[^>]*data-enter=""/);
  });

  it("renders the shop directory, not the homepage, at /branches", () => {
    const { markup } = renderStorefrontPage("/branches");
    expect(markup).toMatch(/<h1[^>]*>Our flower <em>shops<\/em><\/h1>/);
    expect(markup).not.toContain("Flowers for");
    expect(markup).not.toContain("How delivery");
  });

  it("does not render the homepage at /bouquets", () => {
    const { markup } = renderStorefrontPage("/bouquets");
    expect(markup).not.toContain("Flowers for");
  });
});
