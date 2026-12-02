import { randomUUID } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { build } from "vite";
import storefrontConfig, { storefrontBuildSettings, storefrontRoot } from "./vite.config.mjs";

const mode = "production";
const { siteRoot } = storefrontBuildSettings(mode);
const outDir = path.join(storefrontRoot, "dist");
const seoSlot = /<!-- storefront:metadata -->[\s\S]*?<!-- \/storefront:metadata -->/;
const rootSlot = '<div id="root"></div>';

function viteOptions() {
  return { ...storefrontConfig({ mode }), configFile: false, mode };
}

function escapeMarkup(value) {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character]);
}

function headForPage({ metadata, canonical, structuredData }) {
  const title = escapeMarkup(metadata.title);
  const description = escapeMarkup(metadata.description);
  const tags = [
    `<title>${title}</title>`,
    `<meta name="description" content="${description}" />`,
    `<meta name="robots" content="${canonical ? "index, follow" : "noindex, follow"}" />`,
    `<meta property="og:title" content="${title}" />`,
    `<meta property="og:description" content="${description}" />`,
    '<meta property="og:site_name" content="FlowerChain" />',
    '<meta property="og:locale" content="vi_VN" />',
    '<meta property="og:type" content="website" />',
  ];

  if (canonical) {
    const url = escapeMarkup(canonical);
    tags.push(
      `<link rel="canonical" href="${url}" />`,
      `<meta property="og:url" content="${url}" />`,
      `<meta property="og:image" content="${escapeMarkup(new URL("images/hero-roses.webp", siteRoot).href)}" />`,
    );
  }
  if (structuredData) {
    const data = JSON.stringify(structuredData).replace(/</g, "\\u003c");
    tags.push(`<script type="application/ld+json" id="storefront-structured-data">${data}</script>`);
  }
  return tags.join("\n    ");
}

async function prerender() {
  const result = await build({
    ...viteOptions(),
    build: {
      ssr: path.join(storefrontRoot, "src", "entry-server.tsx"),
      write: false,
      ssrEmitAssets: true,
      rollupOptions: { output: { inlineDynamicImports: true, format: "es" } },
    },
  });
  const entry = result.output.find((asset) => asset.type === "chunk" && asset.isEntry);
  if (!entry) throw new Error("Storefront prerender bundle is missing an entry module.");

  const tempDirectory = path.join(storefrontRoot, "node_modules", ".vite");
  await mkdir(tempDirectory, { recursive: true });
  const tempModule = path.join(tempDirectory, `storefront-prerender-${randomUUID()}.mjs`);
  await writeFile(tempModule, entry.code, { flag: "wx" });

  try {
    const { privateStorefrontPaths, publicStorefrontPaths, renderStorefrontPage } =
      await import(pathToFileURL(tempModule).href);
    const publicRoutes = new Set(publicStorefrontPaths);
    const privateRoutes = new Set(privateStorefrontPaths);
    if (
      !publicRoutes.has("/") || publicRoutes.has("/404") || privateRoutes.has("/404") ||
      [...privateRoutes].some((route) => publicRoutes.has(route))
    ) {
      throw new Error("Storefront routes must include a public /, exclude /404 and use distinct public and private paths.");
    }

    const pages = new Map();
    for (const route of [...publicRoutes, ...privateRoutes]) {
      if (route !== "/" && !/^(?:\/[a-z0-9]+(?:-[a-z0-9]+)*)+$/.test(route)) {
        throw new Error(`Invalid storefront public path: ${route}`);
      }

      const isPublic = publicRoutes.has(route);
      const page = renderStorefrontPage(route, siteRoot, isPublic);
      if (page.metadata.path !== (isPublic ? route : null)) {
        throw new Error(`Storefront public or private metadata does not match path ${route}.`);
      }
      pages.set(route, page);
    }
    pages.set("/404", renderStorefrontPage("/404"));
    return { pages, publicCount: publicRoutes.size, privateCount: privateRoutes.size };
  } finally {
    await unlink(tempModule);
  }
}

const { pages, publicCount, privateCount } = await prerender();
await build({ ...viteOptions(), build: { outDir } });

const template = await readFile(path.join(outDir, "index.html"), "utf8");
if (!seoSlot.test(template) || !template.includes(rootSlot)) {
  throw new Error("Storefront index.html must contain prerender slots for metadata and body content.");
}
// Every prerendered page is Vietnamese (TASK-032), and they all inherit the language from this template.
if (!/<html\b[^>]*\blang="vi"/.test(template)) {
  throw new Error('Storefront index.html must declare <html lang="vi">.');
}

const canonicalUrls = [];
for (const [route, page] of pages) {
  const target = route === "/404"
    ? path.join(outDir, "404.html")
    : path.join(outDir, route.slice(1), "index.html");
  const html = template
    .replace(seoSlot, () => headForPage(page))
    .replace(rootSlot, () => `<div id="root" data-storefront-path="${escapeMarkup(route)}">${page.markup}</div>`);

  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, html, "utf8");
  if (page.canonical) canonicalUrls.push(page.canonical);
}

const robots = ["User-agent: *", "Allow: /"];
if (siteRoot) {
  const urls = canonicalUrls.map((url) => `  <url><loc>${escapeMarkup(url)}</loc></url>`);
  await writeFile(path.join(outDir, "sitemap.xml"), [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls,
    "</urlset>",
    "",
  ].join("\n"), "utf8");
  robots.push("", `Sitemap: ${new URL("sitemap.xml", siteRoot).href}`);
}
await writeFile(path.join(outDir, "robots.txt"), `${robots.join("\n")}\n`, "utf8");
console.log(`Prerendered ${publicCount} public storefront pages and 404.html, and wrote ${privateCount} noindex route shells.`);
