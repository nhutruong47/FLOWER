import { renderToString } from "react-dom/server";
import { StorefrontApp } from "./StorefrontApp";
import { getStorefrontSeo } from "./storefrontSeo";
import { getStorefrontCanonicalUrl, getStorefrontStructuredData } from "./storefrontStructuredData";

export { privateStorefrontPaths, publicStorefrontPaths } from "./storefrontSeo";

export function renderStorefrontPage(path: string, siteRoot?: string, renderBody = true) {
  const metadata = getStorefrontSeo(path);
  const canonical = siteRoot && metadata.path ? getStorefrontCanonicalUrl(siteRoot, metadata.path) : null;

  return {
    metadata,
    canonical,
    structuredData: siteRoot && metadata.path ? getStorefrontStructuredData(siteRoot, metadata.path) : null,
    markup: renderBody ? renderToString(<StorefrontApp initialPath={path} />) : "",
  };
}
