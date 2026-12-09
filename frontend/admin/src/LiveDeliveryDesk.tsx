import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  ApiProblemError,
  Button,
  createApiClient,
  formatVnd,
  TurnstileWidget,
  useTurnstile,
  type AdminBranchResponse,
  type CourierDispatchResponse,
  type OrderDetailResponse,
  type OrderStatus,
  type PageResponse,
  type StaffAuthResponse,
  type StaffRole,
} from "@flowerchain/shared";
import { orderStatusLabels, paymentStatusLabels, problemMessage } from "./adminLabels";
import { staffRoleLabels, WorkbenchIcon } from "./workbenchNavigation";
import "./live-delivery-desk.css";

const courierOptions = {
  GrabExpress: {
    href: "https://express.grab.com/vi",
    label: "Mở trang đặt giao GrabExpress",
    instruction: "Tạo đơn giao trên GrabExpress, rồi nhập mã vận đơn vào đây.",
  },
  beDelivery: {
    href: "https://be.com.vn/khach-hang-ca-nhan/dich-vu-giao-hang/",
    label: "Mở dịch vụ beDelivery",
    instruction: "Tạo đơn giao trên ứng dụng be, rồi nhập mã vận đơn vào đây.",
  },
  "SPX Express": {
    href: "https://spx.vn/vi/service/dich-vu-gui-hang.html",
    label: "Mở các hình thức gửi hàng SPX Express",
    instruction: "Kiểm tra SPX nhận kiện hàng này và khung giờ phục vụ, rồi ghi mã vận đơn vào đây.",
  },
  ShopeeFood: {
    href: "https://shopeefood.vn/lien-he",
    label: "Mở thông tin đối tác ShopeeFood",
    instruction: "Chỉ dùng cho đơn đối tác ShopeeFood đã có. Nhập mã đơn đó vào đây.",
  },
} as const;

interface DeliveryRecord {
  orderId: string;
  fulfilmentType: OrderDetailResponse["fulfilmentType"];
  assignedDeliveryStaffId: string | null;
  courierName: string | null;
  trackingReference: string | null;
  handoverNote: string | null;
  dispatchedAt: string | null;
  completedAt: string | null;
  updatedAt: string;
}

type ApiClient = ReturnType<typeof createApiClient>;
type QueueState = { loading: true } | { loading: false; result?: PageResponse<OrderDetailResponse>; error?: string };
type RecordState = { loading: true } | { loading: false; record?: DeliveryRecord; error?: string };

const publicApi = createApiClient();
const pageSize = 20;
const deliveryRoles: readonly StaffRole[] = [
  "SYSTEM_OWNER", "HEAD_OFFICE_ADMIN", "BRANCH_MANAGER", "SALES_STAFF", "DELIVERY_STAFF",
];
const queueStatuses: readonly OrderStatus[] = [
  "READY_FOR_DELIVERY", "OUT_FOR_DELIVERY", "PREPARING", "CONFIRMED",
  "PENDING_PAYMENT", "COMPLETED", "CANCELLED",
];
const statusTone: Record<OrderStatus, "warning" | "success" | "info" | "neutral" | "danger"> = {
  PENDING_PAYMENT: "warning",
  CONFIRMED: "info",
  PREPARING: "info",
  READY_FOR_DELIVERY: "success",
  OUT_FOR_DELIVERY: "info",
  READY_FOR_PICKUP: "success",
  COMPLETED: "neutral",
  CANCELLED: "danger",
};
const localDate = new Intl.DateTimeFormat("vi-VN", {
  timeZone: "Asia/Ho_Chi_Minh",
  day: "numeric", month: "short", hour: "2-digit", minute: "2-digit",
});

function orderDate(value: string) {
  return localDate.format(new Date(value));
}

function address(place: {
  streetAddress?: string | null;
  district?: string | null;
  city?: string | null;
}) {
  return [place.streetAddress, place.district, place.city].filter(Boolean).join(", ");
}

function isSessionExpired(error: unknown) {
  return error instanceof ApiProblemError && error.problem.status === 401;
}

function providerInformation(name: string) {
  return Object.hasOwn(courierOptions, name)
    ? courierOptions[name as keyof typeof courierOptions]
    : null;
}

function OrderStatusBadge({ status }: { status: OrderStatus }) {
  return <span className="admin-status" data-tone={statusTone[status]}>{orderStatusLabels[status]}</span>;
}

export function LiveDeliveryDesk() {
  const [session, setSession] = useState<StaffAuthResponse | null>(null);
  const [message, setMessage] = useState("");
  const [signingIn, setSigningIn] = useState(false);
  const signInPending = useRef(false);
  const mounted = useRef(true);
  const turnstile = useTurnstile();
  const authenticatedApi = useMemo(
    () => createApiClient({ getAccessToken: () => session?.accessToken ?? null }),
    [session]
  );

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (signInPending.current) return;

    signInPending.current = true;
    setSigningIn(true);
    setMessage("");
    const form = event.currentTarget;
    const fields = new FormData(form);
    // Bot protection (TASK-044): when Turnstile is on, nothing is sent until the challenge is solved.
    const verification = await turnstile.prepare();
    if (!verification.ok) {
      signInPending.current = false;
      if (mounted.current) {
        setMessage(verification.message);
        setSigningIn(false);
      }
      return;
    }
    try {
      const result = await publicApi.post<StaffAuthResponse>("/admin/auth/login", {
        email: String(fields.get("email") ?? "").trim(),
        password: String(fields.get("password") ?? ""),
      }, undefined, verification.headers);
      if (mounted.current) setSession(result);
    } catch (error) {
      if (mounted.current) setMessage(problemMessage(error, "Không kết nối được dịch vụ đăng nhập nhân viên. Hãy thử lại."));
    } finally {
      form.reset();
      // A Turnstile token is single-use, so every attempt that was sent needs a new one.
      turnstile.reset();
      signInPending.current = false;
      if (mounted.current) setSigningIn(false);
    }
  }

  const expireSession = useCallback(() => {
    setSession(null);
    setMessage("Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại để tiếp tục.");
  }, []);

  function signOut() {
    setSession(null);
    setMessage("");
    void authenticatedApi.post("/admin/auth/logout").catch(() => {
      // This tab has already discarded the bearer and cleared the live order view.
    });
  }

  if (!session) {
    return (
      <section className="admin-panel live-delivery-login" aria-labelledby="live-delivery-login-title">
        <div className="admin-panel-heading">
          <div>
            <h2 id="live-delivery-login-title">Đăng nhập nhân viên</h2>
            <p>Xem đơn giao hàng của các chi nhánh được giao cho tài khoản của bạn.</p>
          </div>
        </div>
        <form className="live-delivery-form" onSubmit={signIn}>
          <label>Email<input className="fc-input" name="email" type="email" autoComplete="username" required /></label>
          <label>Mật khẩu<input className="fc-input" name="password" type="password" autoComplete="current-password" required minLength={8} maxLength={128} /></label>
          <TurnstileWidget turnstile={turnstile} />
          {message && <p className="live-delivery-error" role="alert">{message}</p>}
          <Button type="submit" disabled={signingIn}>{signingIn ? "Đang đăng nhập…" : "Đăng nhập"}</Button>
        </form>
      </section>
    );
  }

  return (
    <div className="admin-page live-delivery-desk">
      <section className="admin-panel live-delivery-profile" aria-label="Phiên đăng nhập nhân viên">
        <div>
          <strong>{session.staff.fullName}</strong>
          <p>{session.staff.roles.map((role) => staffRoleLabels[role]).join(", ")}</p>
        </div>
        <span className="admin-status" data-tone="success">
          {session.staff.globalAccess ? "Tất cả chi nhánh" : "Chi nhánh được giao"}
        </span>
        <Button variant="secondary" onClick={signOut}>Đăng xuất</Button>
      </section>
      {session.staff.roles.some((role) => deliveryRoles.includes(role)) ? (
        <DeliveryQueue
          api={authenticatedApi}
          canPrepare={session.staff.roles.some((role) => role !== "DELIVERY_STAFF" && deliveryRoles.includes(role))}
          onExpire={expireSession}
        />
      ) : (
        <section className="admin-panel">
          <div className="admin-panel-heading">
            <div><h2>Cần quyền giao hàng</h2><p>Tài khoản nhân viên này không có vai trò giao hàng.</p></div>
          </div>
        </section>
      )}
    </div>
  );
}

function DeliveryQueue({ api, canPrepare, onExpire }: { api: ApiClient; canPrepare: boolean; onExpire: () => void }) {
  const [branches, setBranches] = useState<AdminBranchResponse[]>([]);
  const [branchError, setBranchError] = useState("");
  const [branchId, setBranchId] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(0);
  const [revision, setRevision] = useState(0);
  const [queue, setQueue] = useState<QueueState>({ loading: true });
  const [selectedId, setSelectedId] = useState("");
  const [updatedOrder, setUpdatedOrder] = useState<OrderDetailResponse | null>(null);

  useEffect(() => {
    let current = true;
    void api.get<AdminBranchResponse[]>("/admin/branches")
      .then((result) => {
        if (current) setBranches(result);
      })
      .catch((error: unknown) => {
        if (!current) return;
        if (isSessionExpired(error)) onExpire();
        else setBranchError(problemMessage(error, "Không tải được thông tin chi nhánh lấy hàng."));
      });
    return () => { current = false; };
  }, [api, onExpire, revision]);

  useEffect(() => {
    let current = true;
    const params = new URLSearchParams({ fulfilmentType: "DELIVERY", page: String(page), size: String(pageSize) });
    if (branchId) params.set("branchId", branchId);
    if (status) params.set("status", status);

    setQueue({ loading: true });
    void api.get<PageResponse<OrderDetailResponse>>(`/admin/orders?${params}`)
      .then((result) => {
        if (current) setQueue({ loading: false, result });
      })
      .catch((error: unknown) => {
        if (!current) return;
        if (isSessionExpired(error)) onExpire();
        else setQueue({ loading: false, error: problemMessage(error, "Không tải được đơn giao hàng. Hãy tải lại.") });
      });
    return () => { current = false; };
  }, [api, branchId, status, page, revision, onExpire]);

  const result = queue.loading ? undefined : queue.result;
  const activeOrder = updatedOrder ?? result?.items.find((order) => order.id === selectedId);

  function selectOrder(id: string) {
    setSelectedId(id);
    setUpdatedOrder(null);
  }

  return (
    <div className="live-delivery-columns">
      <section className="admin-panel" aria-labelledby="live-delivery-queue-title">
        <div className="admin-panel-heading">
          <div>
            <h2 id="live-delivery-queue-title">Hàng đợi đơn giao hàng</h2>
            <p>{result ? `${result.totalElements} đơn phù hợp` : "Đơn trong phạm vi chi nhánh bạn được phép xem"}</p>
          </div>
          <Button
            variant="secondary"
            onClick={() => {
              setBranchError("");
              setUpdatedOrder(null);
              setRevision((value) => value + 1);
            }}
            disabled={queue.loading}
          >
            Tải lại
          </Button>
        </div>
        <div className="live-delivery-filters">
          <label>
            Chi nhánh
            <select className="fc-input" value={branchId} onChange={(event) => {
              setBranchId(event.target.value);
              setPage(0);
              selectOrder("");
            }}>
              <option value="">Tất cả chi nhánh được phép</option>
              {branches.map((branch) => <option value={branch.id} key={branch.id}>{branch.name}</option>)}
            </select>
          </label>
          <label>
            Trạng thái đơn
            <select className="fc-input" value={status} onChange={(event) => {
              setStatus(event.target.value);
              setPage(0);
              selectOrder("");
            }}>
              <option value="">Tất cả trạng thái</option>
              {queueStatuses.map((value) => <option value={value} key={value}>{orderStatusLabels[value]}</option>)}
            </select>
          </label>
        </div>
        {branchError && <p className="live-delivery-error" role="alert">{branchError}</p>}
        {queue.loading ? (
          <p className="live-delivery-empty" role="status">Đang tải đơn giao hàng…</p>
        ) : queue.error ? (
          <p className="live-delivery-error" role="alert">{queue.error}</p>
        ) : result?.items.length ? (
          <>
            <ul className="live-delivery-queue">
              {result.items.map((order) => (
                <li key={order.id}>
                  <button type="button" onClick={() => selectOrder(order.id)} aria-pressed={order.id === selectedId}>
                    <span>
                      <strong>{order.orderNumber}</strong>
                      <small><time dateTime={order.createdAt}>{orderDate(order.createdAt)}</time></small>
                    </span>
                    <OrderStatusBadge status={order.status} />
                  </button>
                </li>
              ))}
            </ul>
            <div className="live-delivery-pagination" aria-label="Phân trang hàng đợi">
              <Button variant="secondary" disabled={result.page === 0} onClick={() => { selectOrder(""); setPage(result.page - 1); }}>
                Trang trước
              </Button>
              <span>Trang {result.page + 1}/{result.totalPages}</span>
              <Button variant="secondary" disabled={result.page + 1 >= result.totalPages} onClick={() => { selectOrder(""); setPage(result.page + 1); }}>
                Trang sau
              </Button>
            </div>
          </>
        ) : (
          <p className="live-delivery-empty" role="status">Không có đơn giao hàng nào khớp bộ lọc.</p>
        )}
      </section>
      {activeOrder ? (
        <DeliveryDetails
          key={activeOrder.id}
          api={api}
          order={activeOrder}
          branch={branches.find((branch) => branch.id === activeOrder.processingBranchId)}
          canPrepare={canPrepare}
          onOrderChanged={(order) => {
            setUpdatedOrder(order);
            setRevision((value) => value + 1);
          }}
          onExpire={onExpire}
        />
      ) : (
        <section className="admin-panel">
          <div className="admin-panel-heading">
            <div><h2>Bàn giao đơn</h2><p>Chọn một đơn giao hàng để xem chi tiết và thông tin vận chuyển.</p></div>
          </div>
        </section>
      )}
    </div>
  );
}

function DeliveryDetails({
  api,
  order,
  branch,
  canPrepare,
  onOrderChanged,
  onExpire,
}: {
  api: ApiClient;
  order: OrderDetailResponse;
  branch: AdminBranchResponse | undefined;
  canPrepare: boolean;
  onOrderChanged: (order: OrderDetailResponse) => void;
  onExpire: () => void;
}) {
  const [state, setState] = useState<RecordState>({ loading: true });
  const [revision, setRevision] = useState(0);
  // Counts finished reads of the delivery record. The carrier form is keyed by it, so a reload (for example after an
  // Ahamove booking) shows the server's courier and tracking even when the loading and loaded renders are batched.
  // Saving the form does not count, so its "saved" message stays.
  const [recordLoads, setRecordLoads] = useState(0);
  const [transitionBusy, setTransitionBusy] = useState(false);
  const [transitionError, setTransitionError] = useState("");
  const statusPending = useRef(false);
  const mounted = useRef(true);
  const path = `/admin/orders/${encodeURIComponent(order.id)}/delivery`;
  const canEdit = order.status === "READY_FOR_DELIVERY" || order.status === "OUT_FOR_DELIVERY";
  // The server decides whether a courier may be booked (ORDER_NOT_DISPATCHABLE); this only hides a button that cannot help.
  const canDispatch = order.fulfilmentType === "DELIVERY" && order.status !== "CANCELLED" && order.status !== "COMPLETED";

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  useEffect(() => {
    let current = true;
    setState({ loading: true });
    void api.get<DeliveryRecord>(path)
      .then((record) => {
        if (!current) return;
        setState({ loading: false, record });
        setRecordLoads((value) => value + 1);
      })
      .catch((error: unknown) => {
        if (!current) return;
        if (isSessionExpired(error)) {
          onExpire();
        } else if (error instanceof ApiProblemError && error.problem.status === 404) {
          setState({ loading: false });
          setRecordLoads((value) => value + 1);
        } else {
          setState({ loading: false, error: problemMessage(error, "Không tải được thông tin vận chuyển.") });
        }
      });
    return () => { current = false; };
  }, [api, path, revision, onExpire]);

  const storedRecord = state.loading ? undefined : state.record;
  const hasSavedReference = Boolean(storedRecord?.courierName?.trim() && storedRecord.trackingReference?.trim());
  const transition = getDeliveryTransition(order.status, canPrepare, hasSavedReference);

  async function advanceStatus() {
    if (!transition || statusPending.current) return;
    if (transition.confirmation && !window.confirm(transition.confirmation)) return;

    statusPending.current = true;
    setTransitionBusy(true);
    setTransitionError("");
    try {
      const updated = await api.post<OrderDetailResponse>(
        `/admin/orders/${encodeURIComponent(order.id)}/status`,
        { toStatus: transition.to }
      );
      if (mounted.current) onOrderChanged(updated);
    } catch (error) {
      if (!mounted.current) return;
      if (isSessionExpired(error)) onExpire();
      else setTransitionError(problemMessage(error, "Không cập nhật được trạng thái đơn. Hãy tải lại hàng đợi rồi thử lại."));
    } finally {
      statusPending.current = false;
      if (mounted.current) setTransitionBusy(false);
    }
  }

  const recipientAddress = address({
    streetAddress: order.deliveryStreetAddress,
    district: order.deliveryDistrict,
    city: order.deliveryCity,
  });
  return (
    <section className="admin-panel" aria-labelledby="live-delivery-details-title">
      <div className="admin-panel-heading">
        <div><h2 id="live-delivery-details-title">Đơn hàng {order.orderNumber}</h2><p>Thông tin lấy hàng và người nhận</p></div>
        <OrderStatusBadge status={order.status} />
      </div>
      <dl className="live-delivery-addresses">
        <div>
          <dt>Chi nhánh lấy hàng</dt>
          <dd>
            {branch?.name ?? "Chưa có thông tin chi nhánh"}
            {branch && <small>{address(branch)}</small>}
            {branch?.phone && <small>{branch.phone}</small>}
          </dd>
        </div>
        <div>
          <dt>Người nhận</dt>
          <dd>
            {order.recipientName}
            {order.recipientPhone && <small>{order.recipientPhone}</small>}
            <small>{recipientAddress || "Chưa có địa chỉ giao hàng"}</small>
          </dd>
        </div>
        {order.paymentMethod === "COD" && (
          <div>
            <dt>Thanh toán khi nhận hàng (COD)</dt>
            <dd>
              {formatVnd(order.totalAmount)}
              <small>{order.paymentStatus === "UNPAID" ? "Chưa ghi nhận thu tiền" : paymentStatusLabels[order.paymentStatus]}</small>
            </dd>
          </div>
        )}
      </dl>
      {transition && (
        <div className="live-delivery-transition">
          <Button variant="secondary" onClick={advanceStatus} disabled={transitionBusy}>
            {transitionBusy ? "Đang cập nhật…" : transition.label}
          </Button>
          {transitionError && <p className="live-delivery-error" role="alert">{transitionError}</p>}
        </div>
      )}
      <div className="live-delivery-handoff">
        <h3>Thông tin bàn giao vận chuyển</h3>
        {canDispatch && (
          <CourierDispatch
            api={api}
            orderId={order.id}
            savedCourier={storedRecord?.trackingReference?.trim() ? storedRecord.courierName : null}
            onBooked={() => setRevision((value) => value + 1)}
            onExpire={onExpire}
          />
        )}
        {state.loading ? (
          <p className="live-delivery-empty" role="status">Đang tải thông tin vận chuyển…</p>
        ) : state.error ? (
          <>
            <p className="live-delivery-error" role="alert">{state.error}</p>
            <Button variant="secondary" onClick={() => setRevision((value) => value + 1)}>Tải lại thông tin vận chuyển</Button>
          </>
        ) : (
          <CarrierRecordForm
            key={recordLoads}
            api={api}
            path={path}
            record={state.record}
            canEdit={canEdit}
            onSaved={(record) => setState({ loading: false, record })}
            onExpire={onExpire}
          />
        )}
      </div>
    </section>
  );
}

type DispatchFeedback = { tone: "success" | "notice" | "error"; text: string };

function dispatchFeedback(result: CourierDispatchResponse | null | undefined): DispatchFeedback {
  const reference = result?.trackingReference?.trim();
  const tracking = reference ? ` Mã vận đơn: ${reference}.` : "";
  switch (result?.status) {
    case "DISPATCHED":
      return { tone: "success", text: `Đã gọi shipper Ahamove.${tracking}` };
    case "ALREADY_DISPATCHED":
      return { tone: "success", text: `Đơn này đã được đặt shipper Ahamove trước đó.${tracking}` };
    case "MANUAL_BOOKING_REQUIRED":
      return { tone: "notice", text: "Chưa cấu hình Ahamove: hãy đặt shipper thủ công và nhập mã vận đơn." };
    default:
      return { tone: "error", text: "Không đọc được kết quả gọi shipper. Hãy tải lại thông tin vận chuyển trước khi gọi lại." };
  }
}

/**
 * Books an Ahamove courier for a delivery order (TASK-044). One request at a time, so a double click cannot book
 * twice; the server also answers ALREADY_DISPATCHED for an order booked earlier. After a booking the parent reloads
 * the delivery record, which then shows the courier and the tracking reference.
 */
function CourierDispatch({
  api,
  orderId,
  savedCourier,
  onBooked,
  onExpire,
}: {
  api: ApiClient;
  orderId: string;
  /** The courier already saved with a tracking reference, if any. */
  savedCourier: string | null | undefined;
  onBooked: () => void;
  onExpire: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<DispatchFeedback | null>(null);
  const pending = useRef(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  async function dispatch() {
    if (pending.current) return;
    // A courier booked by hand already has a waybill; booking Ahamove as well would send two drivers.
    if (savedCourier && !/ahamove/i.test(savedCourier)
      && !window.confirm(`Đơn này đã có mã vận đơn của ${savedCourier}. Vẫn gọi thêm shipper Ahamove?`)) return;

    pending.current = true;
    setBusy(true);
    setFeedback(null);
    try {
      const result = await api.post<CourierDispatchResponse>(
        `/admin/orders/${encodeURIComponent(orderId)}/delivery/dispatch-courier`
      );
      if (!mounted.current) return;
      setFeedback(dispatchFeedback(result));
      if (result?.status === "DISPATCHED" || result?.status === "ALREADY_DISPATCHED") onBooked();
    } catch (error) {
      if (!mounted.current) return;
      if (isSessionExpired(error)) onExpire();
      else setFeedback({ tone: "error", text: problemMessage(error, "Không gọi được shipper Ahamove. Hãy thử lại hoặc đặt shipper thủ công.") });
    } finally {
      pending.current = false;
      if (mounted.current) setBusy(false);
    }
  }

  return (
    <div className="live-delivery-dispatch">
      <Button variant="secondary" onClick={dispatch} disabled={busy}>
        {busy ? "Đang gọi shipper…" : "Gọi shipper (Ahamove)"}
      </Button>
      {feedback && (
        <p
          className={feedback.tone === "error" ? "live-delivery-error" : feedback.tone === "notice" ? "live-delivery-notice" : "live-delivery-success"}
          role={feedback.tone === "error" ? "alert" : "status"}
          data-testid="courier-dispatch-feedback"
        >
          {feedback.text}
        </p>
      )}
    </div>
  );
}

function getDeliveryTransition(status: OrderStatus, canPrepare: boolean, hasSavedReference: boolean) {
  if (status === "CONFIRMED" && canPrepare) {
    return { to: "PREPARING", label: "Bắt đầu chuẩn bị" };
  }
  if (status === "PREPARING" && canPrepare) {
    return { to: "READY_FOR_DELIVERY", label: "Đánh dấu sẵn sàng giao" };
  }
  if (status === "READY_FOR_DELIVERY" && hasSavedReference) {
    return {
      to: "OUT_FOR_DELIVERY",
      label: "Đánh dấu đã bàn giao cho tài xế",
      confirmation: "Xác nhận đơn này đã được trao tận tay tài xế giao hàng.",
    };
  }
  if (status === "OUT_FOR_DELIVERY") {
    return {
      to: "COMPLETED",
      label: "Đánh dấu đã giao",
      confirmation: "Xác nhận tài xế đã giao đơn này cho người nhận.",
    };
  }
  return null;
}

function CarrierRecordForm({
  api,
  path,
  record,
  canEdit,
  onSaved,
  onExpire,
}: {
  api: ApiClient;
  path: string;
  record: DeliveryRecord | undefined;
  canEdit: boolean;
  onSaved: (record: DeliveryRecord) => void;
  onExpire: () => void;
}) {
  const [provider, setProvider] = useState(
    record?.courierName && !providerInformation(record.courierName)
      ? "other"
      : record?.courierName ?? ""
  );
  const [otherName, setOtherName] = useState(provider === "other" ? record?.courierName ?? "" : "");
  const [reference, setReference] = useState(record?.trackingReference ?? "");
  const [note, setNote] = useState(record?.handoverNote ?? "");
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ error: boolean; text: string } | null>(null);
  const savePending = useRef(false);
  const mounted = useRef(true);
  const providerInfo = providerInformation(provider);
  const name = provider === "other" ? otherName.trim() : provider;

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canEdit || !name || !reference.trim() || savePending.current) return;

    setFeedback(null);
    setSaving(true);
    savePending.current = true;
    try {
      const saved = await api.put<DeliveryRecord>(path, {
        ...(record?.assignedDeliveryStaffId ? { assignedDeliveryStaffId: record.assignedDeliveryStaffId } : {}),
        courierName: name,
        trackingReference: reference.trim(),
        handoverNote: note.trim() || null,
      });
      if (mounted.current) {
        onSaved(saved);
        setFeedback({ error: false, text: "Đã lưu mã vận đơn cho đơn này." });
      }
    } catch (error) {
      if (!mounted.current) return;
      if (isSessionExpired(error)) onExpire();
      else setFeedback({ error: true, text: problemMessage(error, "Không lưu được thông tin vận chuyển. Hãy thử lại.") });
    } finally {
      savePending.current = false;
      if (mounted.current) setSaving(false);
    }
  }

  if (!canEdit) {
    return (
      <>
        <p className="live-delivery-empty">Chỉ sửa được mã vận đơn khi đơn ở trạng thái Sẵn sàng giao hoặc Đang giao.</p>
        {record?.courierName && (
          <dl className="live-delivery-record">
            <div><dt>Đơn vị vận chuyển</dt><dd>{record.courierName}</dd></div>
            {record.trackingReference && <div><dt>Mã vận đơn</dt><dd>{record.trackingReference}</dd></div>}
            {record.handoverNote && <div><dt>Ghi chú bàn giao</dt><dd>{record.handoverNote}</dd></div>}
          </dl>
        )}
      </>
    );
  }

  return (
    <>
      <p className="live-delivery-empty">Đặt giao với đơn vị vận chuyển, rồi lưu mã vận đơn vào FlowerChain.</p>
      <form className="live-delivery-form" onSubmit={save}>
        <label>
          Đơn vị vận chuyển
          <select className="fc-input" value={provider} onChange={(event) => { setProvider(event.target.value); setFeedback(null); }} required disabled={saving}>
            <option value="">Chọn đơn vị vận chuyển</option>
            {Object.keys(courierOptions).map((name) => (
              <option value={name} key={name}>{name === "ShopeeFood" ? "Đơn đối tác ShopeeFood" : name}</option>
            ))}
            <option value="other">Đơn vị khác</option>
          </select>
        </label>
        {provider === "other" && (
          <label>Tên đơn vị vận chuyển<input className="fc-input" value={otherName} onChange={(event) => { setOtherName(event.target.value); setFeedback(null); }} required maxLength={150} disabled={saving} /></label>
        )}
        {providerInfo && (
          <div className="live-delivery-provider">
            <p>{providerInfo.instruction}</p>
            <a href={providerInfo.href} target="_blank" rel="noreferrer">
              {providerInfo.label} <WorkbenchIcon name="arrow" />
            </a>
          </div>
        )}
        <label>
          Mã vận đơn
          <input className="fc-input" value={reference} onChange={(event) => { setReference(event.target.value); setFeedback(null); }} required maxLength={128} disabled={saving} />
        </label>
        <label>
          Ghi chú bàn giao
          <textarea className="fc-input" rows={3} value={note} onChange={(event) => { setNote(event.target.value); setFeedback(null); }} maxLength={500} disabled={saving} />
        </label>
        {feedback && (
          <p className={feedback.error ? "live-delivery-error" : "live-delivery-success"} role={feedback.error ? "alert" : "status"}>
            {feedback.text}
          </p>
        )}
        <Button type="submit" disabled={saving || !name || !reference.trim()}>
          {saving ? "Đang lưu…" : "Lưu mã vận đơn"}
        </Button>
      </form>
      {record?.courierName && (
        <p className="live-delivery-last-update">Ghi nhận lúc <time dateTime={record.updatedAt}>{orderDate(record.updatedAt)}</time> (giờ Việt Nam)</p>
      )}
    </>
  );
}
