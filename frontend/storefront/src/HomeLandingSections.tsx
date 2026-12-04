/// <reference types="vite/client" />

import { useEffect, useRef, type ReactNode, type RefObject } from "react";
import { StateFeedbackBlock, type PublicBranchResponse } from "@flowerchain/shared";
import { useLiveBranches, type Load, type LiveBranches } from "./liveStorefront";
import "./storefront-landing.css";

/**
 * Homepage photographs (TASK-035). Licensed stand-ins until the shops' own photographs exist: Unsplash frames
 * (CC0) and two direct2Florist frames (CC BY 2.0), all via Wikimedia Commons, credited in the footer.
 */
const landingImage = (name: string, width: number) => `${import.meta.env.BASE_URL}images/landing/${name}-${width}.webp`;
const srcSetOf = (name: string, widths: readonly number[]) =>
  widths.map((width) => `${landingImage(name, width)} ${width}w`).join(", ");

type PhotoLink = (photo: ReactNode) => ReactNode;

/** The hero's full-bleed photograph, with a 4:5 crop for phones. Nothing is written over it. */
export function HomeHeroPhoto() {
  return (
    <picture className="shop-hero-photo">
      <source media="(max-width: 639px)" srcSet={landingImage("hero-roses-phone", 780)} width={780} height={975} />
      <img
        src={landingImage("hero-roses", 1440)}
        srcSet={srcSetOf("hero-roses", [960, 1440, 1920])}
        // On a tablet the photograph is taller than it is wide, so its 3:2 source is cropped from a wider picture.
        sizes="(max-width: 1023px) 140vw, 100vw"
        width={1920}
        height={1282}
        alt="Bó hồng phấn và hồng kem cắm cùng cỏ khô"
        fetchPriority="high"
        decoding="async"
      />
    </picture>
  );
}

// Only facts that the live cash-on-delivery checkout already does (REQ-005, REQ-014, REQ-016, REQ-018).
// No delivery times or fees are promised here: those are not decided yet.
const deliverySteps = [
  {
    title: "Chọn hoa",
    text: "Chọn mẫu hoa bạn thích trong bộ sưu tập theo mùa.",
    photo: "chapter-choose",
    alt: "Những bó tulip và hồng nhiều màu gói giấy",
    height: 1067,
  },
  {
    title: "Nhập địa chỉ",
    text: "Đơn hàng được chuyển tới cửa hàng FlowerChain gần nhất có đủ mọi món bạn chọn.",
    photo: "chapter-shop",
    alt: "Thợ cắm hoa cắt gốc cành lá trên bàn phủ giấy kraft",
    height: 1067,
  },
  {
    title: "Kiểm tra tổng tiền",
    text: "Bạn xem giá của cửa hàng đó cùng phí giao hàng, và xác nhận tổng tiền trước khi đặt.",
    photo: "chapter-total",
    alt: "Bàn làm việc của tiệm hoa với kéo, giấy gói và máy tính xách tay",
    height: 987,
  },
  {
    title: "Trả tiền khi nhận hoa",
    text: "Bạn thanh toán bằng tiền mặt khi hoa được giao tới.",
    photo: "chapter-cash",
    alt: "Hai tay cầm bó hoa gói giấy màu kem",
    height: 1200,
  },
] as const;

type MomentLoader = { mount: (host: HTMLElement) => Promise<unknown> };
type MomentHost = HTMLElement & { __moment?: { destroy?: () => void }; __momentP?: Promise<unknown> };

/**
 * Mounts the design kit's scroll moment on one block (public/assets/moments, copied unchanged from the
 * design-taste-frontend skill). Under reduced motion, without script or when its module fails, the block
 * stands as written. It is released when the block leaves the page, so a route change leaves no listener behind.
 */
function useKitMoment(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const host = ref.current as MomentHost | null;
    if (!host || import.meta.env.MODE === "test" || typeof IntersectionObserver === "undefined") return;
    let cancelled = false;
    // The loader mounts only what it is handed, never every [data-moment] it finds on its own.
    (window as Window & { __momentsManual?: boolean }).__momentsManual = true;
    // An absolute URL: the dev server then serves the public file as it is, instead of trying to bundle it.
    const loaderUrl = new URL(`${import.meta.env.BASE_URL}assets/moments/moments.js`, window.location.origin).href;
    (import(/* @vite-ignore */ loaderUrl) as Promise<MomentLoader>)
      .then((loader) => (cancelled ? undefined : loader.mount(host)))
      .catch(() => undefined);
    return () => {
      cancelled = true;
      const release = () => {
        host.__moment?.destroy?.();
        delete host.__moment;
        delete host.__momentP;
        host.removeAttribute("data-moment-mounted");
      };
      host.__momentP?.then(release, release);
    };
  }, [ref]);
}

/** Screen 3: how delivery works, four steps side by side, each a photograph over its words. */
export function DeliveryStepsSection() {
  return (
    <section className="shop-steps shop-screen" aria-labelledby="shop-delivery-title" data-testid="landing-delivery-steps">
      <div className="shop-wrap wrap">
        <div className="shop-section-head">
          <div>
            <h2 id="shop-delivery-title">Cách chúng tôi <em>giao hoa</em></h2>
            <p>Mỗi đơn hàng do chính một cửa hàng của chúng tôi chuẩn bị, không qua kho trung gian.</p>
          </div>
        </div>
        <ol className="shop-steps-list">
          {deliverySteps.map((step, index) => (
            <li key={step.title} className="shop-step">
              <span className="shop-photo-frame shop-step-photo">
                <img
                  src={landingImage(step.photo, 960)}
                  width={960}
                  height={Math.round((step.height * 960) / 1600)}
                  alt={step.alt}
                  loading="lazy"
                  decoding="async"
                />
              </span>
              <span className="shop-step-number tabular-nums" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
              <h3>{step.title}</h3>
              <p>{step.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/**
 * Shop directory. Shows fixed branches (demo mode), or a live list the page already loads (`source`),
 * or loads the live public branch list itself. On the homepage a photograph of a florist at work stands
 * beside the list and links to the shops page.
 */
export function FlowerShopsSection({
  branches: fixedBranches,
  source,
  variant = "home",
  renderPhotoLink,
}: {
  branches?: readonly PublicBranchResponse[];
  source?: LiveBranches;
  variant?: "home" | "page";
  renderPhotoLink?: PhotoLink;
}) {
  const own = useLiveBranches(!fixedBranches && !source);
  const live = source ?? own;
  const shops: Load<PublicBranchResponse[]> = fixedBranches ? { status: "ready", data: [...fixedBranches] } : live.state;
  const Title = variant === "page" ? "h1" : "h2";
  const ShopName = variant === "page" ? "h2" : "h3";
  const cities = shops.status === "ready" ? new Set(shops.data.map((branch) => branch.city)).size : 0;

  const directory = (
    <>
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
    </>
  );

  if (variant === "page") {
    return (
      <section className="shop-locations" aria-labelledby="shop-locations-title" aria-busy={shops.status === "loading"} data-testid="landing-shops">
        {directory}
      </section>
    );
  }

  const photo = (
    <span className="shop-photo-frame">
      <img
        src={landingImage("shops-florist", 1280)}
        srcSet={srcSetOf("shops-florist", [800, 1280])}
        sizes="(max-width: 1023px) 100vw, 68vw"
        width={1280}
        height={853}
        alt="Thợ cắm hoa đeo tạp dề tỉa cành cho bó hoa gói giấy"
        loading="lazy"
        decoding="async"
      />
    </span>
  );
  return (
    <section className="shop-locations shop-screen" aria-labelledby="shop-locations-title" aria-busy={shops.status === "loading"} data-testid="landing-shops">
      <div className="shop-wrap wrap shop-split">
        <div className="shop-split-text">{directory}</div>
        <div className="shop-split-photo">{renderPhotoLink ? renderPhotoLink(photo) : photo}</div>
      </div>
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

/** Every answer is shown open: nothing to expand, nothing that animates height. A tall photograph stands beside them. */
export function OrderQuestionsSection({ renderPhotoLink }: { renderPhotoLink?: PhotoLink }) {
  const photo = (
    <span className="shop-photo-frame shop-photo-frame--tall">
      <img
        src={landingImage("faq-peonies", 1080)}
        srcSet={srcSetOf("faq-peonies", [640, 1080])}
        sizes="(max-width: 1023px) 100vw, 38vw"
        width={1080}
        height={1350}
        alt="Bình gốm cắm mẫu đơn hồng"
        loading="lazy"
        decoding="async"
      />
    </span>
  );
  return (
    <section className="shop-faq shop-screen" aria-labelledby="shop-faq-title" data-testid="landing-faq">
      <div className="shop-wrap wrap shop-split shop-split--faq">
        <div className="shop-split-text">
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
        </div>
        <div className="shop-split-photo">{renderPhotoLink ? renderPhotoLink(photo) : photo}</div>
      </div>
    </section>
  );
}

/**
 * The homepage close, the first row of the footer: one statement, the main action and a photograph. The
 * statement is the page's scroll moment (the kit's word-highlight): its words turn from half tone to full as it
 * crosses the middle of the screen, colour only, and run back on the way up. Without script or with reduced
 * motion the statement simply stands in full.
 */
export function ClosingCall({ action }: { action: ReactNode }) {
  const block = useRef<HTMLElement>(null);
  useKitMoment(block);
  return (
    <section ref={block} className="shop-closing" aria-labelledby="shop-closing-title" data-moment="word-highlight" data-testid="landing-closing">
      <div className="shop-closing-text">
        <h2 id="shop-closing-title" className="shop-closing-statement mo-wh__text">
          Hoa từ cửa hàng của chúng tôi, <strong>trả tiền mặt</strong> tại nhà.
        </h2>
        <div className="shop-closing-action">{action}</div>
      </div>
      <span className="shop-photo-frame shop-closing-photo">
        <img
          src={landingImage("close-roses", 1440)}
          srcSet={srcSetOf("close-roses", [960, 1440])}
          sizes="(max-width: 1023px) 92vw, 46vw"
          width={1440}
          height={810}
          alt="Bó hồng cam nhiều nụ"
          loading="lazy"
          decoding="async"
        />
      </span>
    </section>
  );
}
