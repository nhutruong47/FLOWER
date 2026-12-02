import { useEffect, useId, useState } from "react";
import { Button } from "@flowerchain/shared";
import {
  getGoogleAdsConsent,
  initializeGoogleAds,
  isGoogleAdsConfigured,
  setGoogleAdsConsent,
  type GoogleAdsConsent,
} from "./googleAds";

export function StorefrontAdsPreferences({ publicPage }: { publicPage: boolean }) {
  const panelId = useId();
  const [open, setOpen] = useState(false);
  const [consent, setConsent] = useState<GoogleAdsConsent | null>(null);
  const configured = isGoogleAdsConfigured();

  useEffect(() => {
    if (!configured || !publicPage) return;
    const preference = getGoogleAdsConsent();
    setConsent(preference);
    if (preference === null) setOpen(true);
    initializeGoogleAds();
  }, [configured, publicPage]);

  if (!configured) return null;

  function choose(preference: GoogleAdsConsent) {
    setGoogleAdsConsent(preference);
    setConsent(preference);
    setOpen(false);
  }

  return (
    <div className="shop-ads-preferences">
      <button
        type="button"
        className="shop-ads-toggle"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => {
          setConsent(getGoogleAdsConsent());
          setOpen((current) => !current);
        }}
      >
        Tùy chọn quảng cáo
      </button>
      <section
        className="shop-ads-panel"
        id={panelId}
        aria-labelledby={`${panelId}-heading`}
        hidden={!open}
      >
        <h2 id={`${panelId}-heading`}>Đo lường quảng cáo</h2>
        <p>Cho phép Google Ads đo lường quảng cáo nào dẫn tới các thao tác như gọi điện. Bạn có thể đổi lựa chọn tại đây bất cứ lúc nào.</p>
        <div className="shop-ads-actions">
          {consent !== "granted" && (
            <Button onClick={() => choose("granted")}>Cho phép đo lường</Button>
          )}
          <Button variant="secondary" onClick={() => choose("denied")}>
            {consent === "granted" ? "Tắt đo lường" : "Không cho phép"}
          </Button>
        </div>
      </section>
    </div>
  );
}
