export function getStorefrontBasePath(value) {
  if (
    !value.startsWith("/") || value.includes("//") || /[?#\\\s]/.test(value) ||
    value.split("/").some((segment) => segment === "." || segment === "..")
  ) return null;

  return value.endsWith("/") ? value : `${value}/`;
}

export function getStorefrontRoot(value) {
  const configured = value?.trim();
  if (!configured || /[?#\\\s]/.test(configured)) return null;

  let url;
  try {
    url = new URL(configured);
  } catch {
    return null;
  }

  const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  const path = getStorefrontBasePath(url.pathname);
  if (
    (url.protocol !== "https:" && !(local && url.protocol === "http:")) ||
    url.username || url.password || !path
  ) return null;

  url.pathname = path;
  return url;
}
