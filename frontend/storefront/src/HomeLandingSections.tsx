import { useEffect, useState, type ReactNode } from "react";
import { createApiClient, StateFeedbackBlock, type PublicBranchResponse } from "@flowerchain/shared";
import "./storefront-landing.css";

const publicApi = createApiClient({ sameOriginOnly: true });

// Only facts that the live cash-on-delivery checkout already does (REQ-005, REQ-014, REQ-016, REQ-018).
// No delivery times or fees are promised here: those are not decided yet.
const deliverySteps = [
  ["Choose your flowers", "Pick bouquets from the seasonal collection."],
  ["Add your address", "Your order goes to the nearest FlowerChain shop that has every item in stock."],
  ["Check the total", "You see that shop's prices and the delivery fee, and confirm the total before you order."],
  ["Pay on arrival", "Pay in cash when your flowers arrive."],
] as const;

export function DeliveryStepsSection({ action }: { action: ReactNode }) {
  return (
    <section className="shop-delivery" aria-labelledby="shop-delivery-title" data-testid="landing-delivery-steps">
      <div className="shop-wrap">
        <div className="shop-section-head">
          <div>
            <h2 id="shop-delivery-title">How delivery <em>works</em></h2>
            <p>Every order is handled by one of our own shops, never a warehouse.</p>
          </div>
          <div className="shop-delivery-action">{action}</div>
        </div>
        <ol className="shop-delivery-steps">
          {deliverySteps.map(([title, text], index) => (
            <li key={title} className="shop-delivery-step">
              <span className="shop-delivery-number" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
              <h3>{title}</h3>
              <p>{text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

type ShopsState =
  | { status: "loading" }
  | { status: "ready"; branches: PublicBranchResponse[] }
  | { status: "error" };

/** Shop directory. Loads the live public branch list unless fixed branches (demo mode) are given. */
export function FlowerShopsSection({
  branches: fixedBranches,
  variant = "home",
}: {
  branches?: readonly PublicBranchResponse[];
  variant?: "home" | "page";
}) {
  const [state, setState] = useState<ShopsState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (fixedBranches) return;
    let active = true;
    publicApi.get<PublicBranchResponse[]>("/storefront/branches")
      .then((branches) => {
        if (active) setState({ status: "ready", branches: Array.isArray(branches) ? branches : [] });
      })
      .catch(() => {
        if (active) setState({ status: "error" });
      });
    return () => {
      active = false;
    };
  }, [fixedBranches, attempt]);

  const shops: ShopsState = fixedBranches ? { status: "ready", branches: [...fixedBranches] } : state;
  const Title = variant === "page" ? "h1" : "h2";
  const ShopName = variant === "page" ? "h2" : "h3";
  const cities = shops.status === "ready" ? new Set(shops.branches.map((branch) => branch.city)).size : 0;

  return (
    <section
      className={variant === "page" ? "shop-locations" : "shop-locations shop-wrap"}
      aria-labelledby="shop-locations-title"
      aria-busy={shops.status === "loading"}
      data-testid="landing-shops"
    >
      <div className="shop-section-head">
        <div>
          <Title id="shop-locations-title">Our flower <em>shops</em></Title>
          <p>Find a FlowerChain shop near you.</p>
        </div>
        {shops.status === "ready" && shops.branches.length > 0 && (
          <p className="shop-locations-count">
            {shops.branches.length} {shops.branches.length === 1 ? "shop" : "shops"} in {cities} {cities === 1 ? "city" : "cities"}
          </p>
        )}
      </div>

      {shops.status === "loading" && <p className="shop-locations-note">Loading our shops…</p>}
      {shops.status === "error" && (
        <StateFeedbackBlock
          state="error"
          title="Shops unavailable"
          message="We could not load our shops. Please try again."
          actionLabel="Try again"
          onAction={() => {
            setState({ status: "loading" });
            setAttempt((value) => value + 1);
          }}
        />
      )}
      {shops.status === "ready" && shops.branches.length === 0 && (
        <p className="shop-locations-note">Our shop list will appear here soon.</p>
      )}
      {shops.status === "ready" && shops.branches.length > 0 && (
        <ul className="shop-locations-list">
          {shops.branches.map((branch) => (
            <li key={branch.id} className="shop-locations-item" data-testid="landing-shop">
              <ShopName className="shop-locations-name">{branch.name}</ShopName>
              <p>{[branch.streetAddress, branch.district, branch.city].filter(Boolean).join(", ")}</p>
              <p className="shop-locations-hours">{branch.operatingHours ? `Open ${branch.operatingHours.replace("-", "–")}` : ""}</p>
              {branch.phone ? (
                <a className="shop-locations-phone" href={`tel:${branch.phone.replace(/[^\d+]/g, "")}`}>{branch.phone}</a>
              ) : <span />}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
