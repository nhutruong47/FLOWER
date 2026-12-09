import type { ProblemDetail } from "./types";

export class ApiProblemError extends Error {
  public readonly problem: ProblemDetail;

  constructor(problem: ProblemDetail) {
    super(problem.detail || problem.title);
    this.name = "ApiProblemError";
    this.problem = problem;
  }
}

export interface ApiClientConfig {
  baseUrl?: string;
  getAccessToken?: () => string | null;
  sameOriginOnly?: boolean;
}

/** The space between a VND amount and "₫": a no-break space (U+00A0), so the two never wrap onto separate lines. */
export const VND_SPACE = String.fromCharCode(0x00a0);

const vndFormatter = new Intl.NumberFormat("vi-VN", {
  style: "currency",
  currency: "VND",
  maximumFractionDigits: 0,
});

/**
 * Formats a VND amount the Vietnamese way, for example "450.000 ₫" (TASK-032).
 * Browsers differ in the space they put before "₫" (U+00A0, U+202F or none), so the amount and the symbol
 * are always joined with VND_SPACE. DOM text matchers (Testing Library, Playwright) read it as a normal space.
 */
export function formatVnd(amountString: string | number): string {
  const num = typeof amountString === "number" ? amountString : Number.parseFloat(amountString);
  const amount = vndFormatter
    .formatToParts(Number.isFinite(num) ? num : 0)
    .filter((part) => part.type !== "currency" && part.type !== "literal")
    .map((part) => part.value)
    .join("");
  return `${amount}${VND_SPACE}₫`;
}

export function createApiClient(config: ApiClientConfig = {}) {
  const baseUrl = config.baseUrl ?? "/api/v1";

  async function request<T>(
    path: string,
    init: RequestInit = {},
    idempotencyKey?: string
  ): Promise<T> {
    const headers = new Headers(init.headers);
    if (!headers.has("Content-Type") && init.body) {
      headers.set("Content-Type", "application/json");
    }
    const token = config.getAccessToken?.();
    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }
    if (idempotencyKey) {
      headers.set("Idempotency-Key", idempotencyKey);
    }

    const response = await fetch(`${baseUrl}${path}`, {
      ...init,
      ...(config.sameOriginOnly ? { mode: "same-origin", credentials: "omit", redirect: "error", cache: "no-store" } : {}),
      headers,
    });

    if (response.status === 204) {
      return undefined as T;
    }

    const text = await response.text();
    const json = text ? (JSON.parse(text) as unknown) : null;

    if (!response.ok) {
      const problem = (json as ProblemDetail) ?? {
        type: "https://flowerchain.com/problems/http-error",
        title: response.statusText || "Request failed",
        status: response.status,
        detail: "The server returned an error response.",
        timestamp: new Date().toISOString(),
      };
      throw new ApiProblemError(problem);
    }

    return json as T;
  }

  return {
    // An optional signal lets a caller cancel a read whose answer is no longer wanted.
    get: <T>(path: string, options: { signal?: AbortSignal } = {}) =>
      request<T>(path, { method: "GET", signal: options.signal }),
    // Extra headers (for example X-Turnstile-Token, TASK-044) are optional; the client still sets
    // Content-Type, Authorization and Idempotency-Key itself.
    post: <T>(path: string, body?: unknown, idempotencyKey?: string, headers?: Record<string, string>) =>
      request<T>(
        path,
        {
          method: "POST",
          body: body !== undefined ? JSON.stringify(body) : undefined,
          headers,
        },
        idempotencyKey
      ),
    put: <T>(path: string, body?: unknown) =>
      request<T>(path, {
        method: "PUT",
        body: body !== undefined ? JSON.stringify(body) : undefined,
      }),
  };
}
