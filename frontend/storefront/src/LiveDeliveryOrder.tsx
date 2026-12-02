import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  ApiProblemError, Button, createApiClient, formatVnd, FormField, orderStatusLabel, paymentMethodLabel, StateFeedbackBlock,
  type CustomerAuthResponse, type OrderDetailResponse, type OrderItemInput,
  type OrderQuoteRequest, type OrderQuoteResponse, type PageResponse, type PlaceOrderRequest,
  type PublicBranchResponse, type StorefrontProductResponse,
} from "@flowerchain/shared";
import "./live-delivery-order.css";

const storefront = "/storefront";
const publicApi = createApiClient({ sameOriginOnly: true });
const isAmount = (amount: string) => typeof amount === "string" && /^\d+(\.\d{1,2})?$/.test(amount) && Number.isFinite(Number(amount));
const fieldValue = (data: FormData, name: string) => String(data.get(name) ?? "").trim();

const deliveryFields = [
  { name: "recipientName", label: "Tên người nhận", type: "text", autoComplete: "section-delivery shipping name", minLength: 2, maxLength: 150 },
  { name: "recipientPhone", label: "Số điện thoại người nhận", type: "tel", autoComplete: "section-delivery shipping tel", minLength: 8, maxLength: 32 },
  { name: "deliveryStreetAddress", label: "Số nhà, tên đường", type: "text", autoComplete: "section-delivery shipping street-address", minLength: 1, maxLength: 255 },
  { name: "deliveryDistrict", label: "Quận/huyện", type: "text", autoComplete: "section-delivery shipping address-level3", minLength: 1, maxLength: 100 },
  { name: "deliveryCity", label: "Tỉnh/thành phố", type: "text", autoComplete: "section-delivery shipping address-level2", minLength: 1, maxLength: 100 },
] as const;

type DeliveryAddress = Record<(typeof deliveryFields)[number]["name"], string> & {
  deliveryLatitude: number;
  deliveryLongitude: number;
};

type Review = { quote: OrderQuoteResponse; address: DeliveryAddress; items: OrderItemInput[] };
type Attempt = { customerId: string; body: PlaceOrderRequest; key: string };
type Catalog<T> = { data: T; error?: string } | null;

async function getBranchProducts(branchId: string): Promise<StorefrontProductResponse[]> {
  const path = `${storefront}/branches/${encodeURIComponent(branchId)}/products`;
  const getPage = (page: number) => publicApi.get<PageResponse<StorefrontProductResponse>>(`${path}?page=${page}&size=100`);
  const first = await getPage(0);
  const otherPages = await Promise.all(Array.from({ length: Math.max(0, first.totalPages - 1) }, (_, i) => getPage(i + 1)));
  return [first, ...otherPages].flatMap((page) => page.items);
}

function readDeliveryAddress(form: HTMLFormElement): DeliveryAddress | null {
  const data = new FormData(form);
  const textFields = {
    recipientName: fieldValue(data, "recipientName"),
    recipientPhone: fieldValue(data, "recipientPhone"),
    deliveryStreetAddress: fieldValue(data, "deliveryStreetAddress"),
    deliveryDistrict: fieldValue(data, "deliveryDistrict"),
    deliveryCity: fieldValue(data, "deliveryCity"),
  };
  if (deliveryFields.some(({ name, minLength, maxLength }) =>
    textFields[name].length < minLength || textFields[name].length > maxLength)) return null;
  const latitude = fieldValue(data, "deliveryLatitude");
  const longitude = fieldValue(data, "deliveryLongitude");
  const deliveryLatitude = Number(latitude);
  const deliveryLongitude = Number(longitude);
  if (latitude === "" || longitude === "" || !Number.isFinite(deliveryLatitude) || !Number.isFinite(deliveryLongitude)
    || Math.abs(deliveryLatitude) > 90 || Math.abs(deliveryLongitude) > 180) return null;
  return { ...textFields, deliveryLatitude, deliveryLongitude };
}

type OrderProblem = { message: string; action: "sign-in" | "requote" | "retry" | "edit" | "blocked" };

// The messages are specific to this page, so they are written here rather than taken from problemText; the
// error code is shown beside them for support (problemReference).
function orderProblem(error: unknown): OrderProblem {
  if (error instanceof ApiProblemError) {
    const { errorCode, status } = error.problem;
    if (status === 401 || status === 403) return { message: "Vui lòng đăng nhập lại để tiếp tục đặt đơn này.", action: "sign-in" };
    if (errorCode === "ORDER_PRICE_MISMATCH" || errorCode === "ORDER_BRANCH_MISMATCH") {
      return { message: "Giá hoặc chi nhánh xử lý đã thay đổi. Vui lòng lấy báo giá mới và xác nhận trước khi đặt hàng.", action: "requote" };
    }
    if (errorCode === "INVENTORY_INSUFFICIENT_STOCK" || status === 404) {
      return { message: "Một số mẫu hoa trong báo giá có thể đã hết. Bạn hãy điều chỉnh lựa chọn nếu cần, rồi lấy báo giá mới.", action: "requote" };
    }
    if (errorCode === "DELIVERY_OUT_OF_COVERAGE") {
      return { message: "Chưa có chi nhánh nào giao được tới tọa độ này. Vui lòng kiểm tra lại vị trí giao hàng và lấy báo giá mới.", action: "edit" };
    }
    if (errorCode === "IDEMPOTENCY_KEY_PAYLOAD_MISMATCH") {
      return { message: "Chúng tôi chưa xác minh được lần đặt hàng này. Bạn vui lòng chưa đặt đơn mới cho tới khi kiểm tra xem đơn đã được nhận hay chưa.", action: "blocked" };
    }
    if (status === 400 || status === 422) {
      return { message: "Chúng tôi chưa thể nhận các thông tin này. Vui lòng kiểm tra lại địa chỉ giao hàng và số lượng hoa, rồi thử lại.", action: "edit" };
    }
  }
  return { message: "Chúng tôi chưa xác minh được cửa hàng đã nhận đơn của bạn hay chưa. Vui lòng thử lại đúng đơn này, không thay đổi thông tin.", action: "retry" };
}

/** "Mã lỗi: ORDER_PRICE_MISMATCH (409). Mã tham chiếu: req_…" for a Problem response; empty for other failures. */
function problemReference(error: unknown): string {
  if (!(error instanceof ApiProblemError)) return "";
  const { errorCode, status, requestId } = error.problem;
  const code = errorCode ? `${errorCode} (${status})` : `HTTP ${status}`;
  return `Mã lỗi: ${code}${requestId ? `. Mã tham chiếu: ${requestId}` : ""}`;
}

import type { LiveCartItem } from "./liveCartAndAuth";

export function LiveDeliveryOrder({
  initialCart,
  sharedSession,
  onSessionChange,
  onOrderPlaced,
}: {
  initialCart?: readonly LiveCartItem[];
  sharedSession?: CustomerAuthResponse | null;
  onSessionChange?: (session: CustomerAuthResponse | null) => void;
  onOrderPlaced?: () => void;
} = {}) {
  const [shops, setShops] = useState<Catalog<PublicBranchResponse[]>>(null);
  const [branchId, setBranchId] = useState("");
  const [products, setProducts] = useState<Catalog<StorefrontProductResponse[]>>(null);
  const [shopReload, setShopReload] = useState(0);
  const [productReload, setProductReload] = useState(0);
  const [quantities, setQuantities] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    for (const item of initialCart ?? []) {
      if (item.quantity > 0) initial[item.productId] = String(item.quantity);
    }
    return initial;
  });
  const [internalSession, setInternalSession] = useState<CustomerAuthResponse | null>(null);
  const session = sharedSession !== undefined ? sharedSession : internalSession;
  const setSession = (next: CustomerAuthResponse | null) => {
    setInternalSession(next);
    onSessionChange?.(next);
  };
  const [register, setRegister] = useState(false);
  const [busy, setBusy] = useState<"auth" | "quote" | "order" | null>(null);
  const [authMessage, setAuthMessage] = useState("");
  const [message, setMessage] = useState("");
  const [messageCode, setMessageCode] = useState("");
  const [review, setReview] = useState<Review | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [retry, setRetry] = useState<"available" | "blocked" | null>(null);
  const [receipt, setReceipt] = useState<OrderDetailResponse | null>(null);
  const latestAttempt = useRef<Attempt | null>(null);
  const inFlight = useRef(false);
  const reviewHeading = useRef<HTMLHeadingElement>(null);
  const receiptHeading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    let active = true;
    publicApi.get<PublicBranchResponse[]>(`${storefront}/branches`).then((branches) => {
      if (!active) return;
      setShops({ data: branches });
      setBranchId(branches[0]?.id ?? "");
    }).catch(() => {
      if (active) setShops({ data: [], error: "Chưa tải được danh sách chi nhánh. Vui lòng thử lại." });
    });
    return () => { active = false; };
  }, [shopReload]);

  useEffect(() => {
    if (!branchId) return;
    let active = true;
    getBranchProducts(branchId).then((rows) => {
      if (active) setProducts({ data: rows });
    }).catch(() => {
      if (active) setProducts({ data: [], error: "Chưa tải được số hàng hiện có. Vui lòng thử lại." });
    });
    return () => { active = false; };
  }, [branchId, productReload]);

  useEffect(() => { reviewHeading.current?.focus(); }, [review]);
  useEffect(() => { receiptHeading.current?.focus(); }, [receipt]);

  const items = (products?.data ?? []).flatMap<OrderItemInput>((product) => {
    const quantity = Number(quantities[product.productId]);
    return product.inStock && Number.isInteger(quantity) && quantity > 0 && quantity <= product.availableStock
      ? [{ productId: product.productId, quantity }]
      : [];
  });
  const invalidQuantity = Object.entries(quantities).some(([id, quantity]) =>
    quantity !== "" && Number(quantity) !== 0 && !items.some(({ productId }) => productId === id));
  const locked = busy !== null || retry !== null;

  function clearReview() {
    setReview(null);
    setConfirmed(false);
    setMessage("");
    setMessageCode("");
  }

  async function authenticate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const email = fieldValue(data, "email");
    const password = String(data.get("password") ?? "");
    const fullName = fieldValue(data, "fullName");
    const phone = fieldValue(data, "phone");
    if (!email || password.length < 8 || password.length > 128 || (register && (fullName.length < 2 || phone.length < 8))) {
      setAuthMessage("Vui lòng kiểm tra email, mật khẩu (ít nhất 8 ký tự) và các thông tin tài khoản bắt buộc.");
      return;
    }
    inFlight.current = true;
    setBusy("auth");
    setAuthMessage("");
    try {
      const result = await publicApi.post<CustomerAuthResponse>(
        `${storefront}/auth/${register ? "register" : "login"}`,
        register ? { email, password, fullName, phone } : { email, password },
      );
      if (!result?.accessToken || !result.customer?.id) throw new Error("Invalid session response");
      setSession(result);
      if (retry && latestAttempt.current?.customerId !== result.customer.id) {
        setAuthMessage("Vui lòng đăng nhập đúng tài khoản đã bắt đầu đặt đơn này để thử lại.");
      }
    } catch (error) {
      const status = error instanceof ApiProblemError ? error.problem.status : undefined;
      setAuthMessage(status === 401 ? "Email hoặc mật khẩu chưa đúng." : status === 409 && register
        ? "Email này đã được đăng ký. Vui lòng đăng nhập."
        : "Chưa thể hoàn tất yêu cầu. Vui lòng kiểm tra thông tin tài khoản và thử lại.");
    } finally {
      const passwordInput = form.elements.namedItem("password");
      if (passwordInput instanceof HTMLInputElement) passwordInput.value = "";
      inFlight.current = false;
      setBusy(null);
    }
  }

  async function requestQuote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current || retry || !session || !branchId || !items.length || invalidQuantity) return;
    const address = readDeliveryAddress(event.currentTarget);
    if (!address) {
      setMessage("Vui lòng nhập người nhận, địa chỉ đầy đủ (số nhà, tên đường, quận/huyện, tỉnh/thành phố), cùng vĩ độ và kinh độ hợp lệ.");
      setMessageCode("");
      return;
    }
    inFlight.current = true;
    setBusy("quote");
    clearReview();
    const payload: OrderQuoteRequest = {
      browsingBranchId: branchId,
      fulfilmentType: "DELIVERY",
      deliveryLatitude: address.deliveryLatitude,
      deliveryLongitude: address.deliveryLongitude,
      items,
    };
    try {
      const api = createApiClient({ sameOriginOnly: true, getAccessToken: () => session.accessToken });
      const quote = await api.post<OrderQuoteResponse>(`${storefront}/orders/quote`, payload);
      if (!quote?.processingBranchId || !quote.processingBranchName || !isAmount(quote.totalAmount)
        || !isAmount(quote.itemsSubtotal) || !isAmount(quote.deliveryFee) || !quote.currencyCode || !Array.isArray(quote.lines)) {
        throw new Error("Invalid quote response");
      }
      setReview({ quote, address, items });
    } catch (error) {
      const problem = orderProblem(error);
      if (problem.action === "sign-in") setSession(null);
      setMessage(problem.action === "retry" ? "Chưa lấy được báo giá giao hàng. Vui lòng thử lại." : problem.message);
      setMessageCode(problemReference(error));
    } finally {
      inFlight.current = false;
      setBusy(null);
    }
  }

  async function placeOrder() {
    if (inFlight.current || !session || !review || !confirmed || retry === "blocked") return;
    const body: PlaceOrderRequest = {
      fulfilmentType: "DELIVERY", paymentMethod: "COD",
      ...review.address,
      confirmedProcessingBranchId: review.quote.processingBranchId,
      confirmedTotalAmount: review.quote.totalAmount,
      items: review.items,
    };
    const previous = latestAttempt.current;
    if (retry && previous?.customerId !== session.customer.id) return;
    inFlight.current = true;
    setBusy("order");
    setMessage("");
    setMessageCode("");
    try {
      const sameAttempt = previous?.customerId === session.customer.id && JSON.stringify(previous.body) === JSON.stringify(body);
      // Never persist the address, token or key. Freeze uncertain attempts until safely replayed.
      const attempt = sameAttempt ? previous : { body, customerId: session.customer.id, key: crypto.randomUUID() };
      latestAttempt.current = attempt;
      const api = createApiClient({ sameOriginOnly: true, getAccessToken: () => session.accessToken });
      const order = await api.post<OrderDetailResponse>(`${storefront}/orders/cod`, attempt.body, attempt.key);
      if (!order?.id || !order.orderNumber || order.customerId !== session.customer.id || order.fulfilmentType !== "DELIVERY"
        || (order.paymentMethod != null && order.paymentMethod !== "COD") || !order.processingBranchId || !order.status
        || !order.currencyCode || !isAmount(order.totalAmount) || !Array.isArray(order.lines)) throw new Error("Invalid order response");
      setReceipt(order);
      setRetry(null);
      setQuantities({});
      latestAttempt.current = null;
      onOrderPlaced?.();
    } catch (error) {
      if (!latestAttempt.current) {
        setMessage("Trình duyệt chưa thể chuẩn bị đơn hàng an toàn. Chưa có đơn nào được gửi.");
        return;
      }
      const problem = orderProblem(error);
      setMessage(problem.message);
      setMessageCode(problemReference(error));
      if (problem.action === "sign-in") {
        setSession(null);
        setRetry("available");
      } else if (problem.action === "retry" || problem.action === "blocked") {
        setRetry(problem.action === "blocked" ? "blocked" : "available");
      } else {
        setRetry(null);
        setReview(null);
        setConfirmed(false);
      }
    } finally {
      inFlight.current = false;
      setBusy(null);
    }
  }

  if (receipt) {
    const branch = shops?.data.find(({ id }) => id === receipt.processingBranchId)?.name
      ?? (review?.quote.processingBranchId === receipt.processingBranchId ? review.quote.processingBranchName : receipt.processingBranchId);
    return (
      <div className="live-delivery">
        <h1 tabIndex={-1} ref={receiptHeading}>Đã nhận đơn</h1>
        <section className="live-delivery-panel" aria-label="Biên nhận đơn hàng">
          <h2>Đơn hàng <span>{receipt.orderNumber}</span></h2>
          <p>Chi nhánh xử lý: {branch}</p>
          <p>Trạng thái đơn: {orderStatusLabel(receipt.status)}. Phương thức thanh toán: {paymentMethodLabel("COD")}.</p>
          <ul>{receipt.lines.map((line) => <li key={line.productId}>
            {line.quantity} × {line.productNameSnapshot}: {formatVnd(line.lineTotalSnapshot)}
          </li>)}</ul>
          <p>Tổng cộng: <strong>{formatVnd(receipt.totalAmount)}</strong></p>
        </section>
      </div>
    );
  }

  return (
    <div className="live-delivery">
      <header>
        <p className="shop-hero-location">Thanh toán khi nhận hàng</p>
        <h1>Đặt giao hoa tận nơi</h1>
        <p>Chọn hoa từ hàng hiện có của chi nhánh, rồi nhập vị trí giao hàng. Bạn trả tiền mặt khi nhận hoa.</p>
      </header>

      <section className="live-delivery-panel" aria-labelledby="live-catalog-title" aria-busy={!shops || (!!branchId && !products)}>
        <h2 id="live-catalog-title">Chọn hoa</h2>
        {!shops && <p role="status">Đang tải danh sách chi nhánh…</p>}
        {shops?.error && <StateFeedbackBlock state="error" title="Chưa tải được chi nhánh" message={shops.error}
          actionLabel="Tải lại chi nhánh" onAction={() => { setShops(null); setShopReload((value) => value + 1); }} />}
        {shops && !shops.error && !shops.data.length && <p>Hiện chưa có chi nhánh nào nhận đặt hàng.</p>}
        {shops && shops.data.length > 0 && <>
          <FormField id="live-browsing-shop" label="Chi nhánh đang xem">
            <select id="live-browsing-shop" className="fc-input" value={branchId} disabled={locked} onChange={(event) => {
              setBranchId(event.target.value);
              setProducts(null);
              setQuantities({});
              clearReview();
            }}>
              {shops.data.map((shop) => <option key={shop.id} value={shop.id}>{shop.name}</option>)}
            </select>
          </FormField>
          <p>Đổi chi nhánh sẽ xóa các mẫu hoa bạn đã chọn. Khi báo giá, đơn có thể do một chi nhánh khác xử lý.</p>
          {!products && <p role="status">Đang tải số hàng hiện có…</p>}
          {products?.error && <StateFeedbackBlock state="error" title="Chưa tải được danh sách hoa" message={products.error}
            actionLabel="Tải lại" onAction={() => { setProducts(null); setProductReload((value) => value + 1); }} />}
          {products && !products.error && !products.data.some(({ inStock }) => inStock) && <p>Chi nhánh này hiện không còn mẫu hoa nào.</p>}
          {products && products.data.length > 0 && <ul className="live-delivery-products">
            {products.data.map((product) => <li key={product.productId}>
              <div>
                <strong>{product.name}</strong>
                <p>{product.sku} · {formatVnd(product.unitPrice)}</p>
                <p>{product.inStock ? `Còn ${product.availableStock} tại chi nhánh này` : "Hết hàng tại chi nhánh này"}</p>
              </div>
              <FormField id={`live-qty-${product.productId}`} label={`Số lượng ${product.name}`}>
                <input id={`live-qty-${product.productId}`} className="fc-input" type="number" min="0" step="1" max={product.availableStock}
                  disabled={locked || !product.inStock} value={quantities[product.productId] ?? "0"}
                  onChange={(event) => { setQuantities({ ...quantities, [product.productId]: event.target.value }); clearReview(); }} />
              </FormField>
            </li>)}
          </ul>}
          {invalidQuantity && <p role="alert">Vui lòng nhập số lượng là số nguyên, không vượt quá số hàng còn của từng mẫu hoa.</p>}
          {!items.length && products?.data.some(({ inStock }) => inStock) && <p>Nhập số lượng lớn hơn 0 để thêm mẫu hoa vào đơn.</p>}
        </>}
      </section>

      <section className="live-delivery-panel" aria-labelledby="live-account-title">
        <h2 id="live-account-title">Tài khoản của bạn</h2>
        {authMessage && <p role="alert">{authMessage}</p>}
        {session ? <>
          <p>Đang đăng nhập: {session.customer.fullName}</p>
          <Button variant="secondary" disabled={busy !== null} onClick={() => {
            setSession(null);
            setRegister(false);
            setAuthMessage("");
            if (!retry) clearReview();
          }}>Đăng xuất</Button>
        </> : <form method="post" className="live-delivery-form" onSubmit={authenticate} aria-busy={busy === "auth"}>
          <FormField id="live-email" label="Email">
            <input id="live-email" className="fc-input" name="email" type="email" autoComplete="email" required />
          </FormField>
          <FormField id="live-password" label="Mật khẩu">
            <input id="live-password" className="fc-input" name="password" type="password" minLength={8} maxLength={128}
              autoComplete={register ? "new-password" : "current-password"} required />
          </FormField>
          {register && <>
            <FormField id="live-full-name" label="Họ và tên">
              <input id="live-full-name" className="fc-input" name="fullName" autoComplete="name" minLength={2} maxLength={150} required />
            </FormField>
            <FormField id="live-phone" label="Số điện thoại">
              <input id="live-phone" className="fc-input" name="phone" type="tel" autoComplete="tel" minLength={8} maxLength={32} required />
            </FormField>
          </>}
          <div className="live-delivery-actions">
            <Button type="submit" loading={busy === "auth"}>{register ? "Đăng ký" : "Đăng nhập"}</Button>
            <Button variant="secondary" disabled={busy !== null || retry !== null} onClick={() => {
              setAuthMessage("");
              setRegister((value) => !value);
            }}>{register ? "Tôi đã có tài khoản" : "Tạo tài khoản"}</Button>
          </div>
        </form>}
      </section>

      <section className="live-delivery-panel" aria-labelledby="live-address-title">
        <h2 id="live-address-title">Thông tin giao hàng</h2>
        {!session && <p>Vui lòng đăng nhập để kiểm tra khả năng giao hàng và lấy báo giá.</p>}
        <form method="post" onChange={clearReview} onSubmit={requestQuote} aria-busy={busy === "quote"}>
          <fieldset className="live-delivery-form" aria-label="Người nhận và địa chỉ" disabled={locked}>
            {deliveryFields.map(({ name, label, ...props }) => <FormField key={name} id={`live-${name}`} label={label}>
              <input id={`live-${name}`} className="fc-input" name={name} required {...props} />
            </FormField>)}
            <p id="live-coordinates-help" className="live-delivery-actions">
              Nhập tọa độ của địa chỉ này dưới dạng số thập phân, dùng dấu chấm (ví dụ vĩ độ 10.7769, kinh độ 106.7009),
              để chúng tôi kiểm tra chi nhánh nào giao được. Bạn có thể xem tọa độ khi nhấn giữ vào vị trí trên ứng dụng bản đồ.
            </p>
            <FormField id="live-latitude" label="Vĩ độ">
              <input id="live-latitude" className="fc-input" name="deliveryLatitude" type="number" inputMode="decimal"
                min={-90} max={90} step="any" aria-describedby="live-coordinates-help" required />
            </FormField>
            <FormField id="live-longitude" label="Kinh độ">
              <input id="live-longitude" className="fc-input" name="deliveryLongitude" type="number" inputMode="decimal"
                min={-180} max={180} step="any" aria-describedby="live-coordinates-help" required />
            </FormField>
            <div className="live-delivery-actions">
              <Button type="submit" disabled={!session || !items.length || invalidQuantity} loading={busy === "quote"}>Lấy báo giá giao hàng</Button>
            </div>
          </fieldset>
        </form>
        {message && <div className="live-delivery-error" role="alert">
          <p>{message}</p>
          {messageCode && <p className="live-delivery-error-code">{messageCode}</p>}
        </div>}
      </section>

      {review && <section className="live-delivery-panel" aria-labelledby="live-review-title" aria-busy={busy === "order"}>
        <h2 id="live-review-title" ref={reviewHeading} tabIndex={-1}>Kiểm tra báo giá</h2>
        <p>Chi nhánh xử lý: {review.quote.processingBranchName}</p>
        {review.quote.priceChangedFromBrowsingBranch && <p>Giá ở chi nhánh này khác với chi nhánh bạn đang xem. Vui lòng xem lại tổng tiền mới bên dưới.</p>}
        <ul>{review.quote.lines.map((line) => <li key={line.productId}>
          {line.quantity} × {line.productNameSnapshot}: {formatVnd(line.lineTotalSnapshot)}
        </li>)}</ul>
        <p>Tạm tính: {formatVnd(review.quote.itemsSubtotal)}. Phí giao hàng: {formatVnd(review.quote.deliveryFee)}.</p>
        <p>Tổng cộng, thanh toán khi nhận hàng: <strong>{formatVnd(review.quote.totalAmount)}</strong></p>
        <p>Giao tới: {review.address.deliveryStreetAddress}, {review.address.deliveryDistrict}, {review.address.deliveryCity}.</p>
        <label className="live-delivery-confirm">
          <input type="checkbox" disabled={locked} checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} />
          Tôi xác nhận tổng tiền và chi nhánh xử lý ở trên.
        </label>
        <Button loading={busy === "order"} disabled={!confirmed || !session || retry === "blocked"
          || (retry !== null && latestAttempt.current?.customerId !== session?.customer.id)} onClick={placeOrder}>
          {retry ? "Thử lại đúng đơn này" : "Đặt hàng, thanh toán khi nhận"}
        </Button>
      </section>}
    </div>
  );
}
