import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  ApiProblemError,
  Button,
  createApiClient,
  formatVnd,
  FormField,
  OrderSnapshotReceiptTable,
  orderStatusLabel,
  OrderStatusTimeline,
  paymentMethodLabel,
  paymentStatusLabel,
  problemText,
  StateFeedbackBlock,
  TurnstileWidget,
  useTurnstile,
  type CustomerAuthResponse,
  type OrderDetailResponse,
  type PageResponse,
  type PaymentProviderId,
  type ProblemDetail,
  type StorefrontProductResponse,
} from "@flowerchain/shared";
import {
  checkoutProblem,
  isAwaitingOnlinePayment,
  openCheckoutSession,
  PaymentChoiceFieldset,
  useBackFromGateway,
  useOnlinePaymentProviders,
} from "./livePayments";
import {
  fetchCrossBranchOffers,
  storefrontPublicApi,
  useLiveBranchProducts,
  useLiveCategories,
  type CrossBranchOffer,
  type LiveBranches,
} from "./liveStorefront";
import type { LiveCartController } from "./liveCartAndAuth";
import { BouquetTeardown3D } from "./teardown/BouquetTeardown3D";
import "./live-storefront-pages.css";

// Units from docs/ui-ux/vietnamese-glossary.md §3.5; BASKET, BOX and STAND are storefront additions.
const UNIT_LABELS: Record<string, string> = {
  BOUQUET: "Bó",
  VASE: "Bình",
  POT: "Chậu",
  BASKET: "Giỏ",
  BOX: "Hộp",
  STAND: "Kệ",
};

/** The Vietnamese name of a product's selling unit; an unknown unit keeps its code. */
export function unitLabelText(unitLabel: string): string {
  return UNIT_LABELS[unitLabel] ?? unitLabel;
}

/** Lower case without Vietnamese diacritics, so a search for "hong do" finds "Bó hồng đỏ". */
function foldText(text: string): string {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/đ/g, "d");
}

/** The Vietnamese message for a failed request, and the error code to quote to support. */
function requestProblem(problem: ProblemDetail): { message: string; code: string } {
  const code = problem.errorCode ? `${problem.errorCode} (${problem.status})` : `HTTP ${problem.status}`;
  return {
    message: problemText(problem).message,
    code: `Mã lỗi: ${code}${problem.requestId ? `. Mã tham chiếu: ${problem.requestId}` : ""}`,
  };
}

type SortOrder = "default" | "price-asc" | "price-desc";

const GIFT_OCCASIONS = ["Sinh nhật", "Khai trương", "Kỷ niệm", "Chúc mừng", "Cảm ơn"] as const;

const CARE_GUIDE_BY_UNIT: Record<string, readonly string[]> = {
  BOUQUET: [
    "Cắt vát gốc cành hoa 1–2 cm dưới vòi nước sạch trước khi cắm vào bình.",
    "Thay nước sạch mỗi 1–2 ngày và loại bỏ lá ngập dưới mực nước.",
    "Đặt hoa nơi thoáng mát, tránh ánh nắng trực tiếp và luồng gió điều hòa.",
  ],
  BASKET: [
    "Châm thêm 50–80 ml nước sạch trực tiếp vào phần xốp cắm hoa mỗi ngày.",
    "Phun sương nhẹ lên cánh hoa vào buổi sáng giúp hoa giữ độ căng mọng.",
    "Tránh đặt giỏ hoa gần trái cây chín hoặc nguồn nhiệt cao.",
  ],
  BOX: [
    "Tưới nhẹ nước vào giữa miếng xốp giữ ẩm mỗi 24 giờ, tránh làm ướt vỏ hộp giấy.",
    "Đặt hộp hoa trên mặt phẳng mát mẻ, tránh nắng gắt để giữ phom dáng hoa.",
    "Tỉa nhẹ các cánh ngoài nếu có dấu hiệu héo để hộp hoa luôn tươi mới.",
  ],
  STAND: [
    "Phun sương đều lên hoa và lá 1–2 lần/ngày nếu đặt ở sảnh khai trương ngoài trời.",
    "Bổ sung nước vào khối xốp ở hai tầng kệ vào cuối ngày để giữ hoa tươi lâu.",
    "Ưu tiên đặt kệ nơi có mái che nhẹ để giữ màu sắc rực rỡ suốt sự kiện.",
  ],
  POT: [
    "Tưới nhẹ vào phần rễ và giá thể 4–5 ngày/lần, không để nước đọng trên ngọn lá.",
    "Đặt chậu lan nơi có ánh sáng tán xạ dịu nhẹ (20–28°C), tránh nắng trưa gắt.",
    "Lan hồ điệp có thể trưng bày bền đẹp từ 4–6 tuần khi chăm sóc đúng cách.",
  ],
};

interface NotificationItem {
  id: string;
  title?: string;
  message?: string;
  body?: string;
  channel?: string;
  createdAt?: string;
}

export function LiveCatalogPage({
  shops,
  selectedBranchId,
  onSelectBranch,
  onOpenProduct,
  cart,
  onOpenCart,
  wishlistIds = [],
  onToggleWishlist,
}: {
  shops: LiveBranches;
  selectedBranchId: string | null;
  onSelectBranch: (branchId: string) => void;
  onOpenProduct: (sku: string) => void;
  cart: LiveCartController;
  onOpenCart: () => void;
  wishlistIds?: readonly string[];
  onToggleWishlist?: (productId: string) => void;
}) {
  const branches = shops.state.status === "ready" ? shops.state.data : [];
  const activeBranch = branches.find((b) => b.id === selectedBranchId) ?? branches[0] ?? null;
  const categories = useLiveCategories(true);
  const products = useLiveBranchProducts(activeBranch?.id ?? null, 100);

  const [selectedCategoryId, setSelectedCategoryId] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [inStockOnly, setInStockOnly] = useState(false);
  const [sortOrder, setSortOrder] = useState<SortOrder>("default");
  const [justAddedSku, setJustAddedSku] = useState<string | null>(null);

  const filteredProducts = useMemo(() => {
    if (products.state.status !== "ready") return [];
    const q = foldText(searchQuery.trim());
    const list = products.state.data.items.filter((item) => {
      if (selectedCategoryId && item.categoryId !== selectedCategoryId) return false;
      if (inStockOnly && !item.inStock) return false;
      if (q) {
        const hay = foldText(`${item.name} ${item.sku} ${item.description ?? ""}`);
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    if (sortOrder === "price-asc") {
      return [...list].sort((a, b) => Number(a.unitPrice) - Number(b.unitPrice));
    }
    if (sortOrder === "price-desc") {
      return [...list].sort((a, b) => Number(b.unitPrice) - Number(a.unitPrice));
    }
    return [...list].sort((a, b) => Number(b.inStock) - Number(a.inStock));
  }, [products.state, selectedCategoryId, searchQuery, inStockOnly, sortOrder]);

  function handleAdd(product: StorefrontProductResponse) {
    cart.addItem(product, 1);
    setJustAddedSku(product.sku);
    window.setTimeout(() => {
      setJustAddedSku((curr) => (curr === product.sku ? null : curr));
    }, 1400);
  }

  return (
    <section className="shop-catalog" aria-labelledby="live-catalog-title" data-testid="live-catalog-page">
      <div className="shop-catalog-head">
        <div>
          <h1 id="live-catalog-title">Danh mục <em>hoa tươi</em></h1>
          <p>
            {activeBranch
              ? `Giá bán và tồn kho thực tế tại ${activeBranch.name} (${activeBranch.district}, ${activeBranch.city}).`
              : "Đang tải danh sách chi nhánh và mẫu hoa…"}
          </p>
        </div>
        <div className="shop-catalog-fields">
          <div className="shop-catalog-search">
            <FormField id="live-catalog-search" label="Tìm theo tên hoa hoặc mã SKU">
              <input
                id="live-catalog-search"
                className="fc-input"
                type="search"
                placeholder="VD: hồng đỏ, lan hồ điệp, FC-BOX"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </FormField>
          </div>
          {branches.length > 0 && (
            <div className="shop-branch-select">
              <label htmlFor="live-catalog-branch">Chi nhánh đang xem</label>
              <select
                id="live-catalog-branch"
                data-testid="live-catalog-branch-select"
                value={activeBranch?.id ?? ""}
                onChange={(e) => onSelectBranch(e.target.value)}
              >
                {branches.map((branch) => (
                  <option key={branch.id} value={branch.id}>
                    {branch.name} ({branch.district})
                  </option>
                ))}
              </select>
            </div>
          )}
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
          {categories.state.status === "ready" &&
            categories.state.data.map((cat) => (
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
          {filteredProducts.length} sản phẩm
        </p>
      </div>

      <div className="live-catalog-controls">
        <div className="live-catalog-toggles">
          <label className="live-checkbox">
            <input
              type="checkbox"
              checked={inStockOnly}
              onChange={(e) => setInStockOnly(e.target.checked)}
            />
            <span>Chỉ hiện sản phẩm còn hàng tại chi nhánh này</span>
          </label>
        </div>
        <label className="live-sort-select">
          <span>Sắp xếp:</span>
          <select value={sortOrder} onChange={(e) => setSortOrder(e.target.value as SortOrder)}>
            <option value="default">Mặc định (còn hàng trước)</option>
            <option value="price-asc">Giá: thấp đến cao</option>
            <option value="price-desc">Giá: cao đến thấp</option>
          </select>
        </label>
      </div>

      {shops.state.status === "error" ? (
        <StateFeedbackBlock
          state="error"
          title="Chưa tải được danh sách chi nhánh"
          message="Vui lòng kiểm tra kết nối mạng và thử lại sau ít phút."
          actionLabel="Thử lại"
          onAction={shops.retry}
        />
      ) : products.state.status === "error" ? (
        <StateFeedbackBlock
          state="error"
          title="Chưa tải được danh sách hoa"
          message="Đã có lỗi khi tải hoa của chi nhánh này. Vui lòng thử lại."
          actionLabel="Thử lại"
          onAction={products.retry}
        />
      ) : shops.state.status === "loading" || products.state.status === "loading" ? (
        <p role="status">Đang tải danh sách hoa…</p>
      ) : filteredProducts.length === 0 ? (
        <StateFeedbackBlock
          state="empty"
          title="Không tìm thấy mẫu hoa phù hợp"
          message="Hãy thử xóa bộ lọc hoặc chuyển sang chi nhánh khác để xem thêm sản phẩm."
          actionLabel="Đặt lại bộ lọc"
          onAction={() => {
            setSearchQuery("");
            setSelectedCategoryId("");
            setInStockOnly(false);
          }}
        />
      ) : (
        <div className="shop-product-grid" data-testid="live-catalog-grid">
          {filteredProducts.map((product) => {
            const isSaved = wishlistIds.includes(product.productId);
            return (
              <article key={product.productId} className="shop-product" data-testid={`live-catalog-card-${product.sku}`}>
                <a
                  className="shop-product-photo"
                  href={`/bouquets/${encodeURIComponent(product.sku.toLowerCase())}`}
                  aria-label={`Xem chi tiết ${product.name}`}
                  onClick={(e) => {
                    e.preventDefault();
                    onOpenProduct(product.sku);
                  }}
                >
                  {product.unitLabel && (
                    <span className="atelier-card-badge">{unitLabelText(product.unitLabel)}</span>
                  )}
                  {product.imageUrl && (
                    <img src={product.imageUrl} alt={product.name} loading="lazy" decoding="async" />
                  )}
                </a>
                {onToggleWishlist && (
                  <button
                    type="button"
                    className="shop-product-save"
                    aria-label={isSaved ? `Bỏ lưu ${product.name}` : `Lưu yêu thích ${product.name}`}
                    aria-pressed={isSaved}
                    onClick={() => onToggleWishlist(product.productId)}
                  >
                    <span aria-hidden="true">{isSaved ? "♥" : "♡"}</span>
                  </button>
                )}
                <div className="shop-product-info">
                  <span className="live-card-sku">
                    {product.sku}{product.unitLabel ? ` · Đơn vị: ${unitLabelText(product.unitLabel)}` : ""}
                  </span>
                  <h2 className="shop-product-title">
                    <a
                      href={`/bouquets/${encodeURIComponent(product.sku.toLowerCase())}`}
                      onClick={(e) => {
                        e.preventDefault();
                        onOpenProduct(product.sku);
                      }}
                    >
                      {product.name}
                    </a>
                  </h2>
                  {product.description && <p className="shop-product-description">{product.description}</p>}
                  <span className="shop-product-stock" data-available={product.inStock}>
                    {product.inStock ? `Còn ${product.availableStock} tại chi nhánh này` : "Tạm hết hàng tại đây"}
                  </span>
                  <div className="shop-product-purchase">
                    <span className="shop-product-price tabular-nums">{formatVnd(product.unitPrice)}</span>
                  </div>
                  <div className="live-card-actions">
                    <Button
                      variant="secondary"
                      onClick={() => onOpenProduct(product.sku)}
                    >
                      Chi tiết
                    </Button>
                    {product.inStock ? (
                      <Button
                        variant="primary"
                        onClick={() => handleAdd(product)}
                      >
                        {justAddedSku === product.sku ? "Đã thêm vào giỏ" : "Thêm vào giỏ"}
                      </Button>
                    ) : (
                      <Button variant="secondary" onClick={() => onOpenProduct(product.sku)}>
                        Xem chi nhánh khác
                      </Button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {cart.totalCount > 0 && (
        <div style={{ marginTop: "2rem", display: "flex", justifyContent: "flex-end" }}>
          <Button variant="primary" onClick={onOpenCart}>
            Xem giỏ hàng ({cart.totalCount} món, {formatVnd(String(cart.subtotal))})
          </Button>
        </div>
      )}
    </section>
  );
}

export function LiveProductDetailPage({
  sku,
  shops,
  selectedBranchId,
  onSelectBranch,
  onBackToCatalog,
  cart,
  onGoToCheckout,
  wishlistIds = [],
  onToggleWishlist,
  onGoHome,
  onOpenProduct,
}: {
  sku: string;
  shops: LiveBranches;
  selectedBranchId: string | null;
  onSelectBranch: (branchId: string) => void;
  onBackToCatalog: () => void;
  cart: LiveCartController;
  onGoToCheckout: () => void;
  wishlistIds?: readonly string[];
  onToggleWishlist?: (productId: string) => void;
  onGoHome?: () => void;
  onOpenProduct?: (sku: string) => void;
}) {
  const branches = shops.state.status === "ready" ? shops.state.data : [];
  const activeBranch = branches.find((b) => b.id === selectedBranchId) ?? branches[0] ?? null;
  const branchCatalog = useLiveBranchProducts(activeBranch?.id ?? null, 50);
  const [offers, setOffers] = useState<CrossBranchOffer[] | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [addedNotice, setAddedNotice] = useState(false);
  const [occasion, setOccasion] = useState<string>("");
  const [giftNote, setGiftNote] = useState<string>("");
  const [activeTab, setActiveTab] = useState<"details" | "care" | "delivery">("details");
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [viewMode, setViewMode] = useState<"photo" | "3d">("photo");
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    if (branches.length === 0) return;
    const controller = new AbortController();
    setOffers(null);
    fetchCrossBranchOffers(branches, sku, controller.signal).then((result) => {
      if (!controller.signal.aborted) setOffers(result);
    });
    return () => controller.abort();
  }, [branches, sku]);

  const currentOffer = offers?.find((o) => o.branch.id === activeBranch?.id) ?? null;
  const fallbackOffer = offers?.find((o) => o.product !== null) ?? null;
  const displayProduct = currentOffer?.product ?? fallbackOffer?.product ?? null;
  const maxQty = Math.max(1, currentOffer?.product?.availableStock ?? 1);

  const relatedProducts = useMemo(() => {
    if (branchCatalog.state.status !== "ready" || !displayProduct) return [];
    const others = branchCatalog.state.data.items.filter(
      (item) => item.sku.toUpperCase() !== displayProduct.sku.toUpperCase() && item.inStock,
    );
    const sameCategory = others.filter((item) => item.categoryId === displayProduct.categoryId);
    const rest = others.filter((item) => item.categoryId !== displayProduct.categoryId);
    return [...sameCategory, ...rest].slice(0, 4);
  }, [branchCatalog.state, displayProduct]);

  useEffect(() => {
    setQuantity((q) => Math.min(Math.max(1, q), maxQty));
  }, [maxQty, activeBranch?.id]);

  if (shops.state.status === "loading" || offers === null) {
    return <p role="status">Đang tải thông tin mẫu hoa và số hàng tại các chi nhánh…</p>;
  }

  if (!displayProduct) {
    return (
      <StateFeedbackBlock
        state="empty"
        title="Không tìm thấy mẫu hoa"
        message={`Mẫu hoa có mã ${sku} hiện không có trong danh mục đang bán.`}
        actionLabel="Quay lại danh mục"
        onAction={onBackToCatalog}
      />
    );
  }

  const inStockHere = Boolean(currentOffer?.product?.inStock);
  const isSaved = wishlistIds.includes(displayProduct.productId);
  const careTips = CARE_GUIDE_BY_UNIT[displayProduct.unitLabel ?? "BOUQUET"] ?? CARE_GUIDE_BY_UNIT.BOUQUET;

  function handleShare() {
    if (typeof window === "undefined") return;
    const url = window.location.href;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(url).catch(() => {});
    }
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 1800);
  }

  return (
    <section data-testid="live-product-detail">
      <nav className="atelier-breadcrumb" aria-label="Đường dẫn trang">
        {onGoHome && (
          <>
            <button type="button" onClick={onGoHome}>Trang chủ</button>
            <span aria-hidden="true">›</span>
          </>
        )}
        <button type="button" onClick={onBackToCatalog}>Danh mục hoa</button>
        <span aria-hidden="true">›</span>
        <span aria-current="page">{displayProduct.name}</span>
      </nav>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "1rem" }}>
        <Button variant="secondary" onClick={onBackToCatalog}>
          ← Quay lại danh mục hoa
        </Button>
        {branches.length > 0 && (
          <div className="shop-branch-select">
            <label htmlFor="detail-branch-select">Xem giá tại chi nhánh</label>
            <select
              id="detail-branch-select"
              value={activeBranch?.id ?? ""}
              onChange={(e) => onSelectBranch(e.target.value)}
            >
              {branches.map((branch) => (
                <option key={branch.id} value={branch.id}>
                  {branch.name}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      <div className="live-detail-layout">
        <div>
          <div className="td-detail-mode-bar" role="group" aria-label="Chế độ xem sản phẩm">
            <button
              type="button"
              className="td-mini-btn"
              aria-pressed={viewMode === "photo"}
              onClick={() => setViewMode("photo")}
            >
              Ảnh sản phẩm
            </button>
            <button
              type="button"
              className="td-mini-btn"
              aria-pressed={viewMode === "3d"}
              onClick={() => setViewMode("3d")}
            >
              Xem 3D tách lớp
            </button>
          </div>
          {viewMode === "3d" ? (
            <BouquetTeardown3D sku={displayProduct.sku} title={displayProduct.name} compact />
          ) : (
            <div
              className="live-detail-photo atelier-detail-photo-wrap"
              role="button"
              tabIndex={0}
              aria-label={`Phóng to ảnh ${displayProduct.name}`}
              onClick={() => setLightboxOpen(true)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setLightboxOpen(true);
                }
              }}
            >
              {displayProduct.imageUrl && (
                <img src={displayProduct.imageUrl} alt={displayProduct.name} />
              )}
              <span className="atelier-zoom-hint">Nhấn để xem ảnh lớn</span>
            </div>
          )}
        </div>

        <div className="live-detail-panel">
          <span className="live-card-sku">
            SKU: {displayProduct.sku}{displayProduct.unitLabel ? ` · Đơn vị: ${unitLabelText(displayProduct.unitLabel)}` : ""}
          </span>

          <div className="atelier-detail-header-row">
            <h1>{displayProduct.name}</h1>
            <div className="atelier-detail-utility-btns">
              {onToggleWishlist && (
                <button
                  type="button"
                  className="atelier-icon-pill"
                  aria-pressed={isSaved}
                  onClick={() => onToggleWishlist(displayProduct.productId)}
                >
                  <span aria-hidden="true">{isSaved ? "♥" : "♡"}</span>
                  <span>{isSaved ? "Đã lưu" : "Yêu thích"}</span>
                </button>
              )}
              <button type="button" className="atelier-icon-pill" onClick={handleShare}>
                {copiedLink ? "Đã chép link ✓" : "Chia sẻ"}
              </button>
            </div>
          </div>

          <p>{displayProduct.description}</p>

          <div className="live-detail-price-box">
            {currentOffer?.product ? (
              <>
                <span className="live-detail-price">{formatVnd(currentOffer.product.unitPrice)}</span>
                <span className="shop-product-stock" data-available={inStockHere}>
                  {inStockHere
                    ? `Còn ${currentOffer.product.availableStock} tại ${activeBranch?.name}`
                    : `Tạm hết hàng tại ${activeBranch?.name}`}
                </span>
              </>
            ) : (
              <p>Mẫu hoa này chưa bán tại {activeBranch?.name}. Bạn hãy xem bảng chi nhánh bên dưới.</p>
            )}

            {inStockHere && currentOffer?.product && (
              <>
                <div className="atelier-gift-box">
                  <h2 className="atelier-gift-box-title">Tùy chọn quà tặng &amp; thiệp chúc mừng miễn phí</h2>
                  <div className="atelier-occasion-pills" role="group" aria-label="Chọn dịp tặng hoa">
                    {GIFT_OCCASIONS.map((item) => (
                      <button
                        key={item}
                        type="button"
                        className="atelier-occasion-pill"
                        aria-pressed={occasion === item}
                        onClick={() => setOccasion((curr) => (curr === item ? "" : item))}
                      >
                        {item}
                      </button>
                    ))}
                  </div>
                  <FormField id="detail-gift-note" label="Lời nhắn in thiệp (tùy chọn)">
                    <textarea
                      id="detail-gift-note"
                      className="atelier-gift-textarea"
                      maxLength={220}
                      placeholder="VD: Chúc mừng sinh nhật thật rực rỡ! — Từ Minh"
                      value={giftNote}
                      onChange={(e) => setGiftNote(e.target.value)}
                    />
                  </FormField>
                </div>

                <div className="live-qty-row">
                  <div className="live-qty-stepper" aria-label="Chọn số lượng">
                    <button
                      type="button"
                      aria-label="Giảm số lượng"
                      disabled={quantity <= 1}
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    >
                      −
                    </button>
                    <span>{quantity}</span>
                    <button
                      type="button"
                      aria-label="Tăng số lượng"
                      disabled={quantity >= maxQty}
                      onClick={() => setQuantity((q) => Math.min(maxQty, q + 1))}
                    >
                      +
                    </button>
                  </div>

                  <Button
                    variant="secondary"
                    onClick={() => {
                      cart.addItem(currentOffer.product!, quantity, { occasion, giftNote });
                      setAddedNotice(true);
                      window.setTimeout(() => setAddedNotice(false), 1800);
                    }}
                  >
                    {addedNotice ? "Đã thêm vào giỏ" : "Thêm vào giỏ"}
                  </Button>

                  <Button
                    variant="primary"
                    onClick={() => {
                      cart.addItem(currentOffer.product!, quantity, { occasion, giftNote });
                      onGoToCheckout();
                    }}
                  >
                    Đặt giao ngay
                  </Button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      <section className="atelier-specimen-dossier" aria-label="Hồ sơ thực vật" data-testid="botanical-specimen-dossier">
        <div className="atelier-specimen-item">
          <span>Nguồn gốc thu hoạch</span>
          <strong>Đà Lạt 1.500 m · Cắt mới trong ngày</strong>
        </div>
        <div className="atelier-specimen-item">
          <span>Tầng hương thơm</span>
          <strong>{displayProduct.sku.includes("LILY") ? "Hương thanh ngọt đậm" : displayProduct.sku.includes("ORCHID") ? "Hương tinh tế dịu nhẹ" : "Hương hoa tươi dịu ấm"}</strong>
        </div>
        <div className="atelier-specimen-item">
          <span>Độ bền trưng bày</span>
          <strong>{displayProduct.sku.includes("ORCHID") ? "14–21 ngày" : "6–8 ngày chuẩn Atelier"}</strong>
        </div>
        <div className="atelier-specimen-item">
          <span>Kỹ thuật bảo quản</span>
          <strong>Cắt vát 45° · Lõi bông giữ ẩm</strong>
        </div>
      </section>

      <div className="atelier-tabs">
        <div className="atelier-tab-list" role="tablist" aria-label="Thông tin chi tiết mẫu hoa">
          <button
            type="button"
            role="tab"
            className="atelier-tab-btn"
            aria-selected={activeTab === "details"}
            onClick={() => setActiveTab("details")}
          >
            Mô tả &amp; Quy cách
          </button>
          <button
            type="button"
            role="tab"
            className="atelier-tab-btn"
            aria-selected={activeTab === "care"}
            onClick={() => setActiveTab("care")}
          >
            Hướng dẫn chăm sóc
          </button>
          <button
            type="button"
            role="tab"
            className="atelier-tab-btn"
            aria-selected={activeTab === "delivery"}
            onClick={() => setActiveTab("delivery")}
          >
            Giao hàng &amp; Thanh toán
          </button>
        </div>

        <div className="atelier-tab-panel" role="tabpanel">
          {activeTab === "details" && (
            <>
              <p>{displayProduct.description}</p>
              <ul>
                <li><strong>Mã sản phẩm:</strong> {displayProduct.sku}</li>
                <li><strong>Quy cách:</strong> {displayProduct.unitLabel ? unitLabelText(displayProduct.unitLabel) : "Hoa tươi tuyển chọn"} — cắm thủ công mới tại cửa hàng khi xác nhận đơn.</li>
                <li><strong>Quà tặng kèm:</strong> Thiệp chúc mừng in lời nhắn riêng theo yêu cầu.</li>
              </ul>
            </>
          )}
          {activeTab === "care" && (
            <ul>
              {careTips.map((tip) => (
                <li key={tip}>{tip}</li>
              ))}
            </ul>
          )}
          {activeTab === "delivery" && (
            <ul>
              <li>Hệ thống tự động chọn chi nhánh FlowerChain gần địa chỉ người nhận nhất có đủ hàng cho toàn bộ giỏ.</li>
              <li>Tổng tiền (gồm giá tại chi nhánh giao và phí giao hàng) được hiển thị rõ để bạn xác nhận trước khi chốt đơn.</li>
              <li>Thanh toán tiền mặt trực tiếp khi nhận hoa (COD).</li>
            </ul>
          )}
        </div>
      </div>

      <div className="live-branch-matrix">
        <h2>Giá bán &amp; tồn kho tại các chi nhánh</h2>
        <p>Mỗi chi nhánh có giá bán và tồn kho riêng. Khi giao hàng, hệ thống ưu tiên chi nhánh gần địa chỉ nhận nhất có đủ hàng.</p>
        <table className="live-branch-table">
          <thead>
            <tr>
              <th>Chi nhánh</th>
              <th>Địa chỉ</th>
              <th>Giá bán</th>
              <th>Tồn kho</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {offers.map(({ branch, product }) => (
              <tr key={branch.id}>
                <td>
                  <strong>{branch.name}</strong>
                  {branch.id === activeBranch?.id && <span className="live-status-pill" style={{ marginLeft: "0.5rem" }}>Đang xem</span>}
                </td>
                <td>{[branch.streetAddress, branch.district, branch.city].filter(Boolean).join(", ")}</td>
                <td className="tabular-nums">{product ? formatVnd(product.unitPrice) : "Không bán"}</td>
                <td>
                  {product
                    ? product.inStock
                      ? `Còn ${product.availableStock}`
                      : "Hết hàng"
                    : "—"}
                </td>
                <td>
                  {branch.id !== activeBranch?.id && product && (
                    <Button variant="secondary" onClick={() => onSelectBranch(branch.id)}>
                      Chọn chi nhánh này
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {relatedProducts.length > 0 && onOpenProduct && (
        <div className="atelier-related" data-testid="related-products">
          <h2>Có thể bạn <em>cũng thích</em></h2>
          <div className="shop-product-grid">
            {relatedProducts.map((rel) => (
              <article key={rel.productId} className="shop-product">
                <a
                  className="shop-product-photo"
                  href={`/bouquets/${encodeURIComponent(rel.sku.toLowerCase())}`}
                  onClick={(e) => {
                    e.preventDefault();
                    onOpenProduct(rel.sku);
                  }}
                >
                  {rel.unitLabel && <span className="atelier-card-badge">{unitLabelText(rel.unitLabel)}</span>}
                  {rel.imageUrl && <img src={rel.imageUrl} alt={rel.name} loading="lazy" decoding="async" />}
                </a>
                <div className="shop-product-info">
                  <span className="live-card-sku">{rel.sku}</span>
                  <h3 className="shop-product-title">
                    <a
                      href={`/bouquets/${encodeURIComponent(rel.sku.toLowerCase())}`}
                      onClick={(e) => {
                        e.preventDefault();
                        onOpenProduct(rel.sku);
                      }}
                    >
                      {rel.name}
                    </a>
                  </h3>
                  <div className="shop-product-purchase">
                    <span className="shop-product-price tabular-nums">{formatVnd(rel.unitPrice)}</span>
                    <Button variant="secondary" onClick={() => onOpenProduct(rel.sku)}>
                      Xem
                    </Button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      )}

      {lightboxOpen && displayProduct.imageUrl && (
        <div
          className="atelier-lightbox-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={`Ảnh lớn ${displayProduct.name}`}
          onClick={() => setLightboxOpen(false)}
        >
          <div className="atelier-lightbox-content" onClick={(e) => e.stopPropagation()}>
            <img src={displayProduct.imageUrl} alt={displayProduct.name} />
            <p className="atelier-lightbox-caption">{displayProduct.name}</p>
            <Button variant="secondary" onClick={() => setLightboxOpen(false)}>
              Đóng ảnh
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}

export function LiveCartDrawer({
  open,
  onClose,
  cart,
  onCheckout,
}: {
  open: boolean;
  onClose: () => void;
  cart: LiveCartController;
  onCheckout: () => void;
}) {
  if (!open) return null;

  return (
    <div
      className="cart-drawer-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Giỏ hàng"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="cart-drawer">
        <div className="cart-drawer-head">
          <h2>Giỏ hàng ({cart.totalCount})</h2>
          <Button variant="secondary" onClick={onClose}>
            Đóng
          </Button>
        </div>

        <div className="cart-drawer-body">
          {cart.items.length === 0 ? (
            <StateFeedbackBlock
              state="empty"
              title="Giỏ hàng đang trống"
              message="Bạn hãy chọn mẫu hoa trong danh mục để bắt đầu đặt giao hoa."
              actionLabel="Tiếp tục xem hoa"
              onAction={onClose}
            />
          ) : (
            cart.items.map((item) => (
              <div key={item.productId} className="cart-drawer-item">
                {item.imageUrl ? (
                  <img className="cart-drawer-thumb" src={item.imageUrl} alt={item.name} />
                ) : (
                  <div className="cart-drawer-thumb" />
                )}
                <div style={{ display: "flex", flexDirection: "column", gap: "0.4rem" }}>
                  <strong>{item.name}</strong>
                  <span className="live-card-sku">{item.sku}</span>
                  {(item.occasion || item.giftNote) && (
                    <div className="atelier-cart-gift-tag">
                      {item.occasion && <strong>Dịp: {item.occasion}</strong>}
                      {item.occasion && item.giftNote ? " · " : ""}
                      {item.giftNote && <span>Thiệp: “{item.giftNote}”</span>}
                    </div>
                  )}
                  <span className="tabular-nums">{formatVnd(item.unitPrice)}</span>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.5rem" }}>
                    <div className="live-qty-stepper">
                      <button
                        type="button"
                        aria-label={`Giảm ${item.name}`}
                        onClick={() => cart.setQuantity(item.productId, item.quantity - 1)}
                      >
                        −
                      </button>
                      <span>{item.quantity}</span>
                      <button
                        type="button"
                        aria-label={`Tăng ${item.name}`}
                        disabled={item.quantity >= Math.max(1, item.availableStock)}
                        onClick={() => cart.setQuantity(item.productId, item.quantity + 1)}
                      >
                        +
                      </button>
                    </div>
                    <Button variant="secondary" onClick={() => cart.removeItem(item.productId)}>
                      Xóa
                    </Button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {cart.items.length > 0 && (
          <div className="cart-drawer-foot">
            <div className="cart-drawer-total">
              <span>Tạm tính</span>
              <span className="tabular-nums">{formatVnd(String(cart.subtotal))}</span>
            </div>
            <p style={{ fontSize: "0.85rem", color: "var(--color-ink-muted)", margin: 0 }}>
              Phí giao hàng và chi nhánh giao gần nhất sẽ được tính chính xác ở bước báo giá trước khi đặt.
            </p>
            <Button
              variant="primary"
              onClick={() => {
                onClose();
                onCheckout();
              }}
            >
              Đặt hàng
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

export function LiveWishlistPage({
  shops,
  selectedBranchId,
  onSelectBranch,
  wishlistIds,
  onToggleWishlist,
  onOpenProduct,
  onBackToCatalog,
  cart,
}: {
  shops: LiveBranches;
  selectedBranchId: string | null;
  onSelectBranch: (branchId: string) => void;
  wishlistIds: readonly string[];
  onToggleWishlist: (productId: string) => void;
  onOpenProduct: (sku: string) => void;
  onBackToCatalog: () => void;
  cart: LiveCartController;
}) {
  const branches = shops.state.status === "ready" ? shops.state.data : [];
  const activeBranch = branches.find((b) => b.id === selectedBranchId) ?? branches[0] ?? null;
  const products = useLiveBranchProducts(activeBranch?.id ?? null, 100);
  const [justAddedSku, setJustAddedSku] = useState<string | null>(null);

  const savedProducts = useMemo(() => {
    if (products.state.status !== "ready") return [];
    return products.state.data.items.filter((item) => wishlistIds.includes(item.productId));
  }, [products.state, wishlistIds]);

  return (
    <section data-testid="live-wishlist-page">
      <div className="shop-section-head">
        <div>
          <h1>Mẫu hoa <em>yêu thích</em></h1>
          <p>
            {activeBranch
              ? `Giá bán và tồn kho hiện tại ở ${activeBranch.name}. Đổi chi nhánh để so sánh giá nhanh.`
              : "Danh sách mẫu hoa bạn đã lưu."}
          </p>
        </div>
        {branches.length > 0 && (
          <div className="shop-branch-select">
            <label htmlFor="wishlist-branch-select">So sánh giá tại chi nhánh</label>
            <select
              id="wishlist-branch-select"
              value={activeBranch?.id ?? ""}
              onChange={(e) => onSelectBranch(e.target.value)}
            >
              {branches.map((branch) => (
                <option key={branch.id} value={branch.id}>
                  {branch.name}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {shops.state.status === "loading" || products.state.status === "loading" ? (
        <p role="status">Đang tải danh sách mẫu hoa đã lưu…</p>
      ) : savedProducts.length === 0 ? (
        <StateFeedbackBlock
          state="empty"
          title="Chưa có mẫu hoa yêu thích nào"
          message="Nhấn biểu tượng trái tim trên các mẫu hoa trong danh mục để lưu lại và so sánh giá giữa các chi nhánh."
          actionLabel="Khám phá danh mục hoa"
          onAction={onBackToCatalog}
        />
      ) : (
        <div className="shop-product-grid">
          {savedProducts.map((product) => (
            <article key={product.productId} className="shop-product">
              <a
                className="shop-product-photo"
                href={`/bouquets/${encodeURIComponent(product.sku.toLowerCase())}`}
                onClick={(e) => {
                  e.preventDefault();
                  onOpenProduct(product.sku);
                }}
              >
                {product.unitLabel && <span className="atelier-card-badge">{unitLabelText(product.unitLabel)}</span>}
                {product.imageUrl && <img src={product.imageUrl} alt={product.name} loading="lazy" decoding="async" />}
              </a>
              <button
                type="button"
                className="shop-product-save"
                aria-label={`Bỏ lưu ${product.name}`}
                aria-pressed={true}
                onClick={() => onToggleWishlist(product.productId)}
              >
                <span aria-hidden="true">♥</span>
              </button>
              <div className="shop-product-info">
                <span className="live-card-sku">{product.sku}</span>
                <h2 className="shop-product-title">
                  <a
                    href={`/bouquets/${encodeURIComponent(product.sku.toLowerCase())}`}
                    onClick={(e) => {
                      e.preventDefault();
                      onOpenProduct(product.sku);
                    }}
                  >
                    {product.name}
                  </a>
                </h2>
                <span className="shop-product-stock" data-available={product.inStock}>
                  {product.inStock ? `Còn ${product.availableStock} tại chi nhánh này` : "Tạm hết hàng tại đây"}
                </span>
                <div className="shop-product-purchase">
                  <span className="shop-product-price tabular-nums">{formatVnd(product.unitPrice)}</span>
                </div>
                <div className="live-card-actions">
                  <Button variant="secondary" onClick={() => onOpenProduct(product.sku)}>
                    Chi tiết
                  </Button>
                  {product.inStock && (
                    <Button
                      variant="primary"
                      onClick={() => {
                        cart.addItem(product, 1);
                        setJustAddedSku(product.sku);
                        window.setTimeout(() => setJustAddedSku((c) => (c === product.sku ? null : c)), 1400);
                      }}
                    >
                      {justAddedSku === product.sku ? "Đã thêm vào giỏ" : "Thêm vào giỏ"}
                    </Button>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

export function LiveCustomerAuthForm({
  onAuthenticated,
}: {
  onAuthenticated: (session: CustomerAuthResponse) => void;
}) {
  const [isRegister, setIsRegister] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ message: string; code?: string } | null>(null);
  const turnstile = useTurnstile();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");
    const fullName = String(form.get("fullName") ?? "").trim();
    const phone = String(form.get("phone") ?? "").trim();

    setBusy(true);
    setError(null);
    // Bot protection (TASK-044): when Turnstile is on, nothing is sent until the challenge is solved.
    const verification = await turnstile.prepare();
    if (!verification.ok) {
      setError({ message: verification.message });
      setBusy(false);
      return;
    }
    try {
      const response = isRegister
        ? await storefrontPublicApi.post<CustomerAuthResponse>("/storefront/auth/register", {
            email,
            password,
            fullName,
            phone: phone || undefined,
          }, undefined, verification.headers)
        : await storefrontPublicApi.post<CustomerAuthResponse>("/storefront/auth/login", {
            email,
            password,
          }, undefined, verification.headers);
      onAuthenticated(response);
    } catch (err) {
      // The server's detail is English, so the message comes from the error code (TASK-032), BOT_VERIFICATION_* included.
      setError(err instanceof ApiProblemError
        ? requestProblem(err.problem)
        : { message: "Chưa kết nối được tới máy chủ. Vui lòng kiểm tra kết nối mạng và thử lại." });
    } finally {
      // A Turnstile token is single-use, so every attempt that was sent needs a new one.
      turnstile.reset();
      setBusy(false);
    }
  }

  return (
    <form className="live-panel-card" onSubmit={handleSubmit} data-testid="live-customer-auth-form">
      <h2>{isRegister ? "Đăng ký tài khoản khách hàng" : "Đăng nhập khách hàng"}</h2>
      {error && (
        <div role="alert" style={{ color: "var(--color-danger, #b42318)" }}>
          <p style={{ margin: 0 }}>{error.message}</p>
          {error.code && <p style={{ margin: "0.25rem 0 0", fontSize: "0.8125rem" }}>{error.code}</p>}
        </div>
      )}
      <FormField id="auth-email" label="Email">
        <input id="auth-email" name="email" type="email" required className="fc-input" placeholder="ban@vidu.vn" />
      </FormField>
      <FormField id="auth-password" label="Mật khẩu">
        <input id="auth-password" name="password" type="password" required minLength={8} className="fc-input" />
      </FormField>
      {isRegister && (
        <>
          <FormField id="auth-fullname" label="Họ và tên">
            <input id="auth-fullname" name="fullName" type="text" required minLength={2} className="fc-input" />
          </FormField>
          <FormField id="auth-phone" label="Số điện thoại">
            <input id="auth-phone" name="phone" type="tel" className="fc-input" placeholder="0900 000 999" />
          </FormField>
        </>
      )}
      <TurnstileWidget turnstile={turnstile} />
      <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
        <Button type="submit" variant="primary" disabled={busy}>
          {busy ? "Đang xử lý…" : isRegister ? "Tạo tài khoản" : "Đăng nhập"}
        </Button>
        <Button type="button" variant="secondary" onClick={() => { setIsRegister((v) => !v); setError(null); }}>
          {isRegister ? "Đã có tài khoản? Đăng nhập" : "Chưa có tài khoản? Đăng ký"}
        </Button>
      </div>
    </form>
  );
}

export function LiveAccountPage({
  session,
  onSessionChange,
  onOpenOrders,
}: {
  session: CustomerAuthResponse | null;
  onSessionChange: (session: CustomerAuthResponse | null) => void;
  onOpenOrders: () => void;
}) {
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loadingNoti, setLoadingNoti] = useState(false);

  useEffect(() => {
    if (!session) {
      setNotifications([]);
      return;
    }
    const api = createApiClient({ sameOriginOnly: true, getAccessToken: () => session.accessToken });
    setLoadingNoti(true);
    api.get<PageResponse<NotificationItem> | NotificationItem[]>("/storefront/notifications?page=0&size=20")
      .then((res) => {
        const list = Array.isArray(res) ? res : Array.isArray(res?.items) ? res.items : [];
        setNotifications(list);
      })
      .catch(() => setNotifications([]))
      .finally(() => setLoadingNoti(false));
  }, [session]);

  if (!session) {
    return (
      <section style={{ maxWidth: 520, margin: "0 auto" }}>
        <h1>Tài khoản của tôi</h1>
        <LiveCustomerAuthForm onAuthenticated={onSessionChange} />
      </section>
    );
  }

  return (
    <section data-testid="live-account-page">
      <h1>Tài khoản của tôi</h1>
      <div className="live-account-grid">
        <div className="live-panel-card">
          <h2>Thông tin cá nhân</h2>
          <p><strong>Họ tên:</strong> {session.customer.fullName}</p>
          <p><strong>Email:</strong> {session.customer.email}</p>
          <p><strong>Số điện thoại:</strong> {session.customer.phone ?? "Chưa cập nhật"}</p>
          <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
            <Button variant="primary" onClick={onOpenOrders}>Xem đơn hàng của tôi</Button>
            <Button variant="secondary" onClick={() => onSessionChange(null)}>Đăng xuất</Button>
          </div>
        </div>

        <div className="live-panel-card">
          <h2>Thông báo mới nhất</h2>
          {loadingNoti ? (
            <p>Đang tải thông báo…</p>
          ) : notifications.length === 0 ? (
            <p style={{ color: "var(--color-ink-muted)" }}>Chưa có thông báo đơn hàng nào.</p>
          ) : (
            <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: "0.75rem" }}>
              {notifications.map((noti) => (
                <li key={noti.id} style={{ borderBottom: "1px solid var(--color-rule)", paddingBottom: "0.6rem" }}>
                  <strong>{noti.title ?? noti.channel ?? "Thông báo"}</strong>
                  <p style={{ margin: "0.25rem 0 0", fontSize: "0.9rem" }}>{noti.message ?? noti.body ?? ""}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}

export function LiveOrdersPage({
  session,
  onSessionChange,
  onGoOrderDelivery,
}: {
  session: CustomerAuthResponse | null;
  onSessionChange: (session: CustomerAuthResponse | null) => void;
  onGoOrderDelivery: () => void;
}) {
  const [orders, setOrders] = useState<OrderDetailResponse[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<{ message: string; code?: string } | null>(null);
  const [selectedOrder, setSelectedOrder] = useState<OrderDetailResponse | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  // Online payment for orders still waiting for it (TASK-044). The list uses the first gateway; the detail lets
  // the customer choose when there are several.
  const providers = useOnlinePaymentProviders();
  const [payingId, setPayingId] = useState<string | null>(null);
  const [chosenProvider, setChosenProvider] = useState<PaymentProviderId | null>(null);
  const detailProvider = providers.find(({ id }) => id === chosenProvider)?.id ?? providers[0]?.id;
  const clearPaying = useCallback(() => setPayingId(null), []);
  useBackFromGateway(clearPaying);

  useEffect(() => {
    if (!session) {
      setOrders([]);
      setSelectedOrder(null);
      return;
    }
    const api = createApiClient({ sameOriginOnly: true, getAccessToken: () => session.accessToken });
    setLoading(true);
    setError(null);
    api.get<PageResponse<OrderDetailResponse>>("/storefront/orders?page=0&size=20")
      .then((page) => {
        setOrders(Array.isArray(page.items) ? page.items : []);
      })
      .catch(() => setError({ message: "Chưa tải được danh sách đơn hàng. Vui lòng thử lại." }))
      .finally(() => setLoading(false));
  }, [session, reloadKey]);

  async function handleCancelOrder(orderId: string) {
    if (!session) return;
    const api = createApiClient({ sameOriginOnly: true, getAccessToken: () => session.accessToken });
    setCancellingId(orderId);
    try {
      const updated = await api.post<OrderDetailResponse>(`/storefront/orders/${encodeURIComponent(orderId)}/cancel`, {
        reason: "Khách hàng yêu cầu hủy trên storefront",
      });
      setSelectedOrder(updated);
      setReloadKey((k) => k + 1);
    } catch (err) {
      setError(err instanceof ApiProblemError
        ? requestProblem(err.problem)
        : { message: "Chưa hủy được đơn hàng. Vui lòng thử lại." });
    } finally {
      setCancellingId(null);
    }
  }

  /** Opens the gateway for an online order. On success the whole page leaves, so the button stays busy. */
  async function handlePay(order: OrderDetailResponse, provider: PaymentProviderId | undefined) {
    if (!session || !provider || payingId) return;
    setPayingId(order.id);
    setError(null);
    try {
      await openCheckoutSession(session.accessToken, order.id, provider);
    } catch (err) {
      setError(checkoutProblem(err));
      setPayingId(null);
    }
  }

  const errorBlock = error && (
    <div role="alert" style={{ color: "var(--color-danger, #b42318)" }}>
      <p style={{ margin: 0 }}>{error.message}</p>
      {error.code && <p style={{ margin: "0.25rem 0 0", fontSize: "0.8125rem" }}>{error.code}</p>}
    </div>
  );

  if (!session) {
    return (
      <section style={{ maxWidth: 520, margin: "0 auto" }}>
        <h1>Đơn hàng của tôi</h1>
        <p>Đăng nhập để xem lịch sử đơn hàng và theo dõi tiến độ giao hoa.</p>
        <LiveCustomerAuthForm onAuthenticated={onSessionChange} />
      </section>
    );
  }

  if (selectedOrder) {
    const canCancel = selectedOrder.status === "PENDING_PAYMENT" || selectedOrder.status === "CONFIRMED";
    const canPay = isAwaitingOnlinePayment(selectedOrder) && providers.length > 0;
    return (
      <section data-testid="live-order-detail">
        <Button variant="secondary" onClick={() => setSelectedOrder(null)}>
          ← Quay lại danh sách đơn hàng
        </Button>
        <h1 style={{ marginTop: "1rem" }}>Đơn hàng {selectedOrder.orderNumber}</h1>
        <p>
          Trạng thái: <span className="live-status-pill">{orderStatusLabel(selectedOrder.status)}</span>
        </p>
        {selectedOrder.paymentMethod && (
          <p>
            Phương thức thanh toán: {paymentMethodLabel(selectedOrder.paymentMethod)}. Trạng thái thanh toán:{" "}
            {paymentStatusLabel(selectedOrder.paymentStatus)}.
          </p>
        )}
        {errorBlock}
        {canPay && (
          <div className="live-receipt-payment">
            <p style={{ margin: 0 }}>
              Đơn chỉ được xác nhận khi máy chủ nhận được thông báo thanh toán từ cổng thanh toán.
            </p>
            {providers.length > 1 && detailProvider && (
              <PaymentChoiceFieldset providers={providers} value={detailProvider} legend="Cổng thanh toán"
                disabled={payingId !== null}
                onChange={(choice) => setChosenProvider(choice === "COD" ? null : choice)} />
            )}
            <Button disabled={payingId !== null} onClick={() => void handlePay(selectedOrder, detailProvider)}>
              {payingId === selectedOrder.id ? "Đang chuyển tới cổng thanh toán…" : "Thanh toán"}
            </Button>
          </div>
        )}
        <OrderStatusTimeline status={selectedOrder.status} fulfilmentType={selectedOrder.fulfilmentType} />
        <div style={{ marginTop: "1.5rem" }}>
          <OrderSnapshotReceiptTable
            orderNumber={selectedOrder.orderNumber}
            processingBranchName={selectedOrder.processingBranchId}
            fulfilmentType={selectedOrder.fulfilmentType}
            lines={selectedOrder.lines}
            itemsSubtotal={selectedOrder.itemsSubtotal}
            deliveryFee={selectedOrder.deliveryFee}
            totalAmount={selectedOrder.totalAmount}
          />
        </div>
        {canCancel && (
          <div style={{ marginTop: "1.5rem" }}>
            <Button
              variant="secondary"
              disabled={cancellingId === selectedOrder.id}
              onClick={() => handleCancelOrder(selectedOrder.id)}
            >
              {cancellingId === selectedOrder.id ? "Đang hủy…" : "Hủy đơn hàng này"}
            </Button>
          </div>
        )}
      </section>
    );
  }

  return (
    <section data-testid="live-orders-page">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "1rem" }}>
        <div>
          <h1>Đơn hàng của tôi</h1>
          <p>Xin chào {session.customer.fullName} — danh sách các đơn đặt hoa gần đây.</p>
        </div>
        <Button variant="primary" onClick={onGoOrderDelivery}>Đặt giao hoa mới</Button>
      </div>

      {errorBlock}

      {loading ? (
        <p role="status">Đang tải danh sách đơn hàng…</p>
      ) : orders.length === 0 ? (
        <StateFeedbackBlock
          state="empty"
          title="Bạn chưa có đơn hàng nào"
          message="Bạn hãy chọn mẫu hoa yêu thích và đặt giao tận nơi."
          actionLabel="Đặt giao hoa ngay"
          onAction={onGoOrderDelivery}
        />
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "1rem", marginTop: "1.25rem" }}>
          {orders.map((order) => (
            <article key={order.id} className="live-order-card">
              <div>
                <strong>{order.orderNumber}</strong>
                <div style={{ fontSize: "0.9rem", color: "var(--color-ink-muted)", marginTop: "0.25rem" }}>
                  {order.recipientName} · {order.deliveryStreetAddress}, {order.deliveryDistrict}
                </div>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "1rem", flexWrap: "wrap" }}>
                <span className="live-status-pill">{orderStatusLabel(order.status)}</span>
                <strong className="tabular-nums">{formatVnd(order.totalAmount)}</strong>
                {isAwaitingOnlinePayment(order) && providers[0] && (
                  <Button disabled={payingId !== null} onClick={() => void handlePay(order, providers[0]?.id)}>
                    {payingId === order.id ? "Đang chuyển tới cổng thanh toán…" : "Thanh toán"}
                  </Button>
                )}
                <Button variant="secondary" onClick={() => setSelectedOrder(order)}>
                  Xem chi tiết
                </Button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
