import { useState, type ReactNode } from "react";
import { formatVnd, StateFeedbackBlock, type StorefrontProductResponse } from "@flowerchain/shared";
import { useLiveBranchProducts, type LiveBranches } from "./liveStorefront";

const SHOWN = 4;
const PAGE_SIZE = 24;

export type OrderLinkRenderer = (link: { className?: string; label?: string; children: ReactNode }) => ReactNode;

/** Homepage screen 2: bouquets in stock now at one shop, with that shop's prices, from the live API. */
export function LiveCollectionSection({ shops, renderOrderLink }: { shops: LiveBranches; renderOrderLink: OrderLinkRenderer }) {
  const [chosenId, setChosenId] = useState<string | null>(null);
  const branches = shops.state.status === "ready" ? shops.state.data : [];
  const branch = branches.find((item) => item.id === chosenId) ?? branches[0] ?? null;
  const products = useLiveBranchProducts(branch?.id ?? null, PAGE_SIZE);
  const loading = shops.state.status === "loading" || (branch !== null && products.state.status === "loading");

  let body: ReactNode;
  if (shops.state.status === "error") {
    body = (
      <StateFeedbackBlock state="error" title="Chưa tải được danh sách hoa" message="Chưa tải được danh sách cửa hàng. Vui lòng thử lại."
        actionLabel="Thử lại" onAction={shops.retry} />
    );
  } else if (shops.state.status === "ready" && !branch) {
    body = <p className="shop-live-note">Các mẫu hoa sẽ sớm có mặt ở đây.</p>;
  } else if (products.state.status === "error") {
    body = (
      <StateFeedbackBlock state="error" title="Chưa tải được danh sách hoa" message="Chưa tải được hoa của chi nhánh này. Vui lòng thử lại."
        actionLabel="Thử lại" onAction={products.retry} />
    );
  } else if (loading || products.state.status !== "ready") {
    body = (
      <>
        <p className="shop-visually-hidden" role="status">Đang tải danh sách hoa…</p>
        <ul className="shop-product-grid shop-live-grid" aria-hidden="true">
          {Array.from({ length: SHOWN }, (_, index) => (
            <li key={index} className="shop-product shop-product--placeholder">
              <div className="shop-product-photo" />
              <div className="shop-product-info"><span /><span /></div>
            </li>
          ))}
        </ul>
      </>
    );
  } else {
    const page = products.state.data;
    // In-stock bouquets first; the sort is stable, so the shop's own order is kept within each group.
    const shown = [...page.items].sort((a, b) => Number(b.inStock) - Number(a.inStock)).slice(0, SHOWN);
    body = shown.some((product) => product.inStock) ? (
      <>
        <ul className="shop-product-grid shop-live-grid">
          {shown.map((product) => <LiveProductCard key={product.productId} product={product} renderOrderLink={renderOrderLink} />)}
        </ul>
        <div className="shop-live-foot">
          <p className="shop-live-count">
            Đang hiện {shown.length} trong {page.totalElements} mẫu hoa tại {branch?.name}
          </p>
          {renderOrderLink({ className: "fc-btn fc-btn-secondary", children: <>Xem tất cả mẫu hoa <span aria-hidden="true">→</span></> })}
        </div>
      </>
    ) : (
      <p className="shop-live-note">Chi nhánh này hiện đã hết hoa. Bạn hãy chọn chi nhánh khác để xem hoa còn sẵn.</p>
    );
  }

  return (
    <section className="shop-collection shop-screen" aria-labelledby="shop-collection-title" aria-busy={loading} data-testid="landing-collection">
      <div className="shop-wrap wrap">
        <div className="shop-section-head">
          <div>
            <h2 id="shop-collection-title">Hoa <em>đang có sẵn</em></h2>
            <p>Giá và số hàng thực tế tại chi nhánh bạn chọn. Khi báo giá giao hàng, đơn có thể do một chi nhánh khác xử lý.</p>
          </div>
          {branches.length > 0 && (
            <div className="shop-branch-select">
              <label htmlFor="home-browsing-shop">Chi nhánh đang xem</label>
              <select id="home-browsing-shop" data-testid="home-shop-select" value={branch?.id ?? ""} onChange={(event) => setChosenId(event.target.value)}>
                {branches.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
            </div>
          )}
        </div>
        {body}
      </div>
    </section>
  );
}

function LiveProductCard({ product, renderOrderLink }: { product: StorefrontProductResponse; renderOrderLink: OrderLinkRenderer }) {
  return (
    <li className="shop-product shop-product--live" data-testid="live-product">
      <div className="shop-product-photo">
        {/* width and height only reserve the 4:5 frame (the photo covers it), so the card never shifts as it loads. */}
        {product.imageUrl && <img src={product.imageUrl} alt="" width={800} height={1000} loading="lazy" decoding="async" />}
      </div>
      <div className="shop-product-info">
        {/* The name is the card's one link; its area covers the whole card. */}
        <h3 className="shop-product-title">
          {renderOrderLink({ label: `Đặt ${product.name}`, children: product.name })}
        </h3>
        {/* Name, price and stock only (TASK-035): the bouquet's description is on the catalogue page. */}
        <div className="shop-product-purchase">
          <span className="shop-product-price tabular-nums">{formatVnd(product.unitPrice)}</span>
          <span className="shop-product-stock" data-available={product.inStock}>
            {product.inStock ? `Còn ${product.availableStock}` : "Hết hàng tại chi nhánh này"}
          </span>
        </div>
      </div>
    </li>
  );
}
