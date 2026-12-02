import { useState } from "react";
import {
  Button,
  DEMO_BRANCHES,
  DEMO_REVENUE_REPORT,
  DEMO_STAFF_PROFILES,
  formatVnd,
  type AuditLogResponse,
  type StaffRole,
  type StaffUserResponse,
} from "@flowerchain/shared";
import { staffName, staffRoleLabels } from "./workbenchNavigation";
import "./admin-governance.css";

const staffProfiles = Object.values(DEMO_STAFF_PROFILES);
const branchesById = new Map(DEMO_BRANCHES.map((branch) => [branch.id, branch]));
const staffById = new Map(staffProfiles.map((staff) => [staff.id, staff]));

const roleDescriptions: Partial<Record<StaffRole, string>> = {
  HEAD_OFFICE_ADMIN: "Central catalog, branches and chain reporting",
  BRANCH_MANAGER: "Order fulfilment and inventory for assigned locations",
  INVENTORY_STAFF: "Stock receipts, adjustments and transfers",
};

const reportDate = new Intl.DateTimeFormat("en-GB", {
  day: "numeric", month: "short", year: "numeric", timeZone: "UTC",
});
const auditDate = new Intl.DateTimeFormat("en-GB", {
  day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "UTC",
});

function readableCode(code: string) {
  const readable = code.replace(/_/g, " ").toLowerCase();
  return readable.charAt(0).toUpperCase() + readable.slice(1);
}

function staffScope(staff: StaffUserResponse) {
  return staff.globalAccess
    ? "All branches"
    : staff.authorizedBranchIds.map((id) => branchesById.get(id)?.name ?? id).join(", ") || "Unassigned";
}

export function AdminBranchDirectory({ branchIds }: { branchIds: string[] }) {
  const branches = DEMO_BRANCHES.filter((branch) => branchIds.includes(branch.id));

  return (
    <div className="admin-page governance-branches">
      {branches.map((branch) => (
        <section className="admin-panel governance-branch-card" key={branch.id}>
          <div className="admin-panel-heading">
            <span className="governance-code">{branch.code}</span>
            <span className="admin-status" data-tone={branch.status === "ACTIVE" ? "success" : "neutral"}>
              {readableCode(branch.status)}
            </span>
          </div>
          <div className="governance-branch-content">
            <h2>{branch.name}</h2>
            <p>{branch.streetAddress}, {branch.district}</p>
            <dl>
              <div><dt>Opening hours</dt><dd>{branch.operatingHours}</dd></div>
              <div><dt>Delivery radius</dt><dd>{branch.maxDeliveryRadiusKm} km</dd></div>
              <div><dt>Coordinates</dt><dd>{branch.latitude}, {branch.longitude}</dd></div>
            </dl>
          </div>
        </section>
      ))}
    </div>
  );
}

export function AdminStaffDirectory({
  currentStaff,
  branchIds,
}: {
  currentStaff: StaffUserResponse;
  branchIds: string[];
}) {
  const records = staffProfiles.filter((staff) =>
    staff.globalAccess
      ? currentStaff.globalAccess
      : staff.authorizedBranchIds.some((id) => branchIds.includes(id))
  );
  const rolesInView = Array.from(new Set(records.flatMap((staff) => staff.roles)));

  return (
    <div className="admin-page governance-staff">
      <section className="admin-panel">
        <div className="admin-panel-heading">
          <div>
            <h2>Staff directory</h2>
            <p>{records.length} {records.length === 1 ? "account" : "accounts"} in the selected workspace</p>
          </div>
        </div>
        <div className="admin-table-wrap" tabIndex={0} aria-label="Staff directory table" role="region">
          <table className="admin-table governance-staff-table" role="table">
            <thead role="rowgroup">
              <tr role="row">
                <th scope="col" role="columnheader">Staff member</th>
                <th scope="col" role="columnheader">Role</th>
                <th scope="col" role="columnheader">Branch scope</th>
                <th scope="col" role="columnheader">Status</th>
              </tr>
            </thead>
            <tbody role="rowgroup">
              {records.map((staff) => (
                <tr key={staff.id} role="row">
                  <th scope="row" role="rowheader">
                    <div className="governance-identity">
                      <span className="governance-avatar" aria-hidden="true">
                        {staffName(staff).split(" ").slice(0, 2).map((name) => name.charAt(0)).join("")}
                      </span>
                      <span>
                        <strong>{staffName(staff)}</strong>
                        <small>{staff.email}</small>
                      </span>
                    </div>
                  </th>
                  <td role="cell">
                    <span className="governance-mobile-label" aria-hidden="true">Role</span>
                    {staff.roles.map((role) => staffRoleLabels[role]).join(", ")}
                  </td>
                  <td role="cell">
                    <span className="governance-mobile-label" aria-hidden="true">Branch scope</span>
                    {staffScope(staff)}
                  </td>
                  <td role="cell">
                    <span className="admin-status" data-tone={staff.status === "ACTIVE" ? "success" : "neutral"}>
                      {readableCode(staff.status)}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="admin-grid">
        <section className="admin-panel">
          <div className="admin-panel-heading">
            <div><h2>Current profile</h2><p>Branch access assigned to this demo profile</p></div>
          </div>
          <dl className="governance-definition-list">
            <div><dt>Staff member</dt><dd>{staffName(currentStaff)}</dd></div>
            <div><dt>Role</dt><dd>{currentStaff.roles.map((role) => staffRoleLabels[role]).join(", ")}</dd></div>
            <div><dt>Authorized branches</dt><dd>{staffScope(currentStaff)}</dd></div>
          </dl>
        </section>
        <section className="admin-panel">
          <div className="admin-panel-heading">
            <div><h2>Role assignments</h2><p>Accounts per role in this directory view</p></div>
          </div>
          <dl className="governance-definition-list governance-role-assignments">
            {rolesInView.map((role) => (
              <div key={role}>
                <dt>
                  {staffRoleLabels[role]}
                  {roleDescriptions[role] && <small>{roleDescriptions[role]}</small>}
                </dt>
                <dd className="tabular-nums">{records.filter((staff) => staff.roles.includes(role)).length}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
    </div>
  );
}

export function AdminRevenueReport({ branchIds }: { branchIds: string[] }) {
  const report = DEMO_REVENUE_REPORT;
  const branches = report.branches.filter((branch) => branchIds.includes(branch.branchId));
  const revenue = branches.reduce((total, branch) => total + Number(branch.grossRevenue), 0);
  const orders = branches.reduce((total, branch) => total + branch.completedOrdersCount, 0);
  const range = `${reportDate.format(new Date(report.from))} – ${reportDate.format(new Date(report.to))}`;

  return (
    <div className="admin-page">
      <div className="governance-report-summary">
        <article className="admin-panel">
          <span>Gross revenue</span>
          <strong className="tabular-nums">{formatVnd(revenue)}</strong>
        </article>
        <article className="admin-panel">
          <span>Completed orders</span>
          <strong className="tabular-nums">{orders}</strong>
        </article>
        <article className="admin-panel">
          <span>Reporting period</span>
          <strong>{range}</strong>
        </article>
      </div>
      <section className="admin-panel">
        <div className="admin-panel-heading">
          <div><h2>Revenue by branch</h2><p>Share of gross revenue from completed orders in the selected workspace</p></div>
        </div>
        <ul className="governance-bars">
          {branches.map((branch) => {
            const share = revenue ? Number(branch.grossRevenue) / revenue : 0;
            return (
              <li key={branch.branchId}>
                <div><span>{branch.branchName}</span><strong>{formatVnd(branch.grossRevenue)}</strong></div>
                <meter min={0} max={1} value={share} aria-label={`${branch.branchName} revenue share`} />
              </li>
            );
          })}
        </ul>
        <div className="admin-table-wrap" tabIndex={0} aria-label="Branch order counts" role="region">
          <table className="admin-table governance-report-table">
            <thead>
              <tr><th scope="col">Branch</th><th scope="col">Delivery</th><th scope="col">Pickup</th><th scope="col">Completed</th></tr>
            </thead>
            <tbody>
              {branches.map((branch) => (
                <tr key={branch.branchId}>
                  <th scope="row">{branch.branchName}</th>
                  <td>{branch.deliveryOrdersCount}</td>
                  <td>{branch.pickupOrdersCount}</td>
                  <td>{branch.completedOrdersCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export function AdminAuditLog({
  entries,
  branchIds,
  showChainEvents,
  selectedId,
  onInspect,
}: {
  entries: AuditLogResponse[];
  branchIds: string[];
  showChainEvents: boolean;
  selectedId?: string;
  onInspect: (entry: AuditLogResponse | null) => void;
}) {
  const [category, setCategory] = useState("");
  const scoped = entries.filter((entry) => entry.branchId ? branchIds.includes(entry.branchId) : showChainEvents);
  const categories = Array.from(new Set(scoped.map((entry) => entry.category))).sort();
  const visible = scoped
    .filter((entry) => !category || entry.category === category)
    .sort((first, second) => second.createdAt.localeCompare(first.createdAt));
  const selected = visible.find((entry) => entry.id === selectedId);

  return (
    <div className="admin-page">
      <section className="admin-panel">
        <div className="admin-panel-heading">
          <div><h2>Event history</h2><p>{visible.length} {visible.length === 1 ? "event" : "events"} in the selected workspace</p></div>
          <label className="governance-audit-filter">
            Event category
            <select
              className="fc-input"
              value={category}
              onChange={(event) => {
                setCategory(event.target.value);
                onInspect(null);
              }}
            >
              <option value="">All categories</option>
              {categories.map((category) => <option key={category} value={category}>{readableCode(category)}</option>)}
            </select>
          </label>
        </div>
        {visible.length > 0 ? (
          <div className="admin-table-wrap" tabIndex={0} aria-label="Audit event log" role="region">
            <table className="admin-table governance-audit-table">
              <thead>
                <tr><th scope="col">Event</th><th scope="col">Actor</th><th scope="col">Branch</th><th scope="col">Time (UTC)</th><th scope="col">Details</th></tr>
              </thead>
              <tbody>
                {visible.map((entry) => {
                  const actor = entry.actorId ? staffById.get(entry.actorId) : undefined;
                  return (
                    <tr key={entry.id} data-inspected={selectedId === entry.id}>
                      <th scope="row">
                        <strong>{readableCode(entry.action)}</strong>
                        <small>{readableCode(entry.category)}</small>
                      </th>
                      <td>{actor ? staffName(actor) : readableCode(entry.actorType)}</td>
                      <td>{entry.branchId ? branchesById.get(entry.branchId)?.name ?? entry.branchId : "Chain-wide"}</td>
                      <td><time dateTime={entry.createdAt}>{auditDate.format(new Date(entry.createdAt))}</time></td>
                      <td>
                        <Button
                          variant="secondary"
                          aria-expanded={selectedId === entry.id}
                          aria-controls={selectedId === entry.id ? "admin-audit-diff" : undefined}
                          onClick={() => onInspect(selectedId === entry.id ? null : entry)}
                        >
                          Inspect JSON diff
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="governance-empty">No audit events match the selected scope.</p>
        )}
      </section>
      <AuditDiffDrawer entry={selected ?? null} onClose={() => onInspect(null)} />
    </div>
  );
}

export function AuditDiffDrawer({
  entry,
  onClose,
}: {
  entry: AuditLogResponse | null;
  onClose: () => void;
}) {
  if (!entry) return null;

  return (
    <section id="admin-audit-diff" className="admin-panel" data-testid="audit-diff-drawer" aria-label="Audit event details">
      <div className="admin-panel-heading">
        <div><h2>Audit details</h2><p>{readableCode(entry.action)}</p></div>
        <Button variant="secondary" onClick={onClose}>Close inspection</Button>
      </div>
      <p className="governance-diff-meta">
        <span>{readableCode(entry.category)}</span>
        <time dateTime={entry.createdAt}>{auditDate.format(new Date(entry.createdAt))} UTC</time>
        <span>{readableCode(entry.actorType)}{entry.actorId ? ` (${entry.actorId})` : ""}</span>
      </p>
      <div className="admin-grid governance-diff-grid">
        <div>
          <h3>Before</h3>
          <pre>{JSON.stringify(entry.oldValues ?? {}, null, 2)}</pre>
        </div>
        <div>
          <h3>After</h3>
          <pre>{JSON.stringify(entry.newValues ?? {}, null, 2)}</pre>
        </div>
      </div>
    </section>
  );
}

export function AdminSettings() {
  return (
    <section className="admin-panel">
      <div className="admin-panel-heading">
        <div><h2>Checkout defaults</h2><p>Chain-wide configuration for delivery and online orders</p></div>
      </div>
      <dl className="governance-definition-list governance-settings">
        <div>
          <dt>Currency<small>Currency displayed on orders and reports</small></dt>
          <dd>VND</dd>
        </div>
        <div>
          <dt>Stock reservation<small>Time stock is held for an unpaid online order</small></dt>
          <dd>15 minutes</dd>
        </div>
        <div>
          <dt>Delivery fee<small>Default amount for eligible delivery orders</small></dt>
          <dd>{formatVnd(35_000)}</dd>
        </div>
      </dl>
    </section>
  );
}
