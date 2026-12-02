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
import {
  actorTypeLabels,
  auditActionLabels,
  auditCategoryLabels,
  codeLabel,
  fulfilmentLabels,
  orderStatusLabels,
  recordStatusLabels,
} from "./adminLabels";
import { staffName, staffRoleLabels } from "./workbenchNavigation";
import "./admin-governance.css";

const staffProfiles = Object.values(DEMO_STAFF_PROFILES);
const branchesById = new Map(DEMO_BRANCHES.map((branch) => [branch.id, branch]));
const staffById = new Map(staffProfiles.map((staff) => [staff.id, staff]));

const roleDescriptions: Partial<Record<StaffRole, string>> = {
  HEAD_OFFICE_ADMIN: "Danh mục chung, chi nhánh và báo cáo toàn chuỗi",
  BRANCH_MANAGER: "Xử lý đơn và tồn kho tại các chi nhánh được giao",
  INVENTORY_STAFF: "Nhập hàng, điều chỉnh kho và chuyển kho",
};

const reportDate = new Intl.DateTimeFormat("vi-VN", {
  day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC",
});
const auditDate = new Intl.DateTimeFormat("vi-VN", {
  day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "UTC",
});

function staffScope(staff: StaffUserResponse) {
  return staff.globalAccess
    ? "Tất cả chi nhánh"
    : staff.authorizedBranchIds.map((id) => branchesById.get(id)?.name ?? id).join(", ") || "Chưa được giao chi nhánh";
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
              {codeLabel(recordStatusLabels, branch.status)}
            </span>
          </div>
          <div className="governance-branch-content">
            <h2>{branch.name}</h2>
            <p>{branch.streetAddress}, {branch.district}</p>
            <dl>
              <div><dt>Giờ mở cửa</dt><dd>{branch.operatingHours}</dd></div>
              <div><dt>Bán kính giao hàng</dt><dd>{branch.maxDeliveryRadiusKm} km</dd></div>
              <div><dt>Tọa độ</dt><dd>{branch.latitude}, {branch.longitude}</dd></div>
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
            <h2>Danh sách nhân viên</h2>
            <p>{records.length} tài khoản trong phạm vi đang xem</p>
          </div>
        </div>
        <div className="admin-table-wrap" tabIndex={0} aria-label="Bảng danh sách nhân viên" role="region">
          <table className="admin-table governance-staff-table" role="table">
            <thead role="rowgroup">
              <tr role="row">
                <th scope="col" role="columnheader">Nhân viên</th>
                <th scope="col" role="columnheader">Vai trò</th>
                <th scope="col" role="columnheader">Phạm vi chi nhánh</th>
                <th scope="col" role="columnheader">Trạng thái</th>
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
                    <span className="governance-mobile-label" aria-hidden="true">Vai trò</span>
                    {staff.roles.map((role) => staffRoleLabels[role]).join(", ")}
                  </td>
                  <td role="cell">
                    <span className="governance-mobile-label" aria-hidden="true">Phạm vi chi nhánh</span>
                    {staffScope(staff)}
                  </td>
                  <td role="cell">
                    <span className="admin-status" data-tone={staff.status === "ACTIVE" ? "success" : "neutral"}>
                      {codeLabel(recordStatusLabels, staff.status)}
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
            <div><h2>Hồ sơ hiện tại</h2><p>Quyền chi nhánh của hồ sơ demo này</p></div>
          </div>
          <dl className="governance-definition-list">
            <div><dt>Nhân viên</dt><dd>{staffName(currentStaff)}</dd></div>
            <div><dt>Vai trò</dt><dd>{currentStaff.roles.map((role) => staffRoleLabels[role]).join(", ")}</dd></div>
            <div><dt>Chi nhánh được phép</dt><dd>{staffScope(currentStaff)}</dd></div>
          </dl>
        </section>
        <section className="admin-panel">
          <div className="admin-panel-heading">
            <div><h2>Phân bổ vai trò</h2><p>Số tài khoản theo vai trò trong danh sách này</p></div>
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
          <span>Doanh thu gộp</span>
          <strong className="tabular-nums">{formatVnd(revenue)}</strong>
        </article>
        <article className="admin-panel">
          <span>Đơn hoàn thành</span>
          <strong className="tabular-nums">{orders}</strong>
        </article>
        <article className="admin-panel">
          <span>Kỳ báo cáo</span>
          <strong>{range}</strong>
        </article>
      </div>
      <section className="admin-panel">
        <div className="admin-panel-heading">
          <div><h2>Doanh thu theo chi nhánh</h2><p>Tỷ trọng doanh thu gộp từ đơn hoàn thành trong phạm vi đang xem</p></div>
        </div>
        <ul className="governance-bars">
          {branches.map((branch) => {
            const share = revenue ? Number(branch.grossRevenue) / revenue : 0;
            return (
              <li key={branch.branchId}>
                <div><span>{branch.branchName}</span><strong>{formatVnd(branch.grossRevenue)}</strong></div>
                <meter min={0} max={1} value={share} aria-label={`Tỷ trọng doanh thu của ${branch.branchName}`} />
              </li>
            );
          })}
        </ul>
        <div className="admin-table-wrap" tabIndex={0} aria-label="Số đơn theo chi nhánh" role="region">
          <table className="admin-table governance-report-table">
            <thead>
              <tr><th scope="col">Chi nhánh</th><th scope="col">{fulfilmentLabels.DELIVERY}</th><th scope="col">{fulfilmentLabels.PICKUP}</th><th scope="col">{orderStatusLabels.COMPLETED}</th></tr>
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
          <div><h2>Lịch sử hoạt động</h2><p>{visible.length} hoạt động trong phạm vi đang xem</p></div>
          <label className="governance-audit-filter">
            Nhóm hoạt động
            <select
              className="fc-input"
              value={category}
              onChange={(event) => {
                setCategory(event.target.value);
                onInspect(null);
              }}
            >
              <option value="">Tất cả nhóm</option>
              {categories.map((category) => <option key={category} value={category}>{codeLabel(auditCategoryLabels, category)}</option>)}
            </select>
          </label>
        </div>
        {visible.length > 0 ? (
          <div className="admin-table-wrap" tabIndex={0} aria-label="Bảng nhật ký hoạt động" role="region">
            <table className="admin-table governance-audit-table">
              <thead>
                <tr><th scope="col">Hoạt động</th><th scope="col">Người thực hiện</th><th scope="col">Chi nhánh</th><th scope="col">Thời gian (UTC)</th><th scope="col">Chi tiết</th></tr>
              </thead>
              <tbody>
                {visible.map((entry) => {
                  const actor = entry.actorId ? staffById.get(entry.actorId) : undefined;
                  return (
                    <tr key={entry.id} data-inspected={selectedId === entry.id}>
                      <th scope="row">
                        <strong>{codeLabel(auditActionLabels, entry.action)}</strong>
                        <small>{codeLabel(auditCategoryLabels, entry.category)}</small>
                      </th>
                      <td>{actor ? staffName(actor) : codeLabel(actorTypeLabels, entry.actorType)}</td>
                      <td>{entry.branchId ? branchesById.get(entry.branchId)?.name ?? entry.branchId : "Toàn chuỗi"}</td>
                      <td><time dateTime={entry.createdAt}>{auditDate.format(new Date(entry.createdAt))}</time></td>
                      <td>
                        <Button
                          variant="secondary"
                          aria-expanded={selectedId === entry.id}
                          aria-controls={selectedId === entry.id ? "admin-audit-diff" : undefined}
                          onClick={() => onInspect(selectedId === entry.id ? null : entry)}
                        >
                          Xem thay đổi (JSON)
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="governance-empty">Không có hoạt động nào trong phạm vi đã chọn.</p>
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
    <section id="admin-audit-diff" className="admin-panel" data-testid="audit-diff-drawer" aria-label="Chi tiết hoạt động">
      <div className="admin-panel-heading">
        <div><h2>Chi tiết hoạt động</h2><p>{codeLabel(auditActionLabels, entry.action)}</p></div>
        <Button variant="secondary" onClick={onClose}>Đóng chi tiết</Button>
      </div>
      <p className="governance-diff-meta">
        <span>{codeLabel(auditCategoryLabels, entry.category)}</span>
        <time dateTime={entry.createdAt}>{auditDate.format(new Date(entry.createdAt))} UTC</time>
        <span>{codeLabel(actorTypeLabels, entry.actorType)}{entry.actorId ? ` (${entry.actorId})` : ""}</span>
      </p>
      <div className="admin-grid governance-diff-grid">
        <div>
          <h3>Trước</h3>
          <pre>{JSON.stringify(entry.oldValues ?? {}, null, 2)}</pre>
        </div>
        <div>
          <h3>Sau</h3>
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
        <div><h2>Mặc định khi đặt hàng</h2><p>Cấu hình chung toàn chuỗi cho giao hàng và đơn trực tuyến</p></div>
      </div>
      <dl className="governance-definition-list governance-settings">
        <div>
          <dt>Tiền tệ<small>Đơn vị tiền hiển thị trên đơn hàng và báo cáo</small></dt>
          <dd>Đồng Việt Nam (VND)</dd>
        </div>
        <div>
          <dt>Giữ hàng<small>Thời gian giữ hàng cho đơn trực tuyến chưa thanh toán</small></dt>
          <dd>15 phút</dd>
        </div>
        <div>
          <dt>Phí giao hàng<small>Mức mặc định cho đơn giao tận nơi đủ điều kiện</small></dt>
          <dd>{formatVnd(35_000)}</dd>
        </div>
      </dl>
    </section>
  );
}
