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

// Menu and page texts are in Vietnamese at the owner's request (TASK-031; B7 is otherwise still open).
export const adminPages = {
  dashboard: { label: "Tổng quan", title: "Tổng quan vận hành", description: "Theo dõi doanh thu, đơn hàng và tồn kho của các chi nhánh đang xem.", icon: "dashboard" },
  orders: { label: "Đơn hàng", title: "Đơn hàng", description: "Xem hàng đợi đơn, cập nhật khâu chuẩn bị và xem biên nhận đơn.", icon: "order" },
  deliveries: { label: "Giao & nhận hàng", title: "Giao hàng & nhận tại cửa hàng", description: "Quản lý đơn sẵn sàng để giao hoặc để khách tới lấy.", icon: "truck" },
  payments: { label: "Thanh toán", title: "Thanh toán & hoàn tiền", description: "Xem trạng thái thanh toán và hoàn tiền của các đơn trong phạm vi.", icon: "payment" },
  catalog: { label: "Danh mục", title: "Danh mục sản phẩm", description: "Xem danh sách mẫu hoa chung, đơn vị tính và mã sản phẩm.", icon: "catalog" },
  "branch-prices": { label: "Giá theo chi nhánh", title: "Giá theo chi nhánh", description: "Quản lý giá khách thấy ở từng chi nhánh.", icon: "tag" },
  inventory: { label: "Tồn kho & biến động", title: "Tồn kho & biến động", description: "Xem hàng còn và hàng đang giữ, kèm lịch sử biến động.", icon: "stock" },
  "goods-receipts": { label: "Nhập hàng", title: "Phiếu nhập hàng", description: "Ghi nhận hàng nhà cung cấp giao tới chi nhánh.", icon: "receive" },
  spoilage: { label: "Điều chỉnh kho", title: "Điều chỉnh kho", description: "Ghi nhận hoa hỏng, dập, kèm xem trước số còn lại.", icon: "adjust" },
  transfers: { label: "Chuyển kho", title: "Chuyển kho giữa chi nhánh", description: "Theo dõi hàng chuyển giữa các chi nhánh và ghi nhận khi nhận hàng.", icon: "transfer" },
  branches: { label: "Chi nhánh", title: "Chi nhánh", description: "Xem địa điểm, giờ mở cửa và phạm vi giao hàng.", icon: "branches" },
  staff: { label: "Nhân viên & vai trò", title: "Nhân viên & vai trò", description: "Xem tài khoản nhân viên, vai trò và quyền theo chi nhánh.", icon: "staff" },
  reports: { label: "Báo cáo doanh thu", title: "Báo cáo doanh thu", description: "So sánh đơn hoàn thành và doanh thu giữa các chi nhánh đang xem.", icon: "chart" },
  "audit-logs": { label: "Nhật ký hoạt động", title: "Nhật ký hoạt động", description: "Xem các hoạt động đã ghi và giá trị trước, sau khi thay đổi.", icon: "shield" },
  settings: { label: "Cài đặt", title: "Cài đặt hệ thống", description: "Xem các mặc định chung cho đơn hàng và thanh toán.", icon: "settings" },
} as const satisfies Record<string, { label: string; title: string; description: string; icon: WorkbenchIconName }>;

export type AdminSection = keyof typeof adminPages;

/**
 * The workbench is a numbered route that follows a day's work, instead of one long list of tabs (TASK-028):
 * look at the day, set up, prepare products and prices, handle stock, serve orders, then review.
 * Only the current step shows its pages; the others collapse to one line each.
 */
export const adminSteps: { label: string; sections: readonly AdminSection[] }[] = [
  { label: "Tổng quan", sections: ["dashboard"] },
  { label: "Thiết lập", sections: ["branches", "staff", "settings"] },
  { label: "Sản phẩm & giá", sections: ["catalog", "branch-prices"] },
  { label: "Kho hàng", sections: ["goods-receipts", "inventory", "spoilage", "transfers"] },
  { label: "Đơn hàng & giao hàng", sections: ["orders", "deliveries", "payments"] },
  { label: "Báo cáo & kiểm soát", sections: ["reports", "audit-logs"] },
];

export type VisibleStep = { label: string; sections: AdminSection[] };

/** The steps this user can see, each with only the pages their role allows; empty steps are dropped. */
export function visibleSteps(visibleSections: readonly AdminSection[]): VisibleStep[] {
  return adminSteps
    .map(({ label, sections }) => ({ label, sections: sections.filter((page) => visibleSections.includes(page)) }))
    .filter(({ sections }) => sections.length > 0);
}

export const staffRoleLabels: Record<StaffRole, string> = {
  SYSTEM_OWNER: "Chủ hệ thống",
  HEAD_OFFICE_ADMIN: "Quản trị trụ sở",
  BRANCH_MANAGER: "Quản lý chi nhánh",
  SALES_STAFF: "Nhân viên bán hàng",
  INVENTORY_STAFF: "Nhân viên kho",
  DELIVERY_STAFF: "Nhân viên giao hàng",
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
