import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import {
  ApiProblemError, Button, createApiClient, formatVnd, FormField, isBotVerificationProblem, orderStatusLabel,
  paymentMethodLabel, paymentStatusLabel, problemText, StateFeedbackBlock, TurnstileWidget, useTurnstile,
  type CustomerAuthResponse, type OrderDetailResponse, type OrderItemInput,
  type OrderQuoteRequest, type OrderQuoteResponse, type PageResponse, type PaymentProviderId, type PlaceOrderRequest,
  type PublicBranchResponse, type StorefrontProductResponse,
} from "@flowerchain/shared";
import type { LiveCartController } from "./liveCartAndAuth";
import {
  checkoutProblem, openCheckoutSession, PaymentChoiceFieldset, useBackFromGateway, useOnlinePaymentProviders,
  type PaymentChoice,
} from "./livePayments";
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
// The path follows from body.paymentMethod (cod or online), so a retried identical body goes to the same endpoint.
type Attempt = { customerId: string; body: PlaceOrderRequest; path: string; key: string };
type Checkout = { provider: PaymentProviderId; state: "redirecting" | "failed"; message?: string; code?: string };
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

type OrderProblem = { message: string; action: "sign-in" | "requote" | "retry" | "edit" | "blocked" | "payment" };

// The messages are specific to this page, so they are written here rather than taken from problemText; the
// error code is shown beside them for support (problemReference).
function orderProblem(error: unknown): OrderProblem {
  if (error instanceof ApiProblemError) {
    const { errorCode, status } = error.problem;
    if (status === 401 || status === 403) return { message: "Vui lòng đăng nhập lại để tiếp tục đặt đơn này.", action: "sign-in" };
    if (errorCode === "ONLINE_PAYMENT_UNAVAILABLE") {
      return {
        message: "Thanh toán trực tuyến hiện tạm ngưng nên đơn chưa được tạo. Vui lòng xác nhận lại để đặt hàng và thanh toán khi nhận hàng (COD).",
        action: "payment",
      };
    }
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

/** Product photo beside a cart or "add" row. The name is printed next to it, so the image is decorative (alt=""). */
function Thumb({ src }: { src?: string | null }) {
  return src
    ? <img className="live-cart-thumb" src={src} alt="" loading="lazy" decoding="async" width={64} height={80} />
    : <span className="live-cart-thumb" aria-hidden="true" />;
}

/**
 * Live delivery checkout (TASK-034), laid out as an ordinary shop checkout rather than numbered stages: the cart,
 * the account and the delivery details on the left, and the order box on the right holding the totals, the quote
 * button and, once quoted, the confirmation and "place order" button. The cart is the storefront's shared bag
 * (useLiveCart), so the header count, the bag drawer and this page always show the same items. Prices and stock
 * shown are those of the shop being viewed; the quote then names the shop that will process the order.
 */
export function LiveDeliveryOrder({
  cart,
  sharedSession,
  onSessionChange,
  onOrderPlaced,
}: {
  cart: LiveCartController;
  sharedSession?: CustomerAuthResponse | null;
  onSessionChange?: (session: CustomerAuthResponse | null) => void;
  onOrderPlaced?: () => void;
}) {
  const [shops, setShops] = useState<Catalog<PublicBranchResponse[]>>(null);
  const [branchId, setBranchId] = useState("");
  const [products, setProducts] = useState<Catalog<StorefrontProductResponse[]>>(null);
  const [shopReload, setShopReload] = useState(0);
  const [productReload, setProductReload] = useState(0);
  // Quantity text typed but not yet settled (empty, 0 or too many), keyed by product. Valid numbers go to the cart at once.
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [moreOpen, setMoreOpen] = useState(() => cart.items.length === 0);
  const [internalSession, setInternalSession] = useState<CustomerAuthResponse | null>(null);
  const session = sharedSession !== undefined ? sharedSession : internalSession;
  const setSession = (next: CustomerAuthResponse | null) => {
    setInternalSession(next);
    onSessionChange?.(next);
  };
  const [register, setRegister] = useState(false);
  const [busy, setBusy] = useState<"auth" | "quote" | "order" | "payment" | null>(null);
  const turnstile = useTurnstile();
  // Online gateways the server offers (TASK-044). None (or ONLINE_PAYMENT_UNAVAILABLE) leaves cash on delivery only.
  const offeredProviders = useOnlinePaymentProviders();
  const [onlineRefused, setOnlineRefused] = useState(false);
  const onlineProviders = onlineRefused ? [] : offeredProviders;
  const [payment, setPayment] = useState<PaymentChoice>("COD");
  const chosenProvider = payment === "COD" ? undefined : onlineProviders.find(({ id }) => id === payment);
  const [checkout, setCheckout] = useState<Checkout | null>(null);
  // Back from the gateway without paying: offer "Thanh toán lại" instead of the "going to the gateway" note.
  useBackFromGateway(useCallback(() => {
    setCheckout((current) => (current?.state === "redirecting" ? null : current));
  }, []));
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

  const catalogReady = !!products && !products.error;
  const branchProducts = new Map((products?.data ?? []).map((product) => [product.productId, product]));
  const lines = cart.items.map((item) => {
    const product = branchProducts.get(item.productId);
    const text = drafts[item.productId] ?? String(item.quantity);
    const quantity = Number(text);
    let problem = "";
    if (catalogReady) {
      if (!product) problem = "Chi nhánh đang chọn không bán mẫu hoa này. Hãy đổi chi nhánh hoặc xóa khỏi giỏ.";
      else if (!product.inStock) problem = "Mẫu hoa này đã hết tại chi nhánh đang chọn.";
      else if (text.trim() === "" || !Number.isInteger(quantity) || quantity < 1) problem = "Nhập số lượng là số nguyên, từ 1 trở lên.";
      else if (quantity > product.availableStock) problem = `Chi nhánh này chỉ còn ${product.availableStock}.`;
    }
    return { item, product, text, quantity, problem };
  });
  const invalidQuantity = catalogReady && lines.some(({ problem }) => problem !== "");
  const items: OrderItemInput[] = catalogReady && !invalidQuantity
    ? lines.map(({ item, quantity }) => ({ productId: item.productId, quantity }))
    : [];
  // Shown only as an estimate from the viewed shop's prices; the amount to pay is the server's quote.
  const estimate = lines.reduce((sum, { product, quantity }) => sum + (product ? Number(product.unitPrice) * quantity : 0), 0);
  const addable = (products?.data ?? []).filter(({ productId }) => !cart.items.some((item) => item.productId === productId));
  const locked = busy !== null || retry !== null;

  function clearReview() {
    setReview(null);
    setConfirmed(false);
    setMessage("");
    setMessageCode("");
  }

  function forgetDraft(productId: string) {
    setDrafts((current) => {
      const next = { ...current };
      delete next[productId];
      return next;
    });
  }

  function typeQuantity(productId: string, text: string, stock: number | undefined) {
    setDrafts((current) => ({ ...current, [productId]: text }));
    const quantity = Number(text);
    if (text.trim() !== "" && Number.isInteger(quantity) && quantity > 0) cart.setQuantity(productId, quantity, stock);
    clearReview();
  }

  /** On leaving the field: a typed 0 removes the flower, anything else shows the quantity the bag kept. */
  function settleQuantity(productId: string) {
    const text = drafts[productId];
    if (text !== undefined && text.trim() !== "" && Number(text) === 0) cart.removeItem(productId);
    forgetDraft(productId);
  }

  function stepQuantity(productId: string, quantity: number, stock: number | undefined) {
    forgetDraft(productId);
    cart.setQuantity(productId, quantity, stock);
    clearReview();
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
    // Bot protection (TASK-044): when Turnstile is on, nothing is sent until the challenge is solved.
    const verification = await turnstile.prepare();
    if (!verification.ok) {
      inFlight.current = false;
      setAuthMessage(verification.message);
      return;
    }
    setBusy("auth");
    setAuthMessage("");
    try {
      const result = await publicApi.post<CustomerAuthResponse>(
        `${storefront}/auth/${register ? "register" : "login"}`,
        register ? { email, password, fullName, phone } : { email, password },
        undefined,
        verification.headers,
      );
      if (!result?.accessToken || !result.customer?.id) throw new Error("Invalid session response");
      setSession(result);
      if (retry && latestAttempt.current?.customerId !== result.customer.id) {
        setAuthMessage("Vui lòng đăng nhập đúng tài khoản đã bắt đầu đặt đơn này để thử lại.");
      }
    } catch (error) {
      const problem = error instanceof ApiProblemError ? error.problem : null;
      const status = problem?.status;
      setAuthMessage(isBotVerificationProblem(problem) && problem ? problemText(problem).message
        : status === 401 ? "Email hoặc mật khẩu chưa đúng." : status === 409 && register
          ? "Email này đã được đăng ký. Vui lòng đăng nhập."
          : "Chưa thể hoàn tất yêu cầu. Vui lòng kiểm tra thông tin tài khoản và thử lại.");
    } finally {
      const passwordInput = form.elements.namedItem("password");
      if (passwordInput instanceof HTMLInputElement) passwordInput.value = "";
      // A Turnstile token is single-use, so every attempt that was sent needs a new one.
      turnstile.reset();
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
    const provider = chosenProvider?.id;
    const body: PlaceOrderRequest = {
      fulfilmentType: "DELIVERY", paymentMethod: provider ? "ONLINE_GATEWAY" : "COD",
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
    let placed: OrderDetailResponse | null = null;
    try {
      const sameAttempt = previous?.customerId === session.customer.id && JSON.stringify(previous.body) === JSON.stringify(body);
      // Never persist the address, token or key. Freeze uncertain attempts until safely replayed.
      const attempt = sameAttempt ? previous : {
        body, customerId: session.customer.id, key: crypto.randomUUID(),
        path: `${storefront}/orders/${body.paymentMethod === "ONLINE_GATEWAY" ? "online" : "cod"}`,
      };
      latestAttempt.current = attempt;
      const api = createApiClient({ sameOriginOnly: true, getAccessToken: () => session.accessToken });
      const order = await api.post<OrderDetailResponse>(attempt.path, attempt.body, attempt.key);
      if (!order?.id || !order.orderNumber || order.customerId !== session.customer.id || order.fulfilmentType !== "DELIVERY"
        || (order.paymentMethod != null && order.paymentMethod !== attempt.body.paymentMethod) || !order.processingBranchId
        || !order.status || !order.currencyCode || !isAmount(order.totalAmount) || !Array.isArray(order.lines)) {
        throw new Error("Invalid order response");
      }
      placed = order;
      setReceipt(order);
      setRetry(null);
      setDrafts({});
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
      } else if (problem.action === "payment") {
        // No order was created. Offer cash on delivery only; the next attempt is a new order with a new key.
        setRetry(null);
        setOnlineRefused(true);
        setPayment("COD");
        setConfirmed(false);
      } else {
        setRetry(null);
        setReview(null);
        setConfirmed(false);
      }
    } finally {
      inFlight.current = false;
      setBusy(null);
    }
    // The order exists and waits for payment: go to the gateway at once (TASK-044).
    if (placed && provider && placed.paymentMethod !== "COD") await payOnline(placed, provider);
  }

  /** Opens a checkout session and leaves for the gateway. If that fails the order stays and can be paid again. */
  async function payOnline(order: OrderDetailResponse, provider: PaymentProviderId) {
    if (inFlight.current || !session) return;
    inFlight.current = true;
    setBusy("payment");
    setCheckout({ provider, state: "redirecting" });
    try {
      await openCheckoutSession(session.accessToken, order.id, provider);
    } catch (error) {
      setCheckout({ provider, state: "failed", ...checkoutProblem(error) });
    } finally {
      inFlight.current = false;
      setBusy(null);
    }
  }

  if (receipt) {
    const branch = shops?.data.find(({ id }) => id === receipt.processingBranchId)?.name
      ?? (review?.quote.processingBranchId === receipt.processingBranchId ? review.quote.processingBranchName : receipt.processingBranchId);
    const paidOnline = receipt.paymentMethod === "ONLINE_GATEWAY";
    const awaitingPayment = paidOnline && receipt.status === "PENDING_PAYMENT" && receipt.paymentStatus === "UNPAID";
    const retryProvider = chosenProvider?.id ?? checkout?.provider ?? onlineProviders[0]?.id;
    return (
      <div className="live-delivery">
        <h1 tabIndex={-1} ref={receiptHeading}>{awaitingPayment ? "Đơn hàng chờ thanh toán" : "Đã nhận đơn"}</h1>
        <section className="live-delivery-panel" aria-label="Biên nhận đơn hàng">
          <h2>Đơn hàng <span>{receipt.orderNumber}</span></h2>
          <p>Chi nhánh xử lý: {branch}</p>
          <p>Trạng thái đơn: {orderStatusLabel(receipt.status)}. Phương thức thanh toán: {paymentMethodLabel(paidOnline ? "ONLINE_GATEWAY" : "COD")}.</p>
          {paidOnline && <p>Trạng thái thanh toán: {paymentStatusLabel(receipt.paymentStatus)}.</p>}
          <ul>{receipt.lines.map((line) => <li key={line.productId}>
            {line.quantity} × {line.productNameSnapshot}: {formatVnd(line.lineTotalSnapshot)}
          </li>)}</ul>
          <p>Tổng cộng: <strong>{formatVnd(receipt.totalAmount)}</strong></p>
          {awaitingPayment && <div className="live-receipt-payment" aria-busy={busy === "payment"}>
            {checkout?.state === "redirecting" ? <p role="status">Đang chuyển tới cổng thanh toán…</p> : <>
              {checkout?.state === "failed" && <div className="live-delivery-error" role="alert">
                <p>{checkout.message}</p>
                {checkout.code && <p className="live-delivery-error-code">{checkout.code}</p>}
              </div>}
              <p className="live-delivery-note">
                Đơn chỉ được xác nhận khi máy chủ nhận được thông báo thanh toán từ cổng thanh toán. Bạn cũng có thể
                thanh toán sau ở trang Đơn hàng của tôi.
              </p>
              {onlineProviders.length > 1 && <PaymentChoiceFieldset providers={onlineProviders} value={retryProvider ?? "COD"}
                onChange={setPayment} legend="Cổng thanh toán" disabled={busy !== null} />}
              {retryProvider && <Button loading={busy === "payment"} onClick={() => void payOnline(receipt, retryProvider)}>
                Thanh toán lại
              </Button>}
            </>}
          </div>}
        </section>
      </div>
    );
  }

  const onlineOffered = onlineProviders.length > 0;

  return (
    <div className="live-delivery">
      <header className="live-delivery-head">
        <p className="shop-hero-location">{onlineOffered ? "Thanh toán khi nhận hàng hoặc trực tuyến" : "Thanh toán khi nhận hàng"}</p>
        <h1>Đặt giao hoa tận nơi</h1>
        <p>
          {onlineOffered
            ? "Bạn trả tiền mặt khi nhận hoa, hoặc thanh toán trực tuyến sau khi xác nhận báo giá."
            : "Bạn trả tiền mặt khi nhận hoa."} Phí giao hàng và cửa hàng giao hoa được báo trước khi bạn đặt.
        </p>
      </header>

      <div className="live-delivery-layout">
      <section className="live-delivery-panel live-delivery-cart" aria-labelledby="live-catalog-title"
        aria-busy={!shops || (!!branchId && !products)}>
        <div className="live-delivery-panel-head">
          <h2 id="live-catalog-title">Giỏ hàng của bạn</h2>
          {shops && shops.data.length > 0 && <div className="live-delivery-shop">
            <FormField id="live-browsing-shop" label="Giá theo chi nhánh">
              <select id="live-browsing-shop" className="fc-input" value={branchId} disabled={locked} onChange={(event) => {
                setBranchId(event.target.value);
                setProducts(null);
                setDrafts({});
                clearReview();
              }}>
                {shops.data.map((shop) => <option key={shop.id} value={shop.id}>{shop.name}</option>)}
              </select>
            </FormField>
          </div>}
        </div>
        {!shops && <p role="status">Đang tải danh sách chi nhánh…</p>}
        {shops?.error && <StateFeedbackBlock state="error" title="Chưa tải được chi nhánh" message={shops.error}
          actionLabel="Tải lại chi nhánh" onAction={() => { setShops(null); setShopReload((value) => value + 1); }} />}
        {shops && !shops.error && !shops.data.length && <p>Hiện chưa có chi nhánh nào nhận đặt hàng.</p>}
        {shops && shops.data.length > 0 && <>
          <p className="live-delivery-note">
            Giá và số hàng còn theo chi nhánh đang chọn. Khi báo giá, đơn có thể do một chi nhánh khác giao tới bạn.
          </p>
          {!products && <p role="status">Đang tải số hàng hiện có…</p>}
          {products?.error && <StateFeedbackBlock state="error" title="Chưa tải được danh sách hoa" message={products.error}
            actionLabel="Tải lại" onAction={() => { setProducts(null); setProductReload((value) => value + 1); }} />}

          {cart.items.length === 0
            ? <p className="live-cart-empty">Giỏ hàng đang trống. Chọn mẫu hoa ở danh sách bên dưới để thêm vào giỏ.</p>
            : <ul className="live-cart-lines">
              {lines.map(({ item, product, text, quantity, problem }) => {
                const inputId = `live-qty-${item.productId}`;
                const stock = product?.availableStock;
                return <li key={item.productId} className="live-cart-line" data-problem={problem ? "true" : undefined}>
                  <Thumb src={product?.imageUrl ?? item.imageUrl} />
                  <div className="live-cart-line-info">
                    <strong>{item.name}</strong>
                    <p>{item.sku} · {formatVnd(product?.unitPrice ?? item.unitPrice)}</p>
                    {product?.inStock && <p className="live-cart-line-stock">Còn {product.availableStock} tại chi nhánh này</p>}
                    {problem && <p className="live-cart-line-problem">{problem}</p>}
                  </div>
                  <div className="live-cart-line-qty">
                    <label htmlFor={inputId} className="shop-visually-hidden">Số lượng {item.name}</label>
                    <div className="live-qty-stepper live-qty-stepper--input">
                      <button type="button" aria-label={`Bớt một ${item.name}`} disabled={locked || item.quantity <= 1}
                        onClick={() => stepQuantity(item.productId, item.quantity - 1, stock)}>−</button>
                      <input id={inputId} type="number" inputMode="numeric" min={1} step={1} max={stock} value={text}
                        disabled={locked} onChange={(event) => typeQuantity(item.productId, event.target.value, stock)}
                        onBlur={() => settleQuantity(item.productId)} />
                      <button type="button" aria-label={`Thêm một ${item.name}`}
                        disabled={locked || !product?.inStock || item.quantity >= (stock ?? 0)}
                        onClick={() => stepQuantity(item.productId, item.quantity + 1, stock)}>+</button>
                    </div>
                    <button type="button" className="live-cart-remove" disabled={locked} aria-label={`Xóa ${item.name} khỏi giỏ`}
                      onClick={() => { forgetDraft(item.productId); cart.removeItem(item.productId); clearReview(); }}>Xóa</button>
                  </div>
                  <p className="live-cart-line-total">{product && !problem ? formatVnd(Number(product.unitPrice) * quantity) : ""}</p>
                </li>;
              })}
            </ul>}
          {invalidQuantity && <p role="alert" className="live-cart-alert">
            Vui lòng sửa các dòng được đánh dấu trong giỏ hàng trước khi lấy báo giá.
          </p>}

          {products && !products.error && !products.data.some(({ inStock }) => inStock) && <p>Chi nhánh này hiện không còn mẫu hoa nào.</p>}
          {addable.length > 0 && <details className="live-delivery-more" open={moreOpen}
            onToggle={(event) => setMoreOpen(event.currentTarget.open)}>
            <summary>{cart.items.length ? "Thêm mẫu hoa khác" : "Chọn mẫu hoa"} ({addable.length})</summary>
            <ul className="live-add-list">
              {addable.map((product) => <li key={product.productId} className="live-add-item">
                <Thumb src={product.imageUrl} />
                <div className="live-cart-line-info">
                  <strong>{product.name}</strong>
                  <p>{product.sku} · {formatVnd(product.unitPrice)}</p>
                  <p className="live-cart-line-stock">
                    {product.inStock ? `Còn ${product.availableStock} tại chi nhánh này` : "Hết hàng tại chi nhánh này"}
                  </p>
                </div>
                <Button variant="secondary" disabled={locked || !product.inStock} aria-label={`Thêm ${product.name} vào giỏ`}
                  onClick={() => { cart.addItem(product, 1); clearReview(); }}>
                  {product.inStock ? "Thêm" : "Hết hàng"}
                </Button>
              </li>)}
            </ul>
          </details>}
        </>}
      </section>

      <section className="live-delivery-panel live-delivery-account" aria-labelledby="live-account-title">
        <h2 id="live-account-title">Tài khoản</h2>
        {authMessage && <p role="alert">{authMessage}</p>}
        {session ? <div className="live-delivery-signed-in">
          <p>Đang đăng nhập: {session.customer.fullName}</p>
          <Button variant="secondary" disabled={busy !== null} onClick={() => {
            setSession(null);
            setRegister(false);
            setAuthMessage("");
            if (!retry) clearReview();
          }}>Đăng xuất</Button>
        </div> : <form method="post" className="live-delivery-form" onSubmit={authenticate} aria-busy={busy === "auth"}>
          <p className="live-delivery-note live-delivery-actions">Đăng nhập hoặc tạo tài khoản để đặt hàng và theo dõi đơn.</p>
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
          <TurnstileWidget turnstile={turnstile} />
          <div className="live-delivery-actions">
            <Button type="submit" loading={busy === "auth"}>{register ? "Đăng ký" : "Đăng nhập"}</Button>
            <Button variant="secondary" disabled={busy !== null || retry !== null} onClick={() => {
              setAuthMessage("");
              setRegister((value) => !value);
            }}>{register ? "Tôi đã có tài khoản" : "Tạo tài khoản"}</Button>
          </div>
        </form>}
      </section>

      <section className="live-delivery-panel live-delivery-address" aria-labelledby="live-address-title">
        <h2 id="live-address-title">Thông tin giao hàng</h2>
        <div className="atelier-occasion-pills" role="group" aria-label="Điền nhanh khu vực giao hàng" style={{ marginBottom: "0.9rem" }}>
          {[
            { label: "Quận 1, TP.HCM", district: "Quận 1", city: "TP. Hồ Chí Minh", lat: "10.7730", lng: "106.7005" },
            { label: "Quận 3, TP.HCM", district: "Quận 3", city: "TP. Hồ Chí Minh", lat: "10.7769", lng: "106.6900" },
            { label: "TP. Thủ Đức", district: "TP. Thủ Đức", city: "TP. Hồ Chí Minh", lat: "10.8505", lng: "106.7719" },
            { label: "Hoàn Kiếm, Hà Nội", district: "Hoàn Kiếm", city: "Hà Nội", lat: "21.0245", lng: "105.8561" },
          ].map((preset) => (
            <button
              key={preset.label}
              type="button"
              className="atelier-occasion-pill"
              disabled={locked}
              onClick={() => {
                const form = document.getElementById("live-address-form") as HTMLFormElement | null;
                if (!form) return;
                const setVal = (name: string, val: string) => {
                  const el = form.elements.namedItem(name);
                  if (el instanceof HTMLInputElement) el.value = val;
                };
                setVal("deliveryDistrict", preset.district);
                setVal("deliveryCity", preset.city);
                setVal("deliveryLatitude", preset.lat);
                setVal("deliveryLongitude", preset.lng);
                clearReview();
              }}
            >
              {preset.label}
            </button>
          ))}
          <button
            type="button"
            className="atelier-occasion-pill"
            disabled={locked}
            onClick={async () => {
              const form = document.getElementById("live-address-form") as HTMLFormElement | null;
              if (!form) return;
              const data = new FormData(form);
              const q = [
                fieldValue(data, "deliveryStreetAddress"),
                fieldValue(data, "deliveryDistrict"),
                fieldValue(data, "deliveryCity"),
              ].filter(Boolean).join(", ");
              if (q.length < 3) {
                setMessage("Hãy nhập địa chỉ, quận hoặc thành phố trước khi tìm tọa độ tự động.");
                return;
              }
              try {
                const res = await publicApi.get<{ latitude: number; longitude: number; district?: string; city?: string }>(
                  `${storefront}/geocode?q=${encodeURIComponent(q)}`,
                );
                const setVal = (name: string, val: string) => {
                  const el = form.elements.namedItem(name);
                  if (el instanceof HTMLInputElement && val) el.value = val;
                };
                setVal("deliveryLatitude", String(res.latitude));
                setVal("deliveryLongitude", String(res.longitude));
                if (res.district && !fieldValue(data, "deliveryDistrict")) setVal("deliveryDistrict", res.district);
                if (res.city && !fieldValue(data, "deliveryCity")) setVal("deliveryCity", res.city);
                clearReview();
              } catch {
                setMessage("Chưa tìm được tọa độ cho địa chỉ này. Bạn hãy chọn nhanh khu vực hoặc nhập tọa độ thủ công.");
              }
            }}
          >
            Tìm tọa độ từ địa chỉ
          </button>
        </div>
        {/* Submitted by the "Lấy báo giá giao hàng" button in the order box (form="live-address-form"). */}
        <form id="live-address-form" method="post" onChange={clearReview} onSubmit={requestQuote} aria-busy={busy === "quote"}>
          <fieldset className="live-delivery-form" aria-label="Người nhận và địa chỉ" disabled={locked}>
            {deliveryFields.map(({ name, label, ...props }) => <FormField key={name} id={`live-${name}`} label={label}>
              <input id={`live-${name}`} className="fc-input" name={name} required {...props} />
            </FormField>)}
            <p id="live-coordinates-help" className="live-delivery-note live-delivery-actions">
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
          </fieldset>
        </form>
      </section>

      <aside className="live-delivery-panel live-delivery-summary" aria-labelledby="live-summary-title"
        aria-busy={busy === "quote" || busy === "order"}>
        <h2 id="live-summary-title">Đơn hàng</h2>
        {cart.items.length === 0
          ? <p className="live-delivery-note">Chưa có mẫu hoa nào trong giỏ.</p>
          : <ul className="live-summary-lines">
            {lines.map(({ item, product, quantity, problem }) => {
              const quoted = review?.quote.lines.find(({ productId }) => productId === item.productId);
              const amount = quoted ? formatVnd(quoted.lineTotalSnapshot)
                : product && !problem ? formatVnd(Number(product.unitPrice) * quantity) : "";
              return <li key={item.productId}>
                <Thumb src={product?.imageUrl ?? item.imageUrl} />
                <span className="live-summary-name">
                  {item.name}
                  <span className="live-summary-qty">Số lượng: {quoted?.quantity ?? (Number.isInteger(quantity) && quantity > 0 ? quantity : item.quantity)}</span>
                </span>
                <span className="live-summary-amount">{amount}</span>
              </li>;
            })}
          </ul>}
        <dl className="live-summary-totals">
          <div>
            <dt>Tạm tính</dt>
            <dd>{review ? formatVnd(review.quote.itemsSubtotal) : items.length ? formatVnd(estimate) : "Chưa có"}</dd>
          </div>
          <div>
            <dt>Phí giao hàng</dt>
            <dd>{review ? formatVnd(review.quote.deliveryFee) : "Tính khi báo giá"}</dd>
          </div>
          <div className="live-summary-total">
            <dt>Tổng cộng</dt>
            <dd>{review ? formatVnd(review.quote.totalAmount) : "Tính khi báo giá"}</dd>
          </div>
        </dl>

        {review ? <section className="live-summary-review" aria-labelledby="live-review-title">
          <h3 id="live-review-title" ref={reviewHeading} tabIndex={-1}>Kiểm tra báo giá</h3>
          <p>Chi nhánh xử lý: {review.quote.processingBranchName}</p>
          {review.quote.priceChangedFromBrowsingBranch && <p>Giá ở chi nhánh này khác với chi nhánh bạn đang xem. Vui lòng xem lại tổng tiền mới ở trên.</p>}
          <p>Giao tới: {review.address.deliveryStreetAddress}, {review.address.deliveryDistrict}, {review.address.deliveryCity}.</p>
          {/* A retry keeps the payment choice of the attempt it repeats, so the radios lock with the rest. */}
          {onlineOffered && <PaymentChoiceFieldset providers={onlineProviders} includeCod
            value={chosenProvider?.id ?? "COD"} onChange={setPayment} disabled={locked} />}
          <label className="live-delivery-confirm">
            <input type="checkbox" disabled={locked} checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} />
            Tôi xác nhận tổng tiền và chi nhánh xử lý ở trên.
          </label>
          <Button className="live-summary-action" loading={busy === "order"} disabled={!confirmed || !session || retry === "blocked"
            || (retry !== null && latestAttempt.current?.customerId !== session?.customer.id)} onClick={placeOrder}>
            {retry ? "Thử lại đúng đơn này" : chosenProvider ? "Đặt hàng và thanh toán trực tuyến" : "Đặt hàng, thanh toán khi nhận"}
          </Button>
          {chosenProvider && !retry && <p className="live-delivery-note">
            Sau khi đặt hàng, bạn được chuyển tới trang {chosenProvider.displayName} để thanh toán.
          </p>}
        </section> : <>
          <Button type="submit" form="live-address-form" className="live-summary-action"
            disabled={locked || !session || !items.length || invalidQuantity} loading={busy === "quote"}>
            Lấy báo giá giao hàng
          </Button>
          {!session && <p className="live-delivery-note">Đăng nhập và nhập thông tin giao hàng để lấy báo giá.</p>}
        </>}

        {message && <div className="live-delivery-error" role="alert">
          <p>{message}</p>
          {messageCode && <p className="live-delivery-error-code">{messageCode}</p>}
        </div>}
        <p className="live-delivery-note">
          {onlineOffered
            ? "Thanh toán bằng tiền mặt khi nhận hoa, hoặc trực tuyến qua cổng thanh toán. Đơn thanh toán trực tuyến chỉ được xác nhận khi máy chủ nhận được thông báo thanh toán từ cổng."
            : "Thanh toán bằng tiền mặt khi nhận hoa."}
        </p>
      </aside>
      </div>
    </div>
  );
}
