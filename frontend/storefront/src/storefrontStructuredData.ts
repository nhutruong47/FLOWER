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
      inLanguage: "vi",
      publisher: { "@id": organization },
    },
  ];

  const breadcrumb = [{ name: "FlowerChain", path: "/" }];
  // Breadcrumb names match the storefront navigation labels.
  if (path === "/branches") {
    breadcrumb.push({ name: "Chi nhánh", path });
  } else if (path === "/flower-care") {
    breadcrumb.push({ name: "Chăm sóc hoa", path });
  } else if (path === "/bouquets" || path.startsWith("/bouquets/")) {
    breadcrumb.push({ name: "Danh mục hoa", path: "/bouquets" });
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
