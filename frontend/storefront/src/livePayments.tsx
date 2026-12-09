import { useEffect, useId, useState } from "react";
import {
  ApiProblemError,
  createApiClient,
  paymentMethodLabel,
  problemText,
  type CheckoutSessionResponse,
  type OrderDetailResponse,
  type PaymentProviderId,
  type PaymentProviderResponse,
  type PaymentProvidersResponse,
} from "@flowerchain/shared";
import { storefrontPublicApi } from "./liveStorefront";
import "./live-payments.css";

/*
 * Online payment on the live storefront (TASK-044). The browser only asks the server for a gateway page and goes
 * there. Whether an order is paid is decided by the server from the gateway's signed notification (REQ-009);
 * the storefront never treats a redirect as payment.
 */

export type PaymentChoice = "COD" | PaymentProviderId;

const providerIds: ReadonlySet<string> = new Set<PaymentProviderId>(["vnpay", "payos", "sandbox"]);

function isProvider(value: unknown): value is PaymentProviderResponse {
  if (typeof value !== "object" || value === null) return false;
  const { id, displayName, sandbox } = value as Record<string, unknown>;
  return typeof id === "string" && providerIds.has(id) && typeof displayName === "string" && displayName.trim() !== ""
    && typeof sandbox === "boolean";
}

/** The gateways the server offers now, in its order. Empty while loading, on an error, or when none is set up. */
export function useOnlinePaymentProviders(): PaymentProviderResponse[] {
  const [providers, setProviders] = useState<PaymentProviderResponse[]>([]);

  useEffect(() => {
    const controller = new AbortController();
    storefrontPublicApi.get<PaymentProvidersResponse>("/storefront/payments/providers", { signal: controller.signal })
      .then((response) => {
        if (controller.signal.aborted) return;
        setProviders(Array.isArray(response?.providers) ? response.providers.filter(isProvider) : []);
      })
      .catch(() => {
        if (!controller.signal.aborted) setProviders([]);
      });
    return () => controller.abort();
  }, []);

  return providers;
}

/** An online order the customer still has to pay. */
export function isAwaitingOnlinePayment(order: Pick<OrderDetailResponse, "paymentMethod" | "status" | "paymentStatus">) {
  return order.paymentMethod === "ONLINE_GATEWAY" && order.status === "PENDING_PAYMENT" && order.paymentStatus === "UNPAID";
}

function providerOptionLabel(provider: PaymentProviderResponse) {
  return provider.sandbox
    ? `Thanh toán thử qua ${provider.displayName} (chế độ thử nghiệm, không trừ tiền thật)`
    : `${paymentMethodLabel("ONLINE_GATEWAY")} qua ${provider.displayName}`;
}

/** Radio buttons for cash on delivery (optional) and each online gateway. */
export function PaymentChoiceFieldset({
  providers,
  value,
  onChange,
  includeCod = false,
  disabled = false,
  legend = "Phương thức thanh toán",
}: {
  providers: readonly PaymentProviderResponse[];
  value: PaymentChoice;
  onChange: (choice: PaymentChoice) => void;
  includeCod?: boolean;
  disabled?: boolean;
  legend?: string;
}) {
  const name = useId();
  return (
    <fieldset className="live-payment-choice" disabled={disabled}>
      <legend>{legend}</legend>
      {includeCod && (
        <label className="live-payment-option">
          <input type="radio" name={name} value="COD" checked={value === "COD"} onChange={() => onChange("COD")} />
          <span>{paymentMethodLabel("COD")}</span>
        </label>
      )}
      {providers.map((provider) => (
        <label key={provider.id} className="live-payment-option" data-sandbox={provider.sandbox ? "true" : undefined}>
          <input type="radio" name={name} value={provider.id} checked={value === provider.id}
            onChange={() => onChange(provider.id)} />
          <span>{providerOptionLabel(provider)}</span>
        </label>
      ))}
    </fieldset>
  );
}

/**
 * Runs `onBack` when the browser restores this page from its back/forward cache (the customer pressed Back on the
 * gateway), so a "going to the gateway" state does not stay on screen with its buttons disabled.
 */
export function useBackFromGateway(onBack: () => void) {
  useEffect(() => {
    const restore = (event: PageTransitionEvent) => {
      if (event.persisted) onBack();
    };
    window.addEventListener("pageshow", restore);
    return () => window.removeEventListener("pageshow", restore);
  }, [onBack]);
}

/** Whole-page navigation to the gateway. An object so tests can replace it: jsdom cannot navigate. */
export const gatewayNavigation = {
  assign(url: string) {
    window.location.assign(url);
  },
};

/** Only an absolute http(s) address is followed, never javascript: or data: (the address comes from the API). */
function gatewayAddress(value: unknown): string | null {
  if (typeof value !== "string" || value.trim() === "") return null;
  try {
    const url = new URL(value, window.location.origin);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
  } catch {
    return null;
  }
}

/**
 * Asks the server for a checkout session for one of the customer's online orders, then sends the whole page to
 * the gateway. Throws when the server refuses or answers without a usable address.
 */
export async function openCheckoutSession(accessToken: string, orderId: string, provider: PaymentProviderId) {
  const api = createApiClient({ sameOriginOnly: true, getAccessToken: () => accessToken });
  const session = await api.post<CheckoutSessionResponse>("/storefront/payments/checkout-session", { orderId, provider });
  const address = gatewayAddress(session?.checkoutUrl);
  if (!address) throw new Error("Invalid checkout session response");
  gatewayNavigation.assign(address);
  return session;
}

/** The Vietnamese message for a failed checkout session, and the error code to quote to support. */
export function checkoutProblem(error: unknown): { message: string; code: string } {
  if (!(error instanceof ApiProblemError)) {
    return {
      message: "Chưa mở được cổng thanh toán. Đơn vẫn ở trạng thái Chờ thanh toán. Vui lòng thử lại.",
      code: "",
    };
  }
  const { errorCode, status, requestId } = error.problem;
  const code = `Mã lỗi: ${errorCode ? `${errorCode} (${status})` : `HTTP ${status}`}${requestId ? `. Mã tham chiếu: ${requestId}` : ""}`;
  if (status === 401) {
    return { message: "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại ở trang Đơn hàng của tôi để thanh toán đơn này.", code };
  }
  if (status === 404) {
    return { message: "Không tìm thấy đơn này trong tài khoản của bạn. Vui lòng tải lại danh sách đơn hàng.", code };
  }
  return { message: problemText(error.problem).message, code };
}
