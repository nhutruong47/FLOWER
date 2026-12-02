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
import { AdminOverview } from "./AdminOverview";
import { InventoryProductCell } from "./InventoryProductCell";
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
          <span>{authorizedBranchNames || "No branches assigned"}</span>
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
      {availableStock} units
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
  const [spoilageReason, setSpoilageReason] = useState<string>("Wilted stems removed");

  // Goods receipt form state (REQ-008, REQ-016)
  const [receiptBranchId, setReceiptBranchId] = useState<string>(DEMO_BRANCHES[0].id);
  const [receiptSupplier, setReceiptSupplier] = useState<string>("Da Lat Highland Rose Farm");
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
        title: "Branch access denied",
        status: 403,
        detail: `You are not authorized to access or modify resources belonging to branch ${targetBranchId} (REQ-011, REQ-012).`,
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
        title: "Cannot reduce stock below zero",
        status: 409,
        detail: `Available stock (${available}) cannot absorb deduction of -${spoilageDeductionQty} (REQ-007).`,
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
        note: `Direct branch stock-in from ${receiptSupplier} (REQ-016)`,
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
    setLiveDeliveryOpen(open);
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
              <p>Find branch orders and record bookings made with a delivery provider.</p>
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

      <aside className="admin-sidebar" id="admin-sidebar" data-open={menuOpen} lang="vi">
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
        <div className="admin-page-heading" lang="vi">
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
                  <h2 id="admin-orders-queue">Order queue</h2>
                  <p>Open an order to review its original product and price details.</p>
                </div>
                <span className="admin-status" data-tone="neutral">
                  {visibleOrders.length} {visibleOrders.length === 1 ? "order" : "orders"}
                </span>
              </div>
              {visibleOrders.length === 0 ? (
                <p className="admin-empty">No orders in the selected branch scope.</p>
              ) : (
                <div className="admin-table-wrap" role="region" aria-label="Order queue table" tabIndex={0}>
                  <table className="admin-table tabular-nums">
                    <thead>
                      <tr>
                        <th scope="col">Order</th>
                        <th scope="col">Processing branch</th>
                        <th scope="col">Fulfilment</th>
                        <th scope="col">Status</th>
                        <th scope="col" className="admin-table-number">Order total</th>
                        <th scope="col">Actions</th>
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
                            <td>{order.fulfilmentType === "DELIVERY" ? "Home delivery" : "Store pickup"}</td>
                            <td>
                              <span className="admin-status" data-status={order.status.toLowerCase()}>
                                {order.status.replaceAll("_", " ").toLowerCase()}
                              </span>
                            </td>
                            <td className="admin-table-number">{formatVnd(order.totalAmount)}</td>
                            <td>
                              <div className="admin-table-actions">
                                <Button variant="secondary" onClick={() => setSelectedOrder(order)}>
                                  Inspect snapshot
                                </Button>
                                {order.status === "CONFIRMED" && (
                                  <Button
                                    variant="primary"
                                    onClick={() => handleTransitionOrderStatus(order.id, "PREPARING")}
                                  >
                                    Start preparing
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
                  <h2 id="admin-order-snapshot-title">Order snapshot</h2>
                </div>
                <div className="admin-table-wrap" role="region" aria-label="Order snapshot receipt" tabIndex={0}>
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
                <h2 id="admin-delivery-queue">Hand-over queue</h2>
                <p>Practise completing sample orders or open live delivery for branch orders.</p>
              </div>
              <Button variant="secondary" onClick={() => switchDeliveryWorkspace(true)}>Mở giao hàng trực tiếp</Button>
            </div>
            {visibleOrders.length === 0 ? (
              <p className="admin-empty">No fulfilment records in the selected branch scope.</p>
            ) : (
              <div className="admin-table-wrap" role="region" aria-label="Hand-over orders table" tabIndex={0}>
                <table className="admin-table tabular-nums">
                  <thead>
                    <tr>
                      <th scope="col">Order</th>
                      <th scope="col">Recipient</th>
                      <th scope="col">Fulfilment</th>
                      <th scope="col">Status</th>
                      <th scope="col">Actions</th>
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
                        <td>{order.fulfilmentType === "DELIVERY" ? "Home delivery" : "Store pickup"}</td>
                        <td>
                          <span className="admin-status" data-status={order.status.toLowerCase()}>
                            {order.status.replaceAll("_", " ").toLowerCase()}
                          </span>
                        </td>
                        <td>
                          {(order.status === "READY_FOR_PICKUP" || order.status === "OUT_FOR_DELIVERY") && (
                            <Button
                              variant="primary"
                              onClick={() => handleTransitionOrderStatus(order.id, "COMPLETED")}
                            >
                              Confirm hand-over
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
                <h2 id="admin-payment-register">Payment status by order</h2>
                <p>Review the recorded payment and refund status for orders in this branch scope.</p>
              </div>
            </div>
            {visibleOrders.length === 0 ? (
              <p className="admin-empty">No payment statuses in the selected branch scope.</p>
            ) : (
              <div className="admin-table-wrap" role="region" aria-label="Payment statuses" tabIndex={0}>
                <table className="admin-table tabular-nums">
                  <thead>
                    <tr>
                      <th scope="col">Order</th>
                      <th scope="col">Processing branch</th>
                      <th scope="col">Payment status</th>
                      <th scope="col" className="admin-table-number">Order total</th>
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
                            {order.paymentStatus.replaceAll("_", " ").toLowerCase()}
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
              <p>Online payment events require a verified signature and a unique provider event ID.</p>
            </div>
          </section>
        )}

        {/* 5. CENTRAL CATALOG */}
        {section === "catalog" && (
          <section className="admin-panel" aria-labelledby="catalog-products-title">
            <header className="admin-panel-heading">
              <div>
                <h2 id="catalog-products-title">Product directory</h2>
                <p>SKUs and units shared by every branch.</p>
              </div>
              <span className="admin-status" data-tone="neutral">{DEMO_PRODUCT_SEEDS.length} products</span>
            </header>
            <div className="admin-table-wrap" role="region" aria-label="Product directory table" tabIndex={0}>
              <table className="admin-table admin-inventory-table">
                <thead>
                  <tr>
                    <th scope="col">Product</th>
                    <th scope="col">Unit</th>
                    <th scope="col">Description</th>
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
                <h2 id="branch-price-title">Branch price list</h2>
                <p>Price changes are recorded in the audit log.</p>
              </div>
              <div className="admin-inventory-filter">
                <FormField id="pricing-branch-selector" label="Branch">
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
            <div className="admin-table-wrap" role="region" aria-label="Branch price table" tabIndex={0}>
              <table className="admin-table admin-inventory-table tabular-nums">
                <thead>
                  <tr>
                    <th scope="col">Product</th>
                    <th scope="col" className="admin-inventory-number">Current price</th>
                    <th scope="col" className="admin-inventory-number">Action</th>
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
                            aria-label={`Increase price of ${product.name} by 20,000 VND`}
                            onClick={() => handleUpdateBranchPrice(
                              pricingBranchId,
                              product.productId,
                              (Number.parseFloat(currentPrice) + 20000).toFixed(2)
                            )}
                          >
                            +20,000 VND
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
                    <h2 id="stock-balances-title">Stock balances</h2>
                    <p>{branchName}</p>
                  </div>
                </header>
                <div className="admin-table-wrap" role="region" aria-label="Stock balances table" tabIndex={0}>
                  <table className="admin-table admin-inventory-table tabular-nums">
                    <thead>
                      <tr>
                        <th scope="col">Product</th>
                        <th scope="col" className="admin-inventory-number">Available</th>
                        <th scope="col" className="admin-inventory-number">Reserved</th>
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
                    <h2 id="stock-ledger-title">Stock movement ledger</h2>
                    <p>Inventory changes across the selected branch scope.</p>
                  </div>
                  <span className="admin-status" data-tone="neutral">
                    {visibleMovements.length} {visibleMovements.length === 1 ? "entry" : "entries"}
                  </span>
                </header>
                <div className="admin-table-wrap" role="region" aria-label="Stock movement ledger table" tabIndex={0}>
                  <table className="admin-table admin-inventory-table tabular-nums">
                    <thead>
                      <tr>
                        <th scope="col">Time (UTC)</th>
                        <th scope="col">Movement</th>
                        <th scope="col">Branch</th>
                        <th scope="col" className="admin-inventory-number">Change</th>
                        <th scope="col" className="admin-inventory-number">Available after</th>
                        <th scope="col">Note</th>
                      </tr>
                    </thead>
                    <tbody>
                      {visibleMovements.map((movement) => (
                        <tr key={movement.id}>
                          <td className="admin-inventory-time">
                            <time dateTime={movement.createdAt}>{movement.createdAt.slice(0, 19).replace("T", " ")}</time>
                          </td>
                          <td><strong>{movement.reasonCode.toLowerCase().replaceAll("_", " ")}</strong></td>
                          <td>{DEMO_BRANCHES.find((branch) => branch.id === movement.branchId)?.code ?? "—"}</td>
                          <td className="admin-inventory-number"><MovementDeltaCell delta={movement.quantityDelta} /></td>
                          <td className="admin-inventory-number">{movement.availableAfter}</td>
                          <td className="admin-inventory-muted">{movement.note || "—"}</td>
                        </tr>
                      ))}
                      {visibleMovements.length === 0 && <tr><td colSpan={6}>No stock movements in this scope.</td></tr>}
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
                    <h2>New goods receipt</h2>
                    <p>Receive stock directly into the selected branch.</p>
                  </div>
                </header>
                <form
                  className="admin-inventory-fields"
                  onSubmit={(event) => {
                    event.preventDefault();
                    if (receiptQty >= 1) handleRecordGoodsReceipt();
                  }}
                >
                  <FormField id="receipt-branch" label="Receiving branch">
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
                  <FormField id="receipt-supplier" label="Supplier">
                    <input
                      id="receipt-supplier"
                      className="fc-input"
                      value={receiptSupplier}
                      onChange={(e) => setReceiptSupplier(e.target.value)}
                    />
                  </FormField>
                  <FormField id="receipt-product" label="Product">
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
                    label="Received quantity"
                    error={receiptQty < 1 ? "Enter at least one unit." : undefined}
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
                    Record goods receipt
                  </Button>
                </form>
              </section>

              <aside className="admin-panel admin-inventory-preview">
                <header className="admin-panel-heading">
                  <div>
                    <h2>Stock preview</h2>
                    <p>Expected balance for this product.</p>
                  </div>
                </header>
                <dl className="tabular-nums">
                  <div><dt>Available now</dt><dd>{available}</dd></div>
                  <div><dt>Incoming units</dt><dd>+{Math.max(0, receiptQty)}</dd></div>
                  <div><dt>Available after receipt</dt><dd>{available + Math.max(0, receiptQty)}</dd></div>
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
                  <h2>New stock adjustment</h2>
                  <p>Write off wilted flowers or damaged stock.</p>
                </div>
              </header>
              <form
                className="admin-inventory-fields"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (resultingSpoilageStock >= 0 && spoilageDeductionQty > 0) handleRecordSpoilage();
                }}
              >
                <FormField id="spoilage-branch" label="Branch">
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
                <FormField id="spoilage-product" label="Product">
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
                <FormField id="spoilage-type" label="Adjustment reason">
                  <select
                    id="spoilage-type"
                    className="fc-input"
                    value={spoilageType}
                    onChange={(e) => setSpoilageType(e.target.value as "SPOILAGE" | "DAMAGED")}
                  >
                    <option value="SPOILAGE">Spoilage</option>
                    <option value="DAMAGED">Damaged stock</option>
                  </select>
                </FormField>
                <FormField
                  id="spoilage-qty"
                  label="Units to deduct"
                  error={resultingSpoilageStock < 0
                    ? `Available stock is ${currentSpoilageItem?.availableStock ?? 0} units. Reduce the deduction to continue.`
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
                <FormField id="spoilage-reason" label="Audit note">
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
                  Record stock write-off
                </Button>
              </form>
            </section>

            <aside className="admin-panel admin-inventory-preview">
              <header className="admin-panel-heading">
                <div>
                  <h2>Stock preview</h2>
                  <p>Available stock must stay at or above zero.</p>
                </div>
              </header>
              <dl className="tabular-nums">
                <div><dt>Available now</dt><dd>{currentSpoilageItem?.availableStock ?? 0}</dd></div>
                <div><dt>Units to deduct</dt><dd>−{Math.abs(spoilageDeductionQty)}</dd></div>
                <div
                  data-testid="resulting-stock-preview"
                  data-invalid={resultingSpoilageStock < 0}
                  aria-live="polite"
                >
                  <dt>Resulting available stock:{" "}</dt><dd>{resultingSpoilageStock}</dd>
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
                  <h2 id="transfer-register-title">Transfer register</h2>
                  <p>Track shipments and confirm goods at the receiving branch.</p>
                </div>
                <span className="admin-status" data-tone="neutral">
                  {visibleTransfers.length} {visibleTransfers.length === 1 ? "transfer" : "transfers"}
                </span>
              </header>
              <div className="admin-table-wrap" role="region" aria-label="Transfer register table" tabIndex={0}>
                <table className="admin-table admin-inventory-table tabular-nums">
                  <thead>
                    <tr>
                      <th scope="col">Transfer</th>
                      <th scope="col">Route</th>
                      <th scope="col" className="admin-inventory-number">Units</th>
                      <th scope="col">Status</th>
                      <th scope="col" className="admin-inventory-number">Action</th>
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
                            <span className="admin-inventory-muted">To {target?.name ?? transfer.targetBranchId}</span>
                          </td>
                          <td className="admin-inventory-number">{quantity}</td>
                          <td>
                            <span
                              className="admin-status"
                              data-tone={transfer.status === "COMPLETED" ? "success" : transfer.status === "IN_TRANSIT" ? "info" : "neutral"}
                            >
                              {transfer.status.toLowerCase().replaceAll("_", " ")}
                            </span>
                          </td>
                          <td className="admin-inventory-number">
                            {transfer.status === "IN_TRANSIT" &&
                            (currentStaff.globalAccess || currentStaff.authorizedBranchIds.includes(transfer.targetBranchId)) ? (
                              <Button
                                variant="primary"
                                aria-label={`Confirm receipt for ${transfer.transferNumber}`}
                                onClick={() => handleReceiveTransfer(transfer)}
                              >
                                Confirm receipt
                              </Button>
                            ) : "—"}
                          </td>
                        </tr>
                      );
                    })}
                    {visibleTransfers.length === 0 && <tr><td colSpan={5}>No transfers in this scope.</td></tr>}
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
          <nav className="admin-step-pager" aria-label="Từng bước" lang="vi">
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
