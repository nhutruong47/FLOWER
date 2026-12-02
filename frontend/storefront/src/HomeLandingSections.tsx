import type { CSSProperties, ReactNode } from "react";
import { StateFeedbackBlock, type PublicBranchResponse } from "@flowerchain/shared";
import { useLiveBranches, type Load, type LiveBranches } from "./liveStorefront";
import "./storefront-landing.css";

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

/**
 * Shop directory. Shows fixed branches (demo mode), or a live list the page already loads (`source`),
 * or loads the live public branch list itself.
 */
export function FlowerShopsSection({
  branches: fixedBranches,
  source,
  variant = "home",
}: {
  branches?: readonly PublicBranchResponse[];
  source?: LiveBranches;
  variant?: "home" | "page";
}) {
  const own = useLiveBranches(!fixedBranches && !source);
  const live = source ?? own;
  const shops: Load<PublicBranchResponse[]> = fixedBranches ? { status: "ready", data: [...fixedBranches] } : live.state;
  const Title = variant === "page" ? "h1" : "h2";
  const ShopName = variant === "page" ? "h2" : "h3";
  const cities = shops.status === "ready" ? new Set(shops.data.map((branch) => branch.city)).size : 0;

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
        {shops.status === "ready" && shops.data.length > 0 && (
          <p className="shop-locations-count">
            {shops.data.length} {shops.data.length === 1 ? "shop" : "shops"} in {cities} {cities === 1 ? "city" : "cities"}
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
          onAction={live.retry}
        />
      )}
      {shops.status === "ready" && shops.data.length === 0 && (
        <p className="shop-locations-note">Our shop list will appear here soon.</p>
      )}
      {shops.status === "ready" && shops.data.length > 0 && (
        <ul className="shop-locations-list">
          {shops.data.map((branch) => (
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

// Answers state only what the live cash-on-delivery checkout does (REQ-004, REQ-014, REQ-018).
const questions = [
  ["How do I pay?", "In cash, when your flowers arrive. We don't take payment online."],
  ["Which shop prepares my order?", "The nearest FlowerChain shop that has every item you chose in stock. You see its name before you place the order."],
  ["Why can prices differ between shops?", "Each of our shops has its own prices. Your total uses the prices of the shop that prepares your order, and you confirm it before you order."],
  ["Is there a delivery fee?", "Any delivery fee is shown with your total before you place the order."],
  ["Do I need an account?", "Yes. You sign in or create an account before you get a delivery quote."],
] as const;

/** Every answer is shown open: nothing to expand, nothing that animates height. */
export function OrderQuestionsSection() {
  return (
    <section className="shop-wrap shop-faq" aria-labelledby="shop-faq-title" data-testid="landing-faq">
      <div className="shop-section-head">
        <div>
          <h2 id="shop-faq-title">Questions before you <em>order</em></h2>
          <p>Paying, prices and the shop that prepares your flowers.</p>
        </div>
      </div>
      <ul className="shop-faq-list">
        {questions.map(([question, answer]) => (
          <li key={question} className="shop-faq-item">
            <h3>{question}</h3>
            <p>{answer}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

const statement = "Flowers from our own shops, paid for in cash at your door.".split(" ");

/**
 * The closing statement. Its words light up from muted to ink as the section scrolls through the
 * screen (CSS scroll-driven animation, colour only). Without support, without CSS animation or with
 * reduced motion, the statement simply stands in ink.
 */
export function ClosingSection({ action }: { action: ReactNode }) {
  return (
    <section className="shop-closing" aria-labelledby="shop-closing-title" data-moment="word-highlight" data-testid="landing-closing">
      <div className="shop-wrap shop-closing-inner">
        <h2 id="shop-closing-title" className="shop-closing-statement">
          {statement.map((word, index) => (
            <span key={index} style={{ "--i": index } as CSSProperties}>{word}{index < statement.length - 1 ? " " : ""}</span>
          ))}
        </h2>
        <div className="shop-closing-action">{action}</div>
      </div>
    </section>
  );
}
