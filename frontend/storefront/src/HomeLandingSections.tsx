import type { CSSProperties, ReactNode } from "react";
import { StateFeedbackBlock, type PublicBranchResponse } from "@flowerchain/shared";
import { useLiveBranches, type Load, type LiveBranches } from "./liveStorefront";
import "./storefront-landing.css";

// Only facts that the live cash-on-delivery checkout already does (REQ-005, REQ-014, REQ-016, REQ-018).
// No delivery times or fees are promised here: those are not decided yet.
const deliverySteps = [
  ["Chọn hoa", "Chọn mẫu hoa bạn thích trong bộ sưu tập theo mùa."],
  ["Nhập địa chỉ", "Đơn hàng được chuyển tới cửa hàng FlowerChain gần nhất có đủ mọi món bạn chọn."],
  ["Kiểm tra tổng tiền", "Bạn xem giá của cửa hàng đó cùng phí giao hàng, và xác nhận tổng tiền trước khi đặt."],
  ["Trả tiền khi nhận hoa", "Bạn thanh toán bằng tiền mặt khi hoa được giao tới."],
] as const;

export function DeliveryStepsSection({ action }: { action: ReactNode }) {
  return (
    <section className="shop-delivery" aria-labelledby="shop-delivery-title" data-testid="landing-delivery-steps">
      <div className="shop-wrap">
        <div className="shop-section-head">
          <div>
            <h2 id="shop-delivery-title">Cách chúng tôi <em>giao hoa</em></h2>
            <p>Mỗi đơn hàng do chính một cửa hàng của chúng tôi chuẩn bị, không qua kho trung gian.</p>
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
          <Title id="shop-locations-title">Hệ thống <em>cửa hàng</em></Title>
          <p>Tìm cửa hàng FlowerChain gần bạn.</p>
        </div>
        {shops.status === "ready" && shops.data.length > 0 && (
          <p className="shop-locations-count">
            {shops.data.length} cửa hàng tại {cities} tỉnh/thành
          </p>
        )}
      </div>

      {shops.status === "loading" && <p className="shop-locations-note">Đang tải danh sách cửa hàng…</p>}
      {shops.status === "error" && (
        <StateFeedbackBlock
          state="error"
          title="Chưa tải được danh sách cửa hàng"
          message="Đã có lỗi khi tải danh sách cửa hàng. Vui lòng thử lại."
          actionLabel="Thử lại"
          onAction={live.retry}
        />
      )}
      {shops.status === "ready" && shops.data.length === 0 && (
        <p className="shop-locations-note">Danh sách cửa hàng sẽ sớm có ở đây.</p>
      )}
      {shops.status === "ready" && shops.data.length > 0 && (
        <ul className="shop-locations-list">
          {shops.data.map((branch) => (
            <li key={branch.id} className="shop-locations-item" data-testid="landing-shop">
              <ShopName className="shop-locations-name">{branch.name}</ShopName>
              <p>{[branch.streetAddress, branch.district, branch.city].filter(Boolean).join(", ")}</p>
              {/* Opening hours as "07:00–21:00": an en dash without spaces (vietnamese-glossary.md §2). */}
              <p className="shop-locations-hours">{branch.operatingHours ? `Mở cửa ${branch.operatingHours.replace(/\s*[-–]\s*/, "–")}` : ""}</p>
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
  ["Tôi thanh toán bằng cách nào?", "Bạn trả tiền mặt khi nhận hoa. Hiện chúng tôi chưa nhận thanh toán trực tuyến."],
  ["Cửa hàng nào chuẩn bị đơn của tôi?", "Cửa hàng FlowerChain gần bạn nhất có đủ mọi món bạn chọn. Bạn sẽ thấy tên cửa hàng trước khi đặt hàng."],
  ["Vì sao giá ở mỗi cửa hàng có thể khác nhau?", "Mỗi cửa hàng của chúng tôi có bảng giá riêng. Tổng tiền tính theo giá của cửa hàng chuẩn bị đơn, và bạn xác nhận trước khi đặt."],
  ["Có tính phí giao hàng không?", "Nếu có phí giao hàng, phí sẽ hiện cùng tổng tiền trước khi bạn đặt."],
  ["Tôi có cần tài khoản không?", "Có. Bạn đăng nhập hoặc tạo tài khoản trước khi lấy báo giá giao hàng."],
] as const;

/** Every answer is shown open: nothing to expand, nothing that animates height. */
export function OrderQuestionsSection() {
  return (
    <section className="shop-wrap shop-faq" aria-labelledby="shop-faq-title" data-testid="landing-faq">
      <div className="shop-section-head">
        <div>
          <h2 id="shop-faq-title">Câu hỏi trước khi <em>đặt hoa</em></h2>
          <p>Về thanh toán, giá và cửa hàng chuẩn bị hoa cho bạn.</p>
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

// Twelve words, as before: the scroll moment lights one word per 5% of the section's entry.
const statement = "Hoa từ cửa hàng của chúng tôi, trả tiền mặt tại nhà.".split(" ");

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
