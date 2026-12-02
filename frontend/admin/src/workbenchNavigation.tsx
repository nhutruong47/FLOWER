import type { StaffRole, StaffUserResponse } from "@flowerchain/shared";

const iconPaths = {
  flower: "M12 12c-4.5 0-7-2-7-4.5C5 3 12 3 12 8c0-5 7-5 7-.5 0 2.5-2.5 4.5-7 4.5Zm0 0c4.5 0 7 2 7 4.5 0 4.5-7 4.5-7-.5 0 5-7 5-7 .5 0-2.5 2.5-4.5 7-4.5Z",
  dashboard: "M3 4h8v8H3zM15 4h6v4h-6zM15 12h6v8h-6zM3 16h8v4H3z",
  order: "M7 3h10l2 4v14H5V7l2-4Zm-2 4h14M9 11a3 3 0 0 0 6 0",
  truck: "M3 5h12v12H3zM15 9h4l3 4v4h-7M7.5 19.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm11 0a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z",
  payment: "M3 6h18v12H3zM3 10h18M7 14h4",
  catalog: "M4 5h16v14H4zM4 10h16M9 5v14M15 10v9",
  tag: "M3 4h8l9 9-7 7-10-10V4Zm4 4h.01",
  stock: "M12 3 3 8v8l9 5 9-5V8l-9-5Zm0 10v8M3 8l9 5 9-5M7.5 5.5l9 5",
  receive: "M12 3v12m-4-4 4 4 4-4M4 15v5h16v-5",
  adjust: "M5 7h14M5 17h14M9 4v6m6 4v6",
  transfer: "M4 8h15m-4-4 4 4-4 4m5 4H5m4-4-4 4 4 4",
  branches: "M20 10c0 6-8 11-8 11S4 16 4 10a8 8 0 1 1 16 0ZM12 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z",
  staff: "M15 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2m18 0v-2a4 4 0 0 0-3-4M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm7-8a4 4 0 0 1 0 8",
  chart: "M3 4v16h18M8 15v-4m5 4V7m5 8V5",
  shield: "M12 22s7-3.5 7-10V5l-7-3-7 3v7c0 6.5 7 10 7 10Zm-3-10 2 2 4-4",
  settings: "M4 6h16M4 12h16M4 18h16M8 4v4m8 2v4m-6 2v4",
  chevron: "m9 6 6 6-6 6",
  arrow: "M5 12h14m-5-5 5 5-5 5",
  menu: "M4 6h16M4 12h16M4 18h16",
  close: "m6 6 12 12M6 18 18 6",
} as const;

export type WorkbenchIconName = keyof typeof iconPaths;

export function WorkbenchIcon({ name }: { name: WorkbenchIconName }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={iconPaths[name]} />
    </svg>
  );
}

export const adminPages = {
  dashboard: { label: "Overview", title: "Operations overview", description: "Monitor revenue, orders and stock across the branches in view.", icon: "dashboard" },
  orders: { label: "Orders", title: "Orders", description: "Review the order queue, update preparation and inspect order receipts.", icon: "order" },
  deliveries: { label: "Fulfilment", title: "Delivery & pickup", description: "Manage orders ready for dispatch or collection.", icon: "truck" },
  payments: { label: "Payments", title: "Payments & refunds", description: "Review payment and refund statuses for orders in scope.", icon: "payment" },
  catalog: { label: "Catalog", title: "Product catalog", description: "Browse the central list of arrangements, units and product codes.", icon: "catalog" },
  "branch-prices": { label: "Branch prices", title: "Branch pricing", description: "Manage the prices customers see for each branch.", icon: "tag" },
  inventory: { label: "Stock & movements", title: "Stock & movements", description: "Review available and reserved stock alongside its movement history.", icon: "stock" },
  "goods-receipts": { label: "Goods receipts", title: "Goods receipts", description: "Record products delivered by suppliers to a branch.", icon: "receive" },
  spoilage: { label: "Stock adjustments", title: "Stock adjustments", description: "Record spoilage and damage with a preview of the remaining stock.", icon: "adjust" },
  transfers: { label: "Transfers", title: "Stock transfers", description: "Track stock moving between branches and record receipts.", icon: "transfer" },
  branches: { label: "Branches", title: "Branches", description: "Check locations, opening hours and delivery coverage.", icon: "branches" },
  staff: { label: "Staff & roles", title: "Staff & roles", description: "Review staff accounts, role assignments and branch access.", icon: "staff" },
  reports: { label: "Revenue reports", title: "Revenue reports", description: "Compare completed orders and revenue across the branches in view.", icon: "chart" },
  "audit-logs": { label: "Audit log", title: "Audit log", description: "Inspect recorded activity and before-and-after values.", icon: "shield" },
  settings: { label: "Settings", title: "Workspace settings", description: "Review chain-wide defaults for orders and payments.", icon: "settings" },
} as const satisfies Record<string, { label: string; title: string; description: string; icon: WorkbenchIconName }>;

export type AdminSection = keyof typeof adminPages;

/**
 * The workbench is a numbered route that follows a day's work, instead of one long list of tabs (TASK-028):
 * look at the day, set up, prepare products and prices, handle stock, serve orders, then review.
 * Only the current step shows its pages; the others collapse to one line each.
 */
export const adminSteps: { label: string; sections: readonly AdminSection[] }[] = [
  { label: "Overview", sections: ["dashboard"] },
  { label: "Set up", sections: ["branches", "staff", "settings"] },
  { label: "Products & prices", sections: ["catalog", "branch-prices"] },
  { label: "Stock", sections: ["goods-receipts", "inventory", "spoilage", "transfers"] },
  { label: "Orders & delivery", sections: ["orders", "deliveries", "payments"] },
  { label: "Reports & control", sections: ["reports", "audit-logs"] },
];

export type VisibleStep = { label: string; sections: AdminSection[] };

/** The steps this user can see, each with only the pages their role allows; empty steps are dropped. */
export function visibleSteps(visibleSections: readonly AdminSection[]): VisibleStep[] {
  return adminSteps
    .map(({ label, sections }) => ({ label, sections: sections.filter((page) => visibleSections.includes(page)) }))
    .filter(({ sections }) => sections.length > 0);
}

export const staffRoleLabels: Record<StaffRole, string> = {
  SYSTEM_OWNER: "System owner",
  HEAD_OFFICE_ADMIN: "Head Office Admin",
  BRANCH_MANAGER: "Branch Manager",
  SALES_STAFF: "Sales Staff",
  INVENTORY_STAFF: "Inventory Staff",
  DELIVERY_STAFF: "Delivery Staff",
};

export function staffName(staff: StaffUserResponse) {
  return staff.fullName.split(" (", 1)[0];
}

export function isInventoryWorkspace(staff: StaffUserResponse) {
  return !staff.globalAccess && !staff.roles.includes("BRANCH_MANAGER") && staff.roles.includes("INVENTORY_STAFF");
}

export function availableSections(staff: StaffUserResponse): AdminSection[] {
  if (staff.globalAccess) return adminSteps.flatMap(({ sections }) => sections);
  if (staff.roles.includes("BRANCH_MANAGER")) {
    return adminSteps.flatMap(({ sections }) => sections).filter((section) => section !== "staff" && section !== "settings");
  }
  if (isInventoryWorkspace(staff)) {
    return ["dashboard", "catalog", "inventory", "goods-receipts", "spoilage", "transfers", "branches"];
  }
  return ["dashboard", "branches"];
}
