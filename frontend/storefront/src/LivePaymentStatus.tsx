import { useEffect, useState } from "react";
import {
  ApiProblemError,
  Button,
  formatVnd,
  orderStatusLabel,
  paymentStatusLabel,
  type PaymentStatusResponse,
} from "@flowerchain/shared";
import { storefrontPublicApi } from "./liveStorefront";
import "./live-payments.css";

/*
 * The page an online gateway sends the customer back to (TASK-044). The gateway adds its own query parameters, and
 * the customer is signed out by then (the access token lives in memory only, TEST-024), so the page asks the public
 * status endpoint about the payment reference. Only the server's paymentStatus PAID proves payment (REQ-009): the
 * redirect itself, and any result code the gateway puts in the address, prove nothing.
 */

// VNPay returns vnp_TxnRef, PayOS orderCode, the sandbox gateway reference. The first one present is used.
const referenceParameters = ["vnp_TxnRef", "orderCode", "reference"] as const;

export interface PaymentReturn {
  /** The payment reference (digits only), or null when the address has none or it is malformed. */
  reference: string | null;
  /** PayOS adds cancel=true when the customer cancels on its page. */
  cancelled: boolean;
}

export function readPaymentReturn(search: string): PaymentReturn {
  const params = new URLSearchParams(search);
  let raw = "";
  for (const name of referenceParameters) {
    const value = params.get(name)?.trim();
    if (value) {
      raw = value;
      break;
    }
  }
  return { reference: /^\d{1,32}$/.test(raw) ? raw : null, cancelled: params.get("cancel") === "true" };
}

type View =
  | { kind: "checking" }
  | { kind: "waiting"; status: PaymentStatusResponse }
  | { kind: "paid"; status: PaymentStatusResponse }
  | { kind: "settled"; status: PaymentStatusResponse }
  | { kind: "cancelled"; status: PaymentStatusResponse }
  | { kind: "failed"; status: PaymentStatusResponse }
  | { kind: "unknown" }
  | { kind: "timeout"; status?: PaymentStatusResponse };

const failedSessionStates = new Set(["FAILED", "EXPIRED", "CANCELLED"]);

function viewFor(status: PaymentStatusResponse, cancelledByCustomer: boolean): View {
  if (status.paymentStatus === "PAID") return { kind: "paid", status };
  if (status.paymentStatus !== "UNPAID") return { kind: "settled", status };
  if (status.orderStatus === "CANCELLED" || failedSessionStates.has(String(status.sessionStatus).toUpperCase())) {
    return { kind: "failed", status };
  }
  if (cancelledByCustomer) return { kind: "cancelled", status };
  return { kind: "waiting", status };
}

function isStatusResponse(value: unknown): value is PaymentStatusResponse {
  if (typeof value !== "object" || value === null) return false;
  const { paymentStatus, orderStatus, orderNumber } = value as Record<string, unknown>;
  return typeof paymentStatus === "string" && typeof orderStatus === "string" && typeof orderNumber === "string";
}

function headingFor(view: View) {
  switch (view.kind) {
    case "paid": return "Máy chủ đã xác nhận thanh toán";
    case "settled": return "Trạng thái thanh toán của đơn";
    case "cancelled": return "Bạn đã hủy thanh toán";
    case "failed": return "Thanh toán chưa thành công";
    case "unknown": return "Không tìm thấy giao dịch thanh toán";
    case "timeout": return "Chưa nhận được xác nhận thanh toán";
    default: return "Đang chờ máy chủ xác nhận thanh toán";
  }
}

function MessageFor({ view }: { view: View }) {
  switch (view.kind) {
    case "paid":
      return <p>Cổng thanh toán đã báo cho máy chủ và máy chủ đã xác minh khoản thanh toán của đơn {view.status.orderNumber}.
        Cửa hàng sẽ chuẩn bị hoa cho bạn.</p>;
    case "settled":
      return <p>Trạng thái thanh toán hiện tại: {paymentStatusLabel(view.status.paymentStatus)}.</p>;
    case "cancelled":
      return <p>Máy chủ chưa ghi nhận khoản thanh toán nào cho đơn {view.status.orderNumber}. Đơn vẫn chờ thanh toán;
        bạn có thể thanh toán lại ở trang Đơn hàng của tôi.</p>;
    case "failed":
      return view.status.orderStatus === "CANCELLED"
        ? <p>Đơn {view.status.orderNumber} đã bị hủy nên không thể thanh toán nữa.</p>
        : <p>Cổng thanh toán báo giao dịch chưa thành công và máy chủ chưa ghi nhận khoản thanh toán nào. Bạn có thể
          thanh toán lại ở trang Đơn hàng của tôi.</p>;
    case "unknown":
      return <p>Đường dẫn này không có mã giao dịch hợp lệ, hoặc máy chủ không tìm thấy mã này. Vui lòng xem trạng thái
        đơn ở trang Đơn hàng của tôi.</p>;
    case "timeout":
      return <>
        <p>Máy chủ chưa nhận được xác nhận từ cổng thanh toán. Nếu bạn đã thanh toán, việc xác nhận có thể mất thêm ít phút.</p>
        <p>Vui lòng chưa thanh toán lại cho tới khi kiểm tra xong.</p>
      </>;
    default:
      return <>
        <p>Việc trình duyệt quay lại trang này chưa chứng minh bạn đã thanh toán. Đơn chỉ được tính là đã thanh toán khi
          máy chủ nhận và xác minh thông báo có chữ ký từ cổng thanh toán.</p>
        <p>Trang này tự kiểm tra lại sau vài giây.</p>
      </>;
  }
}

export function LivePaymentStatus({
  search,
  onOpenOrders,
  onContinueShopping,
  pollIntervalMs = 3000,
  pollLimitMs = 120_000,
}: {
  /** The query string the gateway returned with; read from the address bar when omitted. */
  search?: string;
  onOpenOrders: () => void;
  onContinueShopping: () => void;
  pollIntervalMs?: number;
  pollLimitMs?: number;
}) {
  const [{ reference, cancelled }] = useState(() =>
    readPaymentReturn(search ?? (typeof window === "undefined" ? "" : window.location.search)));
  const [view, setView] = useState<View>(() => (reference ? { kind: "checking" } : { kind: "unknown" }));
  const [round, setRound] = useState(0);

  useEffect(() => {
    if (!reference) return;
    const checks = Math.max(1, Math.floor(pollLimitMs / pollIntervalMs));
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let controller: AbortController | undefined;
    let made = 0;
    let latest: PaymentStatusResponse | undefined;

    async function check() {
      made += 1;
      controller = new AbortController();
      try {
        const answer = await storefrontPublicApi.get<unknown>(
          `/storefront/payments/status?reference=${encodeURIComponent(reference ?? "")}`,
          { signal: controller.signal },
        );
        if (stopped) return;
        if (!isStatusResponse(answer)) throw new Error("Invalid payment status response");
        latest = answer;
        const next = viewFor(answer, cancelled);
        setView(next);
        if (next.kind !== "waiting") return;
      } catch (error) {
        if (stopped) return;
        if (error instanceof ApiProblemError && error.problem.status === 404) {
          setView({ kind: "unknown" });
          return;
        }
        // A network or server error: keep asking until the time is up.
      }
      if (made >= checks) {
        setView({ kind: "timeout", status: latest });
        return;
      }
      timer = setTimeout(() => void check(), pollIntervalMs);
    }

    setView({ kind: "checking" });
    void check();
    return () => {
      stopped = true;
      controller?.abort();
      if (timer) clearTimeout(timer);
    };
  }, [reference, cancelled, round, pollIntervalMs, pollLimitMs]);

  const status = "status" in view ? view.status : undefined;
  const canCheckAgain = reference !== null && (view.kind === "timeout" || view.kind === "cancelled" || view.kind === "failed");

  return (
    <section className="live-payment-status" data-testid="live-payment-status" data-state={view.kind}
      aria-busy={view.kind === "checking"}>
      <h1>{headingFor(view)}</h1>
      <div className="live-panel-card">
        <div className="live-payment-status-message" role="status" aria-live="polite">
          <MessageFor view={view} />
        </div>
        {status && (
          <dl className="live-payment-status-facts">
            <div><dt>Đơn hàng</dt><dd>{status.orderNumber}</dd></div>
            <div><dt>Số tiền</dt><dd>{formatVnd(status.amount)}</dd></div>
            <div><dt>Trạng thái thanh toán</dt><dd>{paymentStatusLabel(status.paymentStatus)}</dd></div>
            <div><dt>Trạng thái đơn</dt><dd>{orderStatusLabel(status.orderStatus)}</dd></div>
          </dl>
        )}
        <div className="live-payment-status-actions">
          {canCheckAgain && <Button onClick={() => setRound((value) => value + 1)}>Kiểm tra lại</Button>}
          <Button variant={canCheckAgain ? "secondary" : "primary"} onClick={onOpenOrders}>Xem đơn hàng của tôi</Button>
          <Button variant="secondary" onClick={onContinueShopping}>Tiếp tục xem hoa</Button>
        </div>
      </div>
    </section>
  );
}
