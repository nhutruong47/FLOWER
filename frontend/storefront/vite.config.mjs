import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";
import { getStorefrontBasePath, getStorefrontRoot } from "./src/storefrontSiteUrl.mjs";

export const storefrontRoot = fileURLToPath(new URL(".", import.meta.url));

export function storefrontBuildSettings(mode) {
  const { VITE_STOREFRONT_URL, VITE_STOREFRONT_BASE } = loadEnv(mode, storefrontRoot, "VITE_");
  const configuredUrl = VITE_STOREFRONT_URL?.trim();
  const siteRoot = getStorefrontRoot(configuredUrl);
  if (configuredUrl && !siteRoot) {
    throw new Error("VITE_STOREFRONT_URL must be an HTTPS site root without credentials, query or fragment.");
  }

  const base = getStorefrontBasePath(VITE_STOREFRONT_BASE?.trim() || siteRoot?.pathname || "/");
  if (!base) {
    throw new Error("VITE_STOREFRONT_BASE must be a path starting with /, such as /storefront/.");
  }
  if (siteRoot && siteRoot.pathname !== base) {
    throw new Error("VITE_STOREFRONT_BASE must match the path in VITE_STOREFRONT_URL.");
  }

  return { base, siteRoot: siteRoot?.href };
}

export default defineConfig(({ mode }) => ({
  root: storefrontRoot,
  base: storefrontBuildSettings(mode).base,
  plugins: [react()],
  resolve: {
    alias: {
      "@flowerchain/shared": fileURLToPath(new URL("../packages/shared/src/index.ts", import.meta.url)),
    },
  },
  server: {
    port: 5173,
    proxy: {
      // Backend address for the dev server. run-local.bat overrides it because port 8080 can be taken (TASK-023).
      "/api": process.env.FLOWERCHAIN_API_PROXY_TARGET ?? "http://localhost:8080",
    },
  },
}));
