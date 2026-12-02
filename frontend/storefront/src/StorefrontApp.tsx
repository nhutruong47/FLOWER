import { useEffect, useMemo, useState, type AnchorHTMLAttributes, type ReactNode } from "react";
import {
  Button,
  calculateDemoOrderQuote,
  DEMO_BRANCHES,
  DEMO_CATEGORIES,
  DEMO_ORDERS,
  formatVnd,
  FormField,
  getStorefrontProductsForBranch,
  OrderDetailResponse,
  OrderQuoteResponse,
  OrderSnapshotReceiptTable,
  OrderStatusTimeline,
  ProblemAlertBanner,
  ProblemDetail,
  PublicBranchResponse,
  StateFeedbackBlock,
  StorefrontProductResponse,
} from "@flowerchain/shared";
import { FloralHeroArtwork } from "./FloralHeroArtwork";
import { LiveCollectionSection, useHomeCollection, type OrderLinkRenderer } from "./HomeCollection";
import { ClosingSection, DeliveryStepsSection, FlowerShopsSection, OrderQuestionsSection } from "./HomeLandingSections";
import { useLiveBranches } from "./liveStorefront";
import { useCustomerSession, useLiveCart } from "./liveCartAndAuth";
import { LiveDeliveryOrder } from "./LiveDeliveryOrder";
import {
  LiveAccountPage,
  LiveCartDrawer,
  LiveCatalogPage,
  LiveOrdersPage,
  LiveProductDetailPage,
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
  ["catalog", "Shop bouquets"],
  ["branches", "Our branches"],
  ["promotions", "Seasonal notes"],
  ["support", "Flower care"],
  ["order-delivery", "Order delivery"],
  ["orders", "My orders"],
  ["account", "Account"],
] as const satisfies readonly (readonly [StorefrontRoute, string])[];

const demoOnlyRoutes: ReadonlySet<StorefrontRoute> = new Set(["payment-status", "order-detail"]);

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
    <ShopLink path="/" className="shop-wordmark" onFollow={onClick} aria-label="FlowerChain home">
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
      <label htmlFor="storefront-branch-selector">Shop by branch</label>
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
        aria-label={`View ${product.name}`}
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
        aria-label={`Wishlist ${product.name}`}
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
          {product.inStock ? `${product.availableStock} available here` : "Out of stock at this branch"}
        </span>
        <div className="shop-product-purchase">
          <div className="shop-product-price tabular-nums" data-testid={`product-price-${product.sku}`}>
            {formatVnd(product.unitPrice)}
          </div>
          {onAddToCart ? (
            <Button variant="secondary" disabled={!product.inStock} onClick={() => onAddToCart(product)}>
              {product.inStock ? "Add to bag" : "Unavailable here"}
            </Button>
          ) : (
            <ShopLink path="/order-delivery" className="fc-btn fc-btn-secondary" onFollow={onOrderDelivery}>
              Check live stock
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
      aria-label="Fulfilment method"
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
        <div style={{ fontWeight: 600, fontSize: "var(--text-sm)" }}>
          Home delivery (Automatic nearest stocked branch)
        </div>
        <div style={{ fontSize: "var(--text-xs)", color: "var(--color-muted)" }}>
          System assigns the closest branch with full stock (REQ-014)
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
        <div style={{ fontWeight: 600, fontSize: "var(--text-sm)" }}>
          In-store pickup (Choose your collection shop)
        </div>
        <div style={{ fontSize: "var(--text-xs)", color: "var(--color-muted)" }}>
          Collect directly from an active stocked branch (REQ-013)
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
      <strong style={{ fontSize: "var(--text-sm)" }}>
        Branch price reconciliation required (REQ-004 / REQ-017)
      </strong>
      <p style={{ margin: 0, fontSize: "var(--text-sm)", color: "var(--color-ink-2)" }}>
        You browsed prices under <strong>{browsingBranchName}</strong>, while your order will be
        fulfilled by <strong>{quote.processingBranchName}</strong> (nearest active branch holding
        full stock for your items). That branch has a different price schedule.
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
        I confirm the updated total of {formatVnd(quote.totalAmount)} from{" "}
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
  const homeShops = useLiveBranches(!demoMode && (route === "home" || route === "catalog" || route === "product-detail"));
  const liveCart = useLiveCart();
  const { session: customerSession, setSession: setCustomerSession } = useCustomerSession();
  const [liveBranchId, setLiveBranchId] = useState<string | null>(null);
  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);
  const homeCollection = useHomeCollection(homeShops, route === "home" && !demoMode);
  const [selectedBranchId, setSelectedBranchId] = useState<string>(DEMO_BRANCHES[0].id);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [wishlistIds, setWishlistIds] = useState<string[]>([
    "550e8400-e29b-41d4-a716-446655440010",
  ]);
  const [cart, setCart] = useState<CartLine[]>([
    {
      productId: "550e8400-e29b-41d4-a716-446655440010",
      sku: "RRB-01",
      name: "Da Lat Crimson Garden Rose Bouquet",
      quantity: 2,
    },
  ]);

  // Checkout state
  const [fulfilmentType, setFulfilmentType] = useState<"DELIVERY" | "PICKUP">("DELIVERY");
  const [pickupBranchId, setPickupBranchId] = useState<string>(DEMO_BRANCHES[0].id);
  const [deliveryZonePreset, setDeliveryZonePreset] = useState<"NEAR_D1" | "NEAR_BT" | "OUT_OF_RANGE">("NEAR_D1");
  const [recipientName, setRecipientName] = useState<string>("Nguyen Thi Lan");
  const [recipientPhone, setRecipientPhone] = useState<string>("0909123456");
  const [streetAddress, setStreetAddress] = useState<string>("123 Dien Bien Phu");
  const [district, setDistrict] = useState<string>("Binh Thanh");
  const [city, setCity] = useState<string>("Ho Chi Minh City");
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
        errors: {
          recipientName: "Recipient name is required",
          recipientPhone: "Recipient phone is required",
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
      <a className="shop-skip" href="#shop-content">Skip to content</a>
      <header className="shop-header">
        <div className="shop-wrap shop-header-inner">
          <StorefrontWordmark onClick={() => setRoute("home")} />
          <nav className="shop-desktop-nav" aria-label="Storefront navigation">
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
                <span className="shop-menu-wide">More</span>
              </summary>
              <nav className="shop-menu-panel" aria-label="More storefront pages">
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
                  Saved arrangements
                </button>
              </nav>
            </details>
            <button
              type="button"
              className="shop-saved-button"
              aria-label={`Saved arrangements (${wishlistIds.length})`}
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
                <>Bag <span className="shop-bag-count" aria-live="polite">{totalBagCount}</span></>
              ) : liveCart.totalCount > 0 ? (
                <>Giỏ hàng <span className="shop-bag-count" aria-live="polite">{liveCart.totalCount}</span></>
              ) : (
                "Đặt giao hoa"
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
            initialCart={liveCart.items}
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
            <h1>Page not found</h1>
            <p>Browse seasonal bouquets or find a FlowerChain branch near you.</p>
            <ShopLink path="/bouquets" className="fc-btn fc-btn-primary" onFollow={() => setRoute("catalog")}>
              Browse bouquets
            </ShopLink>
          </section>
        )}

        {route === "home" && (
          <>
            <HomeHero>
              <div className="shop-wrap shop-hero-inner">
                <div className="shop-hero-copy">
                  <p className="shop-hero-location">Cash on delivery</p>
                  <h1 id="shop-hero-title">
                    <span className="shop-hero-line"><span>Flowers for</span></span>{" "}
                    <span className="shop-hero-line"><em>the occasion.</em></span>
                  </h1>
                  <p className="shop-hero-description">Seasonal bouquets and arrangements from our own flower shops. Order for delivery and pay in cash when your flowers arrive.</p>
                  <div className="shop-hero-actions">
                    <ShopLink path="/order-delivery" className="fc-btn fc-btn-primary" onFollow={() => setRoute("order-delivery")}>
                      Order delivery <span aria-hidden="true">→</span>
                    </ShopLink>
                    <ShopLink path="/bouquets" className="shop-text-button" onFollow={() => setRoute("catalog")}>
                      Browse bouquets <span aria-hidden="true">→</span>
                    </ShopLink>
                  </div>
                </div>
                <FloralHeroArtwork />
              </div>
            </HomeHero>

            {demoMode ? (
              <section className="shop-wrap shop-collection" aria-labelledby="shop-collection-title">
                <div className="shop-section-head">
                  <div>
                    <h2 id="shop-collection-title">The seasonal <em>collection</em></h2>
                    <p>Choose a branch to see its prices and availability.</p>
                  </div>
                  {branchSelector}
                </div>
                <div className="shop-product-grid">{renderProducts(allBranchProducts)}</div>
              </section>
            ) : (
              <LiveCollectionSection collection={homeCollection} renderOrderLink={renderOrderLink} />
            )}

            <DeliveryStepsSection
              action={
                <ShopLink path="/order-delivery" className="fc-btn fc-btn-primary" onFollow={() => setRoute("order-delivery")}>
                  Order delivery <span aria-hidden="true">→</span>
                </ShopLink>
              }
            />
            <FlowerShopsSection branches={demoMode ? DEMO_BRANCHES : undefined} source={demoMode ? undefined : homeShops} />
            <OrderQuestionsSection />
            <ClosingSection action={renderOrderLink({ className: "fc-btn fc-btn-primary", children: <>Order delivery <span aria-hidden="true">→</span></> })} />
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
          />
        )}
        {route === "catalog" && demoMode && (
          <section className="shop-catalog" aria-labelledby="shop-catalog-title">
            <div className="shop-catalog-head">
              <div>
                <h1 id="shop-catalog-title">Bouquets &amp; <em>arrangements</em></h1>
                <p>{demoMode ? `Prices and availability at ${selectedBranch.name}.` : "Browse seasonal examples here, then choose from current shop stock when you order."}</p>
                {!demoMode && <ShopLink path="/order-delivery" className="fc-btn fc-btn-primary" onFollow={() => setRoute("order-delivery")}>
                  Order from live stock
                </ShopLink>}
              </div>
              <div className="shop-catalog-fields">
                <div className="shop-catalog-search">
                  <FormField id="catalog-search-input" label="Search bouquets by flower or SKU">
                    <input
                      id="catalog-search-input"
                      className="fc-input"
                      type="search"
                      placeholder="e.g. Rose, Lily, RRB-01"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                    />
                  </FormField>
                </div>
                {branchSelector}
              </div>
            </div>

            <div className="shop-catalog-toolbar">
              <div className="shop-catalog-filters" role="group" aria-label="Filter by arrangement type">
                <Button
                  variant={selectedCategoryId === "" ? "primary" : "secondary"}
                  aria-pressed={selectedCategoryId === ""}
                  onClick={() => setSelectedCategoryId("")}
                >
                  All arrangements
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
                {catalogProducts.length} {catalogProducts.length === 1 ? "arrangement" : "arrangements"}
              </p>
            </div>

            {catalogProducts.length === 0 ? (
              <StateFeedbackBlock
                state="empty"
                title="No arrangements match your filter"
                message="Try clearing your search query or switching to another product category."
                actionLabel="Reset filters"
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
          />
        )}
        {route === "product-detail" && demoMode && (
          <div>
            {!activeProduct ? (
              <StateFeedbackBlock
                state="empty"
                title="Select a bouquet to inspect"
                message="Return to the catalog to view bouquet details and cross-branch availability."
                actionLabel="Back to catalog"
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
                    SKU: {activeProduct.sku} · Unit: {activeProduct.unitLabel ?? "BOUQUET"}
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
                      Price at {selectedBranch.name}:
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
                        ? `${activeProduct.availableStock} units available at this branch`
                        : "Currently out of stock at this branch"}
                    </div>
                  </div>

                  <div style={{ display: "flex", gap: "var(--space-sm)" }}>
                    {demoMode ? (
                      <Button variant="primary" disabled={!activeProduct.inStock} onClick={() => handleAddToCart(activeProduct)}>
                        Add to bag
                      </Button>
                    ) : (
                      <ShopLink path="/order-delivery" className="fc-btn fc-btn-primary" onFollow={() => setRoute("order-delivery")}>
                        Check live stock
                      </ShopLink>
                    )}
                    <Button variant="secondary" onClick={() => setRoute("catalog")}>
                      Back to catalog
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
                      Price & stock across all active branches (REQ-002, REQ-004)
                    </h2>
                    <table
                      className="tabular-nums"
                      style={{ width: "100%", borderCollapse: "collapse", fontSize: "var(--text-sm)" }}
                    >
                      <thead>
                        <tr style={{ borderBottom: "var(--rule-hair) solid var(--color-rule-2)", textAlign: "left" }}>
                          <th style={{ padding: "8px 4px" }}>Branch</th>
                          <th style={{ padding: "8px 4px", textAlign: "right" }}>Branch price</th>
                          <th style={{ padding: "8px 4px", textAlign: "right" }}>Available stock</th>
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
                                {snap ? formatVnd(snap.unitPrice) : "—"}
                              </td>
                              <td style={{ padding: "8px 4px", textAlign: "right" }}>
                                {snap ? `${snap.availableStock} units` : "0"}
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
            <h1 style={{ fontSize: "var(--text-3xl)" }}>Our flower shop branches</h1>
            <p style={{ margin: 0, fontSize: "var(--text-sm)", color: "var(--color-muted)" }}>
              Every branch holds its own physical flower inventory and branch price schedule.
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
                    Branch code: {branch.code} · Delivery radius: {branch.maxDeliveryRadiusKm} km
                  </div>
                  <h3 style={{ fontSize: "var(--text-xl)" }}>{branch.name}</h3>
                  <p style={{ margin: 0, fontSize: "var(--text-sm)" }}>
                    {branch.streetAddress}, {branch.district}, {branch.city}
                  </p>
                  <div style={{ fontSize: "var(--text-xs)", color: "var(--color-muted)" }}>
                    Hours: {branch.operatingHours} · Phone: {branch.phone}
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
                        ? "Currently viewing this branch"
                        : "Shop this branch's prices"}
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
            <h1 style={{ fontSize: "var(--text-3xl)" }}>Shopping bag</h1>
            {cart.length === 0 ? (
              <StateFeedbackBlock
                state="empty"
                title="Your flower bag is empty"
                message="Browse our seasonal arrangements to add fresh stems to your bag."
                actionLabel="Browse bouquets"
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
                          SKU: {item.sku} · {formatVnd(unitPrice)} at {selectedBranch.name}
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
                    Continue shopping
                  </Button>
                  <Button
                    variant="primary"
                    data-testid="proceed-to-checkout-btn"
                    onClick={() => setRoute("checkout")}
                  >
                    Proceed to checkout
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* 6. CHECKOUT (REQ-005, REQ-006, REQ-012, REQ-013, REQ-014, REQ-017) */}
        {demoMode && route === "checkout" && currentQuote && (
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-lg)" }}>
            <h1 style={{ fontSize: "var(--text-3xl)" }}>Checkout & branch allocation</h1>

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
                <h2 style={{ fontSize: "var(--text-xl)" }}>1. Fulfilment method (REQ-013)</h2>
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
                      Automatic branch allocation (REQ-012, REQ-014): The fulfilling branch is
                      resolved on the server by distance and stock availability—no manual fulfilling
                      branch selection is permitted for delivery orders.
                    </div>

                    <FormField
                      id="delivery-zone-preset"
                      label="Delivery destination coordinates preset (Demo test selector)"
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
                          District 1 address (10.7735, 106.7032 — closest to District 1 Flagship)
                        </option>
                        <option value="NEAR_BT">
                          Binh Thanh address (10.7995, 106.7060 — closest to Binh Thanh Branch)
                        </option>
                        <option value="OUT_OF_RANGE">
                          Outside coverage radius (11.5500, 107.2500 — triggers 422 Problem Details)
                        </option>
                      </select>
                    </FormField>

                    <FormField id="checkout-street" label="Delivery street address">
                      <input
                        id="checkout-street"
                        className="fc-input"
                        value={streetAddress}
                        onChange={(e) => setStreetAddress(e.target.value)}
                      />
                    </FormField>

                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "var(--space-sm)" }}>
                      <FormField id="checkout-district" label="District">
                        <input
                          id="checkout-district"
                          className="fc-input"
                          value={district}
                          onChange={(e) => setDistrict(e.target.value)}
                        />
                      </FormField>
                      <FormField id="checkout-city" label="City">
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
                    label="Select active pickup branch with stock (REQ-013)"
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
                  <FormField id="recipient-name" label="Recipient full name">
                    <input
                      id="recipient-name"
                      className="fc-input"
                      value={recipientName}
                      onChange={(e) => setRecipientName(e.target.value)}
                    />
                  </FormField>
                  <FormField id="recipient-phone" label="Recipient phone">
                    <input
                      id="recipient-phone"
                      className="fc-input"
                      value={recipientPhone}
                      onChange={(e) => setRecipientPhone(e.target.value)}
                    />
                  </FormField>
                </div>

                <FormField id="payment-method-select" label="2. Payment method (REQ-009, REQ-010)">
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
                    <option value="ONLINE_GATEWAY">
                      Online payment gateway (Server HMAC webhook verified)
                    </option>
                    <option value="COD">Cash on delivery (COD)</option>
                    <option value="PAY_AT_PICKUP">Pay at store counter on pickup</option>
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
                  Server quote & processing branch (REQ-005, REQ-006)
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
                    Allocated processing branch:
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
                    <span>Items subtotal</span>
                    <span>{formatVnd(currentQuote.itemsSubtotal)}</span>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "var(--text-sm)" }}>
                    <span>Delivery fee</span>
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
                    <span>Total to pay</span>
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
                  Place order · {formatVnd(currentQuote.totalAmount)}
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* 7. PAYMENT WEBHOOK VERIFICATION SCREEN (REQ-009, UI-AC-06) */}
        {route === "payment-status" && (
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
              <h1 style={{ fontSize: "var(--text-2xl)" }}>
                {selectedOrder.paymentStatus === "PAID"
                  ? "Payment verified by server webhook"
                  : "Awaiting server payment verification (REQ-009)"}
              </h1>
              <p style={{ margin: 0, fontSize: "var(--text-sm)" }}>
                Browser redirects are never trusted as proof of payment. Order{" "}
                <strong>{selectedOrder.orderNumber}</strong> remains{" "}
                <strong>{selectedOrder.paymentStatus}</strong> until the backend verifies the
                cryptographic HMAC-SHA256 webhook from the payment provider.
              </p>

              <div style={{ display: "flex", gap: "var(--space-sm)", flexWrap: "wrap" }}>
                {selectedOrder.paymentStatus !== "PAID" && (
                  <Button
                    variant="primary"
                    data-testid="simulate-verified-webhook-btn"
                    onClick={handleSimulateVerifiedServerWebhook}
                  >
                    Simulate signed server webhook delivery (HMAC verified)
                  </Button>
                )}
                <Button variant="secondary" onClick={() => setRoute("order-detail")}>
                  Inspect order receipt & snapshot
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
                Order tracking & snapshot receipt
              </h1>
              <Button variant="secondary" onClick={() => setRoute("orders")}>
                All my orders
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
                  Cancel order before preparation (releases reserved branch stock)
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
            <h1 style={{ fontSize: "var(--text-3xl)" }}>My order history (BRULE-027)</h1>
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
                        {ord.orderNumber} · {ord.status} ({ord.paymentStatus})
                      </div>
                      <div style={{ fontSize: "var(--text-xs)", color: "var(--color-muted)" }}>
                        Processing branch: {branchName} · Fulfilment: {ord.fulfilmentType}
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
                        View snapshot receipt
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
            <h1 style={{ fontSize: "var(--text-3xl)" }}>Customer profile & addresses</h1>
            <div
              style={{
                padding: "var(--space-lg)",
                borderRadius: "var(--radius-card)",
                border: "var(--rule-hair) solid var(--color-rule-2)",
                backgroundColor: "var(--color-surface-elevated)",
              }}
            >
              <h3 style={{ fontSize: "var(--text-xl)" }}>Nguyen Thi Lan</h3>
              <p style={{ fontSize: "var(--text-sm)", color: "var(--color-muted)" }}>
                lan.nguyen@example.com · 0909123456
              </p>
              <p style={{ fontSize: "var(--text-sm)", margin: 0 }}>
                Default delivery address: 123 Nguyen Hue Boulevard, District 1, Ho Chi Minh City
              </p>
            </div>
          </div>
        )}

        {/* 11. WISHLIST */}
        {route === "wishlist" && (
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-lg)" }}>
            <h1 style={{ fontSize: "var(--text-3xl)" }}>
              Saved arrangements — priced for {selectedBranch.name}
            </h1>
            {savedProducts.length === 0 ? (
              <StateFeedbackBlock
                state="empty"
                title="No saved arrangements yet"
                message="Save your favourite bouquets while browsing to compare prices across branches."
                actionLabel="Explore catalog"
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
            <h1 style={{ fontSize: "var(--text-3xl)" }}>Seasonal floral notes & promotions</h1>
            <div
              style={{
                padding: "var(--space-lg)",
                borderRadius: "var(--radius-card)",
                border: "var(--rule-hair) solid var(--color-rule-2)",
                backgroundColor: "var(--color-surface-elevated)",
              }}
            >
              <h3 style={{ fontSize: "var(--text-xl)" }}>Highland Rose Harvest Week</h3>
              <p style={{ fontSize: "var(--text-sm)" }}>
                Fresh morning cuts arrive daily at our District 1, Binh Thanh, and Thao Dien
                ateliers directly from Da Lat farms (REQ-016).
              </p>
            </div>
          </div>
        )}

        {/* 13. SUPPORT */}
        {route === "support" && (
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-lg)" }}>
            <h1 style={{ fontSize: "var(--text-3xl)" }}>Floral care & customer support</h1>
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
              <h2 style={{ fontSize: "var(--text-xl)" }}>Stem care instructions</h2>
              <p style={{ margin: 0, fontSize: "var(--text-sm)" }}>
                Trim 2 cm from each stem at a 45-degree angle under cool water every two days and
                keep arrangements out of direct afternoon sun.
              </p>
              {storefrontContactPhone && (
                <a
                  className="fc-btn fc-btn-primary shop-contact-phone"
                  href={`tel:${storefrontContactPhone}`}
                  onClick={trackGoogleAdsCallClick}
                >
                  Call FlowerChain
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
              <p>Seasonal flowers from our own shops.</p>
            </div>
            <nav className="shop-footer-links" aria-label="Storefront footer">
              {links.map(([target, label]) => (
                <ShopLink key={target} path={pathForStorefrontRoute(target)} onFollow={() => setRoute(target)}>
                  <span>{label}</span>
                </ShopLink>
              ))}
            </nav>
          </div>
          <div className="shop-footer-meta">
            <span className="shop-footer-currency">All prices in VND</span>
            <div className="shop-footer-utilities">
              {!isLiveOrder && <StorefrontAdsPreferences publicPage={isPublicPage} />}
              <details className="shop-footer-photography">
                <summary>Illustrative photography</summary>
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
    </div>
  );
}
