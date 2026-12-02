import { DEMO_PRODUCT_SEEDS } from "@flowerchain/shared";

export function getStorefrontCanonicalUrl(siteRoot: string | URL, path: string): string {
  const url = new URL(siteRoot);
  url.pathname = `${url.pathname.replace(/\/+$/, "")}${path}`;
  return url.href;
}

export function getStorefrontStructuredData(siteRoot: string | URL, path: string) {
  const home = getStorefrontCanonicalUrl(siteRoot, "/");
  const organization = `${home}#organization`;
  const graph: object[] = [
    {
      "@type": "Organization",
      "@id": organization,
      name: "FlowerChain",
      url: home,
    },
    {
      "@type": "WebSite",
      "@id": `${home}#website`,
      name: "FlowerChain",
      url: home,
      inLanguage: "en",
      publisher: { "@id": organization },
    },
  ];

  const breadcrumb = [{ name: "FlowerChain", path: "/" }];
  if (path === "/branches") {
    breadcrumb.push({ name: "Branches", path });
  } else if (path === "/flower-care") {
    breadcrumb.push({ name: "Flower care", path });
  } else if (path === "/bouquets" || path.startsWith("/bouquets/")) {
    breadcrumb.push({ name: "Bouquets", path: "/bouquets" });
    const product = DEMO_PRODUCT_SEEDS.find(({ sku }) => path === `/bouquets/${sku.toLowerCase()}`);
    if (product) breadcrumb.push({ name: product.name, path });
  }

  if (breadcrumb.length > 1) {
    graph.push({
      "@type": "BreadcrumbList",
      itemListElement: breadcrumb.map((item, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: item.name,
        item: getStorefrontCanonicalUrl(siteRoot, item.path),
      })),
    });
  }

  return { "@context": "https://schema.org", "@graph": graph };
}
