import { getStorefrontSeo } from "./storefrontSeo";
import { getStorefrontRoot } from "./storefrontSiteUrl.mjs";
import { getStorefrontCanonicalUrl, getStorefrontStructuredData } from "./storefrontStructuredData";

const siteRoot = getStorefrontRoot(import.meta.env.VITE_STOREFRONT_URL);

function setMeta(attribute: "name" | "property", key: string, value: string | null) {
  const existing = document.head.querySelector<HTMLMetaElement>(`meta[${attribute}="${key}"]`);
  if (value === null) {
    existing?.remove();
    return;
  }
  const meta = existing ?? document.createElement("meta");
  meta.setAttribute(attribute, key);
  meta.content = value;
  if (!existing) document.head.append(meta);
}

export function updateStorefrontDocument(pathname: string) {
  const seo = getStorefrontSeo(pathname);
  const canonical = seo.path && siteRoot ? getStorefrontCanonicalUrl(siteRoot, seo.path) : null;
  // The storefront is Vietnamese only (TASK-032); index.html and the prerender set the same language.
  document.documentElement.lang = "vi";
  document.title = seo.title;
  setMeta("name", "description", seo.description);
  setMeta("name", "robots", canonical ? "index, follow" : "noindex, follow");
  setMeta("property", "og:title", seo.title);
  setMeta("property", "og:description", seo.description);
  setMeta("property", "og:locale", "vi_VN");
  setMeta("property", "og:type", canonical ? "website" : null);
  setMeta("property", "og:url", canonical);
  setMeta("property", "og:image", canonical && siteRoot ? new URL("images/hero-roses.webp", siteRoot).href : null);

  const existingCanonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (canonical) {
    const link = existingCanonical ?? document.createElement("link");
    link.rel = "canonical";
    link.href = canonical;
    if (!existingCanonical) document.head.append(link);
  } else {
    existingCanonical?.remove();
  }

  const structuredData = siteRoot && seo.path ? getStorefrontStructuredData(siteRoot, seo.path) : null;
  const existingSchema = document.head.querySelector<HTMLScriptElement>("#storefront-structured-data");
  if (structuredData) {
    const schema = existingSchema ?? document.createElement("script");
    schema.type = "application/ld+json";
    schema.id = "storefront-structured-data";
    schema.textContent = JSON.stringify(structuredData);
    if (!existingSchema) document.head.append(schema);
  } else {
    existingSchema?.remove();
  }
}
