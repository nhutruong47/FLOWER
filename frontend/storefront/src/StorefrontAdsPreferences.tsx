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
        Advertising preferences
      </button>
      <section
        className="shop-ads-panel"
        id={panelId}
        aria-labelledby={`${panelId}-heading`}
        hidden={!open}
      >
        <h2 id={`${panelId}-heading`}>Advertising measurement</h2>
        <p>Allow Google Ads to measure which adverts lead to actions such as calls. You can change your choice here at any time.</p>
        <div className="shop-ads-actions">
          {consent !== "granted" && (
            <Button onClick={() => choose("granted")}>Allow measurement</Button>
          )}
          <Button variant="secondary" onClick={() => choose("denied")}>
            {consent === "granted" ? "Turn off measurement" : "Keep disabled"}
          </Button>
        </div>
      </section>
    </div>
  );
}
