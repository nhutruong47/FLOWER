import {
  Button,
  DEMO_BRANCHES,
  DEMO_REVENUE_REPORT,
  formatVnd,
  type BranchInventoryItemResponse,
  type OrderDetailResponse,
  type StaffUserResponse,
  type StockTransferResponse,
} from "@flowerchain/shared";
import { fulfilmentLabels } from "./adminLabels";
import { isInventoryWorkspace, WorkbenchIcon, type AdminSection, type WorkbenchIconName } from "./workbenchNavigation";

type OverviewProps = {
  staff: StaffUserResponse;
  branchIds: string[];
  orders: OrderDetailResponse[];
  inventory: Record<string, BranchInventoryItemResponse[]>;
  transfers: StockTransferResponse[];
  onNavigate: (section: AdminSection) => void;
  onCheckAccess: () => void;
};

const reportDates = new Intl.DateTimeFormat("vi-VN", { month: "short", day: "numeric", timeZone: "UTC" });
const reportPeriod = reportDates.formatRange(new Date(DEMO_REVENUE_REPORT.from), new Date(DEMO_REVENUE_REPORT.to));

function Metric({ label, value, detail, icon }: {
  label: string;
  value: number | string;
  detail: string;
  icon: WorkbenchIconName;
}) {
  return (
    <div className="admin-panel admin-metric">
      <span className="admin-metric-icon"><WorkbenchIcon name={icon} /></span>
      <div className="admin-metric-label">{label}</div>
      <strong className="tabular-nums">{value}</strong>
      <small>{detail}</small>
    </div>
  );
}

function Breakdown({ title, description, rows, actionLabel, onOpen }: {
  title: string;
  description: string;
  rows: { name: string; value: number; formatted: string }[];
  actionLabel: string;
  onOpen: () => void;
}) {
  const largest = Math.max(1, ...rows.map((row) => row.value));
  return (
    <section className="admin-panel admin-breakdown">
      <div className="admin-panel-heading">
        <div>
          <h2>{title}</h2>
          <p>{description}</p>
        </div>
        <Button variant="secondary" onClick={onOpen}>{actionLabel}</Button>
      </div>
      <ul className="admin-breakdown-rows">
        {rows.map((row) => (
          <li key={row.name}>
            <div><span>{row.name}</span><strong className="tabular-nums">{row.formatted}</strong></div>
            <div className="admin-breakdown-track" aria-hidden="true">
              <span style={{ width: `${row.value / largest * 100}%` }} />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function AdminOverview({ staff, branchIds, orders, inventory, transfers, onNavigate, onCheckAccess }: OverviewProps) {
  const inventoryWorkspace = isInventoryWorkspace(staff);
  const scopedBranches = DEMO_BRANCHES.filter((branch) => branchIds.includes(branch.id));
  const branchReports = DEMO_REVENUE_REPORT.branches.filter((branch) => branchIds.includes(branch.branchId));
  const openOrders = orders.filter((order) => order.status !== "COMPLETED" && order.status !== "CANCELLED");
  const stock = scopedBranches.flatMap((branch) => inventory[branch.id] ?? []);
  const lowStock = stock.filter((item) => item.availableStock <= 3).length;
  const available = stock.reduce((total, item) => total + item.availableStock, 0);
  const reserved = stock.reduce((total, item) => total + item.reservedStock, 0);
  const inTransit = transfers.filter((transfer) =>
    transfer.status === "IN_TRANSIT" &&
    (branchIds.includes(transfer.sourceBranchId) || branchIds.includes(transfer.targetBranchId))
  );
  const incoming = inTransit.filter((transfer) => branchIds.includes(transfer.targetBranchId));
  const revenue = branchReports.reduce((total, line) => total + Number(line.grossRevenue), 0);
  const stockByProduct = new Map<string, number>();
  for (const item of stock) {
    stockByProduct.set(item.productName, (stockByProduct.get(item.productName) ?? 0) + item.availableStock);
  }

  return (
    <div className="admin-page">
      <div className="admin-metrics">
        {inventoryWorkspace ? (
          <>
            <Metric label="Hàng có sẵn" value={available} detail="Số lượng sẵn sàng bán" icon="stock" />
            <Metric label="Hàng đang giữ" value={reserved} detail="Số lượng giữ cho đơn hàng" icon="order" />
          </>
        ) : (
          <>
            <Metric label="Doanh thu gộp" value={formatVnd(revenue)} detail={reportPeriod} icon="chart" />
            <Metric label="Đơn đang xử lý" value={openOrders.length} detail="Đơn chưa hoàn thành hoặc chưa hủy" icon="order" />
          </>
        )}
        <Metric label="Mặt hàng sắp hết" value={lowStock} detail="Còn từ 3 đơn vị trở xuống" icon="adjust" />
        <Metric label="Đang chuyển kho" value={inTransit.length} detail="Phiếu chuyển liên quan tới chi nhánh đang xem" icon="transfer" />
      </div>

      <div className="admin-overview-grid">
        {inventoryWorkspace ? (
          <Breakdown
            title="Hàng có sẵn theo sản phẩm"
            description="Số lượng có sẵn hiện tại ở chi nhánh đã chọn."
            rows={Array.from(stockByProduct, ([name, value]) => ({ name, value, formatted: String(value) }))}
            actionLabel="Xem tồn kho"
            onOpen={() => onNavigate("inventory")}
          />
        ) : (
          <Breakdown
            title="Doanh thu theo chi nhánh"
            description={`Đơn hoàn thành, ${reportPeriod}`}
            rows={branchReports.map((report) => ({
              name: DEMO_BRANCHES.find((branch) => branch.id === report.branchId)?.district ?? report.branchName,
              value: Number(report.grossRevenue),
              formatted: formatVnd(report.grossRevenue),
            }))}
            actionLabel="Xem báo cáo"
            onOpen={() => onNavigate("reports")}
          />
        )}

        <section className="admin-overview-queue" aria-labelledby="admin-queue-heading">
          <div className="admin-queue-symbol"><WorkbenchIcon name={inventoryWorkspace ? "transfer" : "truck"} /></div>
          <div>
            <h2 id="admin-queue-heading">{inventoryWorkspace ? "Chuyển kho" : "Hàng đợi giao nhận"}</h2>
            <p>{inventoryWorkspace ? "Hàng đang chuyển vào hoặc ra khỏi chi nhánh của bạn." : "Đơn đang xử lý theo hình thức nhận hàng."}</p>
          </div>
          <dl>
            <div>
              <dt>{inventoryWorkspace ? "Chuyển đến" : fulfilmentLabels.DELIVERY}</dt>
              <dd>{inventoryWorkspace ? incoming.length : openOrders.filter((order) => order.fulfilmentType === "DELIVERY").length}</dd>
            </div>
            <div>
              <dt>{inventoryWorkspace ? "Chuyển đi" : fulfilmentLabels.PICKUP}</dt>
              <dd>{inventoryWorkspace ? inTransit.length - incoming.length : openOrders.filter((order) => order.fulfilmentType === "PICKUP").length}</dd>
            </div>
          </dl>
          <button type="button" className="admin-queue-link" onClick={() => onNavigate(inventoryWorkspace ? "transfers" : "deliveries")}>
            {inventoryWorkspace ? "Mở chuyển kho" : "Mở giao & nhận hàng"} <WorkbenchIcon name="arrow" />
          </button>
        </section>
      </div>

      <div className="admin-overview-grid">
        <section className="admin-panel">
          <div className="admin-panel-heading">
            <div><h2>Chi nhánh đang xem</h2><p>Tồn kho và phạm vi giao hàng của từng chi nhánh.</p></div>
            <Button variant="secondary" onClick={() => onNavigate("branches")}>Xem chi nhánh</Button>
          </div>
          <div className="admin-table-wrap" tabIndex={0} role="region" aria-label="Bảng chi nhánh đang xem">
            <table className="admin-table">
              <thead><tr><th scope="col">Chi nhánh</th><th scope="col">Bán kính giao hàng</th><th scope="col">Cảnh báo tồn kho</th></tr></thead>
              <tbody>
                {scopedBranches.map((branch) => (
                  <tr key={branch.id}>
                    <th scope="row">{branch.name}<small>{branch.district}</small></th>
                    <td>{branch.maxDeliveryRadiusKm} km</td>
                    <td>{(inventory[branch.id] ?? []).filter((item) => item.availableStock <= 3).length}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="admin-panel admin-access-panel">
          <span className="admin-metric-icon"><WorkbenchIcon name="shield" /></span>
          <h2>Quyền chi nhánh</h2>
          <p>{staff.globalAccess ? "Vai trò này được truy cập mọi chi nhánh. Dùng bộ lọc chi nhánh để thu hẹp phạm vi xem." : "Vai trò này chỉ được truy cập các chi nhánh được giao."}</p>
          <Button variant="secondary" data-testid="simulate-cross-branch-attempt-btn" onClick={onCheckAccess}>
            Thử truy cập chi nhánh Thảo Điền
          </Button>
        </section>
      </div>
    </div>
  );
}
