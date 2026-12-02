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

const publicPages = {
  home: {
    title: "FlowerChain — Seasonal Bouquets in Ho Chi Minh City",
    description: "Shop seasonal bouquets and floral arrangements for delivery or pickup across FlowerChain branches in Ho Chi Minh City.",
  },
  catalog: {
    title: "Bouquets & Floral Arrangements | FlowerChain",
    description: "Browse seasonal bouquets, vase arrangements and planted orchids. Compare prices and availability at FlowerChain branches in Ho Chi Minh City.",
  },
  branches: {
    title: "Flower Shops in Ho Chi Minh City | FlowerChain",
    description: "Find FlowerChain shops in District 1, Binh Thanh and Thao Dien. Check branch hours, addresses and pickup options.",
  },
  support: {
    title: "Flower Care & Customer Support | FlowerChain",
    description: "Learn how to trim stems, refresh water and keep cut flowers fresh. Find support and local FlowerChain branches.",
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
    return { title: "Order flowers for delivery | FlowerChain", description: "Order from live shop stock and pay cash on delivery.", path: null };
  }
  if (route === "not-found") {
    return { title: "Page not found | FlowerChain", description: "Browse FlowerChain bouquets and local shops.", path: null };
  }
  return { title: "FlowerChain", description: publicPages.home.description, path: null };
}

const contactPhone = import.meta.env.VITE_STOREFRONT_CONTACT_PHONE?.trim() ?? "";
export const storefrontContactPhone = /^\+[1-9]\d{7,14}$/.test(contactPhone) ? contactPhone : null;
