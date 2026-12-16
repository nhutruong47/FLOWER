import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  ApiProblemError,
  Button,
  createApiClient,
  formatVnd,
  FormField,
  StateFeedbackBlock,
  TurnstileWidget,
  useTurnstile,
  type AdminBranchResponse,
  type AuditLogResponse,
  type BranchInventoryItemResponse,
  type PageResponse,
  type RevenueReportResponse,
  type StaffAuthResponse,
  type StockTransferResponse,
} from "@flowerchain/shared";
import { problemMessage } from "./adminLabels";
import { staffRoleLabels } from "./workbenchNavigation";

type OpsTab = "branches" | "products" | "inventory" | "transfers" | "reports";

interface AdminProductItem {
  id: string;
  sku: string;
  name: string;
  description?: string;
  unitLabel?: string;
  status: string;
}

const publicApi = createApiClient({ sameOriginOnly: true });

export function LiveAdminOperations() {
  const [session, setSession] = useState<StaffAuthResponse | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState("");
  const turnstile = useTurnstile();
  const [tab, setTab] = useState<OpsTab>("inventory");

  const [branches, setBranches] = useState<AdminBranchResponse[]>([]);
  const [selectedBranchId, setSelectedBranchId] = useState("");
  const [products, setProducts] = useState<AdminProductItem[]>([]);
  const [inventory, setInventory] = useState<BranchInventoryItemResponse[]>([]);
  const [transfers, setTransfers] = useState<StockTransferResponse[]>([]);
  const [revenue, setRevenue] = useState<RevenueReportResponse | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLogResponse[]>([]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  // Price update form
  const [priceProductId, setPriceProductId] = useState("");
  const [priceAmount, setPriceAmount] = useState("");
  const [uploadedImageUrl, setUploadedImageUrl] = useState("");
  // Goods receipt form
  const [receiptProductId, setReceiptProductId] = useState("");
  const [receiptQty, setReceiptQty] = useState("10");
  const [supplierName, setSupplierName] = useState("Vườn hoa Đà Lạt");
  // Stock adjustment form
  const [adjustProductId, setAdjustProductId] = useState("");
  const [adjustDelta, setAdjustDelta] = useState("-1");
  const [adjustNote, setAdjustNote] = useState("Hoa héo cuối ngày");
  // Ahamove courier dispatch form
  const [dispatchOrderId, setDispatchOrderId] = useState("");
  const [dispatchNote, setDispatchNote] = useState("Giao hoa nhẹ tay, giữ thẳng bó hoa");

  const authedApi = session
    ? createApiClient({ sameOriginOnly: true, getAccessToken: () => session.accessToken })
    : null;

  const loadCore = useCallback(async () => {
    if (!authedApi) return;
    setBusy(true);
    setError("");
    try {
      const [branchRes, productRes] = await Promise.all([
        authedApi.get<AdminBranchResponse[]>("/admin/branches"),
        authedApi.get<PageResponse<AdminProductItem> | AdminProductItem[]>("/admin/products?page=0&size=100"),
      ]);
      const branchList = Array.isArray(branchRes) ? branchRes : [];
      const productList = Array.isArray(productRes) ? productRes : productRes?.items ?? [];
      setBranches(branchList);
      setProducts(productList);
      if (!selectedBranchId && branchList[0]) {
        setSelectedBranchId(branchList[0].id);
      }
      if (!priceProductId && productList[0]) {
        setPriceProductId(productList[0].id);
        setReceiptProductId(productList[0].id);
        setAdjustProductId(productList[0].id);
      }
    } catch (err) {
      setError(err instanceof ApiProblemError ? problemMessage(err.problem, "Không tải được dữ liệu quản trị.") : "Không tải được dữ liệu quản trị.");
    } finally {
      setBusy(false);
    }
  }, [authedApi, selectedBranchId, priceProductId]);

  const loadBranchData = useCallback(async () => {
    if (!authedApi || !selectedBranchId) return;
    setBusy(true);
    setError("");
    try {
      const [invRes, trRes] = await Promise.all([
        authedApi.get<PageResponse<BranchInventoryItemResponse> | BranchInventoryItemResponse[]>(
          `/admin/branches/${encodeURIComponent(selectedBranchId)}/inventory?page=0&size=100`,
        ),
        authedApi.get<PageResponse<StockTransferResponse> | StockTransferResponse[]>("/admin/stock-transfers?page=0&size=50"),
      ]);
      setInventory(Array.isArray(invRes) ? invRes : invRes?.items ?? []);
      setTransfers(Array.isArray(trRes) ? trRes : trRes?.items ?? []);
    } catch (err) {
      setError(err instanceof ApiProblemError ? problemMessage(err.problem, "Không tải được tồn kho hoặc chuyển kho.") : "Không tải được tồn kho hoặc chuyển kho.");
    } finally {
      setBusy(false);
    }
  }, [authedApi, selectedBranchId]);

  const loadReportsAndAudit = useCallback(async () => {
    if (!authedApi) return;
    setBusy(true);
    setError("");
    try {
      const from = "2026-01-01T00:00:00Z";
      const to = "2027-01-01T00:00:00Z";
      const [revRes, auditRes] = await Promise.all([
        authedApi.get<RevenueReportResponse>(`/admin/reports/revenue?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`).catch(() => null),
        authedApi.get<PageResponse<AuditLogResponse> | AuditLogResponse[]>("/admin/audit-logs?page=0&size=30").catch(() => []),
      ]);
      setRevenue(revRes);
      setAuditLogs(Array.isArray(auditRes) ? auditRes : auditRes?.items ?? []);
    } finally {
      setBusy(false);
    }
  }, [authedApi]);

  useEffect(() => {
    if (session) void loadCore();
  }, [session]);

  useEffect(() => {
    if (session && selectedBranchId && (tab === "inventory" || tab === "transfers")) {
      void loadBranchData();
    }
    if (session && tab === "reports") {
      void loadReportsAndAudit();
    }
  }, [session, selectedBranchId, tab]);

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");
    if (authBusy) return;
    setAuthBusy(true);
    setAuthError("");
    // Bot protection (TASK-044): when Turnstile is on, nothing is sent until the challenge is solved.
    const verification = await turnstile.prepare();
    if (!verification.ok) {
      setAuthError(verification.message);
      setAuthBusy(false);
      return;
    }
    try {
      const res = await publicApi.post<StaffAuthResponse>("/admin/auth/login", { email, password }, undefined, verification.headers);
      setSession(res);
    } catch (err) {
      // problemMessage needs the error itself to read its code (BOT_VERIFICATION_*, AUTH_UNAUTHORIZED, …).
      setAuthError(problemMessage(err, "Đăng nhập thất bại."));
    } finally {
      // A Turnstile token is single-use, so every attempt that was sent needs a new one.
      turnstile.reset();
      setAuthBusy(false);
    }
  }

  async function handleUpdatePrice(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!authedApi || !selectedBranchId || !priceProductId) return;
    setBusy(true);
    setNotice("");
    setError("");
    try {
      await authedApi.put(
        `/admin/branches/${encodeURIComponent(selectedBranchId)}/prices/${encodeURIComponent(priceProductId)}`,
        { unitPrice: Number(priceAmount), sellable: true },
      );
      setNotice("Đã cập nhật giá chi nhánh thành công.");
      setPriceAmount("");
    } catch (err) {
      setError(err instanceof ApiProblemError ? problemMessage(err.problem, "Không thể cập nhật giá.") : "Không thể cập nhật giá.");
    } finally {
      setBusy(false);
    }
  }

  async function handleGoodsReceipt(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!authedApi || !selectedBranchId || !receiptProductId) return;
    setBusy(true);
    setNotice("");
    setError("");
    try {
      await authedApi.post(`/admin/branches/${encodeURIComponent(selectedBranchId)}/goods-receipts`, {
        supplierName: supplierName.trim() || "Nhà cung cấp",
        note: "Nhập hàng từ trang quản trị trực tiếp",
        lines: [{ productId: receiptProductId, receivedQuantity: Number(receiptQty) }],
      });
      setNotice("Đã ghi nhận phiếu nhập hàng và cộng tồn kho.");
      await loadBranchData();
    } catch (err) {
      setError(err instanceof ApiProblemError ? problemMessage(err.problem, "Không thể lập phiếu nhập hàng.") : "Không thể lập phiếu nhập hàng.");
    } finally {
      setBusy(false);
    }
  }

  async function handleStockAdjustment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!authedApi || !selectedBranchId || !adjustProductId) return;
    setBusy(true);
    setNotice("");
    setError("");
    try {
      await authedApi.post(`/admin/branches/${encodeURIComponent(selectedBranchId)}/stock-adjustments`, {
        productId: adjustProductId,
        quantityDelta: Number(adjustDelta),
        reasonCode: Number(adjustDelta) < 0 ? "SPOILAGE" : "STOCK_COUNT_GAIN",
        note: adjustNote.trim() || "Điều chỉnh tồn kho",
      });
      setNotice("Đã ghi nhận điều chỉnh tồn kho.");
      await loadBranchData();
    } catch (err) {
      setError(err instanceof ApiProblemError ? problemMessage(err.problem, "Không thể điều chỉnh tồn kho.") : "Không thể điều chỉnh tồn kho.");
    } finally {
      setBusy(false);
    }
  }

  async function handleTransferAction(transferId: string, action: "dispatch" | "receive") {
    if (!authedApi) return;
    setBusy(true);
    setNotice("");
    setError("");
    try {
      await authedApi.post(`/admin/stock-transfers/${encodeURIComponent(transferId)}/${action}`, {});
      setNotice(action === "dispatch" ? "Đã xuất kho chuyển hàng." : "Đã xác nhận nhận hàng chuyển kho.");
      await loadBranchData();
    } catch (err) {
      setError(err instanceof ApiProblemError ? problemMessage(err.problem, "Thao tác chuyển kho thất bại.") : "Thao tác chuyển kho thất bại.");
    } finally {
      setBusy(false);
    }
  }

  if (!session) {
    return (
      <section className="admin-card" style={{ maxWidth: 480 }} data-testid="live-admin-ops-login">
        <h2>Đăng nhập quản trị trực tiếp</h2>
        <p>Sử dụng tài khoản nhân viên thật trên máy chủ backend để quản lý chi nhánh, giá bán, tồn kho và báo cáo.</p>
        {authError && <p role="alert" style={{ color: "var(--color-danger-ink, #b42318)" }}>{authError}</p>}
        <form onSubmit={handleLogin} style={{ display: "flex", flexDirection: "column", gap: "0.9rem" }}>
          <FormField id="live-ops-email" label="Email nhân viên">
            <input id="live-ops-email" name="email" type="email" required className="fc-input" placeholder="owner@flowerchain.local" />
          </FormField>
          <FormField id="live-ops-password" label="Mật khẩu">
            <input id="live-ops-password" name="password" type="password" required className="fc-input" />
          </FormField>
          <TurnstileWidget turnstile={turnstile} />
          <Button type="submit" loading={authBusy}>Đăng nhập</Button>
        </form>
      </section>
    );
  }

  const productNameById = new Map(products.map((p) => [p.id, `${p.name} (${p.sku})`]));

  return (
    <section data-testid="live-admin-ops" style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
      <div className="admin-card" style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "1rem" }}>
        <div>
          <strong>{session.staff.fullName}</strong> ·{" "}
          <span>{session.staff.roles.map((r) => staffRoleLabels[r] ?? r).join(", ")}</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", flexWrap: "wrap" }}>
          {branches.length > 0 && (
            <select
              aria-label="Chọn chi nhánh thao tác"
              className="fc-input"
              style={{ width: "auto" }}
              value={selectedBranchId}
              onChange={(e) => setSelectedBranchId(e.target.value)}
            >
              {branches.map((b) => (
                <option key={b.id} value={b.id}>{b.name} ({b.code})</option>
              ))}
            </select>
          )}
          <Button
            variant="secondary"
            onClick={() => {
              void authedApi?.post("/admin/auth/logout", {}).catch(() => {});
              setSession(null);
            }}
          >
            Đăng xuất
          </Button>
        </div>
      </div>

      <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }} role="tablist" aria-label="Phân hệ vận hành trực tiếp">
        {(
          [
            ["inventory", "Tồn kho & Nhập hàng"],
            ["products", "Sản phẩm & Giá chi nhánh"],
            ["transfers", "Chuyển kho"],
            ["branches", "Chi nhánh"],
            ["reports", "Doanh thu & Nhật ký"],
          ] as const
        ).map(([key, label]) => (
          <Button key={key} variant={tab === key ? "primary" : "secondary"} onClick={() => { setTab(key); setNotice(""); setError(""); }}>
            {label}
          </Button>
        ))}
      </div>

      {notice && <p role="status" style={{ color: "var(--color-accent)", fontWeight: 600, margin: 0 }}>{notice}</p>}
      {error && <p role="alert" style={{ color: "var(--color-danger-ink, #b42318)", margin: 0 }}>{error}</p>}

      {tab === "branches" && (
        <div className="admin-card">
          <h2>Danh sách chi nhánh ({branches.length})</h2>
          <table className="admin-table">
            <thead>
              <tr><th>Mã</th><th>Tên chi nhánh</th><th>Địa chỉ</th><th>Giờ mở cửa</th><th>Bán kính giao</th><th>Trạng thái</th></tr>
            </thead>
            <tbody>
              {branches.map((b) => (
                <tr key={b.id}>
                  <td>{b.code}</td>
                  <td><strong>{b.name}</strong></td>
                  <td>{[b.streetAddress, b.district, b.city].filter(Boolean).join(", ")}</td>
                  <td>{b.operatingHours ?? "—"}</td>
                  <td>{b.maxDeliveryRadiusKm} km</td>
                  <td>{b.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "products" && (
        <div style={{ display: "grid", gap: "1.25rem" }}>
          <form className="admin-card" onSubmit={handleUpdatePrice} style={{ display: "flex", flexWrap: "wrap", gap: "0.75rem", alignItems: "end" }}>
            <FormField id="live-price-prod" label="Sản phẩm">
              <select id="live-price-prod" className="fc-input" value={priceProductId} onChange={(e) => setPriceProductId(e.target.value)}>
                {products.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.sku})</option>)}
              </select>
            </FormField>
            <FormField id="live-price-val" label="Giá bán mới (VND)">
              <input id="live-price-val" className="fc-input" type="number" min={1000} step={1000} required value={priceAmount} onChange={(e) => setPriceAmount(e.target.value)} />
            </FormField>
            <Button type="submit" loading={busy}>Cập nhật giá chi nhánh</Button>
          </form>

          <div className="admin-card" style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
            <h3>Tải ảnh sản phẩm lên Storage / CDN</h3>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file || !session) return;
                setBusy(true);
                setError("");
                setNotice("");
                try {
                  const form = new FormData();
                  form.append("file", file);
                  const res = await fetch("/api/v1/admin/media/upload", {
                    method: "POST",
                    headers: { Authorization: `Bearer ${session.accessToken}` },
                    body: form,
                  });
                  if (!res.ok) throw new Error("Upload failed");
                  const data = (await res.json()) as { url: string; storage: string };
                  setUploadedImageUrl(data.url);
                  setNotice(`Đã tải ảnh lên (${data.storage}): ${data.url}`);
                } catch {
                  setError("Không thể tải ảnh lên. Kiểm tra định dạng JPG/PNG/WebP và dung lượng <= 5 MB.");
                } finally {
                  setBusy(false);
                }
              }}
            />
            {uploadedImageUrl && (
              <div style={{ display: "flex", alignItems: "center", gap: "1rem" }}>
                <img src={uploadedImageUrl} alt="Ảnh vừa tải lên" style={{ width: 72, height: 72, objectFit: "cover", borderRadius: 4 }} />
                <code>{uploadedImageUrl}</code>
              </div>
            )}
          </div>

          <div className="admin-card">
            <h2>Danh mục sản phẩm ({products.length})</h2>
            <table className="admin-table">
              <thead>
                <tr><th>SKU</th><th>Tên mẫu hoa</th><th>Đơn vị</th><th>Trạng thái</th></tr>
              </thead>
              <tbody>
                {products.map((p) => (
                  <tr key={p.id}>
                    <td>{p.sku}</td>
                    <td><strong>{p.name}</strong></td>
                    <td>{p.unitLabel ?? "—"}</td>
                    <td>{p.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "inventory" && (
        <div style={{ display: "grid", gap: "1.25rem" }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: "1rem" }}>
            <form className="admin-card" onSubmit={handleGoodsReceipt} style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
              <h3>Lập phiếu nhập hàng</h3>
              <FormField id="gr-prod" label="Sản phẩm">
                <select id="gr-prod" className="fc-input" value={receiptProductId} onChange={(e) => setReceiptProductId(e.target.value)}>
                  {products.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.sku})</option>)}
                </select>
              </FormField>
              <FormField id="gr-qty" label="Số lượng nhập">
                <input id="gr-qty" className="fc-input" type="number" min={1} required value={receiptQty} onChange={(e) => setReceiptQty(e.target.value)} />
              </FormField>
              <FormField id="gr-sup" label="Nhà cung cấp">
                <input id="gr-sup" className="fc-input" type="text" required value={supplierName} onChange={(e) => setSupplierName(e.target.value)} />
              </FormField>
              <Button type="submit" loading={busy}>Ghi nhận nhập kho</Button>
            </form>

            <form className="admin-card" onSubmit={handleStockAdjustment} style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
              <h3>Điều chỉnh / hao hụt kho</h3>
              <FormField id="adj-prod" label="Sản phẩm">
                <select id="adj-prod" className="fc-input" value={adjustProductId} onChange={(e) => setAdjustProductId(e.target.value)}>
                  {products.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.sku})</option>)}
                </select>
              </FormField>
              <FormField id="adj-delta" label="Số lượng thay đổi (âm để trừ hao hụt)">
                <input id="adj-delta" className="fc-input" type="number" required value={adjustDelta} onChange={(e) => setAdjustDelta(e.target.value)} />
              </FormField>
              <FormField id="adj-note" label="Lý do">
                <input id="adj-note" className="fc-input" type="text" required value={adjustNote} onChange={(e) => setAdjustNote(e.target.value)} />
              </FormField>
              <Button type="submit" variant="secondary" loading={busy}>Ghi nhận điều chỉnh</Button>
            </form>
          </div>

          <div className="admin-card">
            <h2>Tồn kho thực tế tại chi nhánh ({inventory.length})</h2>
            <table className="admin-table">
              <thead>
                <tr><th>Sản phẩm</th><th>Còn bán được</th><th>Đang giữ cho đơn</th><th>Cập nhật</th></tr>
              </thead>
              <tbody>
                {inventory.map((row) => (
                  <tr key={row.productId}>
                    <td>{productNameById.get(row.productId) ?? row.productId}</td>
                    <td className="tabular-nums"><strong>{row.availableStock}</strong></td>
                    <td className="tabular-nums">{row.reservedStock}</td>
                    <td>{row.updatedAt ? new Date(row.updatedAt).toLocaleString("vi-VN") : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "transfers" && (
        <div style={{ display: "grid", gap: "1.25rem" }}>
        <div className="admin-card" data-testid="admin-courier-dispatch-card">
          <h2>Điều phối tài xế giao hoa (Ahamove / Nội bộ)</h2>
          <form
            style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "0.75rem", alignItems: "end" }}
            onSubmit={async (e) => {
              e.preventDefault();
              if (!authedApi || !dispatchOrderId.trim()) return;
              setBusy(true);
              setError("");
              setNotice("");
              try {
                const res = await authedApi.post<{ provider: string; trackingCode: string; status: string }>(
                  `/admin/orders/${encodeURIComponent(dispatchOrderId.trim())}/delivery/dispatch-courier`,
                  { note: dispatchNote.trim() || undefined },
                );
                setNotice(`Đã điều phối qua ${res.provider} · Mã vận đơn: ${res.trackingCode} (${res.status})`);
                setDispatchOrderId("");
              } catch (err) {
                setError(err instanceof ApiProblemError ? problemMessage(err.problem, "Chưa điều phối được tài xế.") : "Chưa điều phối được tài xế.");
              } finally {
                setBusy(false);
              }
            }}
          >
            <FormField id="dispatch-order-id" label="Mã đơn hàng (Order UUID)">
              <input
                id="dispatch-order-id"
                className="fc-input"
                type="text"
                required
                placeholder="Nhập UUID đơn hàng cần gọi tài xế"
                value={dispatchOrderId}
                onChange={(e) => setDispatchOrderId(e.target.value)}
              />
            </FormField>
            <FormField id="dispatch-note" label="Ghi chú cho tài xế">
              <input
                id="dispatch-note"
                className="fc-input"
                type="text"
                value={dispatchNote}
                onChange={(e) => setDispatchNote(e.target.value)}
              />
            </FormField>
            <Button type="submit" variant="primary" loading={busy}>
              Gọi tài xế giao hoa
            </Button>
          </form>
        </div>

        <div className="admin-card">
          <h2>Phiếu chuyển kho ({transfers.length})</h2>
          {transfers.length === 0 ? (
            <StateFeedbackBlock state="empty" title="Chưa có phiếu chuyển kho" message="Chưa có lệnh chuyển kho nào trong phạm vi chi nhánh." />
          ) : (
            <table className="admin-table">
              <thead>
                <tr><th>Mã phiếu</th><th>Trạng thái</th><th>Số dòng</th><th>Thao tác</th></tr>
              </thead>
              <tbody>
                {transfers.map((tr) => (
                  <tr key={tr.id}>
                    <td><strong>{tr.transferNumber}</strong></td>
                    <td>{tr.status}</td>
                    <td>{tr.lines.length}</td>
                    <td style={{ display: "flex", gap: "0.5rem" }}>
                      {tr.status === "REQUESTED" && (
                        <Button variant="secondary" disabled={busy} onClick={() => handleTransferAction(tr.id, "dispatch")}>Xuất kho</Button>
                      )}
                      {tr.status === "IN_TRANSIT" && (
                        <Button variant="primary" disabled={busy} onClick={() => handleTransferAction(tr.id, "receive")}>Xác nhận nhận</Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        </div>
      )}

      {tab === "reports" && (
        <div style={{ display: "grid", gap: "1.25rem" }}>
          <div className="admin-card">
            <h2>Báo cáo doanh thu thực tế</h2>
            {revenue ? (
              <p>
                Tổng đơn: <strong>{revenue.totalChainOrders}</strong> · Tổng doanh thu: <strong>{formatVnd(revenue.totalChainRevenue)}</strong>
              </p>
            ) : (
              <p>Chưa có dữ liệu doanh thu hoặc tài khoản không có quyền xem báo cáo.</p>
            )}
          </div>
          <div className="admin-card">
            <h2>Nhật ký hoạt động gần đây ({auditLogs.length})</h2>
            <table className="admin-table">
              <thead>
                <tr><th>Thời gian</th><th>Nhóm</th><th>Hành động</th><th>Đối tượng</th></tr>
              </thead>
              <tbody>
                {auditLogs.map((log) => (
                  <tr key={log.id}>
                    <td>{new Date(log.createdAt).toLocaleString("vi-VN")}</td>
                    <td>{log.category}</td>
                    <td>{log.action}</td>
                    <td>{log.targetEntityType}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
