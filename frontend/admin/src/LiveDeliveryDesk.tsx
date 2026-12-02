import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  ApiProblemError,
  Button,
  createApiClient,
  formatVnd,
  type AdminBranchResponse,
  type OrderDetailResponse,
  type OrderStatus,
  type PageResponse,
  type StaffAuthResponse,
  type StaffRole,
} from "@flowerchain/shared";
import { staffRoleLabels, WorkbenchIcon } from "./workbenchNavigation";
import "./live-delivery-desk.css";

const courierOptions = {
  GrabExpress: {
    href: "https://express.grab.com/vi",
    label: "Open GrabExpress booking",
    instruction: "Create the shipment in GrabExpress, then enter its reference here.",
  },
  beDelivery: {
    href: "https://be.com.vn/khach-hang-ca-nhan/dich-vu-giao-hang/",
    label: "Open beDelivery service",
    instruction: "Create the shipment in the be app, then enter its reference here.",
  },
  "SPX Express": {
    href: "https://spx.vn/vi/service/dich-vu-gui-hang.html",
    label: "Open SPX Express sending options",
    instruction: "Confirm SPX accepts the parcel and service window, then record the waybill here.",
  },
  ShopeeFood: {
    href: "https://shopeefood.vn/lien-he",
    label: "Open ShopeeFood partner information",
    instruction: "Use this only for an existing ShopeeFood partner order. Enter its order reference here.",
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
const orderStatusLabels: Record<OrderStatus, string> = {
  PENDING_PAYMENT: "Awaiting payment",
  CONFIRMED: "Confirmed",
  PREPARING: "Preparing",
  READY_FOR_DELIVERY: "Ready for delivery",
  OUT_FOR_DELIVERY: "Out for delivery",
  READY_FOR_PICKUP: "Ready for pickup",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};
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
const localDate = new Intl.DateTimeFormat("en-GB", {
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

function apiErrorMessage(error: unknown, fallback: string) {
  return error instanceof ApiProblemError && error.problem.status < 500
    ? error.problem.detail || error.problem.title
    : fallback;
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
    try {
      const result = await publicApi.post<StaffAuthResponse>("/admin/auth/login", {
        email: String(fields.get("email") ?? "").trim(),
        password: String(fields.get("password") ?? ""),
      });
      if (mounted.current) setSession(result);
    } catch (error) {
      if (mounted.current) setMessage(apiErrorMessage(error, "Could not connect to the staff login service. Try again."));
    } finally {
      form.reset();
      signInPending.current = false;
      if (mounted.current) setSigningIn(false);
    }
  }

  const expireSession = useCallback(() => {
    setSession(null);
    setMessage("Your staff session expired. Sign in again to continue.");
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
            <h2 id="live-delivery-login-title">Staff sign-in</h2>
            <p>Access delivery orders for the branches assigned to your account.</p>
          </div>
        </div>
        <form className="live-delivery-form" onSubmit={signIn}>
          <label>Email<input className="fc-input" name="email" type="email" autoComplete="username" required /></label>
          <label>Password<input className="fc-input" name="password" type="password" autoComplete="current-password" required minLength={8} maxLength={128} /></label>
          {message && <p className="live-delivery-error" role="alert">{message}</p>}
          <Button type="submit" disabled={signingIn}>{signingIn ? "Signing in…" : "Sign in"}</Button>
        </form>
      </section>
    );
  }

  return (
    <div className="admin-page live-delivery-desk">
      <section className="admin-panel live-delivery-profile" aria-label="Live staff session">
        <div>
          <strong>{session.staff.fullName}</strong>
          <p>{session.staff.roles.map((role) => staffRoleLabels[role]).join(", ")}</p>
        </div>
        <span className="admin-status" data-tone="success">
          {session.staff.globalAccess ? "All branches" : "Assigned branches"}
        </span>
        <Button variant="secondary" onClick={signOut}>Sign out</Button>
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
            <div><h2>Delivery access required</h2><p>This staff account does not have a delivery role.</p></div>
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
        else setBranchError(apiErrorMessage(error, "Pickup branch details could not be loaded."));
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
        else setQueue({ loading: false, error: apiErrorMessage(error, "Delivery orders could not be loaded. Try refreshing.") });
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
            <h2 id="live-delivery-queue-title">Delivery order queue</h2>
            <p>{result ? `${result.totalElements} matching ${result.totalElements === 1 ? "order" : "orders"}` : "Orders in your authorized branch scope"}</p>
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
            Refresh
          </Button>
        </div>
        <div className="live-delivery-filters">
          <label>
            Branch
            <select className="fc-input" value={branchId} onChange={(event) => {
              setBranchId(event.target.value);
              setPage(0);
              selectOrder("");
            }}>
              <option value="">All authorized branches</option>
              {branches.map((branch) => <option value={branch.id} key={branch.id}>{branch.name}</option>)}
            </select>
          </label>
          <label>
            Order status
            <select className="fc-input" value={status} onChange={(event) => {
              setStatus(event.target.value);
              setPage(0);
              selectOrder("");
            }}>
              <option value="">All statuses</option>
              {queueStatuses.map((value) => <option value={value} key={value}>{orderStatusLabels[value]}</option>)}
            </select>
          </label>
        </div>
        {branchError && <p className="live-delivery-error" role="alert">{branchError}</p>}
        {queue.loading ? (
          <p className="live-delivery-empty" role="status">Loading delivery orders…</p>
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
            <div className="live-delivery-pagination" aria-label="Queue pagination">
              <Button variant="secondary" disabled={result.page === 0} onClick={() => { selectOrder(""); setPage(result.page - 1); }}>
                Previous
              </Button>
              <span>Page {result.page + 1} of {result.totalPages}</span>
              <Button variant="secondary" disabled={result.page + 1 >= result.totalPages} onClick={() => { selectOrder(""); setPage(result.page + 1); }}>
                Next
              </Button>
            </div>
          </>
        ) : (
          <p className="live-delivery-empty" role="status">No delivery orders match these filters.</p>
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
            <div><h2>Order handoff</h2><p>Select a delivery order to view its details and carrier record.</p></div>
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
  const [transitionBusy, setTransitionBusy] = useState(false);
  const [transitionError, setTransitionError] = useState("");
  const statusPending = useRef(false);
  const mounted = useRef(true);
  const path = `/admin/orders/${encodeURIComponent(order.id)}/delivery`;
  const canEdit = order.status === "READY_FOR_DELIVERY" || order.status === "OUT_FOR_DELIVERY";

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  useEffect(() => {
    let current = true;
    setState({ loading: true });
    void api.get<DeliveryRecord>(path)
      .then((record) => {
        if (current) setState({ loading: false, record });
      })
      .catch((error: unknown) => {
        if (!current) return;
        if (isSessionExpired(error)) {
          onExpire();
        } else if (error instanceof ApiProblemError && error.problem.status === 404) {
          setState({ loading: false });
        } else {
          setState({ loading: false, error: apiErrorMessage(error, "The carrier record could not be loaded.") });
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
      else setTransitionError(apiErrorMessage(error, "The order status could not be updated. Refresh the queue before trying again."));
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
        <div><h2 id="live-delivery-details-title">Order {order.orderNumber}</h2><p>Pickup and recipient details</p></div>
        <OrderStatusBadge status={order.status} />
      </div>
      <dl className="live-delivery-addresses">
        <div>
          <dt>Pickup branch</dt>
          <dd>
            {branch?.name ?? "Branch details unavailable"}
            {branch && <small>{address(branch)}</small>}
            {branch?.phone && <small>{branch.phone}</small>}
          </dd>
        </div>
        <div>
          <dt>Recipient</dt>
          <dd>
            {order.recipientName}
            {order.recipientPhone && <small>{order.recipientPhone}</small>}
            <small>{recipientAddress || "Delivery address unavailable"}</small>
          </dd>
        </div>
        {order.paymentMethod === "COD" && (
          <div>
            <dt>Cash on delivery</dt>
            <dd>
              {formatVnd(order.totalAmount)}
              <small>{order.paymentStatus === "UNPAID" ? "Collection not recorded" : order.paymentStatus}</small>
            </dd>
          </div>
        )}
      </dl>
      {transition && (
        <div className="live-delivery-transition">
          <Button variant="secondary" onClick={advanceStatus} disabled={transitionBusy}>
            {transitionBusy ? "Updating…" : transition.label}
          </Button>
          {transitionError && <p className="live-delivery-error" role="alert">{transitionError}</p>}
        </div>
      )}
      <div className="live-delivery-handoff">
        <h3>Carrier handoff record</h3>
        {state.loading ? (
          <p className="live-delivery-empty" role="status">Loading carrier record…</p>
        ) : state.error ? (
          <>
            <p className="live-delivery-error" role="alert">{state.error}</p>
            <Button variant="secondary" onClick={() => setRevision((value) => value + 1)}>Retry carrier record</Button>
          </>
        ) : (
          <CarrierRecordForm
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

function getDeliveryTransition(status: OrderStatus, canPrepare: boolean, hasSavedReference: boolean) {
  if (status === "CONFIRMED" && canPrepare) {
    return { to: "PREPARING", label: "Start preparing" };
  }
  if (status === "PREPARING" && canPrepare) {
    return { to: "READY_FOR_DELIVERY", label: "Mark ready for delivery" };
  }
  if (status === "READY_FOR_DELIVERY" && hasSavedReference) {
    return {
      to: "OUT_FOR_DELIVERY",
      label: "Mark handed to courier",
      confirmation: "Confirm this order has been physically handed to the courier.",
    };
  }
  if (status === "OUT_FOR_DELIVERY") {
    return {
      to: "COMPLETED",
      label: "Mark delivered",
      confirmation: "Confirm the courier has handed this order to the recipient.",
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
        setFeedback({ error: false, text: "Carrier reference saved to this order." });
      }
    } catch (error) {
      if (!mounted.current) return;
      if (isSessionExpired(error)) onExpire();
      else setFeedback({ error: true, text: apiErrorMessage(error, "The carrier record could not be saved. Try again.") });
    } finally {
      savePending.current = false;
      if (mounted.current) setSaving(false);
    }
  }

  if (!canEdit) {
    return (
      <>
        <p className="live-delivery-empty">Carrier references can be edited while an order is ready for delivery or out for delivery.</p>
        {record?.courierName && (
          <dl className="live-delivery-record">
            <div><dt>Carrier</dt><dd>{record.courierName}</dd></div>
            {record.trackingReference && <div><dt>Reference</dt><dd>{record.trackingReference}</dd></div>}
            {record.handoverNote && <div><dt>Handover note</dt><dd>{record.handoverNote}</dd></div>}
          </dl>
        )}
      </>
    );
  }

  return (
    <>
      <p className="live-delivery-empty">Book with the carrier and save its reference in FlowerChain.</p>
      <form className="live-delivery-form" onSubmit={save}>
        <label>
          Carrier
          <select className="fc-input" value={provider} onChange={(event) => { setProvider(event.target.value); setFeedback(null); }} required disabled={saving}>
            <option value="">Choose carrier</option>
            {Object.keys(courierOptions).map((name) => (
              <option value={name} key={name}>{name === "ShopeeFood" ? "ShopeeFood partner order" : name}</option>
            ))}
            <option value="other">Other carrier</option>
          </select>
        </label>
        {provider === "other" && (
          <label>Carrier name<input className="fc-input" value={otherName} onChange={(event) => { setOtherName(event.target.value); setFeedback(null); }} required maxLength={150} disabled={saving} /></label>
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
          Carrier reference
          <input className="fc-input" value={reference} onChange={(event) => { setReference(event.target.value); setFeedback(null); }} required maxLength={128} disabled={saving} />
        </label>
        <label>
          Handover note
          <textarea className="fc-input" rows={3} value={note} onChange={(event) => { setNote(event.target.value); setFeedback(null); }} maxLength={500} disabled={saving} />
        </label>
        {feedback && (
          <p className={feedback.error ? "live-delivery-error" : "live-delivery-success"} role={feedback.error ? "alert" : "status"}>
            {feedback.text}
          </p>
        )}
        <Button type="submit" disabled={saving || !name || !reference.trim()}>
          {saving ? "Saving…" : "Save carrier reference"}
        </Button>
      </form>
      {record?.courierName && (
        <p className="live-delivery-last-update">Recorded <time dateTime={record.updatedAt}>{orderDate(record.updatedAt)}</time> ICT</p>
      )}
    </>
  );
}
