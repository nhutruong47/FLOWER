import React from "react";
import { afterEach, describe, expect, it } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { StorefrontApp } from "../../storefront/src/StorefrontApp";

// TASK-030: the storefront page area swings in by direction when the page changes.
describe("Storefront 3D page transition (TASK-030)", () => {
  afterEach(() => window.history.replaceState(null, "", "/"));

  function stage() {
    return screen.getByTestId("shop-page-stage");
  }

  function navLink(name: string) {
    return screen.getAllByRole("link", { name }).find((link) => link.closest("nav"))!;
  }

  it("does not animate the first page, so a server-rendered page hydrates still", () => {
    render(<StorefrontApp />);
    expect(stage()).toHaveAttribute("data-direction", "none");
  });

  it("swings forward to a later page and back to an earlier one", () => {
    render(<StorefrontApp />);

    fireEvent.click(navLink("Flower care"));
    expect(stage()).toHaveAttribute("data-direction", "forward");

    fireEvent.click(navLink("Shop bouquets"));
    expect(stage()).toHaveAttribute("data-direction", "back");
  });

  it("treats the browser back button as going back", () => {
    render(<StorefrontApp />);
    fireEvent.click(navLink("Our branches"));
    expect(stage()).toHaveAttribute("data-direction", "forward");

    act(() => {
      window.history.replaceState(null, "", "/");
      window.dispatchEvent(new PopStateEvent("popstate"));
    });
    expect(stage()).toHaveAttribute("data-direction", "back");
  });
});
