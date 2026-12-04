import { useEffect, useMemo, useRef, useState } from "react";
import {
  AuditLogResponse,
  BranchInventoryItemResponse,
  Button,
  DEMO_AUDIT_LOGS,
  DEMO_BRANCHES,
  DEMO_MOVEMENTS,
  DEMO_ORDERS,
  DEMO_PRODUCT_SEEDS,
  DEMO_STAFF_PROFILES,
  DEMO_STOCK_TRANSFERS,
  formatVnd,
  FormField,
  getDemoBranchInventory,
  InventoryMovementResponse,
  OrderDetailResponse,
  OrderSnapshotReceiptTable,
  OrderStatus,
  ProblemAlertBanner,
  ProblemDetail,
  StaffUserResponse,
  StockTransferResponse,
} from "@flowerchain/shared";
import {
  AdminAuditLog,
  AdminBranchDirectory,
  AdminRevenueReport,
  AdminSettings,
  AdminStaffDirectory,
} from "./AdminGovernance";
import {
  codeLabel,
  fulfilmentLabels,
  movementReasonLabels,
  orderStatusLabels,
  paymentStatusLabels,
  transferStatusLabels,
} from "./adminLabels";
import { AdminOverview } from "./AdminOverview";
import { InventoryProductCell } from "./InventoryProductCell";
import { LiveAdminOperations } from "./LiveAdminOperations";
import { LiveDeliveryDesk } from "./LiveDeliveryDesk";
import {
  adminPages,
  availableSections,
  isInventoryWorkspace,
  staffName,
  staffRoleLabels,
  visibleSteps,
  WorkbenchIcon,
  type AdminSection,
} from "./workbenchNavigation";
import "./admin.css";

export { AuditDiffDrawer } from "./AdminGovernance";

/** The amount one click adds to a branch price in the demo price list (REQ-004). */
const priceStep = 20_000;

/* CMP-10: AdminBranchScopeSwitcher (REQ-011, REQ-012, UI-AC-07) */
export function AdminBranchScopeSwitcher({
  staff,
  selectedBranchFilter,
  onSelectBranchFilter,
  onSwitchDemoRole,
}: {
  staff: StaffUserResponse;
  selectedBranchFilter: string;
  onSelectBranchFilter: (branchId: string) => void;
  onSwitchDemoRole: (profileKey: string) => void;
}) {
  const authorizedBranchNames = DEMO_BRANCHES
    .filter((branch) => staff.authorizedBranchIds.includes(branch.id))
    .map((branch) => branch.name)
    .join(", ");
  const profileKey = Object.keys(DEMO_STAFF_PROFILES).find((key) => DEMO_STAFF_PROFILES[key].id === staff.id);

  return (
    <div className="admin-scope" data-testid="admin-branch-scope-bar">
      {staff.globalAccess ? (
        <div className="admin-context-control admin-branch-control">
          <label htmlFor="admin-global-branch-filter">Chi nhánh đang xem</label>
          <select
            id="admin-global-branch-filter"
            data-testid="admin-branch-filter-select"
            value={selectedBranchFilter}
            onChange={(event) => onSelectBranchFilter(event.target.value)}
          >
            <option value="ALL">Tất cả chi nhánh</option>
            {DEMO_BRANCHES.map((branch) => (
              <option key={branch.id} value={branch.id}>{branch.name}</option>
            ))}
          </select>
        </div>
      ) : (
        <div className="admin-branch-scope" data-testid="locked-branch-scope-badge">
          <WorkbenchIcon name="shield" />
          <span>{authorizedBranchNames || "Chưa được giao chi nhánh"}</span>
        </div>
      )}

      <div className="admin-context-control">
        <label htmlFor="demo-staff-persona-switcher">Xem thử vai trò</label>
        <select
          id="demo-staff-persona-switcher"
          data-testid="staff-persona-select"
          value={profileKey}
          onChange={(event) => onSwitchDemoRole(event.target.value)}
        >
          {Object.entries(DEMO_STAFF_PROFILES).map(([key, profile]) => (
            <option key={key} value={key}>{staffRoleLabels[profile.roles[0]]}</option>
          ))}
        </select>
      </div>
    </div>
  );
}

/* CMP-12: StockLevelBadge & MovementDeltaCell */
export function StockLevelBadge({ availableStock }: { availableStock: number }) {
  const low = availableStock <= 3;
  return (
    <span
      className="tabular-nums"
      style={{
        padding: "2px 10px",
        borderRadius: "var(--radius-pill)",
        fontSize: "var(--text-xs)",
        fontWeight: 600,
        backgroundColor: low ? "var(--color-warning-bg)" : "var(--color-success-bg)",
        color: low ? "var(--color-warning-ink)" : "var(--color-success-ink)",
      }}
    >
      {availableStock} đơn vị
    </span>
  );
}

export function MovementDeltaCell({ delta }: { delta: number }) {
  const positive = delta > 0;
  return (
    <span
      className="tabular-nums"
      style={{
        fontWeight: 600,
        color: positive ? "var(--color-success-ink)" : "var(--color-danger-ink)",
      }}
    >
      {positive ? `+${delta}` : `${delta}`}
    </span>
  );
}

export function AdminApp() {
  const [section, setSection] = useState<AdminSection>("dashboard");
  // Direction of the last page change, used by the 3D page transition (TASK-029). "none" = first render.
  const [pageDirection, setPageDirection] = useState<"none" | "forward" | "back">("none");
  const [liveDeliveryOpen, setLiveDeliveryOpen] = useState(false);
  const [liveOpsOpen, setLiveOpsOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const pageHeading = useRef<HTMLHeadingElement>(null);
  const shouldFocusHeading = useRef(false);
  const alertRegion = useRef<HTMLDivElement>(null);
  const [currentStaff, setCurrentStaff] = useState<StaffUserResponse>(
    DEMO_STAFF_PROFILES.HEAD_OFFICE
  );
  const [selectedBranchFilter, setSelectedBranchFilter] = useState<string>("ALL");
  const [problemError, setProblemError] = useState<ProblemDetail | null>(null);

  useEffect(() => {
    if (window.scrollY > 0) window.scrollTo(0, 0);
    if (shouldFocusHeading.current) {
      pageHeading.current?.focus({ preventScroll: true });
      shouldFocusHeading.current = false;
    }
  }, [section, liveDeliveryOpen]);

  useEffect(() => {
    if (problemError) alertRegion.current?.scrollIntoView?.({ block: "nearest" });
  }, [problemError]);

  // Operational state
  const [orders, setOrders] = useState<OrderDetailResponse[]>(DEMO_ORDERS);
  const [selectedOrder, setSelectedOrder] = useState<OrderDetailResponse | null>(DEMO_ORDERS[0]);
  const [inventoryByBranch, setInventoryByBranch] = useState<
    Record<string, BranchInventoryItemResponse[]>
  >(() => ({
    [DEMO_BRANCHES[0].id]: getDemoBranchInventory(DEMO_BRANCHES[0].id),
    [DEMO_BRANCHES[1].id]: getDemoBranchInventory(DEMO_BRANCHES[1].id),
    [DEMO_BRANCHES[2].id]: getDemoBranchInventory(DEMO_BRANCHES[2].id),
  }));
  const [movements, setMovements] = useState<InventoryMovementResponse[]>(DEMO_MOVEMENTS);
  const [transfers, setTransfers] = useState<StockTransferResponse[]>(DEMO_STOCK_TRANSFERS);
  const [auditLogs, setAuditLogs] = useState<AuditLogResponse[]>(DEMO_AUDIT_LOGS);
  const [inspectedAudit, setInspectedAudit] = useState<AuditLogResponse | null>(null);

  // Spoilage adjustment form state (REQ-007, UI-AC-08)
  const [spoilageBranchId, setSpoilageBranchId] = useState<string>(DEMO_BRANCHES[0].id);
  const [spoilageProductId, setSpoilageProductId] = useState<string>(
    DEMO_PRODUCT_SEEDS[0].productId
  );
  const [spoilageType, setSpoilageType] = useState<"SPOILAGE" | "DAMAGED">("SPOILAGE");
  const [spoilageDeductionQty, setSpoilageDeductionQty] = useState<number>(1);
  const [spoilageReason, setSpoilageReason] = useState<string>("Loại bỏ cành hoa héo");

  // Goods receipt form state (REQ-008, REQ-016)
  const [receiptBranchId, setReceiptBranchId] = useState<string>(DEMO_BRANCHES[0].id);
  const [receiptSupplier, setReceiptSupplier] = useState<string>("Nông trại hoa hồng Đà Lạt");
  const [receiptProductId, setReceiptProductId] = useState<string>(
    DEMO_PRODUCT_SEEDS[0].productId
  );
  const [receiptQty, setReceiptQty] = useState<number>(10);

  // Branch price form state (REQ-004)
  const [pricingBranchId, setPricingBranchId] = useState<string>(DEMO_BRANCHES[0].id);
  const [branchPricesMap, setBranchPricesMap] = useState<Record<string, Record<string, string>>>(
    () => {
      const map: Record<string, Record<string, string>> = {};
      for (const b of DEMO_BRANCHES) {
        map[b.id] = {};
        for (const p of DEMO_PRODUCT_SEEDS) {
          map[b.id][p.productId] = p.branchPrices[b.id]?.price ?? "450000.00";
        }
      }
      return map;
    }
  );

  const effectiveAuthorizedBranchIds = useMemo(() => {
    if (currentStaff.globalAccess) {
      if (selectedBranchFilter !== "ALL") {
        return [selectedBranchFilter];
      }
      return DEMO_BRANCHES.map((b) => b.id);
    }
    return currentStaff.authorizedBranchIds;
  }, [currentStaff, selectedBranchFilter]);

  const activeSingleBranchId = effectiveAuthorizedBranchIds[0] ?? DEMO_BRANCHES[0].id;

  const visibleOrders = useMemo(
    () => orders.filter((o) => effectiveAuthorizedBranchIds.includes(o.processingBranchId)),
    [orders, effectiveAuthorizedBranchIds]
  );

  const currentSpoilageItem = useMemo(() => {
    const list = inventoryByBranch[spoilageBranchId] ?? [];
    return list.find((i) => i.productId === spoilageProductId) ?? list[0];
  }, [inventoryByBranch, spoilageBranchId, spoilageProductId]);

  const resultingSpoilageStock =
    (currentSpoilageItem?.availableStock ?? 0) - Math.abs(spoilageDeductionQty);

  function assertBranchAccessOrSetProblem(targetBranchId: string): boolean {
    setProblemError(null);
    if (
      !currentStaff.globalAccess &&
      !currentStaff.authorizedBranchIds.includes(targetBranchId)
    ) {
      setProblemError({
        type: "https://flowerchain.com/problems/branch-access-denied",
        title: "Không có quyền với chi nhánh",
        status: 403,
        detail: `Bạn không có quyền xem hoặc thay đổi dữ liệu của chi nhánh ${
          DEMO_BRANCHES.find((branch) => branch.id === targetBranchId)?.name ?? targetBranchId
        } (REQ-011, REQ-012).`,
        errorCode: "BRANCH_ACCESS_DENIED",
        requestId: "req_01JDF9BRANCH403",
        timestamp: new Date().toISOString(),
      });
      return false;
    }
    return true;
  }

  function setFormBranch(branchId: string) {
    setSpoilageBranchId(branchId);
    setReceiptBranchId(branchId);
    setPricingBranchId(branchId);
  }

  function handleSelectBranch(branchId: string) {
    setProblemError(null);
    setInspectedAudit(null);
    setSelectedBranchFilter(branchId);
    if (branchId !== "ALL") setFormBranch(branchId);
  }

  function handleSwitchPersona(key: string) {
    setProblemError(null);
    setInspectedAudit(null);
    const next = DEMO_STAFF_PROFILES[key] ?? DEMO_STAFF_PROFILES.HEAD_OFFICE;
    setCurrentStaff(next);
    setSelectedBranchFilter(next.globalAccess ? "ALL" : next.authorizedBranchIds[0] ?? "ALL");
    setFormBranch(next.authorizedBranchIds[0] ?? DEMO_BRANCHES[0].id);
    setSection("dashboard");
    setMenuOpen(false);
  }

  const visibleSections = availableSections(currentStaff);
  const steps = visibleSteps(visibleSections);
  const currentStepIndex = Math.max(0, steps.findIndex((step) => step.sections.includes(section)));
  const route = steps.flatMap((step) => step.sections);
  const routeIndex = route.indexOf(section);
  const previousPage = routeIndex > 0 ? route[routeIndex - 1] : undefined;
  const nextPage = routeIndex >= 0 && routeIndex < route.length - 1 ? route[routeIndex + 1] : undefined;
  const inventoryWorkspace = isInventoryWorkspace(currentStaff);
  const overviewHeading = inventoryWorkspace ? "Tổng quan kho" : "Vận hành chi nhánh";
  const overviewDescription = inventoryWorkspace
    ? "Theo dõi hàng còn, điều chỉnh và chuyển kho của chi nhánh."
    : "Xem đơn hàng, tồn kho và kết quả kinh doanh của chi nhánh.";
  const hasBranchOverview = section === "dashboard" && !currentStaff.globalAccess;

  function handleNavigate(next: AdminSection) {
    if (!visibleSections.includes(next)) return;
    setProblemError(null);
    setMenuOpen(false);
    if (next === section) {
      if (window.scrollY > 0) window.scrollTo(0, 0);
      pageHeading.current?.focus({ preventScroll: true });
      return;
    }
    shouldFocusHeading.current = true;
    setPageDirection(route.indexOf(next) >= routeIndex ? "forward" : "back");
    setSection(next);
  }

  function handleRecordSpoilage() {
    if (!assertBranchAccessOrSetProblem(spoilageBranchId)) {
      return;
    }
    const available = currentSpoilageItem?.availableStock ?? 0;
    if (spoilageDeductionQty <= 0 || available - spoilageDeductionQty < 0) {
      setProblemError({
        type: "https://flowerchain.com/problems/insufficient-stock",
        title: "Không thể giảm tồn kho xuống dưới 0",
        status: 409,
        detail: `Số lượng có sẵn (${available}) không đủ để trừ ${spoilageDeductionQty} (REQ-007).`,
        errorCode: "INVENTORY_INSUFFICIENT_STOCK",
        requestId: "req_01JDF9STOCK409",
        timestamp: new Date().toISOString(),
      });
      return;
    }

    const newAvailable = available - spoilageDeductionQty;
    setInventoryByBranch((prev) => ({
      ...prev,
      [spoilageBranchId]: (prev[spoilageBranchId] ?? []).map((item) =>
        item.productId === spoilageProductId
          ? { ...item, availableStock: newAvailable, updatedAt: new Date().toISOString() }
          : item
      ),
    }));

    setMovements((prev) => [
      {
        id: `mov-${Date.now()}`,
        branchId: spoilageBranchId,
        productId: spoilageProductId,
        reasonCode: spoilageType,
        quantityDelta: -spoilageDeductionQty,
        availableAfter: newAvailable,
        reservedAfter: currentSpoilageItem?.reservedStock ?? 0,
        sourceDocumentType: "STOCK_ADJUSTMENT",
        sourceDocumentId: `adj-${Date.now()}`,
        actorId: currentStaff.id,
        actorType: "STAFF",
        note: spoilageReason,
        createdAt: new Date().toISOString(),
      },
      ...prev,
    ]);
  }

  function handleRecordGoodsReceipt() {
    if (!assertBranchAccessOrSetProblem(receiptBranchId)) {
      return;
    }
    const currentList = inventoryByBranch[receiptBranchId] ?? [];
    const targetItem = currentList.find((i) => i.productId === receiptProductId);
    const newAvailable = (targetItem?.availableStock ?? 0) + receiptQty;

    setInventoryByBranch((prev) => ({
      ...prev,
      [receiptBranchId]: (prev[receiptBranchId] ?? []).map((item) =>
        item.productId === receiptProductId
          ? { ...item, availableStock: newAvailable, updatedAt: new Date().toISOString() }
          : item
      ),
    }));

    setMovements((prev) => [
      {
        id: `mov-${Date.now()}`,
        branchId: receiptBranchId,
        productId: receiptProductId,
        reasonCode: "GOODS_RECEIPT",
        quantityDelta: receiptQty,
        availableAfter: newAvailable,
        reservedAfter: targetItem?.reservedStock ?? 0,
        sourceDocumentType: "GOODS_RECEIPT",
        sourceDocumentId: `gr-${Date.now()}`,
        actorId: currentStaff.id,
        actorType: "STAFF",
        note: `Nhập hàng trực tiếp vào chi nhánh từ ${receiptSupplier} (REQ-016)`,
        createdAt: new Date().toISOString(),
      },
      ...prev,
    ]);
  }

  function handleUpdateBranchPrice(branchId: string, productId: string, newPrice: string) {
    if (!assertBranchAccessOrSetProblem(branchId)) {
      return;
    }
    const oldPrice = branchPricesMap[branchId]?.[productId] ?? "450000.00";
    setBranchPricesMap((prev) => ({
      ...prev,
      [branchId]: {
        ...(prev[branchId] ?? {}),
        [productId]: newPrice,
      },
    }));
    setAuditLogs((prev) => [
      {
        id: `aud-${Date.now()}`,
        category: "PRICE_CHANGE",
        action: "BRANCH_PRICE_UPSERTED",
        branchId,
        targetEntityType: "BRANCH_PRODUCT_PRICE",
        targetEntityId: productId,
        actorId: currentStaff.id,
        actorType: "STAFF",
        oldValues: { unitPrice: oldPrice },
        newValues: { unitPrice: newPrice },
        createdAt: new Date().toISOString(),
      },
      ...prev,
    ]);
  }

  function handleTransitionOrderStatus(orderId: string, toStatus: OrderStatus) {
    const target = orders.find((o) => o.id === orderId);
    if (!target || !assertBranchAccessOrSetProblem(target.processingBranchId)) {
      return;
    }
    setOrders((prev) =>
      prev.map((o) =>
        o.id === orderId ? { ...o, status: toStatus, updatedAt: new Date().toISOString() } : o
      )
    );
    if (selectedOrder?.id === orderId) {
      setSelectedOrder({ ...target, status: toStatus });
    }
  }

  function handleReceiveTransfer(transfer: StockTransferResponse) {
    if (!assertBranchAccessOrSetProblem(transfer.targetBranchId)) {
      return;
    }
    setTransfers((prev) =>
      prev.map((t) =>
        t.id === transfer.id
          ? {
              ...t,
              status: "COMPLETED",
              lines: t.lines.map((l) => ({
                ...l,
                receivedQuantity: l.dispatchedQuantity ?? l.requestedQuantity,
              })),
            }
          : t
      )
    );
  }

  function switchDeliveryWorkspace(open: boolean) {
    shouldFocusHeading.current = true;
    setMenuOpen(false);
    setLiveOpsOpen(false);
    setLiveDeliveryOpen(open);
  }

  function switchLiveOpsWorkspace(open: boolean) {
    shouldFocusHeading.current = true;
    setMenuOpen(false);
    setLiveDeliveryOpen(false);
    setLiveOpsOpen(open);
  }

  if (liveOpsOpen) {
    return (
      <div className="admin-workbench admin-live-workbench">
        <a className="admin-skip" href="#admin-content">Bỏ qua, tới nội dung chính</a>
        <header className="admin-topbar">
          <div className="admin-breadcrumb">
            <span>FlowerChain</span>
            <WorkbenchIcon name="chevron" />
            <strong>Vận hành trực tiếp (Live API)</strong>
          </div>
          <Button variant="secondary" onClick={() => switchLiveOpsWorkspace(false)}>Quay lại bản demo</Button>
        </header>
        <main className="admin-main" id="admin-content" tabIndex={-1}>
          <div className="admin-page-heading">
            <div>
              <h1 ref={pageHeading} tabIndex={-1}>Vận hành trực tiếp</h1>
              <p>Quản lý chi nhánh, giá bán, tồn kho, nhập hàng, chuyển kho và báo cáo trực tiếp trên dữ liệu thật.</p>
            </div>
          </div>
          <LiveAdminOperations />
        </main>
      </div>
    );
  }

  if (liveDeliveryOpen) {
    return (
      <div className="admin-workbench admin-live-workbench">
        <a className="admin-skip" href="#admin-content">Bỏ qua, tới nội dung chính</a>
        <header className="admin-topbar">
          <div className="admin-breadcrumb">
            <span>FlowerChain</span>
            <WorkbenchIcon name="chevron" />
            <strong>Giao hàng trực tiếp</strong>
          </div>
          <Button variant="secondary" onClick={() => switchDeliveryWorkspace(false)}>Quay lại bản demo</Button>
        </header>
        <main className="admin-main" id="admin-content" tabIndex={-1}>
          <div className="admin-page-heading">
            <div>
              <h1 ref={pageHeading} tabIndex={-1}>Giao hàng trực tiếp</h1>
              <p>Tìm đơn của chi nhánh và ghi nhận mã đặt giao với đơn vị vận chuyển.</p>
            </div>
          </div>
          <LiveDeliveryDesk />
        </main>
      </div>
    );
  }

  return (
    <div
      className="admin-workbench"
      onKeyDown={(event) => {
        if (event.key === "Escape" && menuOpen) {
          setMenuOpen(false);
          menuButton.current?.focus();
        }
      }}
    >
      <a className="admin-skip" href="#admin-content">Bỏ qua, tới nội dung chính</a>
      <header className="admin-topbar">
        <div className="admin-topbar-left">
          <button
            ref={menuButton}
            type="button"
            className="admin-menu-button"
            onClick={() => setMenuOpen((open) => !open)}
            aria-expanded={menuOpen}
            aria-controls="admin-sidebar"
            aria-label={menuOpen ? "Đóng menu" : "Mở menu"}
          >
            <WorkbenchIcon name={menuOpen ? "close" : "menu"} />
          </button>
          <div className="admin-breadcrumb">
            <span>Quản trị</span>
            <WorkbenchIcon name="chevron" />
            <strong>{adminPages[section].label}</strong>
          </div>
        </div>
        <AdminBranchScopeSwitcher
          staff={currentStaff}
          selectedBranchFilter={selectedBranchFilter}
          onSelectBranchFilter={handleSelectBranch}
          onSwitchDemoRole={handleSwitchPersona}
        />
      </header>

      <aside className="admin-sidebar" id="admin-sidebar" data-open={menuOpen}>
        <button className="admin-brand" type="button" onClick={() => handleNavigate("dashboard")}>
          <span className="admin-brand-mark"><WorkbenchIcon name="flower" /></span>
          <span><strong>FlowerChain</strong><small>Bảng điều hành</small></span>
        </button>
        <nav aria-label="Menu quản trị" className="admin-navigation">
          <ol className="admin-step-list">
            {steps.map((step, index) => {
              const current = index === currentStepIndex;
              const single = step.sections.length === 1;
              const pagesId = `admin-step-pages-${index + 1}`;
              return (
                <li className="admin-step" key={step.label} data-state={current ? "current" : undefined}>
                  <button
                    type="button"
                    className="admin-step-head"
                    data-testid={single ? `admin-nav-${step.sections[0]}` : `admin-step-${index + 1}`}
                    aria-current={single && current ? "page" : undefined}
                    aria-expanded={single ? undefined : current}
                    aria-controls={single ? undefined : pagesId}
                    onClick={() => handleNavigate(step.sections[0])}
                  >
                    <span className="admin-step-number" aria-hidden="true">{index + 1}</span>
                    <span className="admin-step-text">
                      <strong>{step.label}</strong>
                      {!single && !current && (
                        <small>{step.sections.map((page) => adminPages[page].label).join(" · ")}</small>
                      )}
                    </span>
                  </button>
                  {!single && (
                    <div className="admin-step-pages" id={pagesId} hidden={!current}>
                      {step.sections.map((page) => (
                        <button
                          key={page}
                          type="button"
                          data-testid={`admin-nav-${page}`}
                          aria-current={section === page ? "page" : undefined}
                          onClick={() => handleNavigate(page)}
                        >
                          <WorkbenchIcon name={adminPages[page].icon} />
                          <span>{adminPages[page].label}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
          <div className="admin-nav-group admin-live-link">
            <button type="button" onClick={() => switchDeliveryWorkspace(true)}>
              <WorkbenchIcon name="truck" />
              <span>Giao hàng trực tiếp</span>
            </button>
            <button type="button" onClick={() => switchLiveOpsWorkspace(true)}>
              <WorkbenchIcon name="stock" />
              <span>Vận hành trực tiếp</span>
            </button>
          </div>
        </nav>
        <div className="admin-profile">
          <span className="admin-profile-avatar" aria-hidden="true">{staffName(currentStaff).split(" ").map((word) => word.charAt(0)).join("")}</span>
          <span>
            <strong>{staffName(currentStaff)}</strong>
            <small>{currentStaff.roles.map((role) => staffRoleLabels[role]).join(", ")}</small>
          </span>
        </div>
      </aside>

      <main className="admin-main" id="admin-content" tabIndex={-1}>
        {/* key={section} remounts the stage on every page change so the 3D entrance runs (TASK-029). */}
        <div className="admin-page-stage" key={section} data-direction={pageDirection} data-testid="admin-page-stage">
        <div className="admin-page-heading">
          <div>
            <h1 ref={pageHeading} tabIndex={-1}>
              {hasBranchOverview ? overviewHeading : adminPages[section].title}
            </h1>
            <p>{hasBranchOverview ? overviewDescription : adminPages[section].description}</p>
          </div>
          {section === "dashboard" && (
            <span className="admin-context-label">
              <WorkbenchIcon name="branches" />
              {effectiveAuthorizedBranchIds.length === DEMO_BRANCHES.length
                ? "Tất cả chi nhánh"
                : DEMO_BRANCHES.find((branch) => branch.id === activeSingleBranchId)?.district ?? "Theo chi nhánh"}
            </span>
          )}
        </div>
        {problemError && (
          <div className="admin-alert-region" ref={alertRegion}>
            <ProblemAlertBanner problem={problemError} onDismiss={() => setProblemError(null)} />
          </div>
        )}

        {section === "dashboard" && (
          <AdminOverview
            staff={currentStaff}
            branchIds={effectiveAuthorizedBranchIds}
            orders={visibleOrders}
            inventory={inventoryByBranch}
            transfers={transfers}
            onNavigate={handleNavigate}
            onCheckAccess={() => assertBranchAccessOrSetProblem(DEMO_BRANCHES[2].id)}
          />
        )}

        {/* 2. ORDERS & SNAPSHOT DETAIL */}
        {section === "orders" && (
          <div className="admin-page">
            <section className="admin-panel" aria-labelledby="admin-orders-queue">
              <div className="admin-panel-heading">
                <div>
                  <h2 id="admin-orders-queue">Hàng đợi đơn hàng</h2>
                  <p>Mở một đơn để xem sản phẩm và giá tại thời điểm đặt.</p>
                </div>
                <span className="admin-status" data-tone="neutral">
                  {visibleOrders.length} đơn hàng
                </span>
              </div>
              {visibleOrders.length === 0 ? (
                <p className="admin-empty">Không có đơn hàng nào trong phạm vi chi nhánh đã chọn.</p>
              ) : (
                <div className="admin-table-wrap" role="region" aria-label="Bảng hàng đợi đơn hàng" tabIndex={0}>
                  <table className="admin-table tabular-nums">
                    <thead>
                      <tr>
                        <th scope="col">Đơn hàng</th>
                        <th scope="col">Chi nhánh xử lý</th>
                        <th scope="col">Hình thức nhận</th>
                        <th scope="col">Trạng thái</th>
                        <th scope="col" className="admin-table-number">Tổng cộng</th>
                        <th scope="col">Thao tác</th>
                      </tr>
                    </thead>
                    <tbody>
                      {visibleOrders.map((order) => {
                        const branchName =
                          DEMO_BRANCHES.find((branch) => branch.id === order.processingBranchId)?.name ??
                          order.processingBranchId;

                        return (
                          <tr key={order.id}>
                            <th scope="row">
                              {order.orderNumber}
                              <small>{order.recipientName}</small>
                            </th>
                            <td>{branchName}</td>
                            <td>{fulfilmentLabels[order.fulfilmentType]}</td>
                            <td>
                              <span className="admin-status" data-status={order.status.toLowerCase()}>
                                {orderStatusLabels[order.status]}
                              </span>
                            </td>
                            <td className="admin-table-number">{formatVnd(order.totalAmount)}</td>
                            <td>
                              <div className="admin-table-actions">
                                <Button variant="secondary" onClick={() => setSelectedOrder(order)}>
                                  Xem biên nhận
                                </Button>
                                {order.status === "CONFIRMED" && (
                                  <Button
                                    variant="primary"
                                    onClick={() => handleTransitionOrderStatus(order.id, "PREPARING")}
                                  >
                                    Bắt đầu chuẩn bị
                                  </Button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {selectedOrder && visibleOrders.some((order) => order.id === selectedOrder.id) && (
              <section className="admin-order-snapshot" aria-labelledby="admin-order-snapshot-title">
                <div className="admin-panel-heading">
                  <h2 id="admin-order-snapshot-title">Biên nhận đơn hàng</h2>
                </div>
                <div className="admin-table-wrap" role="region" aria-label="Biên nhận đơn hàng lúc đặt" tabIndex={0}>
                  <OrderSnapshotReceiptTable
                    orderNumber={selectedOrder.orderNumber}
                    processingBranchName={
                      DEMO_BRANCHES.find((branch) => branch.id === selectedOrder.processingBranchId)?.name ??
                      selectedOrder.processingBranchId
                    }
                    fulfilmentType={selectedOrder.fulfilmentType}
                    lines={selectedOrder.lines}
                    itemsSubtotal={selectedOrder.itemsSubtotal}
                    deliveryFee={selectedOrder.deliveryFee}
                    totalAmount={selectedOrder.totalAmount}
                  />
                </div>
              </section>
            )}
          </div>
        )}

        {/* 3. DELIVERIES & PICKUP */}
        {section === "deliveries" && (
          <section className="admin-panel" aria-labelledby="admin-delivery-queue">
            <div className="admin-panel-heading">
              <div>
                <h2 id="admin-delivery-queue">Hàng đợi bàn giao</h2>
                <p>Thực hành hoàn tất đơn mẫu, hoặc mở giao hàng trực tiếp cho đơn thật của chi nhánh.</p>
              </div>
              <Button variant="secondary" onClick={() => switchDeliveryWorkspace(true)}>Mở giao hàng trực tiếp</Button>
            </div>
            {visibleOrders.length === 0 ? (
              <p className="admin-empty">Không có đơn cần giao hoặc nhận trong phạm vi chi nhánh đã chọn.</p>
            ) : (
              <div className="admin-table-wrap" role="region" aria-label="Bảng đơn cần bàn giao" tabIndex={0}>
                <table className="admin-table tabular-nums">
                  <thead>
                    <tr>
                      <th scope="col">Đơn hàng</th>
                      <th scope="col">Người nhận</th>
                      <th scope="col">Hình thức nhận</th>
                      <th scope="col">Trạng thái</th>
                      <th scope="col">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleOrders.map((order) => (
                      <tr key={order.id}>
                        <th scope="row">{order.orderNumber}</th>
                        <td>
                          {order.recipientName}
                          <small>{order.recipientPhone}</small>
                        </td>
                        <td>{fulfilmentLabels[order.fulfilmentType]}</td>
                        <td>
                          <span className="admin-status" data-status={order.status.toLowerCase()}>
                            {orderStatusLabels[order.status]}
                          </span>
                        </td>
                        <td>
                          {(order.status === "READY_FOR_PICKUP" || order.status === "OUT_FOR_DELIVERY") && (
                            <Button
                              variant="primary"
                              onClick={() => handleTransitionOrderStatus(order.id, "COMPLETED")}
                            >
                              Xác nhận đã bàn giao
                            </Button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* 4. PAYMENTS & REFUNDS */}
        {section === "payments" && (
          <section className="admin-panel" aria-labelledby="admin-payment-register">
            <div className="admin-panel-heading">
              <div>
                <h2 id="admin-payment-register">Trạng thái thanh toán theo đơn</h2>
                <p>Xem trạng thái thanh toán và hoàn tiền đã ghi nhận của các đơn trong phạm vi chi nhánh.</p>
              </div>
            </div>
            {visibleOrders.length === 0 ? (
              <p className="admin-empty">Không có dữ liệu thanh toán trong phạm vi chi nhánh đã chọn.</p>
            ) : (
              <div className="admin-table-wrap" role="region" aria-label="Bảng trạng thái thanh toán" tabIndex={0}>
                <table className="admin-table tabular-nums">
                  <thead>
                    <tr>
                      <th scope="col">Đơn hàng</th>
                      <th scope="col">Chi nhánh xử lý</th>
                      <th scope="col">Trạng thái thanh toán</th>
                      <th scope="col" className="admin-table-number">Tổng cộng</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleOrders.map((order) => (
                      <tr key={order.id}>
                        <th scope="row">{order.orderNumber}</th>
                        <td>
                          {DEMO_BRANCHES.find((branch) => branch.id === order.processingBranchId)?.name ??
                            order.processingBranchId}
                        </td>
                        <td>
                          <span className="admin-status" data-status={order.paymentStatus.toLowerCase()}>
                            {paymentStatusLabels[order.paymentStatus]}
                          </span>
                        </td>
                        <td className="admin-table-number">{formatVnd(order.totalAmount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <div className="admin-panel-heading">
              <p>Sự kiện thanh toán trực tuyến chỉ được ghi nhận khi có chữ ký hợp lệ và mã sự kiện riêng từ cổng thanh toán.</p>
            </div>
          </section>
        )}

        {/* 5. CENTRAL CATALOG */}
        {section === "catalog" && (
          <section className="admin-panel" aria-labelledby="catalog-products-title">
            <header className="admin-panel-heading">
              <div>
                <h2 id="catalog-products-title">Danh sách sản phẩm</h2>
                <p>Mã SKU và đơn vị tính dùng chung cho mọi chi nhánh.</p>
              </div>
              <span className="admin-status" data-tone="neutral">{DEMO_PRODUCT_SEEDS.length} sản phẩm</span>
            </header>
            <div className="admin-table-wrap" role="region" aria-label="Bảng danh sách sản phẩm" tabIndex={0}>
              <table className="admin-table admin-inventory-table">
                <thead>
                  <tr>
                    <th scope="col">Sản phẩm</th>
                    <th scope="col">Đơn vị tính</th>
                    <th scope="col">Mô tả</th>
                  </tr>
                </thead>
                <tbody>
                  {DEMO_PRODUCT_SEEDS.map((product) => (
                    <tr key={product.productId}>
                      <td>
                        <InventoryProductCell name={product.name} sku={product.sku} imageUrl={product.imageUrl} />
                      </td>
                      <td><span className="admin-status" data-tone="neutral">{product.unitLabel.toLowerCase()}</span></td>
                      <td className="admin-inventory-muted">{product.description}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* 6. PER-BRANCH PRICING MATRIX (REQ-004, BRULE-019) */}
        {section === "branch-prices" && (
          <section className="admin-panel" aria-labelledby="branch-price-title">
            <header className="admin-panel-heading">
              <div>
                <h2 id="branch-price-title">Bảng giá chi nhánh</h2>
                <p>Mọi thay đổi giá đều được ghi vào nhật ký hoạt động.</p>
              </div>
              <div className="admin-inventory-filter">
                <FormField id="pricing-branch-selector" label="Chi nhánh">
                  <select
                    id="pricing-branch-selector"
                    className="fc-input"
                    value={pricingBranchId}
                    onChange={(e) => setPricingBranchId(e.target.value)}
                  >
                    {DEMO_BRANCHES.filter((branch) =>
                      currentStaff.globalAccess || currentStaff.authorizedBranchIds.includes(branch.id)
                    ).map((branch) => (
                      <option key={branch.id} value={branch.id}>{branch.name}</option>
                    ))}
                  </select>
                </FormField>
              </div>
            </header>
            <div className="admin-table-wrap" role="region" aria-label="Bảng giá theo chi nhánh" tabIndex={0}>
              <table className="admin-table admin-inventory-table tabular-nums">
                <thead>
                  <tr>
                    <th scope="col">Sản phẩm</th>
                    <th scope="col" className="admin-inventory-number">Giá hiện tại</th>
                    <th scope="col" className="admin-inventory-number">Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {DEMO_PRODUCT_SEEDS.map((product) => {
                    const currentPrice = branchPricesMap[pricingBranchId]?.[product.productId] ?? "450000.00";
                    return (
                      <tr key={product.productId}>
                        <td>
                          <InventoryProductCell name={product.name} sku={product.sku} imageUrl={product.imageUrl} />
                        </td>
                        <td className="admin-inventory-number"><strong>{formatVnd(currentPrice)}</strong></td>
                        <td className="admin-inventory-number">
                          <Button
                            variant="secondary"
                            aria-label={`Tăng giá ${product.name} thêm ${formatVnd(priceStep)}`}
                            onClick={() => handleUpdateBranchPrice(
                              pricingBranchId,
                              product.productId,
                              (Number.parseFloat(currentPrice) + priceStep).toFixed(2)
                            )}
                          >
                            +{formatVnd(priceStep)}
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* 7. BRANCH INVENTORY & IMMUTABLE MOVEMENT LEDGER (REQ-002, REQ-007, REQ-008) */}
        {section === "inventory" && (() => {
          const visibleMovements = movements.filter((movement) =>
            effectiveAuthorizedBranchIds.includes(movement.branchId)
          );
          const branchName = DEMO_BRANCHES.find((branch) => branch.id === activeSingleBranchId)?.name;
          return (
            <div className="admin-page">
              <section className="admin-panel" aria-labelledby="stock-balances-title">
                <header className="admin-panel-heading">
                  <div>
                    <h2 id="stock-balances-title">Tồn kho hiện tại</h2>
                    <p>{branchName}</p>
                  </div>
                </header>
                <div className="admin-table-wrap" role="region" aria-label="Bảng tồn kho hiện tại" tabIndex={0}>
                  <table className="admin-table admin-inventory-table tabular-nums">
                    <thead>
                      <tr>
                        <th scope="col">Sản phẩm</th>
                        <th scope="col" className="admin-inventory-number">Có sẵn</th>
                        <th scope="col" className="admin-inventory-number">Đang giữ</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(inventoryByBranch[activeSingleBranchId] ?? []).map((item) => (
                        <tr key={item.productId}>
                          <td><InventoryProductCell name={item.productName} sku={item.sku} /></td>
                          <td className="admin-inventory-number"><StockLevelBadge availableStock={item.availableStock} /></td>
                          <td className="admin-inventory-number">{item.reservedStock}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              <section className="admin-panel" aria-labelledby="stock-ledger-title">
                <header className="admin-panel-heading">
                  <div>
                    <h2 id="stock-ledger-title">Sổ biến động kho</h2>
                    <p>Các thay đổi tồn kho trong phạm vi chi nhánh đã chọn.</p>
                  </div>
                  <span className="admin-status" data-tone="neutral">
                    {visibleMovements.length} biến động
                  </span>
                </header>
                <div className="admin-table-wrap" role="region" aria-label="Bảng sổ biến động kho" tabIndex={0}>
                  <table className="admin-table admin-inventory-table tabular-nums">
                    <thead>
                      <tr>
                        <th scope="col">Thời gian (UTC)</th>
                        <th scope="col">Loại biến động</th>
                        <th scope="col">Chi nhánh</th>
                        <th scope="col" className="admin-inventory-number">Thay đổi</th>
                        <th scope="col" className="admin-inventory-number">Có sẵn sau</th>
                        <th scope="col">Ghi chú</th>
                      </tr>
                    </thead>
                    <tbody>
                      {visibleMovements.map((movement) => (
                        <tr key={movement.id}>
                          <td className="admin-inventory-time">
                            <time dateTime={movement.createdAt}>{movement.createdAt.slice(0, 19).replace("T", " ")}</time>
                          </td>
                          <td><strong>{codeLabel(movementReasonLabels, movement.reasonCode)}</strong></td>
                          <td>{DEMO_BRANCHES.find((branch) => branch.id === movement.branchId)?.code ?? "—"}</td>
                          <td className="admin-inventory-number"><MovementDeltaCell delta={movement.quantityDelta} /></td>
                          <td className="admin-inventory-number">{movement.availableAfter}</td>
                          <td className="admin-inventory-muted">{movement.note || "—"}</td>
                        </tr>
                      ))}
                      {visibleMovements.length === 0 && <tr><td colSpan={6}>Không có biến động kho trong phạm vi này.</td></tr>}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          );
        })()}

        {/* 8. GOODS RECEIPTS (REQ-002, REQ-008, REQ-016) */}
        {section === "goods-receipts" && (() => {
          const available = inventoryByBranch[receiptBranchId]?.find((item) =>
            item.productId === receiptProductId
          )?.availableStock ?? 0;
          return (
            <div className="admin-grid">
              <section className="admin-panel">
                <header className="admin-panel-heading">
                  <div>
                    <h2>Tạo phiếu nhập hàng</h2>
                    <p>Nhập hàng trực tiếp vào chi nhánh đã chọn.</p>
                  </div>
                </header>
                <form
                  className="admin-inventory-fields"
                  onSubmit={(event) => {
                    event.preventDefault();
                    if (receiptQty >= 1) handleRecordGoodsReceipt();
                  }}
                >
                  <FormField id="receipt-branch" label="Chi nhánh nhận hàng">
                    <select
                      id="receipt-branch"
                      className="fc-input"
                      value={receiptBranchId}
                      onChange={(e) => setReceiptBranchId(e.target.value)}
                    >
                      {DEMO_BRANCHES.filter((branch) =>
                        currentStaff.globalAccess || currentStaff.authorizedBranchIds.includes(branch.id)
                      ).map((branch) => (
                        <option key={branch.id} value={branch.id}>{branch.name}</option>
                      ))}
                    </select>
                  </FormField>
                  <FormField id="receipt-supplier" label="Nhà cung cấp">
                    <input
                      id="receipt-supplier"
                      className="fc-input"
                      value={receiptSupplier}
                      onChange={(e) => setReceiptSupplier(e.target.value)}
                    />
                  </FormField>
                  <FormField id="receipt-product" label="Sản phẩm">
                    <select
                      id="receipt-product"
                      className="fc-input"
                      value={receiptProductId}
                      onChange={(e) => setReceiptProductId(e.target.value)}
                    >
                      {DEMO_PRODUCT_SEEDS.map((product) => (
                        <option key={product.productId} value={product.productId}>{product.sku} — {product.name}</option>
                      ))}
                    </select>
                  </FormField>
                  <FormField
                    id="receipt-qty"
                    label="Số lượng nhận"
                    error={receiptQty < 1 ? "Nhập ít nhất 1 đơn vị." : undefined}
                  >
                    <input
                      id="receipt-qty"
                      type="number"
                      min={1}
                      className="fc-input"
                      value={receiptQty}
                      aria-invalid={receiptQty < 1}
                      aria-describedby={receiptQty < 1 ? "receipt-qty-error" : undefined}
                      onChange={(e) => setReceiptQty(Number.parseInt(e.target.value, 10) || 0)}
                    />
                  </FormField>
                  <Button type="submit" variant="primary" disabled={receiptQty < 1}>
                    Ghi nhận phiếu nhập
                  </Button>
                </form>
              </section>

              <aside className="admin-panel admin-inventory-preview">
                <header className="admin-panel-heading">
                  <div>
                    <h2>Xem trước tồn kho</h2>
                    <p>Số lượng dự kiến của sản phẩm này sau khi nhập.</p>
                  </div>
                </header>
                <dl className="tabular-nums">
                  <div><dt>Có sẵn hiện tại</dt><dd>{available}</dd></div>
                  <div><dt>Số lượng nhập</dt><dd>+{Math.max(0, receiptQty)}</dd></div>
                  <div><dt>Có sẵn sau khi nhập</dt><dd>{available + Math.max(0, receiptQty)}</dd></div>
                </dl>
              </aside>
            </div>
          );
        })()}

        {/* 9. SPOILAGE & NON-NEGATIVE STOCK GUARD (REQ-007, REQ-008, UI-AC-08) */}
        {section === "spoilage" && (
          <div className="admin-grid">
            <section className="admin-panel">
              <header className="admin-panel-heading">
                <div>
                  <h2>Tạo phiếu điều chỉnh kho</h2>
                  <p>Xuất hủy hoa héo hoặc hàng bị dập.</p>
                </div>
              </header>
              <form
                className="admin-inventory-fields"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (resultingSpoilageStock >= 0 && spoilageDeductionQty > 0) handleRecordSpoilage();
                }}
              >
                <FormField id="spoilage-branch" label="Chi nhánh">
                  <select
                    id="spoilage-branch"
                    className="fc-input"
                    value={spoilageBranchId}
                    onChange={(e) => setSpoilageBranchId(e.target.value)}
                  >
                    {DEMO_BRANCHES.filter((branch) =>
                      currentStaff.globalAccess || currentStaff.authorizedBranchIds.includes(branch.id)
                    ).map((branch) => (
                      <option key={branch.id} value={branch.id}>{branch.name}</option>
                    ))}
                  </select>
                </FormField>
                <FormField id="spoilage-product" label="Sản phẩm">
                  <select
                    id="spoilage-product"
                    data-testid="spoilage-product-select"
                    className="fc-input"
                    value={spoilageProductId}
                    onChange={(e) => setSpoilageProductId(e.target.value)}
                  >
                    {DEMO_PRODUCT_SEEDS.map((product) => (
                      <option key={product.productId} value={product.productId}>{product.sku} — {product.name}</option>
                    ))}
                  </select>
                </FormField>
                <FormField id="spoilage-type" label="Lý do điều chỉnh">
                  <select
                    id="spoilage-type"
                    className="fc-input"
                    value={spoilageType}
                    onChange={(e) => setSpoilageType(e.target.value as "SPOILAGE" | "DAMAGED")}
                  >
                    <option value="SPOILAGE">{movementReasonLabels.SPOILAGE}</option>
                    <option value="DAMAGED">{movementReasonLabels.DAMAGED}</option>
                  </select>
                </FormField>
                <FormField
                  id="spoilage-qty"
                  label="Số lượng trừ"
                  error={resultingSpoilageStock < 0
                    ? `Chỉ còn ${currentSpoilageItem?.availableStock ?? 0} đơn vị có sẵn. Giảm số lượng trừ để tiếp tục.`
                    : undefined
                  }
                >
                  <input
                    id="spoilage-qty"
                    data-testid="spoilage-deduction-input"
                    type="number"
                    min={1}
                    className="fc-input"
                    value={spoilageDeductionQty}
                    aria-invalid={resultingSpoilageStock < 0}
                    aria-describedby={resultingSpoilageStock < 0 ? "spoilage-qty-error" : undefined}
                    onChange={(e) => setSpoilageDeductionQty(Number.parseInt(e.target.value, 10) || 0)}
                  />
                </FormField>
                <FormField id="spoilage-reason" label="Ghi chú lưu nhật ký">
                  <input
                    id="spoilage-reason"
                    className="fc-input"
                    value={spoilageReason}
                    onChange={(e) => setSpoilageReason(e.target.value)}
                  />
                </FormField>
                <Button
                  type="submit"
                  variant="danger"
                  data-testid="submit-spoilage-btn"
                  disabled={resultingSpoilageStock < 0 || spoilageDeductionQty <= 0}
                >
                  Ghi nhận xuất hủy
                </Button>
              </form>
            </section>

            <aside className="admin-panel admin-inventory-preview">
              <header className="admin-panel-heading">
                <div>
                  <h2>Xem trước tồn kho</h2>
                  <p>Số lượng có sẵn không được nhỏ hơn 0.</p>
                </div>
              </header>
              <dl className="tabular-nums">
                <div><dt>Có sẵn hiện tại</dt><dd>{currentSpoilageItem?.availableStock ?? 0}</dd></div>
                <div><dt>Số lượng trừ</dt><dd>−{Math.abs(spoilageDeductionQty)}</dd></div>
                <div
                  data-testid="resulting-stock-preview"
                  data-invalid={resultingSpoilageStock < 0}
                  aria-live="polite"
                >
                  <dt>Có sẵn sau điều chỉnh:{" "}</dt><dd>{resultingSpoilageStock}</dd>
                </div>
              </dl>
            </aside>
          </div>
        )}

        {/* 10. INTER-BRANCH STOCK TRANSFERS (REQ-015, CMP-13) */}
        {section === "transfers" && (() => {
          const visibleTransfers = transfers.filter((transfer) =>
            effectiveAuthorizedBranchIds.includes(transfer.sourceBranchId) ||
            effectiveAuthorizedBranchIds.includes(transfer.targetBranchId)
          );
          return (
            <section className="admin-panel" aria-labelledby="transfer-register-title">
              <header className="admin-panel-heading">
                <div>
                  <h2 id="transfer-register-title">Sổ chuyển kho</h2>
                  <p>Theo dõi hàng đang chuyển và xác nhận khi hàng tới chi nhánh nhận.</p>
                </div>
                <span className="admin-status" data-tone="neutral">
                  {visibleTransfers.length} phiếu chuyển
                </span>
              </header>
              <div className="admin-table-wrap" role="region" aria-label="Bảng sổ chuyển kho" tabIndex={0}>
                <table className="admin-table admin-inventory-table tabular-nums">
                  <thead>
                    <tr>
                      <th scope="col">Phiếu chuyển</th>
                      <th scope="col">Tuyến</th>
                      <th scope="col" className="admin-inventory-number">Số lượng</th>
                      <th scope="col">Trạng thái</th>
                      <th scope="col" className="admin-inventory-number">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleTransfers.map((transfer) => {
                      const source = DEMO_BRANCHES.find((branch) => branch.id === transfer.sourceBranchId);
                      const target = DEMO_BRANCHES.find((branch) => branch.id === transfer.targetBranchId);
                      const quantity = transfer.lines.reduce((total, line) =>
                        total + (line.receivedQuantity ?? line.dispatchedQuantity ?? line.requestedQuantity), 0
                      );
                      return (
                        <tr key={transfer.id}>
                          <td><strong>{transfer.transferNumber}</strong></td>
                          <td className="admin-inventory-route">
                            <span>{source?.name ?? transfer.sourceBranchId}</span>
                            <span className="admin-inventory-muted">Đến {target?.name ?? transfer.targetBranchId}</span>
                          </td>
                          <td className="admin-inventory-number">{quantity}</td>
                          <td>
                            <span
                              className="admin-status"
                              data-tone={transfer.status === "COMPLETED" ? "success" : transfer.status === "IN_TRANSIT" ? "info" : "neutral"}
                            >
                              {transferStatusLabels[transfer.status]}
                            </span>
                          </td>
                          <td className="admin-inventory-number">
                            {transfer.status === "IN_TRANSIT" &&
                            (currentStaff.globalAccess || currentStaff.authorizedBranchIds.includes(transfer.targetBranchId)) ? (
                              <Button
                                variant="primary"
                                aria-label={`Xác nhận đã nhận ${transfer.transferNumber}`}
                                onClick={() => handleReceiveTransfer(transfer)}
                              >
                                Xác nhận đã nhận
                              </Button>
                            ) : "—"}
                          </td>
                        </tr>
                      );
                    })}
                    {visibleTransfers.length === 0 && <tr><td colSpan={5}>Không có phiếu chuyển kho trong phạm vi này.</td></tr>}
                  </tbody>
                </table>
              </div>
            </section>
          );
        })()}

        {/* 11. BRANCHES */}
        {section === "branches" && <AdminBranchDirectory branchIds={effectiveAuthorizedBranchIds} />}

        {/* 12. STAFF & ROLES */}
        {section === "staff" && (
          <AdminStaffDirectory currentStaff={currentStaff} branchIds={effectiveAuthorizedBranchIds} />
        )}

        {/* 13. REVENUE REPORTS */}
        {section === "reports" && <AdminRevenueReport branchIds={effectiveAuthorizedBranchIds} />}

        {/* 14. AUDIT LOGS */}
        {section === "audit-logs" && (
          <AdminAuditLog
            key={`${currentStaff.id}-${selectedBranchFilter}`}
            entries={auditLogs}
            branchIds={effectiveAuthorizedBranchIds}
            showChainEvents={currentStaff.globalAccess && selectedBranchFilter === "ALL"}
            selectedId={inspectedAudit?.id}
            onInspect={setInspectedAudit}
          />
        )}

        {/* 15. SETTINGS */}
        {section === "settings" && <AdminSettings />}

        {route.length > 1 && (
          <nav className="admin-step-pager" aria-label="Từng bước">
            <span className="admin-step-pager-position">
              Bước {currentStepIndex + 1}/{steps.length}: {steps[currentStepIndex]?.label}
            </span>
            <div className="admin-step-pager-actions">
              {previousPage && (
                <Button variant="secondary" onClick={() => handleNavigate(previousPage)} data-testid="admin-step-previous">
                  ← {adminPages[previousPage].label}
                </Button>
              )}
              {nextPage && (
                <Button variant="primary" onClick={() => handleNavigate(nextPage)} data-testid="admin-step-next">
                  Tiếp: {adminPages[nextPage].label} →
                </Button>
              )}
            </div>
          </nav>
        )}
        </div>
      </main>
    </div>
  );
}
