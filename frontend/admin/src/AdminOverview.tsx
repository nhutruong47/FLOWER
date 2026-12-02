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

const reportDates = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", timeZone: "UTC" });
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
            <Metric label="Available stock" value={available} detail="Units ready to sell" icon="stock" />
            <Metric label="Reserved stock" value={reserved} detail="Units held for orders" icon="order" />
          </>
        ) : (
          <>
            <Metric label="Gross revenue" value={formatVnd(revenue)} detail={reportPeriod} icon="chart" />
            <Metric label="Open orders" value={openOrders.length} detail="Orders still in progress" icon="order" />
          </>
        )}
        <Metric label="Low-stock positions" value={lowStock} detail="Three or fewer units available" icon="adjust" />
        <Metric label="Transfers in transit" value={inTransit.length} detail="Transfers involving branches in view" icon="transfer" />
      </div>

      <div className="admin-overview-grid">
        {inventoryWorkspace ? (
          <Breakdown
            title="Available stock by product"
            description="Current available units in the selected branch."
            rows={Array.from(stockByProduct, ([name, value]) => ({ name, value, formatted: String(value) }))}
            actionLabel="View stock"
            onOpen={() => onNavigate("inventory")}
          />
        ) : (
          <Breakdown
            title="Revenue by branch"
            description={`Completed orders · ${reportPeriod}`}
            rows={branchReports.map((report) => ({
              name: DEMO_BRANCHES.find((branch) => branch.id === report.branchId)?.district ?? report.branchName,
              value: Number(report.grossRevenue),
              formatted: formatVnd(report.grossRevenue),
            }))}
            actionLabel="View reports"
            onOpen={() => onNavigate("reports")}
          />
        )}

        <section className="admin-overview-queue" aria-labelledby="admin-queue-heading">
          <div className="admin-queue-symbol"><WorkbenchIcon name={inventoryWorkspace ? "transfer" : "truck"} /></div>
          <div>
            <h2 id="admin-queue-heading">{inventoryWorkspace ? "Stock transfers" : "Fulfilment queue"}</h2>
            <p>{inventoryWorkspace ? "Transfers moving into or out of your branch." : "Open orders by delivery or pickup."}</p>
          </div>
          <dl>
            <div>
              <dt>{inventoryWorkspace ? "Incoming" : "Delivery"}</dt>
              <dd>{inventoryWorkspace ? incoming.length : openOrders.filter((order) => order.fulfilmentType === "DELIVERY").length}</dd>
            </div>
            <div>
              <dt>{inventoryWorkspace ? "Outgoing" : "Pickup"}</dt>
              <dd>{inventoryWorkspace ? inTransit.length - incoming.length : openOrders.filter((order) => order.fulfilmentType === "PICKUP").length}</dd>
            </div>
          </dl>
          <button type="button" className="admin-queue-link" onClick={() => onNavigate(inventoryWorkspace ? "transfers" : "deliveries")}>
            {inventoryWorkspace ? "Open transfers" : "Open fulfilment"} <WorkbenchIcon name="arrow" />
          </button>
        </section>
      </div>

      <div className="admin-overview-grid">
        <section className="admin-panel">
          <div className="admin-panel-heading">
            <div><h2>Branches in view</h2><p>Branch-level inventory and delivery coverage.</p></div>
            <Button variant="secondary" onClick={() => onNavigate("branches")}>View branches</Button>
          </div>
          <div className="admin-table-wrap" tabIndex={0} role="region" aria-label="Branches in view">
            <table className="admin-table">
              <thead><tr><th scope="col">Branch</th><th scope="col">Delivery radius</th><th scope="col">Stock alerts</th></tr></thead>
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
          <h2>Branch access</h2>
          <p>{staff.globalAccess ? "This role has access to all branches. Use the branch filter to narrow your view." : "This role is restricted to its assigned branches."}</p>
          <Button variant="secondary" data-testid="simulate-cross-branch-attempt-btn" onClick={onCheckAccess}>
            Test access to Thao Dien
          </Button>
        </section>
      </div>
    </div>
  );
}
