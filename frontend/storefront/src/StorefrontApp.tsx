import { useEffect, useMemo, useState, type AnchorHTMLAttributes, type ReactNode } from "react";
import {
  Button,
  calculateDemoOrderQuote,
  DEMO_BRANCHES,
  DEMO_CATEGORIES,
  DEMO_ORDERS,
  DEMO_PRODUCT_SEEDS,
  formatVnd,
  FormField,
  fulfilmentLabel,
  getStorefrontProductsForBranch,
  OrderDetailResponse,
  OrderQuoteResponse,
  OrderSnapshotReceiptTable,
  orderStatusLabel,
  OrderStatusTimeline,
  paymentMethodLabel,
  paymentStatusLabel,
  ProblemAlertBanner,
  ProblemDetail,
  PublicBranchResponse,
  StateFeedbackBlock,
  StorefrontProductResponse,
} from "@flowerchain/shared";
import { FloralHeroArtwork } from "./FloralHeroArtwork";
import { BouquetTeardown3D } from "./teardown/BouquetTeardown3D";
import { AtelierTechHub } from "./tech/AtelierTechHub";
import { SpotlightPalette } from "./SpotlightPalette";
import { LiveCollectionSection, type OrderLinkRenderer } from "./HomeCollection";
import { ClosingSection, DeliveryStepsSection, FlowerShopsSection, OrderQuestionsSection } from "./HomeLandingSections";
import { useLiveBranches } from "./liveStorefront";
import { useCustomerSession, useLiveCart } from "./liveCartAndAuth";
import { LiveDeliveryOrder } from "./LiveDeliveryOrder";
import { LivePaymentStatus } from "./LivePaymentStatus";
import {
  LiveAccountPage,
  LiveCartDrawer,
  LiveCatalogPage,
  LiveOrdersPage,
  LiveProductDetailPage,
  LiveWishlistPage,
  unitLabelText,
} from "./LiveStorefrontPages";
import { StorefrontAdsPreferences } from "./StorefrontAdsPreferences";
import { copyGoogleAdsClickIds, isGoogleAdsConfigured, trackGoogleAdsCallClick } from "./googleAds";
import { updateStorefrontDocument } from "./storefrontDocument";
import {
  getStorefrontLocation,
  getStorefrontSeo,
  pathForStorefrontRoute,
  productPath,
  readStorefrontPath,
  storefrontContactPhone,
  storefrontHref,
  type StorefrontRoute,
} from "./storefrontSeo";
import "./storefront.css";
import "./storefront-collection.css";
import "./storefront-footer.css";
import "./storefront-motion-3d.css";
import "./storefront-luxury.css";

interface CartLine {
  productId: string;
  sku: string;
  name: string;
  quantity: number;
}

const storefrontLinks = [
  ["catalog", "Danh mục hoa"],
  ["branches", "Chi nhánh"],
  ["order-delivery", "Đặt giao hoa"],
  ["orders", "Đơn hàng"],
  ["account", "Tài khoản"],
  ["promotions", "Mùa hoa"],
  ["support", "Chăm sóc hoa"],
] as const satisfies readonly (readonly [StorefrontRoute, string])[];

const demoStorefrontLinks = [
  ["catalog", "Danh mục hoa"],
  ["branches", "Chi nhánh"],
  ["promotions", "Mùa hoa"],
  ["support", "Chăm sóc hoa"],
  ["order-delivery", "Đặt giao hoa"],
  ["orders", "Đơn hàng"],
  ["account", "Tài khoản"],
] as const satisfies readonly (readonly [StorefrontRoute, string])[];

// The payment status page has a live version (TASK-044); the demo order detail does not, so live visitors go to order-delivery.
const demoOnlyRoutes: ReadonlySet<StorefrontRoute> = new Set(["order-detail"]);

// Order of pages along a visit, used only to choose the direction of the 3D page transition (TASK-030):
// moving to a later page swings in from the right, an earlier one from the left.
const pageOrder: readonly StorefrontRoute[] = [
  "home", "catalog", "product-detail", "branches", "promotions", "support", "wishlist",
  "cart", "checkout", "order-delivery", "payment-status", "order-detail", "orders", "account", "not-found",
];

function pageDepth(route: StorefrontRoute) {
  return pageOrder.indexOf(route);
}

function FlowerMark() {
  return (
    <span className="flower-mark" aria-hidden="true">
      <i /><i /><i /><i />
    </span>
  );
}

function ShopLink({ path, onFollow, ...attributes }: Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href" | "onClick"> & {
  path: string;
  onFollow: (link: HTMLAnchorElement) => void;
}) {
  return (
    <a
      {...attributes}
      href={storefrontHref(path)}
      onClick={(event) => {
        if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        onFollow(event.currentTarget);
      }}
    />
  );
}

let heroHasEntered = false;

/** The hero enters once a visit: on its first render, not again when the visitor comes back to the homepage. */
function HomeHero({ children }: { children: ReactNode }) {
  const [enter] = useState(() => !heroHasEntered);
  useEffect(() => {
    heroHasEntered = true;
  }, []);
  return (
    <section className="shop-hero" aria-labelledby="shop-hero-title" data-enter={enter ? "" : undefined}>
      {children}
    </section>
  );
}

function StorefrontWordmark({ onClick }: { onClick: () => void }) {
  return (
    <ShopLink path="/" className="shop-wordmark" onFollow={onClick} aria-label="Trang chủ FlowerChain">
      <FlowerMark />
      <span>FlowerChain</span>
    </ShopLink>
  );
}

export function BranchPriceSelectorBar({
  branches,
  selectedBranchId,
  onSelectBranch,
}: {
  branches: PublicBranchResponse[];
  selectedBranchId: string;
  onSelectBranch: (branchId: string) => void;
}) {
  return (
    <div className="shop-branch-select" data-testid="branch-price-selector-bar">
      <label htmlFor="storefront-branch-selector">Xem giá theo chi nhánh</label>
      <select
        id="storefront-branch-selector"
        data-testid="branch-selector-select"
        value={selectedBranchId}
        onChange={(e) => onSelectBranch(e.target.value)}
      >
        {branches.map((branch) => (
          <option key={branch.id} value={branch.id}>
            {branch.name} ({branch.district})
          </option>
        ))}
      </select>
    </div>
  );
}

export function ProductBouquetCard({
  product,
  onAddToCart,
  onOrderDelivery,
  onOpenDetail,
  onToggleWishlist,
  isWishlisted,
  headingLevel: Heading = "h3",
}: {
  product: StorefrontProductResponse;
  onAddToCart?: (product: StorefrontProductResponse) => void;
  onOrderDelivery: () => void;
  onOpenDetail: (product: StorefrontProductResponse) => void;
  onToggleWishlist: (productId: string) => void;
  isWishlisted: boolean;
  headingLevel?: "h2" | "h3";
}) {
  return (
    <article className="shop-product" data-testid={`product-card-${product.sku}`}>
      <ShopLink
        className="shop-product-photo"
        path={productPath(product.sku)}
        aria-label={`Xem ${product.name}`}
        onFollow={() => onOpenDetail(product)}
      >
        {product.imageUrl && (
          <img
            src={product.imageUrl}
            alt=""
            loading="lazy"
            decoding="async"
          />
        )}
      </ShopLink>
      <button
        type="button"
        className="shop-product-save"
        aria-label={`Lưu ${product.name}`}
        aria-pressed={isWishlisted}
        onClick={() => onToggleWishlist(product.productId)}
      >
        <span aria-hidden="true">{isWishlisted ? "♥" : "♡"}</span>
      </button>
      <div className="shop-product-info">
        <Heading className="shop-product-title">
          <ShopLink path={productPath(product.sku)} onFollow={() => onOpenDetail(product)}>
            {product.name}
          </ShopLink>
        </Heading>
        <span
          className="shop-product-stock"
          data-testid={`product-stock-${product.sku}`}
          data-available={product.inStock}
        >
          {product.inStock ? `Còn ${product.availableStock} tại chi nhánh này` : "Hết hàng tại chi nhánh này"}
        </span>
        <div className="shop-product-purchase">
          <div className="shop-product-price tabular-nums" data-testid={`product-price-${product.sku}`}>
            {formatVnd(product.unitPrice)}
          </div>
          {onAddToCart ? (
            <Button variant="secondary" disabled={!product.inStock} onClick={() => onAddToCart(product)}>
              {product.inStock ? "Thêm vào giỏ" : "Hết hàng tại đây"}
            </Button>
          ) : (
            <ShopLink path="/order-delivery" className="fc-btn fc-btn-secondary" onFollow={onOrderDelivery}>
              Xem hàng hiện có
            </ShopLink>
          )}
        </div>
      </div>
    </article>
  );
}

/* CMP-06: FulfilmentModeSwitcher (REQ-013, REQ-014) */
export function FulfilmentModeSwitcher({
  mode,
  onChangeMode,
}: {
  mode: "DELIVERY" | "PICKUP";
  onChangeMode: (mode: "DELIVERY" | "PICKUP") => void;
}) {
  return (
    <div
      role="group"
      aria-label="Hình thức nhận hàng"
      style={{
        display: "grid",
        gridTemplateColumns: "1fr 1fr",
        gap: "var(--space-sm)",
      }}
    >
      <button
        type="button"
        data-testid="fulfilment-delivery-btn"
        onClick={() => onChangeMode("DELIVERY")}
        style={{
          minHeight: "48px",
          padding: "var(--space-sm) var(--space-md)",
          borderRadius: "var(--radius-card)",
          border: `var(--rule-hair) solid ${mode === "DELIVERY" ? "var(--color-accent)" : "var(--color-rule-2)"}`,
          backgroundColor: mode === "DELIVERY" ? "var(--tint-moss)" : "var(--color-surface-elevated)",
          color: "var(--color-ink)",
          textAlign: "left",
          cursor: "pointer",
          fontFamily: "var(--font-body)",
        }}
      >
        {/* REQ-014: the server picks the nearest branch with full stock. */}
        <div style={{ fontWeight: 600, fontSize: "var(--text-sm)" }}>
          {fulfilmentLabel("DELIVERY")}
        </div>
        <div style={{ fontSize: "var(--text-xs)", color: "var(--color-muted)" }}>
          Hệ thống tự chọn chi nhánh gần bạn nhất có đủ hàng
        </div>
      </button>

      <button
        type="button"
        data-testid="fulfilment-pickup-btn"
        onClick={() => onChangeMode("PICKUP")}
        style={{
          minHeight: "48px",
          padding: "var(--space-sm) var(--space-md)",
          borderRadius: "var(--radius-card)",
          border: `var(--rule-hair) solid ${mode === "PICKUP" ? "var(--color-accent)" : "var(--color-rule-2)"}`,
          backgroundColor: mode === "PICKUP" ? "var(--tint-moss)" : "var(--color-surface-elevated)",
          color: "var(--color-ink)",
          textAlign: "left",
          cursor: "pointer",
          fontFamily: "var(--font-body)",
        }}
      >
        {/* REQ-013: pickup at an active branch that has the items in stock. */}
        <div style={{ fontWeight: 600, fontSize: "var(--text-sm)" }}>
          {fulfilmentLabel("PICKUP")}
        </div>
        <div style={{ fontSize: "var(--text-xs)", color: "var(--color-muted)" }}>
          Bạn chọn chi nhánh còn hàng để tới nhận hoa
        </div>
      </button>
    </div>
  );
}

/* CMP-07: CheckoutPriceReconciliationNotice (REQ-004, REQ-017, FR-014) */
export function CheckoutPriceReconciliationNotice({
  browsingBranchName,
  quote,
  confirmed,
  onToggleConfirmed,
}: {
  browsingBranchName: string;
  quote: OrderQuoteResponse;
  confirmed: boolean;
  onToggleConfirmed: (checked: boolean) => void;
}) {
  if (!quote.priceChangedFromBrowsingBranch) {
    return null;
  }
  return (
    <div
      data-testid="checkout-price-reconciliation-notice"
      style={{
        padding: "var(--space-md)",
        borderRadius: "var(--radius-card)",
        border: "var(--rule-hair) solid var(--color-warning-ink)",
        backgroundColor: "var(--tint-clay)",
        color: "var(--color-ink)",
        display: "flex",
        flexDirection: "column",
        gap: "var(--space-xs)",
      }}
    >
      {/* REQ-004 / REQ-017: the customer confirms the processing branch's prices before ordering. */}
      <strong style={{ fontSize: "var(--text-sm)" }}>
        Vui lòng xác nhận giá theo chi nhánh
      </strong>
      <p style={{ margin: 0, fontSize: "var(--text-sm)", color: "var(--color-ink-2)" }}>
        Bạn đang xem giá của <strong>{browsingBranchName}</strong>, nhưng đơn hàng sẽ do{" "}
        <strong>{quote.processingBranchName}</strong> xử lý (chi nhánh gần nhất đang hoạt động có đủ
        hàng bạn chọn). Chi nhánh này có bảng giá khác.
      </p>
      <label
        style={{
          display: "flex",
          alignItems: "center",
          gap: "var(--space-xs)",
          fontSize: "var(--text-sm)",
          fontWeight: 500,
          cursor: "pointer",
          marginTop: "4px",
        }}
      >
        <input
          type="checkbox"
          data-testid="confirm-updated-branch-price-checkbox"
          checked={confirmed}
          onChange={(e) => onToggleConfirmed(e.target.checked)}
        />
        Tôi xác nhận tổng tiền mới {formatVnd(quote.totalAmount)} của{" "}
        {quote.processingBranchName}
      </label>
    </div>
  );
}

export function StorefrontApp({ initialPath, demo = false }: { initialPath?: string; demo?: boolean } = {}) {
  const [pathname, setPathname] = useState(
    // On the server (prerender) the page path comes from initialPath, so each page renders its own route (BUG-009).
    () => typeof window === "undefined"
      ? readStorefrontPath(initialPath ?? "/")
      : readStorefrontPath(new URL(initialPath ?? window.location.href, window.location.origin).pathname)
  );
  const [demoMode, setDemoMode] = useState(() => typeof window === "undefined"
      ? demo : import.meta.env.DEV && new URLSearchParams(window.location.search).get("demo") === "1");
  // Direction of the last page change, used by the 3D page transition (TASK-030). "none" = first render,
  // so server-rendered pages hydrate without animating.
  const [pageDirection, setPageDirection] = useState<"none" | "forward" | "back">("none");
  const location = getStorefrontLocation(pathname);
  const route = !demoMode && demoOnlyRoutes.has(location.route) ? "order-delivery" : location.route;
  const { sku } = location;
  const isLiveOrder = route === "order-delivery" || (!demoMode && (route === "cart" || route === "checkout"));
  const isPublicPage = getStorefrontSeo(pathname).path !== null;
  const links = demoMode ? demoStorefrontLinks : storefrontLinks;
  const homeShops = useLiveBranches(
    !demoMode && (route === "home" || route === "catalog" || route === "product-detail" || route === "wishlist"),
  );
  const liveCart = useLiveCart();
  const { session: customerSession, setSession: setCustomerSession } = useCustomerSession();
  const [liveBranchId, setLiveBranchId] = useState<string | null>(null);
  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);
  const [spotlightOpen, setSpotlightOpen] = useState(false);
  const [studioSku, setStudioSku] = useState<string>("FC-ROSE-RED-12");

  useEffect(() => {
    const onGlobalKey = (ev: KeyboardEvent) => {
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === "k") {
        ev.preventDefault();
        setSpotlightOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onGlobalKey);
    return () => window.removeEventListener("keydown", onGlobalKey);
  }, []);
  const [selectedBranchId, setSelectedBranchId] = useState<string>(DEMO_BRANCHES[0].id);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [wishlistIds, setWishlistIds] = useState<string[]>([
    "550e8400-e29b-41d4-a716-446655440010",
  ]);
  const [cart, setCart] = useState<CartLine[]>([
    {
      productId: DEMO_PRODUCT_SEEDS[0].productId,
      sku: DEMO_PRODUCT_SEEDS[0].sku,
      name: DEMO_PRODUCT_SEEDS[0].name,
      quantity: 2,
    },
  ]);

  // Checkout state
  const [fulfilmentType, setFulfilmentType] = useState<"DELIVERY" | "PICKUP">("DELIVERY");
  const [pickupBranchId, setPickupBranchId] = useState<string>(DEMO_BRANCHES[0].id);
  const [deliveryZonePreset, setDeliveryZonePreset] = useState<"NEAR_D1" | "NEAR_BT" | "OUT_OF_RANGE">("NEAR_D1");
  const [recipientName, setRecipientName] = useState<string>("Nguyễn Thị Lan");
  const [recipientPhone, setRecipientPhone] = useState<string>("0909123456");
  const [streetAddress, setStreetAddress] = useState<string>("123 Điện Biên Phủ");
  const [district, setDistrict] = useState<string>("Bình Thạnh");
  const [city, setCity] = useState<string>("TP. Hồ Chí Minh");
  const [paymentMethod, setPaymentMethod] = useState<"ONLINE_GATEWAY" | "COD" | "PAY_AT_PICKUP">(
    "ONLINE_GATEWAY"
  );
  const [priceDifferenceConfirmed, setPriceDifferenceConfirmed] = useState<boolean>(false);
  const [problemError, setProblemError] = useState<ProblemDetail | null>(null);

  // Orders & payment verification state
  const [orders, setOrders] = useState<OrderDetailResponse[]>(DEMO_ORDERS);
  const [selectedOrderId, setSelectedOrderId] = useState<string>(DEMO_ORDERS[0].id);

  const selectedBranch = useMemo(
    () => DEMO_BRANCHES.find((b) => b.id === selectedBranchId) ?? DEMO_BRANCHES[0],
    [selectedBranchId]
  );

  const allBranchProducts = useMemo(
    () => getStorefrontProductsForBranch(selectedBranchId),
    [selectedBranchId]
  );

  const catalogProducts = useMemo(
    () =>
      getStorefrontProductsForBranch(
        selectedBranchId,
        selectedCategoryId || undefined,
        searchQuery
      ),
    [selectedBranchId, selectedCategoryId, searchQuery]
  );

  const activeProduct = allBranchProducts.find((product) => product.sku === sku);
  const savedProducts = allBranchProducts.filter((product) => wishlistIds.includes(product.productId));

  useEffect(() => {
    function syncLocation() {
      setPageDirection("back");
      setPathname(readStorefrontPath(window.location.pathname));
      setDemoMode(import.meta.env.DEV && new URLSearchParams(window.location.search).get("demo") === "1");
      setProblemError(null);
    }
    window.addEventListener("popstate", syncLocation);
    return () => window.removeEventListener("popstate", syncLocation);
  }, []);

  useEffect(() => {
    updateStorefrontDocument(pathname);
    if (window.scrollY > 0) {
      window.scrollTo(0, 0);
    }
  }, [pathname]);

  function setRoute(nextRoute: StorefrontRoute, productSku?: string) {
    const nextPath = pathForStorefrontRoute(nextRoute, productSku);
    if (nextPath !== pathname) {
      const destination = new URL(storefrontHref(nextPath), window.location.origin);
      const demoLink = demoMode && (nextRoute === "catalog" || nextRoute === "product-detail")
        ? (nextRoute === "product-detail" ? productSku : undefined) ?? activeProduct?.sku : undefined;
      if (isGoogleAdsConfigured() && getStorefrontSeo(nextPath).path) {
        copyGoogleAdsClickIds(new URLSearchParams(window.location.search), destination.searchParams);
      }
      if (demoMode) destination.searchParams.set("demo", "1");
      if (demoLink) destination.searchParams.set("preview", demoLink);
      window.history.pushState(null, "", destination);
      setPageDirection(pageDepth(nextRoute) >= pageDepth(route) ? "forward" : "back");
      setPathname(nextPath);
    }
  }

  const deliveryCoords = useMemo(() => {
    if (deliveryZonePreset === "NEAR_BT") {
      return { lat: 10.7995, lng: 106.706 };
    }
    if (deliveryZonePreset === "OUT_OF_RANGE") {
      return { lat: 11.55, lng: 107.25 };
    }
    return { lat: 10.7735, lng: 106.7032 };
  }, [deliveryZonePreset]);

  const currentQuote = useMemo((): OrderQuoteResponse | null => {
    if (cart.length === 0) return null;
    const items = cart.map((c) => ({ productId: c.productId, quantity: c.quantity }));
    return calculateDemoOrderQuote({
      browsingBranchId: selectedBranchId,
      fulfilmentType,
      pickupBranchId: fulfilmentType === "PICKUP" ? pickupBranchId : undefined,
      deliveryLatitude: deliveryCoords.lat,
      deliveryLongitude: deliveryCoords.lng,
      items,
    });
  }, [cart, selectedBranchId, fulfilmentType, pickupBranchId, deliveryCoords]);

  const selectedOrder = useMemo(
    () => orders.find((o) => o.id === selectedOrderId) ?? orders[0],
    [orders, selectedOrderId]
  );

  function handleAddToCart(product: StorefrontProductResponse) {
    setCart((prev) => {
      const existing = prev.find((item) => item.productId === product.productId);
      if (existing) {
        return prev.map((item) =>
          item.productId === product.productId
            ? { ...item, quantity: Math.min(product.availableStock, item.quantity + 1) }
            : item
        );
      }
      return [
        ...prev,
        {
          productId: product.productId,
          sku: product.sku,
          name: product.name,
          quantity: 1,
        },
      ];
    });
  }

  function handleToggleWishlist(productId: string) {
    setWishlistIds((prev) =>
      prev.includes(productId) ? prev.filter((id) => id !== productId) : [...prev, productId]
    );
  }

  function handleOpenProduct(product: StorefrontProductResponse) {
    setRoute("product-detail", product.sku);
  }

  function handlePlaceOrder() {
    if (!currentQuote) return;
    setProblemError(null);
    // The demo problems below mimic the server's Problem Details, whose title and detail are English. They are
    // never shown: ProblemAlertBanner shows the Vietnamese text for the error code (TASK-032).
    if (fulfilmentType === "DELIVERY" && deliveryZonePreset === "OUT_OF_RANGE") {
      setProblemError({
        type: "https://flowerchain.com/problems/delivery-out-of-coverage",
        title: "Delivery address outside coverage area",
        status: 422,
        detail: "No active flower shop branch covers the requested delivery coordinates.",
        errorCode: "DELIVERY_OUT_OF_COVERAGE",
        requestId: "req_01JDF9Z8X2",
        timestamp: new Date().toISOString(),
      });
      return;
    }

    if (!recipientName.trim() || !recipientPhone.trim()) {
      setProblemError({
        type: "https://flowerchain.com/problems/validation-failed",
        title: "Validation failed",
        status: 400,
        detail: "Recipient name and phone are required.",
        errorCode: "VALIDATION_FAILED",
        requestId: "req_01JDF9Z9A1",
        timestamp: new Date().toISOString(),
        // Field messages are shown as written, so they are Vietnamese.
        errors: {
          recipientName: "Vui lòng nhập tên người nhận.",
          recipientPhone: "Vui lòng nhập số điện thoại người nhận.",
        },
      });
      return;
    }

    const newOrder: OrderDetailResponse = {
      id: `order-${Date.now()}`,
      orderNumber: `ORD-20261124-000${orders.length + 1}`,
      customerId: "11111111-2222-3333-4444-555555555555",
      processingBranchId: currentQuote.processingBranchId,
      fulfilmentType,
      status: paymentMethod === "ONLINE_GATEWAY" ? "PENDING_PAYMENT" : "CONFIRMED",
      paymentStatus: "UNPAID",
      itemsSubtotal: currentQuote.itemsSubtotal,
      deliveryFee: currentQuote.deliveryFee,
      discountAmount: "0.00",
      totalAmount: currentQuote.totalAmount,
      currencyCode: "VND",
      recipientName,
      recipientPhone,
      deliveryStreetAddress: fulfilmentType === "DELIVERY" ? streetAddress : undefined,
      deliveryDistrict: fulfilmentType === "DELIVERY" ? district : undefined,
      deliveryCity: fulfilmentType === "DELIVERY" ? city : undefined,
      lines: currentQuote.lines,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    setOrders((prev) => [newOrder, ...prev]);
    setSelectedOrderId(newOrder.id);
    setCart([]);

    if (paymentMethod === "ONLINE_GATEWAY") {
      setRoute("payment-status");
    } else {
      setRoute("order-detail");
    }
  }

  function handleSimulateVerifiedServerWebhook() {
    setOrders((prev) =>
      prev.map((o) =>
        o.id === selectedOrder.id
          ? {
              ...o,
              status: "CONFIRMED",
              paymentStatus: "PAID",
              updatedAt: new Date().toISOString(),
            }
          : o
      )
    );
  }

  function handleCancelOrder(orderId: string) {
    setOrders((prev) =>
      prev.map((o) =>
        o.id === orderId && (o.status === "PENDING_PAYMENT" || o.status === "CONFIRMED")
          ? { ...o, status: "CANCELLED", updatedAt: new Date().toISOString() }
          : o
      )
    );
  }

  const totalBagCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const branchSelector = (
    <BranchPriceSelectorBar
      branches={DEMO_BRANCHES}
      selectedBranchId={selectedBranchId}
      onSelectBranch={(id) => {
        setSelectedBranchId(id);
        setPriceDifferenceConfirmed(false);
      }}
    />
  );

  const renderOrderLink: OrderLinkRenderer = ({ className, label, children }) => (
    <ShopLink path="/order-delivery" className={className} aria-label={label} onFollow={() => setRoute("order-delivery")}>
      {children}
    </ShopLink>
  );

  function renderProducts(products: StorefrontProductResponse[]) {
    return products.map((product) => (
      <ProductBouquetCard
        key={product.productId}
        product={product}
        onAddToCart={demoMode ? handleAddToCart : undefined}
        onOrderDelivery={() => setRoute("order-delivery")}
        onOpenDetail={handleOpenProduct}
        onToggleWishlist={handleToggleWishlist}
        isWishlisted={wishlistIds.includes(product.productId)}
        headingLevel={route === "home" ? "h3" : "h2"}
      />
    ));
  }

  return (
    <div className="flower-shop">
      <a className="shop-skip" href="#shop-content">Bỏ qua, tới nội dung chính</a>
      <div className="atelier-announcement">
        <span>FlowerChain Atelier · Hoa tươi tuyển chọn theo mùa · Cắm thủ công tại từng chi nhánh · Thanh toán khi nhận hàng</span>
      </div>
      <header className="shop-header">
        <div className="shop-wrap shop-header-inner">
          <StorefrontWordmark onClick={() => setRoute("home")} />
          <nav className="shop-desktop-nav" aria-label="Điều hướng chính">
            {links.slice(0, demoMode ? 3 : 5).map(([target, label]) => (
              <ShopLink
                key={target}
                path={pathForStorefrontRoute(target)}
                onFollow={() => setRoute(target)}
                aria-current={route === target ? "page" : undefined}
              >
                {label}
              </ShopLink>
            ))}
          </nav>

          <div className="shop-header-actions">
            <details
              className="shop-menu"
              onBlur={(event) => {
                if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) {
                  event.currentTarget.open = false;
                }
              }}
              onKeyDown={(event) => {
                if (event.key === "Escape" && event.currentTarget.open) {
                  event.currentTarget.open = false;
                  event.currentTarget.querySelector("summary")?.focus();
                }
              }}
            >
              <summary>
                <span className="shop-menu-compact">Menu</span>
                <span className="shop-menu-wide">Xem thêm</span>
              </summary>
              <nav className="shop-menu-panel" aria-label="Các trang khác">
                {links.map(([target, label], index) => (
                  <ShopLink
                    key={target}
                    path={pathForStorefrontRoute(target)}
                    className={index < 3 ? "shop-menu-compact" : undefined}
                    aria-current={route === target ? "page" : undefined}
                    onFollow={(link) => {
                      link.closest("details")?.removeAttribute("open");
                      setRoute(target);
                    }}
                  >
                    {label}
                  </ShopLink>
                ))}
                <button
                  type="button"
                  className="shop-menu-compact"
                  onClick={(event) => {
                    event.currentTarget.closest("details")?.removeAttribute("open");
                    setRoute("wishlist");
                  }}
                >
                  Mẫu hoa đã lưu
                </button>
              </nav>
            </details>
            <button
              type="button"
              className="spotlight-trigger"
              data-testid="open-spotlight-btn"
              onClick={() => setSpotlightOpen(true)}
            >
              <span>Tìm kiếm</span>
              <kbd className="spotlight-kbd">Ctrl K</kbd>
            </button>
            <button
              type="button"
              className="shop-saved-button"
              aria-label={`Mẫu hoa đã lưu (${wishlistIds.length})`}
              onClick={() => setRoute("wishlist")}
            >
              <span aria-hidden="true">♡</span>
            </button>
            <button
              className="shop-bag-button"
              type="button"
              data-testid="open-bag-btn"
              onClick={() => {
                if (demoMode) {
                  setRoute("cart");
                } else if (liveCart.totalCount > 0) {
                  setCartDrawerOpen(true);
                } else {
                  setRoute("order-delivery");
                }
              }}
            >
              <span className="shop-bag-icon" aria-hidden="true" />
              {demoMode ? (
                <>Giỏ hàng <span className="shop-bag-count" aria-live="polite">{totalBagCount}</span></>
              ) : (
                // Always "Giỏ hàng n" (TASK-034): "Đặt giao hoa" is already a menu link, so the bag no longer repeats it.
                <>Giỏ hàng <span className="shop-bag-count" aria-live="polite">{liveCart.totalCount}</span></>
              )}
            </button>
          </div>
        </div>
      </header>

      <main id="shop-content" tabIndex={-1} className={route === "home" ? "shop-main" : "shop-main shop-wrap shop-inner-page"}>
        {/* Remounted on each page change so the 3D entrance runs (TASK-030). The live order pages share one key so
            the customer's sign-in and bag survive moving between them. */}
        <div className="shop-page-stage" key={isLiveOrder ? "live-order" : pathname} data-direction={pageDirection}
          data-testid="shop-page-stage">
        {isLiveOrder && (
          <LiveDeliveryOrder
            cart={liveCart}
            sharedSession={customerSession}
            onSessionChange={setCustomerSession}
            onOrderPlaced={liveCart.clear}
          />
        )}
        {!isLiveOrder && demoMode && route !== "home" && route !== "catalog" && route !== "not-found" && (
          <div className="shop-inner-branch">{branchSelector}</div>
        )}
        {problemError && (
          <div className={route === "home" ? "shop-wrap" : undefined}>
            <ProblemAlertBanner problem={problemError} onDismiss={() => setProblemError(null)} />
          </div>
        )}

        {route === "not-found" && (
          <section className="shop-not-found">
            <h1>Không tìm thấy trang</h1>
            <p>Trang bạn tìm không có hoặc đã được chuyển. Bạn có thể xem các mẫu hoa theo mùa hoặc tìm chi nhánh FlowerChain gần bạn.</p>
            <ShopLink path="/bouquets" className="fc-btn fc-btn-primary" onFollow={() => setRoute("catalog")}>
              Xem các mẫu hoa
            </ShopLink>
          </section>
        )}

        {route === "home" && (
          <>
            <HomeHero>
              <div className="shop-wrap shop-hero-inner">
                <div className="shop-hero-copy">
                  <p className="shop-hero-location">Thanh toán khi nhận hàng</p>
                  <h1 id="shop-hero-title">
                    <span className="shop-hero-line"><span>Hoa tươi</span></span>{" "}
                    <span className="shop-hero-line"><em>cho mọi dịp.</em></span>
                  </h1>
                  <p className="shop-hero-description">Bó hoa và bình hoa theo mùa, cắm tại chính các cửa hàng của chúng tôi. Bạn đặt giao tận nơi và trả tiền mặt khi nhận hoa.</p>
                  <div className="shop-hero-actions">
                    <ShopLink path="/order-delivery" className="fc-btn fc-btn-primary" onFollow={() => setRoute("order-delivery")}>
                      Đặt giao hoa <span aria-hidden="true">→</span>
                    </ShopLink>
                    <ShopLink path="/bouquets" className="shop-text-button" onFollow={() => setRoute("catalog")}>
                      Xem các mẫu hoa <span aria-hidden="true">→</span>
                    </ShopLink>
                  </div>
                </div>
                <FloralHeroArtwork />
              </div>
            </HomeHero>

            <section className="atelier-pillars" aria-label="Điểm nổi bật tại FlowerChain">
              <div className="shop-wrap">
                <ul className="atelier-pillars-grid">
                  <li className="atelier-pillar">
                    <span className="atelier-pillar-kicker">Tuyển chọn</span>
                    <strong>Hoa tươi theo mùa</strong>
                    <span>Cắt mới và tuyển chọn kỹ lưỡng tại từng cửa hàng.</span>
                  </li>
                  <li className="atelier-pillar">
                    <span className="atelier-pillar-kicker">Thủ công</span>
                    <strong>Cắm hoa theo từng đơn</strong>
                    <span>Tặng kèm thiệp in lời nhắn riêng theo dịp tặng.</span>
                  </li>
                  <li className="atelier-pillar">
                    <span className="atelier-pillar-kicker">Minh bạch</span>
                    <strong>Giá rõ theo chi nhánh</strong>
                    <span>Hiển thị chính xác giá và tồn kho thực tế trước khi đặt.</span>
                  </li>
                  <li className="atelier-pillar">
                    <span className="atelier-pillar-kicker">An tâm</span>
                    <strong>Thanh toán khi nhận</strong>
                    <span>Đặt giao tận nơi và thanh toán tiền mặt khi hoa tới tay.</span>
                  </li>
                </ul>
              </div>
            </section>

            <section className="td-section" aria-labelledby="shop-teardown-title" data-testid="landing-teardown-3d">
              <div className="shop-wrap">
                <div className="shop-section-head">
                  <div>
                    <h2 id="shop-teardown-title">Khám phá cấu tạo <em>bó hoa 3D</em></h2>
                    <p>Xoay 360°, kéo thanh tách lớp hoặc bật X-Ray để xem từng lớp hoa, lá phụ, giấy gói linen và lõi giữ ẩm.</p>
                  </div>
                  <div className="atelier-occasion-pills" role="group" aria-label="Chọn bảng màu hoa 3D">
                    {[
                      ["FC-ROSE-RED-12", "Hồng đỏ"],
                      ["FC-HYD-BLUE", "Cẩm tú cầu"],
                      ["FC-BOX-PEONY", "Mẫu đơn pastel"],
                      ["FC-BASKET-SUN", "Hướng dương"],
                      ["FC-ORCHID-5", "Lan hồ điệp"],
                    ].map(([code, label]) => (
                      <button
                        key={code}
                        type="button"
                        className="atelier-occasion-pill"
                        aria-pressed={studioSku === code}
                        onClick={() => setStudioSku(code)}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
                <BouquetTeardown3D sku={studioSku} onOrderBespoke={() => setRoute("order-delivery")} />
              </div>
            </section>

            <AtelierTechHub
              branches={demoMode ? DEMO_BRANCHES : (homeShops.state.status === "ready" ? homeShops.state.data : undefined)}
              onInspect3D={(code) => setStudioSku(code)}
              onOpenProduct={(code) => setRoute("product-detail", code)}
              onOrderDelivery={() => setRoute("order-delivery")}
            />

            {demoMode ? (
              <section className="shop-wrap shop-collection" aria-labelledby="shop-collection-title">
                <div className="shop-section-head">
                  <div>
                    <h2 id="shop-collection-title">Bộ sưu tập <em>theo mùa</em></h2>
                    <p>Chọn chi nhánh để xem giá và số hàng còn lại.</p>
                  </div>
                  {branchSelector}
                </div>
                <div className="shop-product-grid">{renderProducts(allBranchProducts)}</div>
              </section>
            ) : (
              <LiveCollectionSection shops={homeShops} renderOrderLink={renderOrderLink} />
            )}

            <DeliveryStepsSection
              action={
                <ShopLink path="/order-delivery" className="fc-btn fc-btn-primary" onFollow={() => setRoute("order-delivery")}>
                  Đặt giao hoa <span aria-hidden="true">→</span>
                </ShopLink>
              }
            />
            <FlowerShopsSection branches={demoMode ? DEMO_BRANCHES : undefined} source={demoMode ? undefined : homeShops} />
            <OrderQuestionsSection />
            <ClosingSection action={renderOrderLink({ className: "fc-btn fc-btn-primary", children: <>Đặt giao hoa <span aria-hidden="true">→</span></> })} />
          </>
        )}

        {/* 2. CATALOG & SEARCH */}
        {route === "catalog" && !demoMode && (
          <LiveCatalogPage
            shops={homeShops}
            selectedBranchId={liveBranchId}
            onSelectBranch={setLiveBranchId}
            onOpenProduct={(targetSku) => setRoute("product-detail", targetSku)}
            cart={liveCart}
            onOpenCart={() => setCartDrawerOpen(true)}
            wishlistIds={wishlistIds}
            onToggleWishlist={handleToggleWishlist}
          />
        )}
        {route === "catalog" && demoMode && (
          <section className="shop-catalog" aria-labelledby="shop-catalog-title">
            <div className="shop-catalog-head">
              <div>
                <h1 id="shop-catalog-title">Danh mục <em>hoa tươi</em></h1>
                <p>{demoMode ? `Giá và số hàng còn lại tại ${selectedBranch.name}.` : "Xem các mẫu hoa theo mùa tại đây, rồi chọn từ hàng hiện có của chi nhánh khi đặt hoa."}</p>
                {!demoMode && <ShopLink path="/order-delivery" className="fc-btn fc-btn-primary" onFollow={() => setRoute("order-delivery")}>
                  Đặt từ hàng hiện có
                </ShopLink>}
              </div>
              <div className="shop-catalog-fields">
                <div className="shop-catalog-search">
                  <FormField id="catalog-search-input" label="Tìm theo tên hoa hoặc mã SKU">
                    <input
                      id="catalog-search-input"
                      className="fc-input"
                      type="search"
                      placeholder="VD: hồng, ly, RRB-01"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                    />
                  </FormField>
                </div>
                {branchSelector}
              </div>
            </div>

            <div className="shop-catalog-toolbar">
              <div className="shop-catalog-filters" role="group" aria-label="Lọc theo danh mục hoa">
                <Button
                  variant={selectedCategoryId === "" ? "primary" : "secondary"}
                  aria-pressed={selectedCategoryId === ""}
                  onClick={() => setSelectedCategoryId("")}
                >
                  Tất cả
                </Button>
                {DEMO_CATEGORIES.map((cat) => (
                  <Button
                    key={cat.id}
                    variant={selectedCategoryId === cat.id ? "primary" : "secondary"}
                    aria-pressed={selectedCategoryId === cat.id}
                    onClick={() => setSelectedCategoryId(cat.id)}
                  >
                    {cat.name}
                  </Button>
                ))}
              </div>
              <p role="status" className="shop-catalog-count">
                {catalogProducts.length} mẫu hoa
              </p>
            </div>

            {catalogProducts.length === 0 ? (
              <StateFeedbackBlock
                state="empty"
                title="Không tìm thấy mẫu hoa phù hợp"
                message="Hãy thử xóa từ khóa tìm kiếm hoặc chọn danh mục khác."
                actionLabel="Đặt lại bộ lọc"
                onAction={() => {
                  setSearchQuery("");
                  setSelectedCategoryId("");
                }}
              />
            ) : (
              <div className="shop-product-grid">{renderProducts(catalogProducts)}</div>
            )}
          </section>
        )}

        {/* 3. PRODUCT DETAIL & CROSS-BRANCH MATRIX */}
        {route === "product-detail" && !demoMode && sku && (
          <LiveProductDetailPage
            sku={sku}
            shops={homeShops}
            selectedBranchId={liveBranchId}
            onSelectBranch={setLiveBranchId}
            onBackToCatalog={() => setRoute("catalog")}
            cart={liveCart}
            onGoToCheckout={() => setRoute("order-delivery")}
            wishlistIds={wishlistIds}
            onToggleWishlist={handleToggleWishlist}
            onGoHome={() => setRoute("home")}
            onOpenProduct={(targetSku) => setRoute("product-detail", targetSku)}
          />
        )}
        {route === "product-detail" && demoMode && (
          <div>
            {!activeProduct ? (
              <StateFeedbackBlock
                state="empty"
                title="Không tìm thấy mẫu hoa"
                message="Bạn hãy quay lại danh mục để xem chi tiết mẫu hoa và số hàng tại từng chi nhánh."
                actionLabel="Quay lại danh mục"
                onAction={() => setRoute("catalog")}
              />
            ) : (
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 320px), 1fr))",
                  gap: "var(--space-2xl)",
                }}
              >
                <div
                  style={{
                    aspectRatio: "4 / 5",
                    borderRadius: "var(--radius-card)",
                    border: "var(--rule-hair) solid var(--color-rule)",
                    overflow: "hidden",
                    backgroundColor: "var(--color-paper-2)",
                  }}
                >
                  {activeProduct.imageUrl && (
                    <img
                      src={activeProduct.imageUrl}
                      alt={activeProduct.name}
                      style={{ width: "100%", height: "100%", objectFit: "cover" }}
                    />
                  )}
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-md)" }}>
                  <div style={{ fontSize: "var(--text-sm)", color: "var(--color-muted)" }}>
                    SKU: {activeProduct.sku} · Đơn vị: {unitLabelText(activeProduct.unitLabel ?? "BOUQUET")}
                  </div>
                  <h1 style={{ fontSize: "var(--text-3xl)" }}>{activeProduct.name}</h1>
                  <p style={{ margin: 0 }}>{activeProduct.description}</p>

                  <div
                    className="tabular-nums"
                    style={{
                      padding: "var(--space-md)",
                      borderRadius: "var(--radius-card)",
                      border: "var(--rule-hair) solid var(--color-rule-2)",
                      backgroundColor: "var(--color-surface-elevated)",
                    }}
                  >
                    <div style={{ fontSize: "var(--text-sm)", color: "var(--color-muted)" }}>
                      Giá tại {selectedBranch.name}:
                    </div>
                    <div style={{ fontSize: "var(--text-2xl)", fontWeight: 600, color: "var(--color-ink)" }}>
                      {formatVnd(activeProduct.unitPrice)}
                    </div>
                    <div
                      style={{
                        fontSize: "var(--text-sm)",
                        color: activeProduct.inStock
                          ? "var(--color-success-ink)"
                          : "var(--color-danger-ink)",
                        marginTop: "4px",
                      }}
                    >
                      {activeProduct.inStock
                        ? `Còn ${activeProduct.availableStock} tại chi nhánh này`
                        : "Hiện đã hết hàng tại chi nhánh này"}
                    </div>
                  </div>

                  <div style={{ display: "flex", gap: "var(--space-sm)" }}>
                    {demoMode ? (
                      <Button variant="primary" disabled={!activeProduct.inStock} onClick={() => handleAddToCart(activeProduct)}>
                        Thêm vào giỏ
                      </Button>
                    ) : (
                      <ShopLink path="/order-delivery" className="fc-btn fc-btn-primary" onFollow={() => setRoute("order-delivery")}>
                        Xem hàng hiện có
                      </ShopLink>
                    )}
                    <Button variant="secondary" onClick={() => setRoute("catalog")}>
                      Quay lại danh mục
                    </Button>
                  </div>

                  <div
                    style={{
                      marginTop: "var(--space-md)",
                      borderTop: "var(--rule-hair) solid var(--color-rule)",
                      paddingTop: "var(--space-md)",
                    }}
                  >
                    <h2 style={{ fontSize: "var(--text-lg)", marginBottom: "var(--space-xs)" }}>
                      {/* REQ-002, REQ-004: each branch has its own stock and prices. */}
                      Giá và số hàng tại các chi nhánh
                    </h2>
                    <table
                      className="tabular-nums"
                      style={{ width: "100%", borderCollapse: "collapse", fontSize: "var(--text-sm)" }}
                    >
                      <thead>
                        <tr style={{ borderBottom: "var(--rule-hair) solid var(--color-rule-2)", textAlign: "left" }}>
                          <th style={{ padding: "8px 4px" }}>Chi nhánh</th>
                          <th style={{ padding: "8px 4px", textAlign: "right" }}>Giá theo chi nhánh</th>
                          <th style={{ padding: "8px 4px", textAlign: "right" }}>Có sẵn</th>
                        </tr>
                      </thead>
                      <tbody>
                        {DEMO_BRANCHES.map((b) => {
                          const snap = getStorefrontProductsForBranch(b.id).find(
                            (p) => p.productId === activeProduct.productId
                          );
                          return (
                            <tr
                              key={b.id}
                              style={{ borderBottom: "var(--rule-hair) solid var(--color-rule)" }}
                            >
                              <td style={{ padding: "8px 4px", fontWeight: 500 }}>{b.name}</td>
                              <td style={{ padding: "8px 4px", textAlign: "right" }}>
                                {snap ? formatVnd(snap.unitPrice) : "Không bán"}
                              </td>
                              <td style={{ padding: "8px 4px", textAlign: "right" }}>
                                {snap ? (snap.inStock ? `Còn ${snap.availableStock}` : "Hết hàng") : "—"}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* 4. BRANCHES DIRECTORY: live shops; the demo keeps its branch price switcher. */}
        {route === "branches" && !demoMode && <FlowerShopsSection variant="page" />}
        {route === "branches" && demoMode && (
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-lg)" }}>
            <h1 style={{ fontSize: "var(--text-3xl)" }}>Các chi nhánh FlowerChain</h1>
            <p style={{ margin: 0, fontSize: "var(--text-sm)", color: "var(--color-muted)" }}>
              Mỗi chi nhánh có kho hoa và bảng giá riêng.
            </p>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 320px), 1fr))",
                gap: "var(--grid-gap)",
              }}
            >
              {DEMO_BRANCHES.map((branch) => (
                <div
                  key={branch.id}
                  style={{
                    padding: "var(--space-lg)",
                    borderRadius: "var(--radius-card)",
                    border: "var(--rule-hair) solid var(--color-rule-2)",
                    backgroundColor: "var(--color-surface-elevated)",
                    display: "flex",
                    flexDirection: "column",
                    gap: "var(--space-xs)",
                  }}
                >
                  <div style={{ fontSize: "var(--text-xs)", color: "var(--color-muted)" }}>
                    Mã chi nhánh: {branch.code} · Bán kính giao hàng: {branch.maxDeliveryRadiusKm} km
                  </div>
                  <h3 style={{ fontSize: "var(--text-xl)" }}>{branch.name}</h3>
                  <p style={{ margin: 0, fontSize: "var(--text-sm)" }}>
                    {branch.streetAddress}, {branch.district}, {branch.city}
                  </p>
                  <div style={{ fontSize: "var(--text-xs)", color: "var(--color-muted)" }}>
                    Giờ mở cửa: {branch.operatingHours} · Điện thoại: {branch.phone}
                  </div>
                  <div style={{ marginTop: "var(--space-sm)" }}>
                    <Button
                      variant={selectedBranchId === branch.id ? "primary" : "secondary"}
                      onClick={() => {
                        setSelectedBranchId(branch.id);
                        setRoute("catalog");
                      }}
                    >
                      {selectedBranchId === branch.id
                        ? "Đang xem chi nhánh này"
                        : "Xem giá chi nhánh này"}
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 5. SHOPPING CART */}
        {demoMode && (route === "cart" || (route === "checkout" && !currentQuote)) && (
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-lg)" }}>
            <h1 style={{ fontSize: "var(--text-3xl)" }}>Giỏ hàng</h1>
            {cart.length === 0 ? (
              <StateFeedbackBlock
                state="empty"
                title="Giỏ hàng của bạn đang trống"
                message="Bạn hãy xem các mẫu hoa theo mùa và thêm hoa tươi vào giỏ."
                actionLabel="Xem các mẫu hoa"
                onAction={() => setRoute("catalog")}
              />
            ) : (
              <div
                style={{
                  border: "var(--rule-hair) solid var(--color-rule-2)",
                  borderRadius: "var(--radius-card)",
                  backgroundColor: "var(--color-surface-elevated)",
                  padding: "var(--space-lg)",
                  display: "flex",
                  flexDirection: "column",
                  gap: "var(--space-md)",
                }}
              >
                {cart.map((item) => {
                  const prod = allBranchProducts.find((p) => p.productId === item.productId);
                  const unitPrice = prod ? Number.parseFloat(prod.unitPrice) : 450000;
                  return (
                    <div
                      key={item.productId}
                      className="tabular-nums"
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        flexWrap: "wrap",
                        gap: "var(--space-sm)",
                        paddingBottom: "var(--space-sm)",
                        borderBottom: "var(--rule-hair) solid var(--color-rule)",
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 600, color: "var(--color-ink)" }}>{item.name}</div>
                        <div style={{ fontSize: "var(--text-xs)", color: "var(--color-muted)" }}>
                          SKU: {item.sku} · {formatVnd(unitPrice)} tại {selectedBranch.name}
                        </div>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: "var(--space-sm)" }}>
                        <Button
                          variant="secondary"
                          onClick={() =>
                            setCart((prev) =>
                              prev
                                .map((c) =>
                                  c.productId === item.productId
                                    ? { ...c, quantity: c.quantity - 1 }
                                    : c
                                )
                                .filter((c) => c.quantity > 0)
                            )
                          }
                        >
                          −
                        </Button>
                        <span style={{ minWidth: "28px", textAlign: "center", fontWeight: 600 }}>
                          {item.quantity}
                        </span>
                        <Button
                          variant="secondary"
                          onClick={() =>
                            setCart((prev) =>
                              prev.map((c) =>
                                c.productId === item.productId
                                  ? { ...c, quantity: c.quantity + 1 }
                                  : c
                              )
                            )
                          }
                        >
                          +
                        </Button>
                        <div style={{ minWidth: "130px", textAlign: "right", fontWeight: 600 }}>
                          {formatVnd(unitPrice * item.quantity)}
                        </div>
                      </div>
                    </div>
                  );
                })}

                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <Button variant="secondary" onClick={() => setRoute("catalog")}>
                    Tiếp tục chọn hoa
                  </Button>
                  <Button
                    variant="primary"
                    data-testid="proceed-to-checkout-btn"
                    onClick={() => setRoute("checkout")}
                  >
                    Đặt hàng
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* 6. CHECKOUT (REQ-005, REQ-006, REQ-012, REQ-013, REQ-014, REQ-017) */}
        {demoMode && route === "checkout" && currentQuote && (
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-lg)" }}>
            <h1 style={{ fontSize: "var(--text-3xl)" }}>Đặt hàng</h1>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 340px), 1fr))",
                gap: "var(--space-xl)",
                alignItems: "start",
              }}
            >
              {/* Left Column: Fulfilment & Recipient Details */}
              <div
                style={{
                  padding: "var(--space-lg)",
                  borderRadius: "var(--radius-card)",
                  border: "var(--rule-hair) solid var(--color-rule-2)",
                  backgroundColor: "var(--color-surface-elevated)",
                  display: "flex",
                  flexDirection: "column",
                  gap: "var(--space-md)",
                }}
              >
                <h2 style={{ fontSize: "var(--text-xl)" }}>1. Hình thức nhận hàng</h2>
                <FulfilmentModeSwitcher
                  mode={fulfilmentType}
                  onChangeMode={(m) => {
                    setFulfilmentType(m);
                    setPriceDifferenceConfirmed(false);
                  }}
                />

                {fulfilmentType === "DELIVERY" ? (
                  <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-sm)" }}>
                    <div
                      style={{
                        padding: "var(--space-sm)",
                        borderRadius: "var(--radius-card)",
                        backgroundColor: "var(--tint-moss)",
                        fontSize: "var(--text-xs)",
                        color: "var(--color-ink)",
                      }}
                    >
                      {/* REQ-012, REQ-014: the server picks the processing branch; the browser cannot choose it. */}
                      Hệ thống tự chọn chi nhánh xử lý theo khoảng cách và số hàng còn lại. Với đơn
                      giao tận nơi, bạn không cần chọn chi nhánh.
                    </div>

                    <FormField
                      id="delivery-zone-preset"
                      label="Vị trí giao hàng mẫu (chỉ dùng trong bản demo)"
                    >
                      <select
                        id="delivery-zone-preset"
                        data-testid="delivery-zone-preset-select"
                        className="fc-input"
                        value={deliveryZonePreset}
                        onChange={(e) => {
                          setDeliveryZonePreset(
                            e.target.value as "NEAR_D1" | "NEAR_BT" | "OUT_OF_RANGE"
                          );
                          setPriceDifferenceConfirmed(false);
                        }}
                      >
                        <option value="NEAR_D1">
                          Địa chỉ ở Quận 1 (10.7735, 106.7032), gần FlowerChain Quận 1 nhất
                        </option>
                        <option value="NEAR_BT">
                          Địa chỉ ở Bình Thạnh (10.7995, 106.7060), gần FlowerChain Bình Thạnh nhất
                        </option>
                        <option value="OUT_OF_RANGE">
                          Ngoài phạm vi giao hàng (11.5500, 107.2500), báo lỗi 422
                        </option>
                      </select>
                    </FormField>

                    <FormField id="checkout-street" label="Địa chỉ giao hàng">
                      <input
                        id="checkout-street"
                        className="fc-input"
                        value={streetAddress}
                        onChange={(e) => setStreetAddress(e.target.value)}
                      />
                    </FormField>

                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "var(--space-sm)" }}>
                      <FormField id="checkout-district" label="Quận/huyện">
                        <input
                          id="checkout-district"
                          className="fc-input"
                          value={district}
                          onChange={(e) => setDistrict(e.target.value)}
                        />
                      </FormField>
                      <FormField id="checkout-city" label="Tỉnh/thành phố">
                        <input
                          id="checkout-city"
                          className="fc-input"
                          value={city}
                          onChange={(e) => setCity(e.target.value)}
                        />
                      </FormField>
                    </div>
                  </div>
                ) : (
                  <FormField
                    id="pickup-branch-select"
                    label="Chi nhánh nhận hàng"
                  >
                    <select
                      id="pickup-branch-select"
                      data-testid="pickup-branch-select"
                      className="fc-input"
                      value={pickupBranchId}
                      onChange={(e) => {
                        setPickupBranchId(e.target.value);
                        setPriceDifferenceConfirmed(false);
                      }}
                    >
                      {DEMO_BRANCHES.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name} — {b.streetAddress} ({b.operatingHours})
                        </option>
                      ))}
                    </select>
                  </FormField>
                )}

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "var(--space-sm)" }}>
                  <FormField id="recipient-name" label="Họ và tên người nhận">
                    <input
                      id="recipient-name"
                      className="fc-input"
                      value={recipientName}
                      onChange={(e) => setRecipientName(e.target.value)}
                    />
                  </FormField>
                  <FormField id="recipient-phone" label="Số điện thoại người nhận">
                    <input
                      id="recipient-phone"
                      className="fc-input"
                      value={recipientPhone}
                      onChange={(e) => setRecipientPhone(e.target.value)}
                    />
                  </FormField>
                </div>

                <FormField id="payment-method-select" label="2. Phương thức thanh toán">
                  <select
                    id="payment-method-select"
                    className="fc-input"
                    value={paymentMethod}
                    onChange={(e) =>
                      setPaymentMethod(
                        e.target.value as "ONLINE_GATEWAY" | "COD" | "PAY_AT_PICKUP"
                      )
                    }
                  >
                    {/* REQ-009, REQ-010: an online payment counts only after the server verifies the webhook. */}
                    <option value="ONLINE_GATEWAY">{paymentMethodLabel("ONLINE_GATEWAY")}</option>
                    <option value="COD">{paymentMethodLabel("COD")}</option>
                    <option value="PAY_AT_PICKUP">{paymentMethodLabel("PAY_AT_PICKUP")}</option>
                  </select>
                </FormField>
              </div>

              {/* Right Column: Server Quote, Assigned Branch & Price Reconciliation */}
              <div
                style={{
                  padding: "var(--space-lg)",
                  borderRadius: "var(--radius-card)",
                  border: "var(--rule-hair) solid var(--color-rule-2)",
                  backgroundColor: "var(--color-surface-elevated)",
                  display: "flex",
                  flexDirection: "column",
                  gap: "var(--space-md)",
                }}
              >
                <h2 style={{ fontSize: "var(--text-xl)" }}>
                  {/* REQ-005, REQ-006: the server quote names the processing branch and snapshots prices. */}
                  Báo giá & chi nhánh xử lý
                </h2>

                <div
                  data-testid="allocated-processing-branch"
                  style={{
                    padding: "var(--space-sm) var(--space-md)",
                    borderRadius: "var(--radius-card)",
                    backgroundColor: "var(--color-paper-2)",
                    border: "var(--rule-hair) solid var(--color-rule)",
                  }}
                >
                  <div style={{ fontSize: "var(--text-xs)", color: "var(--color-muted)" }}>
                    Chi nhánh xử lý:
                  </div>
                  <div style={{ fontSize: "var(--text-base)", fontWeight: 600, color: "var(--color-ink)" }}>
                    {currentQuote.processingBranchName}
                  </div>
                </div>

                <CheckoutPriceReconciliationNotice
                  browsingBranchName={selectedBranch.name}
                  quote={currentQuote}
                  confirmed={priceDifferenceConfirmed}
                  onToggleConfirmed={setPriceDifferenceConfirmed}
                />

                <div className="tabular-nums" style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                  {currentQuote.lines.map((line) => (
                    <div
                      key={line.productId}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        fontSize: "var(--text-sm)",
                        paddingBottom: "6px",
                        borderBottom: "var(--rule-hair) solid var(--color-rule)",
                      }}
                    >
                      <span>
                        {line.productNameSnapshot} ({line.skuSnapshot}) × {line.quantity}
                      </span>
                      <span style={{ fontWeight: 500 }}>{formatVnd(line.lineTotalSnapshot)}</span>
                    </div>
                  ))}
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "var(--text-sm)" }}>
                    <span>Tạm tính</span>
                    <span>{formatVnd(currentQuote.itemsSubtotal)}</span>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "var(--text-sm)" }}>
                    <span>Phí giao hàng</span>
                    <span>{formatVnd(currentQuote.deliveryFee)}</span>
                  </div>
                  <div
                    data-testid="checkout-quote-total"
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      fontSize: "var(--text-xl)",
                      fontWeight: 600,
                      color: "var(--color-ink)",
                      paddingTop: "8px",
                      borderTop: "var(--rule-hair) solid var(--color-rule-2)",
                    }}
                  >
                    <span>Tổng cộng</span>
                    <span>{formatVnd(currentQuote.totalAmount)}</span>
                  </div>
                </div>

                <Button
                  variant="primary"
                  data-testid="place-order-submit-btn"
                  disabled={
                    currentQuote.priceChangedFromBrowsingBranch && !priceDifferenceConfirmed
                  }
                  onClick={handlePlaceOrder}
                >
                  Đặt hàng · {formatVnd(currentQuote.totalAmount)}
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* 7. PAYMENT WEBHOOK VERIFICATION SCREEN (REQ-009, UI-AC-06). Live: the gateway return page (TASK-044). */}
        {route === "payment-status" && !demoMode && (
          <LivePaymentStatus onOpenOrders={() => setRoute("orders")} onContinueShopping={() => setRoute("catalog")} />
        )}
        {route === "payment-status" && demoMode && (
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-lg)" }}>
            <div
              data-testid="payment-webhook-verification-box"
              style={{
                padding: "var(--space-xl)",
                borderRadius: "var(--radius-card)",
                border: "var(--rule-hair) solid var(--color-rule-2)",
                backgroundColor: "var(--color-surface-elevated)",
                display: "flex",
                flexDirection: "column",
                gap: "var(--space-md)",
              }}
            >
              {/* REQ-009: a browser redirect never proves payment; only the server-verified webhook does. */}
              <h1 style={{ fontSize: "var(--text-2xl)" }}>
                {selectedOrder.paymentStatus === "PAID"
                  ? "Máy chủ đã xác nhận thanh toán"
                  : "Đang chờ máy chủ xác nhận thanh toán"}
              </h1>
              <p style={{ margin: 0, fontSize: "var(--text-sm)" }}>
                Việc trình duyệt quay về trang này chưa chứng minh bạn đã thanh toán. Đơn{" "}
                <strong>{selectedOrder.orderNumber}</strong> ở trạng thái{" "}
                <strong>{paymentStatusLabel(selectedOrder.paymentStatus)}</strong> cho tới khi máy chủ
                xác minh thông báo có chữ ký từ cổng thanh toán.
              </p>

              <div style={{ display: "flex", gap: "var(--space-sm)", flexWrap: "wrap" }}>
                {selectedOrder.paymentStatus !== "PAID" && (
                  <Button
                    variant="primary"
                    data-testid="simulate-verified-webhook-btn"
                    onClick={handleSimulateVerifiedServerWebhook}
                  >
                    Mô phỏng thông báo thanh toán có chữ ký
                  </Button>
                )}
                <Button variant="secondary" onClick={() => setRoute("order-detail")}>
                  Xem biên nhận đơn hàng
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* 8. ORDER TRACKING & SNAPSHOT RECEIPT (REQ-005, REQ-006, UI-AC-05) */}
        {route === "order-detail" && (
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-lg)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h1 style={{ fontSize: "var(--text-3xl)" }}>
                Theo dõi đơn hàng
              </h1>
              <Button variant="secondary" onClick={() => setRoute("orders")}>
                Xem tất cả đơn hàng
              </Button>
            </div>

            <OrderStatusTimeline
              status={selectedOrder.status}
              fulfilmentType={selectedOrder.fulfilmentType}
            />

            <OrderSnapshotReceiptTable
              orderNumber={selectedOrder.orderNumber}
              processingBranchName={
                DEMO_BRANCHES.find((b) => b.id === selectedOrder.processingBranchId)?.name ??
                selectedOrder.processingBranchId
              }
              fulfilmentType={selectedOrder.fulfilmentType}
              lines={selectedOrder.lines}
              itemsSubtotal={selectedOrder.itemsSubtotal}
              deliveryFee={selectedOrder.deliveryFee}
              totalAmount={selectedOrder.totalAmount}
            />

            {(selectedOrder.status === "PENDING_PAYMENT" ||
              selectedOrder.status === "CONFIRMED") && (
              <div>
                <Button
                  variant="danger"
                  onClick={() => handleCancelOrder(selectedOrder.id)}
                >
                  Hủy đơn trước khi cửa hàng chuẩn bị hoa
                </Button>
              </div>
            )}
          </div>
        )}

        {/* 9. ORDER HISTORY */}
        {route === "orders" && !demoMode && (
          <LiveOrdersPage
            session={customerSession}
            onSessionChange={setCustomerSession}
            onGoOrderDelivery={() => setRoute("order-delivery")}
          />
        )}
        {route === "orders" && demoMode && (
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-lg)" }}>
            <h1 style={{ fontSize: "var(--text-3xl)" }}>Lịch sử đơn hàng</h1>
            <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-md)" }}>
              {orders.map((ord) => {
                const branchName =
                  DEMO_BRANCHES.find((b) => b.id === ord.processingBranchId)?.name ??
                  ord.processingBranchId;
                return (
                  <div
                    key={ord.id}
                    className="tabular-nums"
                    style={{
                      padding: "var(--space-md) var(--space-lg)",
                      borderRadius: "var(--radius-card)",
                      border: "var(--rule-hair) solid var(--color-rule-2)",
                      backgroundColor: "var(--color-surface-elevated)",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      flexWrap: "wrap",
                      gap: "var(--space-sm)",
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 600, color: "var(--color-ink)" }}>
                        {ord.orderNumber} · {orderStatusLabel(ord.status)} ({paymentStatusLabel(ord.paymentStatus)})
                      </div>
                      <div style={{ fontSize: "var(--text-xs)", color: "var(--color-muted)" }}>
                        Chi nhánh xử lý: {branchName} · Hình thức nhận hàng: {fulfilmentLabel(ord.fulfilmentType)}
                      </div>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: "var(--space-md)" }}>
                      <span style={{ fontWeight: 600 }}>{formatVnd(ord.totalAmount)}</span>
                      <Button
                        variant="secondary"
                        onClick={() => {
                          setSelectedOrderId(ord.id);
                          setRoute("order-detail");
                        }}
                      >
                        Xem biên nhận
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* 10. CUSTOMER ACCOUNT */}
        {route === "account" && !demoMode && (
          <LiveAccountPage
            session={customerSession}
            onSessionChange={setCustomerSession}
            onOpenOrders={() => setRoute("orders")}
          />
        )}
        {route === "account" && demoMode && (
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-lg)" }}>
            <h1 style={{ fontSize: "var(--text-3xl)" }}>Thông tin tài khoản & địa chỉ</h1>
            <div
              style={{
                padding: "var(--space-lg)",
                borderRadius: "var(--radius-card)",
                border: "var(--rule-hair) solid var(--color-rule-2)",
                backgroundColor: "var(--color-surface-elevated)",
              }}
            >
              <h3 style={{ fontSize: "var(--text-xl)" }}>Nguyễn Thị Lan</h3>
              <p style={{ fontSize: "var(--text-sm)", color: "var(--color-muted)" }}>
                lan.nguyen@example.com · 0909123456
              </p>
              <p style={{ fontSize: "var(--text-sm)", margin: 0 }}>
                Địa chỉ giao hàng mặc định: 123 Nguyễn Huệ, Quận 1, TP. Hồ Chí Minh
              </p>
            </div>
          </div>
        )}

        {/* 11. WISHLIST */}
        {route === "wishlist" && !demoMode && (
          <LiveWishlistPage
            shops={homeShops}
            selectedBranchId={liveBranchId}
            onSelectBranch={setLiveBranchId}
            wishlistIds={wishlistIds}
            onToggleWishlist={handleToggleWishlist}
            onOpenProduct={(targetSku) => setRoute("product-detail", targetSku)}
            onBackToCatalog={() => setRoute("catalog")}
            cart={liveCart}
          />
        )}
        {route === "wishlist" && demoMode && (
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-lg)" }}>
            <h1 style={{ fontSize: "var(--text-3xl)" }}>
              Mẫu hoa đã lưu, giá tại {selectedBranch.name}
            </h1>
            {savedProducts.length === 0 ? (
              <StateFeedbackBlock
                state="empty"
                title="Bạn chưa lưu mẫu hoa nào"
                message="Khi xem hoa, bạn hãy lưu những mẫu mình thích để so sánh giá giữa các chi nhánh."
                actionLabel="Xem danh mục hoa"
                onAction={() => setRoute("catalog")}
              />
            ) : (
              <div className="shop-product-grid">{renderProducts(savedProducts)}</div>
            )}
          </div>
        )}

        {/* 12. PROMOTIONS */}
        {route === "promotions" && (
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-lg)" }}>
            <h1 style={{ fontSize: "var(--text-3xl)" }}>Tin mùa hoa & ưu đãi</h1>
            <div
              style={{
                padding: "var(--space-lg)",
                borderRadius: "var(--radius-card)",
                border: "var(--rule-hair) solid var(--color-rule-2)",
                backgroundColor: "var(--color-surface-elevated)",
              }}
            >
              {/* REQ-016 */}
              <h3 style={{ fontSize: "var(--text-xl)" }}>Tuần lễ hồng Đà Lạt vào mùa</h3>
              <p style={{ fontSize: "var(--text-sm)" }}>
                Mỗi sáng, hoa cắt từ các vườn Đà Lạt được đưa thẳng về cửa hàng Quận 1, Bình Thạnh
                và Thảo Điền.
              </p>
            </div>
          </div>
        )}

        {/* 13. SUPPORT */}
        {route === "support" && (
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-lg)" }}>
            <h1 style={{ fontSize: "var(--text-3xl)" }}>Chăm sóc hoa & hỗ trợ khách hàng</h1>
            <div
              style={{
                padding: "var(--space-lg)",
                borderRadius: "var(--radius-card)",
                border: "var(--rule-hair) solid var(--color-rule-2)",
                backgroundColor: "var(--color-surface-elevated)",
                display: "flex",
                flexDirection: "column",
                gap: "var(--space-sm)",
              }}
            >
              <h2 style={{ fontSize: "var(--text-xl)" }}>Cách chăm sóc cành hoa</h2>
              <p style={{ margin: 0, fontSize: "var(--text-sm)" }}>
                Hai ngày một lần, bạn cắt vát 2 cm ở gốc mỗi cành (góc 45 độ) dưới vòi nước mát, và để
                hoa tránh nắng chiều chiếu trực tiếp.
              </p>
              {storefrontContactPhone && (
                <a
                  className="fc-btn fc-btn-primary shop-contact-phone"
                  href={`tel:${storefrontContactPhone}`}
                  onClick={trackGoogleAdsCallClick}
                >
                  Gọi FlowerChain
                </a>
              )}
            </div>
          </div>
        )}
        </div>
      </main>

      <footer className="shop-footer">
        <div className="shop-wrap">
          <div className="shop-footer-inner">
            <div className="shop-footer-brand">
              <StorefrontWordmark onClick={() => setRoute("home")} />
              <p>Hoa theo mùa từ chính các cửa hàng của chúng tôi.</p>
            </div>
            <nav className="shop-footer-links" aria-label="Liên kết cuối trang">
              {links.map(([target, label]) => (
                <ShopLink key={target} path={pathForStorefrontRoute(target)} onFollow={() => setRoute(target)}>
                  <span>{label}</span>
                </ShopLink>
              ))}
            </nav>
          </div>
          <div className="shop-footer-meta">
            <span className="shop-footer-currency">Giá tính bằng đồng Việt Nam (₫)</span>
            <div className="shop-footer-utilities">
              {!isLiveOrder && <StorefrontAdsPreferences publicPage={isPublicPage} />}
              <details className="shop-footer-photography">
                <summary>Ảnh minh họa</summary>
                <div className="shop-photo-credits">
                  <a href="https://www.pexels.com/photo/red-roses-in-a-vase-10781678/">Skyler Ewing</a>
                  <a href="https://unsplash.com/photos/a-bouquet-of-red-roses-with-green-leaves-2-1f9wyjES0">Aleyna Çatak</a>
                  <a href="https://unsplash.com/photos/white-lilies-in-glass-bottle-PKwAVpF2C6c">nilufar nattaq</a>
                  <a href="https://unsplash.com/photos/a-bouquet-of-blue-hydrangeas-in-a-green-vase-sYzGJbdr7Ow">Aurora Song</a>
                  <a href="https://unsplash.com/photos/a-white-flower-in-a-white-vase-on-a-wooden-table-mpwgDSvM1Xs">Yuliia Dementsova</a>
                </div>
              </details>
            </div>
          </div>
        </div>
      </footer>
      {!demoMode && (
        <LiveCartDrawer
          open={cartDrawerOpen}
          onClose={() => setCartDrawerOpen(false)}
          cart={liveCart}
          onCheckout={() => setRoute("order-delivery")}
        />
      )}
      <SpotlightPalette
        open={spotlightOpen}
        onClose={() => setSpotlightOpen(false)}
        onOpenProduct={(targetSku) => setRoute("product-detail", targetSku)}
        onNavigate={(path) => {
          const loc = getStorefrontLocation(path);
          setRoute(loc.route, loc.sku);
        }}
        onInspect3D={(targetSku) => setStudioSku(targetSku)}
      />
    </div>
  );
}
