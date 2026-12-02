import React from "react";
import { describe, expect, it } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { AdminApp } from "../../admin/src/AdminApp";
import { visibleSteps } from "../../admin/src/workbenchNavigation";

// TASK-028: the admin sidebar is a numbered, step-by-step route instead of one long list of tabs.
describe("Admin workbench step-by-step navigation (TASK-028)", () => {
  function sidebar() {
    return screen.getByRole("navigation", { name: "Admin workbench navigation" });
  }

  it("shows numbered steps and only the current step's pages", () => {
    render(<AdminApp />);

    const steps = within(sidebar()).getAllByRole("listitem");
    expect(steps.map((step) => step.querySelector(".admin-step-text strong")?.textContent)).toEqual([
      "Overview", "Set up", "Products & prices", "Stock", "Orders & delivery", "Reports & control",
    ]);
    expect(steps[0]).toHaveAttribute("data-state", "current");

    // Pages of steps that are not current are collapsed.
    expect(screen.getByTestId("admin-nav-orders")).not.toBeVisible();
    expect(screen.getByTestId("admin-step-5")).toHaveAttribute("aria-expanded", "false");

    // Opening a step goes to its first page and shows only that step's pages.
    fireEvent.click(screen.getByTestId("admin-step-5"));
    expect(screen.getByRole("heading", { level: 1, name: "Orders" })).toBeInTheDocument();
    expect(screen.getByTestId("admin-step-5")).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByTestId("admin-nav-deliveries")).toBeVisible();
    expect(screen.getByTestId("admin-nav-catalog")).not.toBeVisible();
  });

  it("walks the route with the previous and next buttons, across steps", () => {
    render(<AdminApp />);

    // Overview is the first page: there is no previous page.
    expect(screen.queryByTestId("admin-step-previous")).not.toBeInTheDocument();
    expect(screen.getByText("Step 1 of 6: Overview")).toBeInTheDocument();

    fireEvent.click(screen.getByTestId("admin-step-next"));
    expect(screen.getByRole("heading", { level: 1, name: "Branches" })).toBeInTheDocument();
    expect(screen.getByText("Step 2 of 6: Set up")).toBeInTheDocument();

    fireEvent.click(screen.getByTestId("admin-step-previous"));
    expect(screen.getByText("Step 1 of 6: Overview")).toBeInTheDocument();

    // The last page of the route has no next page.
    fireEvent.click(screen.getByTestId("admin-nav-audit-logs"));
    expect(screen.getByText("Step 6 of 6: Reports & control")).toBeInTheDocument();
    expect(screen.queryByTestId("admin-step-next")).not.toBeInTheDocument();
  });

  it("marks each page change as forward or back for the 3D transition (TASK-029)", () => {
    render(<AdminApp />);

    // No entrance animation on the first page.
    expect(screen.getByTestId("admin-page-stage")).toHaveAttribute("data-direction", "none");

    fireEvent.click(screen.getByTestId("admin-step-next"));
    expect(screen.getByTestId("admin-page-stage")).toHaveAttribute("data-direction", "forward");

    fireEvent.click(screen.getByTestId("admin-step-previous"));
    expect(screen.getByTestId("admin-page-stage")).toHaveAttribute("data-direction", "back");

    // Jumping ahead to a later step is forward; jumping to an earlier one is back.
    fireEvent.click(screen.getByTestId("admin-step-5"));
    expect(screen.getByTestId("admin-page-stage")).toHaveAttribute("data-direction", "forward");
    fireEvent.click(screen.getByTestId("admin-step-3"));
    expect(screen.getByTestId("admin-page-stage")).toHaveAttribute("data-direction", "back");
  });

  it("drops steps and pages the role cannot use, and renumbers the rest", () => {
    // Inventory staff: overview, branches, catalog and the stock pages only (REQ-011 scope is unchanged).
    const steps = visibleSteps(["dashboard", "catalog", "inventory", "goods-receipts", "spoilage", "transfers", "branches"]);
    expect(steps.map(({ label, sections }) => [label, sections])).toEqual([
      ["Overview", ["dashboard"]],
      ["Set up", ["branches"]],
      ["Products & prices", ["catalog"]],
      ["Stock", ["goods-receipts", "inventory", "spoilage", "transfers"]],
    ]);
  });
});
