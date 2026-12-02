import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const adsWindow = window as Window & { dataLayer?: unknown[]; gtag?: unknown };
const orderId = "550e8400-e29b-41d4-a716-446655440010";

function commands() {
  return adsWindow.dataLayer?.map((entry) => Array.from(entry as ArrayLike<unknown>)) ?? [];
}

function conversions() {
  return commands().filter(([command, name]) => command === "event" && name === "conversion");
}

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv("VITE_GOOGLE_ADS_ID", "AW-1234567");
  vi.stubEnv("VITE_GOOGLE_ADS_CALL_CONVERSION_LABEL", "Call_Label");
  vi.stubEnv("VITE_GOOGLE_ADS_CONVERSION_LABEL", "Purchase_Label");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  delete adsWindow.dataLayer;
  delete adsWindow.gtag;
  localStorage.clear();
  document.querySelectorAll("[data-flowerchain-google-ads]").forEach((script) => script.remove());
});

describe("Google Ads storefront measurement", () => {
  it("loads a single tag only with explicit consent and stops conversions after withdrawal", async () => {
    const ads = await import("../../storefront/src/googleAds");
    ads.initializeGoogleAds();
    expect(ads.trackGoogleAdsCallClick()).toBe(false);
    expect(document.querySelector("[data-flowerchain-google-ads]")).toBeNull();
    expect(ads.getGoogleAdsConsent()).toBeNull();

    ads.setGoogleAdsConsent("granted");
    ads.initializeGoogleAds();
    expect(document.querySelectorAll("[data-flowerchain-google-ads]")).toHaveLength(1);
    expect(ads.trackGoogleAdsCallClick()).toBe(true);
    expect(conversions()).toEqual([["event", "conversion", { send_to: "AW-1234567/Call_Label" }]]);

    ads.setGoogleAdsConsent("denied");
    expect(ads.getGoogleAdsConsent()).toBe("denied");
    expect(ads.trackGoogleAdsCallClick()).toBe(false);
    expect(commands().at(-1)).toEqual([
      "consent", "update",
      { ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied", analytics_storage: "denied" },
    ]);
  });

  it("rejects an invalid Ads destination even if the user opts in", async () => {
    vi.stubEnv("VITE_GOOGLE_ADS_ID", "AW-12345/Unexpected");
    const ads = await import("../../storefront/src/googleAds");
    expect(ads.isGoogleAdsConfigured()).toBe(false);
    ads.setGoogleAdsConsent("granted");
    expect(document.querySelector("[data-flowerchain-google-ads]")).toBeNull();
    expect(ads.trackGoogleAdsCallClick()).toBe(false);
  });

  it("queues only a matching paid server order and sends no customer details", async () => {
    const ads = await import("../../storefront/src/googleAds");
    const order = {
      id: orderId, status: "CONFIRMED", paymentStatus: "UNPAID", currencyCode: "VND", totalAmount: "450000.00",
      recipientName: "Customer name", recipientPhone: "+84912345678",
    };
    const fetchOrder = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify(order)))
      .mockResolvedValueOnce(new Response(JSON.stringify({ ...order, paymentStatus: "PAID" })));
    vi.stubGlobal("fetch", fetchOrder);
    const getAccessToken = () => "local-test-token";
    ads.setGoogleAdsConsent("granted");

    expect(await ads.recordVerifiedGoogleAdsPurchase("order-12345", getAccessToken)).toBe(false);
    expect(fetchOrder).not.toHaveBeenCalled();
    expect(await ads.recordVerifiedGoogleAdsPurchase(orderId, getAccessToken)).toBe(false);
    expect(conversions()).toHaveLength(0);

    expect(await ads.recordVerifiedGoogleAdsPurchase(orderId, getAccessToken)).toBe(true);
    expect(fetchOrder).toHaveBeenCalledWith(
      `/api/v1/storefront/orders/${orderId}`,
      expect.objectContaining({ method: "GET" }),
    );
    expect(conversions()).toEqual([[
      "event", "conversion",
      { send_to: "AW-1234567/Purchase_Label", value: 450000, currency: "VND", transaction_id: orderId },
    ]]);
    expect(await ads.recordVerifiedGoogleAdsPurchase(orderId, getAccessToken)).toBe(false);
    expect(fetchOrder).toHaveBeenCalledTimes(2);
  });
});
