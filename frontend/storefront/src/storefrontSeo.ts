import { DEMO_PRODUCT_SEEDS } from "@flowerchain/shared";

const pagePaths = {
  home: "/",
  catalog: "/bouquets",
  branches: "/branches",
  support: "/flower-care",
  promotions: "/seasonal",
  cart: "/bag",
  checkout: "/checkout",
  "order-delivery": "/order-delivery",
  "payment-status": "/payment-status",
  "order-detail": "/order",
  orders: "/orders",
  account: "/account",
  wishlist: "/saved",
} as const;

type StaticRoute = keyof typeof pagePaths;
export type StorefrontRoute = StaticRoute | "product-detail" | "not-found";
type StorefrontLocation = { route: StorefrontRoute; sku?: string };

const routesByPath = new Map<string, StaticRoute>(
  (Object.keys(pagePaths) as StaticRoute[]).map((route) => [pagePaths[route], route])
);

// Page titles and descriptions are Vietnamese (TASK-032); the URL paths above stay as they are.
const publicPages = {
  home: {
    title: "FlowerChain | Hoa tươi theo mùa, giao tận nơi",
    description: "Đặt bó hoa và bình hoa theo mùa, giao tận nơi hoặc nhận tại các chi nhánh FlowerChain.",
  },
  catalog: {
    title: "Bó hoa & bình hoa theo mùa | FlowerChain",
    description: "Xem bó hoa theo mùa, bình hoa gốm và lan chậu. So sánh giá và số hàng còn lại tại các chi nhánh FlowerChain.",
  },
  branches: {
    title: "Hệ thống cửa hàng hoa | FlowerChain",
    description: "Tìm cửa hàng FlowerChain gần bạn. Xem giờ mở cửa, địa chỉ và cách nhận hoa tại cửa hàng.",
  },
  support: {
    title: "Chăm sóc hoa & hỗ trợ khách hàng | FlowerChain",
    description: "Cách cắt gốc, thay nước và giữ hoa cắt cành tươi lâu. Tìm hỗ trợ và chi nhánh FlowerChain gần bạn.",
  },
} as const;

const basePath = import.meta.env.BASE_URL.replace(/\/+$/, "");

export function productPath(sku: string): string {
  return `/bouquets/${encodeURIComponent(sku.toLowerCase())}`;
}

const productsByPath = new Map(DEMO_PRODUCT_SEEDS.map((product) => [productPath(product.sku), product]));

export const publicStorefrontPaths: string[] = [
  ...Object.keys(publicPages).map((route) => pagePaths[route as keyof typeof publicPages]),
  ...productsByPath.keys(),
];

export const privateStorefrontPaths: string[] = Object.values(pagePaths)
  .filter((path) => !publicStorefrontPaths.includes(path));

export function storefrontHref(path: string): string {
  return `${basePath}${path}`;
}

export function readStorefrontPath(pathname: string): string {
  const path = pathname === basePath || pathname.startsWith(`${basePath}/`)
    ? pathname.slice(basePath.length)
    : pathname;
  return path.replace(/\/+$/, "") || "/";
}

export function pathForStorefrontRoute(route: StorefrontRoute, sku?: string): string {
  if (route === "product-detail") return sku ? productPath(sku) : pagePaths.catalog;
  if (route === "not-found") return "/404";
  return pagePaths[route];
}

export function getStorefrontLocation(pathname: string): StorefrontLocation {
  const path = pathname.replace(/\/+$/, "") || "/";
  const route = routesByPath.get(path);
  if (route) return { route };
  const product = productsByPath.get(path);
  if (product) return { route: "product-detail", sku: product.sku };
  const liveProductMatch = /^\/bouquets\/([a-z0-9][a-z0-9._-]{0,63})$/i.exec(path);
  if (liveProductMatch) {
    return { route: "product-detail", sku: decodeURIComponent(liveProductMatch[1]).toUpperCase() };
  }
  return { route: "not-found" };
}

export function getStorefrontSeo(pathname: string): { title: string; description: string; path: string | null } {
  const { route, sku } = getStorefrontLocation(pathname);
  if (route === "product-detail" && sku) {
    const path = productPath(sku);
    const product = productsByPath.get(path);
    if (product) {
      return { title: `${product.name} | FlowerChain`, description: product.description, path };
    }
  }
  if (Object.hasOwn(publicPages, route)) {
    const publicRoute = route as keyof typeof publicPages;
    return { ...publicPages[publicRoute], path: pagePaths[publicRoute] };
  }
  if (route === "order-delivery" || route === "checkout") {
    return { title: "Đặt giao hoa tận nơi | FlowerChain", description: "Chọn hoa từ hàng hiện có của chi nhánh và đặt giao tận nơi.", path: null };
  }
  // Private (path null), so the page is a noindex shell like the other order pages (TASK-044).
  if (route === "payment-status") {
    return { title: "Trạng thái thanh toán | FlowerChain", description: "Kiểm tra máy chủ đã xác nhận thanh toán trực tuyến cho đơn hàng hay chưa.", path: null };
  }
  if (route === "not-found") {
    return { title: "Không tìm thấy trang | FlowerChain", description: "Xem các mẫu hoa và cửa hàng FlowerChain gần bạn.", path: null };
  }
  return { title: "FlowerChain", description: publicPages.home.description, path: null };
}

const contactPhone = import.meta.env.VITE_STOREFRONT_CONTACT_PHONE?.trim() ?? "";
export const storefrontContactPhone = /^\+[1-9]\d{7,14}$/.test(contactPhone) ? contactPhone : null;
