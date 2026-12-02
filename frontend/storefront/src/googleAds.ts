/// <reference types="vite/client" />

import { createApiClient, type OrderDetailResponse } from "@flowerchain/shared";

export type GoogleAdsConsent = "granted" | "denied";

type GoogleTag = (command: string, ...parameters: unknown[]) => void;
type GoogleTagWindow = Window & { dataLayer?: unknown[]; gtag?: GoogleTag };

const consentKey = "flowerchain.google-ads-consent";
const adsId = import.meta.env.VITE_GOOGLE_ADS_ID?.trim() ?? "";
const callConversionLabel = import.meta.env.VITE_GOOGLE_ADS_CALL_CONVERSION_LABEL?.trim() ?? "";
const purchaseConversionLabel = import.meta.env.VITE_GOOGLE_ADS_CONVERSION_LABEL?.trim() ?? "";
const queuedPurchases = new Set<string>();
let fallbackConsent: GoogleAdsConsent | null = null;
let tag: GoogleTag | undefined;

export function isGoogleAdsConfigured(): boolean {
  return /^AW-\d{1,20}$/.test(adsId);
}

export function copyGoogleAdsClickIds(source: URLSearchParams, target: URLSearchParams): void {
  for (const key of ["gclid", "gbraid", "wbraid"]) {
    const clickId = source.get(key);
    if (clickId && /^[\w-]{1,256}$/.test(clickId)) target.set(key, clickId);
  }
}

export function getGoogleAdsConsent(): GoogleAdsConsent | null {
  if (typeof window === "undefined") return null;
  if (fallbackConsent) return fallbackConsent;
  try {
    const choice = window.localStorage.getItem(consentKey);
    return choice === "granted" || choice === "denied" ? choice : null;
  } catch {
    return null;
  }
}

export function setGoogleAdsConsent(choice: GoogleAdsConsent): void {
  if (typeof window === "undefined") return;
  const previousChoice = getGoogleAdsConsent();
  try {
    window.localStorage.setItem(consentKey, choice);
    fallbackConsent = null;
  } catch {
    fallbackConsent = choice;
  }
  if (tag && previousChoice !== choice) {
    tag("consent", "update", consentSettings(choice));
  } else if (choice === "granted") {
    initializeGoogleAds();
  }
}

export function initializeGoogleAds(): void {
  if (tag || !isGoogleAdsConfigured() || getGoogleAdsConsent() !== "granted") return;

  const ads = window as GoogleTagWindow;
  const dataLayer = (ads.dataLayer ??= []);
  tag = ads.gtag ??= function gtag() {
    dataLayer.push(arguments);
  };

  tag("consent", "default", consentSettings("denied"));
  tag("consent", "update", consentSettings("granted"));
  tag("js", new Date());
  const pageLocation = new URL(import.meta.env.BASE_URL, window.location.origin);
  copyGoogleAdsClickIds(new URLSearchParams(window.location.search), pageLocation.searchParams);
  tag("config", adsId, {
    send_page_view: false,
    allow_ad_personalization_signals: false,
    page_location: pageLocation.href,
  });

  const script = document.createElement("script");
  script.src = `https://www.googletagmanager.com/gtag/js?id=${adsId}`;
  script.async = true;
  script.referrerPolicy = "no-referrer";
  script.dataset.flowerchainGoogleAds = "";
  document.head.append(script);
}

// Call from a real storefront telephone link. The click event carries no telephone number.
export function trackGoogleAdsCallClick(): boolean {
  if (!isConversionEnabled(callConversionLabel)) return false;
  initializeGoogleAds();
  if (!tag) return false;
  tag("event", "conversion", { send_to: `${adsId}/${callConversionLabel}` });
  return true;
}

// Use only on a confirmed, authenticated storefront order. The demo checkout never calls this.
export async function recordVerifiedGoogleAdsPurchase(
  orderId: string,
  getAccessToken: () => string | null,
): Promise<boolean> {
  if (!isConversionEnabled(purchaseConversionLabel) || queuedPurchases.has(orderId)) return false;
  if (!/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/.test(orderId)) return false;

  try {
    const accessToken = getAccessToken();
    if (!accessToken) return false;
    const api = createApiClient({ getAccessToken: () => accessToken });
    const order = await api.get<OrderDetailResponse>(`/storefront/orders/${orderId}`);
    if (
      order?.id !== orderId ||
      order.paymentStatus !== "PAID" ||
      order.status === "PENDING_PAYMENT" ||
      order.status === "CANCELLED" ||
      !/^[A-Z]{3}$/.test(order.currencyCode) ||
      !/^\d+(?:\.\d{1,2})?$/.test(order.totalAmount)
    ) return false;

    const value = Number(order.totalAmount);
    if (!Number.isFinite(value) || value <= 0 || queuedPurchases.has(orderId)) return false;
    if (!isConversionEnabled(purchaseConversionLabel)) return false;

    initializeGoogleAds();
    if (!tag) return false;
    tag("event", "conversion", {
      send_to: `${adsId}/${purchaseConversionLabel}`,
      value,
      currency: order.currencyCode,
      transaction_id: orderId,
    });
    queuedPurchases.add(orderId);
    return true;
  } catch {
    return false;
  }
}

function isConversionEnabled(label: string): boolean {
  return isGoogleAdsConfigured() && /^[\w-]{1,128}$/.test(label) && getGoogleAdsConsent() === "granted";
}

function consentSettings(choice: GoogleAdsConsent) {
  return {
    ad_storage: choice,
    ad_user_data: choice,
    ad_personalization: "denied",
    analytics_storage: "denied",
  };
}
