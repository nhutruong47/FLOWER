import React from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import "../../packages/shared/src/styles/tokens.css";
import { StorefrontApp } from "./StorefrontApp";
import { getStorefrontLocation, readStorefrontPath } from "./storefrontSeo";

const root = document.getElementById("root")!;
const pathname = readStorefrontPath(window.location.pathname);
const app = (
  <React.StrictMode>
    <StorefrontApp initialPath={pathname} />
  </React.StrictMode>
);

const prerenderedPath = root.dataset.storefrontPath;
const hasPrerenderedPage = prerenderedPath === pathname ||
  (prerenderedPath === "/404" && getStorefrontLocation(pathname).route === "not-found");

if (root.hasChildNodes() && hasPrerenderedPage) {
  hydrateRoot(root, app);
} else {
  createRoot(root).render(app);
}
