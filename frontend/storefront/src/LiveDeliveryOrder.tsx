import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  ApiProblemError, Button, createApiClient, FormField, StateFeedbackBlock,
  type CustomerAuthResponse, type OrderDetailResponse, type OrderItemInput,
  type OrderQuoteRequest, type OrderQuoteResponse, type PageResponse, type PlaceOrderRequest,
  type PublicBranchResponse, type StorefrontProductResponse,
} from "@flowerchain/shared";
import "./live-delivery-order.css";

const storefront = "/storefront";
const publicApi = createApiClient({ sameOriginOnly: true });
const amountFormatter = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });
const money = (amount: string, currency: string) => `${amountFormatter.format(Number(amount))} ${currency}`;
const isAmount = (amount: string) => typeof amount === "string" && /^\d+(\.\d{1,2})?$/.test(amount) && Number.isFinite(Number(amount));
const fieldValue = (data: FormData, name: string) => String(data.get(name) ?? "").trim();

const deliveryFields = [
  { name: "recipientName", label: "Recipient name", type: "text", autoComplete: "section-delivery shipping name", minLength: 2, maxLength: 150 },
  { name: "recipientPhone", label: "Recipient phone", type: "tel", autoComplete: "section-delivery shipping tel", minLength: 8, maxLength: 32 },
  { name: "deliveryStreetAddress", label: "Street address", type: "text", autoComplete: "section-delivery shipping street-address", minLength: 1, maxLength: 255 },
  { name: "deliveryDistrict", label: "District", type: "text", autoComplete: "section-delivery shipping address-level3", minLength: 1, maxLength: 100 },
  { name: "deliveryCity", label: "City", type: "text", autoComplete: "section-delivery shipping address-level2", minLength: 1, maxLength: 100 },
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

function orderProblem(error: unknown): { message: string; action: "sign-in" | "requote" | "retry" | "edit" | "blocked" } {
  if (error instanceof ApiProblemError) {
    const { errorCode, status } = error.problem;
    if (status === 401 || status === 403) return { message: "Sign in again to continue with this order.", action: "sign-in" };
    if (errorCode === "ORDER_PRICE_MISMATCH" || errorCode === "ORDER_BRANCH_MISMATCH") {
      return { message: "The price or allocated shop changed. Please get a new quote and confirm it before ordering.", action: "requote" };
    }
    if (errorCode === "INVENTORY_INSUFFICIENT_STOCK" || status === 404) {
      return { message: "The quoted items may no longer be available. Adjust your selection if needed, then get a new quote.", action: "requote" };
    }
    if (errorCode === "DELIVERY_OUT_OF_COVERAGE") {
      return { message: "No shop can deliver to those coordinates. Check the delivery location and get a new quote.", action: "edit" };
    }
    if (errorCode === "IDEMPOTENCY_KEY_PAYLOAD_MISMATCH") {
      return { message: "The shop could not verify this order attempt. Do not submit a new order until you have checked whether it was received.", action: "blocked" };
    }
    if (status === 400 || status === 422) {
      return { message: "The shop could not accept these details. Check the delivery address and item quantities and try again.", action: "edit" };
    }
  }
  return { message: "We could not verify whether the shop received your order. Retry the same order without changing its details.", action: "retry" };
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
      if (active) setShops({ data: [], error: "We could not load shops. Please try again." });
    });
    return () => { active = false; };
  }, [shopReload]);

  useEffect(() => {
    if (!branchId) return;
    let active = true;
    getBranchProducts(branchId).then((rows) => {
      if (active) setProducts({ data: rows });
    }).catch(() => {
      if (active) setProducts({ data: [], error: "We could not load live availability. Please try again." });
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
      setAuthMessage("Check your email, password and any required account details.");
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
        setAuthMessage("Sign in with the same account that started the order to retry it.");
      }
    } catch (error) {
      const status = error instanceof ApiProblemError ? error.problem.status : undefined;
      setAuthMessage(status === 401 ? "Incorrect email or password." : status === 409 && register
        ? "This email is already registered. Sign in instead."
        : "We could not complete your request. Check the account details and try again.");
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
      setMessage("Enter the recipient, complete street address, district, city and valid latitude and longitude.");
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
      setMessage(problem.action === "retry" ? "We could not get a delivery quote. Please try again." : problem.message);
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
        setMessage("Your browser could not prepare the order securely. No order was sent.");
        return;
      }
      const problem = orderProblem(error);
      setMessage(problem.message);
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
        <h1 tabIndex={-1} ref={receiptHeading}>Order received</h1>
        <section className="live-delivery-panel" aria-label="Order receipt">
          <h2>Order <span>{receipt.orderNumber}</span></h2>
          <p>Preparing shop: {branch}</p>
          <p>Order status: {receipt.status.toLowerCase().replaceAll("_", " ")}. Payment: cash on delivery.</p>
          <ul>{receipt.lines.map((line) => <li key={line.productId}>
            {line.quantity} × {line.productNameSnapshot} — {money(line.lineTotalSnapshot, receipt.currencyCode)}
          </li>)}</ul>
          <p>Total to pay: <strong>{money(receipt.totalAmount, receipt.currencyCode)}</strong></p>
        </section>
      </div>
    );
  }

  return (
    <div className="live-delivery">
      <header>
        <p className="shop-hero-location">Cash on delivery</p>
        <h1>Order flowers for delivery</h1>
        <p>Choose from live shop stock, then enter your delivery location. Pay in cash when your flowers arrive.</p>
      </header>

      <section className="live-delivery-panel" aria-labelledby="live-catalog-title" aria-busy={!shops || (!!branchId && !products)}>
        <h2 id="live-catalog-title">Browse live bouquets</h2>
        {!shops && <p role="status">Loading shops…</p>}
        {shops?.error && <StateFeedbackBlock state="error" title="Shops unavailable" message={shops.error}
          actionLabel="Retry shops" onAction={() => { setShops(null); setShopReload((value) => value + 1); }} />}
        {shops && !shops.error && !shops.data.length && <p>No shops are available for ordering right now.</p>}
        {shops && shops.data.length > 0 && <>
          <FormField id="live-browsing-shop" label="Browsing shop">
            <select id="live-browsing-shop" className="fc-input" value={branchId} disabled={locked} onChange={(event) => {
              setBranchId(event.target.value);
              setProducts(null);
              setQuantities({});
              clearReview();
            }}>
              {shops.data.map((shop) => <option key={shop.id} value={shop.id}>{shop.name}</option>)}
            </select>
          </FormField>
          <p>Changing shops clears your selection. Your delivery quote may assign a different shop.</p>
          {!products && <p role="status">Loading live availability…</p>}
          {products?.error && <StateFeedbackBlock state="error" title="Bouquets unavailable" message={products.error}
            actionLabel="Retry availability" onAction={() => { setProducts(null); setProductReload((value) => value + 1); }} />}
          {products && !products.error && !products.data.some(({ inStock }) => inStock) && <p>No bouquets are in stock at this shop.</p>}
          {products && products.data.length > 0 && <ul className="live-delivery-products">
            {products.data.map((product) => <li key={product.productId}>
              <div>
                <strong>{product.name}</strong>
                <p>{product.sku} · {money(product.unitPrice, product.currencyCode)}</p>
                <p>{product.inStock ? `${product.availableStock} available at this shop` : "Out of stock at this shop"}</p>
              </div>
              <FormField id={`live-qty-${product.productId}`} label={`Quantity for ${product.name}`}>
                <input id={`live-qty-${product.productId}`} className="fc-input" type="number" min="0" step="1" max={product.availableStock}
                  disabled={locked || !product.inStock} value={quantities[product.productId] ?? "0"}
                  onChange={(event) => { setQuantities({ ...quantities, [product.productId]: event.target.value }); clearReview(); }} />
              </FormField>
            </li>)}
          </ul>}
          {invalidQuantity && <p role="alert">Enter a whole quantity within the stock shown for each bouquet.</p>}
          {!items.length && products?.data.some(({ inStock }) => inStock) && <p>Choose a quantity above zero to add a bouquet to this order.</p>}
        </>}
      </section>

      <section className="live-delivery-panel" aria-labelledby="live-account-title">
        <h2 id="live-account-title">Customer account</h2>
        {authMessage && <p role="alert">{authMessage}</p>}
        {session ? <>
          <p>Signed in as {session.customer.fullName}</p>
          <Button variant="secondary" disabled={busy !== null} onClick={() => {
            setSession(null);
            setRegister(false);
            setAuthMessage("");
            if (!retry) clearReview();
          }}>Sign out</Button>
        </> : <form method="post" className="live-delivery-form" onSubmit={authenticate} aria-busy={busy === "auth"}>
          <FormField id="live-email" label="Email">
            <input id="live-email" className="fc-input" name="email" type="email" autoComplete="email" required />
          </FormField>
          <FormField id="live-password" label="Password">
            <input id="live-password" className="fc-input" name="password" type="password" minLength={8} maxLength={128}
              autoComplete={register ? "new-password" : "current-password"} required />
          </FormField>
          {register && <>
            <FormField id="live-full-name" label="Full name">
              <input id="live-full-name" className="fc-input" name="fullName" autoComplete="name" minLength={2} maxLength={150} required />
            </FormField>
            <FormField id="live-phone" label="Phone">
              <input id="live-phone" className="fc-input" name="phone" type="tel" autoComplete="tel" minLength={8} maxLength={32} required />
            </FormField>
          </>}
          <div className="live-delivery-actions">
            <Button type="submit" loading={busy === "auth"}>{register ? "Register" : "Sign in"}</Button>
            <Button variant="secondary" disabled={busy !== null || retry !== null} onClick={() => {
              setAuthMessage("");
              setRegister((value) => !value);
            }}>{register ? "Use an existing account" : "Create an account"}</Button>
          </div>
        </form>}
      </section>

      <section className="live-delivery-panel" aria-labelledby="live-address-title">
        <h2 id="live-address-title">Delivery details</h2>
        {!session && <p>Sign in to check delivery availability and get a quote.</p>}
        <form method="post" onChange={clearReview} onSubmit={requestQuote} aria-busy={busy === "quote"}>
          <fieldset className="live-delivery-form" aria-label="Recipient and address" disabled={locked}>
            {deliveryFields.map(({ name, label, ...props }) => <FormField key={name} id={`live-${name}`} label={label}>
              <input id={`live-${name}`} className="fc-input" name={name} required {...props} />
            </FormField>)}
            <p id="live-coordinates-help" className="live-delivery-actions">Enter the decimal coordinates for this address so we can check which shop can deliver.</p>
            <FormField id="live-latitude" label="Latitude">
              <input id="live-latitude" className="fc-input" name="deliveryLatitude" type="number" inputMode="decimal"
                min={-90} max={90} step="any" aria-describedby="live-coordinates-help" required />
            </FormField>
            <FormField id="live-longitude" label="Longitude">
              <input id="live-longitude" className="fc-input" name="deliveryLongitude" type="number" inputMode="decimal"
                min={-180} max={180} step="any" aria-describedby="live-coordinates-help" required />
            </FormField>
            <div className="live-delivery-actions">
              <Button type="submit" disabled={!session || !items.length || invalidQuantity} loading={busy === "quote"}>Get delivery quote</Button>
            </div>
          </fieldset>
        </form>
        {message && <p className="live-delivery-error" role="alert">{message}</p>}
      </section>

      {review && <section className="live-delivery-panel" aria-labelledby="live-review-title" aria-busy={busy === "order"}>
        <h2 id="live-review-title" ref={reviewHeading} tabIndex={-1}>Review your quote</h2>
        <p>Allocated shop: {review.quote.processingBranchName}</p>
        {review.quote.priceChangedFromBrowsingBranch && <p>Prices differ from your browsing shop. Review the updated total below.</p>}
        <ul>{review.quote.lines.map((line) => <li key={line.productId}>
          {line.quantity} × {line.productNameSnapshot} — {money(line.lineTotalSnapshot, review.quote.currencyCode)}
        </li>)}</ul>
        <p>Items: {money(review.quote.itemsSubtotal, review.quote.currencyCode)} · Delivery: {money(review.quote.deliveryFee, review.quote.currencyCode)}</p>
        <p>Cash on delivery total: <strong>{money(review.quote.totalAmount, review.quote.currencyCode)}</strong></p>
        <p>Deliver to {review.address.deliveryStreetAddress}, {review.address.deliveryDistrict}, {review.address.deliveryCity}.</p>
        <label className="live-delivery-confirm">
          <input type="checkbox" disabled={locked} checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} />
          I confirm the total and allocated shop shown above.
        </label>
        <Button loading={busy === "order"} disabled={!confirmed || !session || retry === "blocked"
          || (retry !== null && latestAttempt.current?.customerId !== session?.customer.id)} onClick={placeOrder}>
          {retry ? "Retry same order" : "Place cash-on-delivery order"}
        </Button>
      </section>}
    </div>
  );
}
