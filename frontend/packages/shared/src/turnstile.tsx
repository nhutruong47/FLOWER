import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createApiClient } from "./apiClient";
import type { TurnstileConfigResponse } from "./types";

/*
 * Cloudflare Turnstile on the customer and staff sign-in and registration forms (TASK-044).
 * The server is the boundary: when Turnstile is on it rejects a protected POST without a valid token
 * (400 BOT_VERIFICATION_REQUIRED or BOT_VERIFICATION_FAILED). This code only helps a person get a token
 * and send it in the X-Turnstile-Token header. If the settings cannot be read, or do not arrive within
 * TURNSTILE_SETTINGS_WAIT_MS of a submit, no header is sent and the server's answer decides.
 */

export const TURNSTILE_HEADER = "X-Turnstile-Token";
export const TURNSTILE_SCRIPT_URL = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

/** The options this app passes to turnstile.render (explicit rendering). */
export interface TurnstileRenderOptions {
  sitekey: string;
  callback: (token: string) => void;
  "expired-callback": () => void;
  "error-callback": () => void;
  language?: string;
}

/** The part of Cloudflare's `window.turnstile` API this app uses. */
export interface TurnstileApi {
  render(container: HTMLElement, options: TurnstileRenderOptions): string | null | undefined;
  reset(widgetId: string): void;
  remove(widgetId: string): void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

let pendingScript: Promise<TurnstileApi> | null = null;

/** Adds Cloudflare's script to the page once and resolves with `window.turnstile`. A failed load can be retried. */
export function loadTurnstileScript(): Promise<TurnstileApi> {
  if (typeof window === "undefined") return Promise.reject(new Error("Turnstile needs a browser."));
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (!pendingScript) {
    pendingScript = new Promise<TurnstileApi>((resolve, reject) => {
      const script = document.createElement("script");
      script.src = TURNSTILE_SCRIPT_URL;
      script.async = true;
      script.onload = () => {
        if (window.turnstile) {
          resolve(window.turnstile);
        } else {
          script.remove();
          reject(new Error("Turnstile did not start."));
        }
      };
      script.onerror = () => {
        script.remove();
        reject(new Error("Turnstile could not be loaded."));
      };
      document.head.appendChild(script);
    }).finally(() => {
      pendingScript = null;
    });
  }
  return pendingScript;
}

export type TurnstileStatus = "loading" | "off" | "on";
export type TurnstileProblem = "script" | "expired" | "challenge";
export type TurnstileCheck = { ok: true; headers: Record<string, string> } | { ok: false; message: string };

export interface TurnstileController {
  /** "loading" until GET /public/turnstile answers; "off" when not required or the settings could not be read. */
  status: TurnstileStatus;
  siteKey: string | null;
  hasToken: boolean;
  problem: TurnstileProblem | null;
  /** Goes up on every reset; the widget then asks Cloudflare for a fresh challenge. */
  resetCount: number;
  /** Waits for the settings, then gives the headers to send, or a Vietnamese message when the check is not done. */
  prepare: () => Promise<TurnstileCheck>;
  /** Call after every request that was sent: a token can be used once only. */
  reset: () => void;
  /** Used by TurnstileWidget to pass on Cloudflare's callbacks. */
  report: (token: string | null, problem?: TurnstileProblem) => void;
}

type Settings = { status: "off" | "on"; siteKey: string | null; failed: boolean };

const settingsOff: Settings = { status: "off", siteKey: null, failed: false };
const settingsUnknown: Settings = { status: "off", siteKey: null, failed: true };
const settingsApi = createApiClient({ sameOriginOnly: true });
/** How long a submit waits for slow settings before it is sent without a token (the server then decides). */
export const TURNSTILE_SETTINGS_WAIT_MS = 3000;

function settledWithin<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(fallback), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      () => {
        clearTimeout(timer);
        resolve(fallback);
      },
    );
  });
}

// Shared by both apps, so the texts are neutral (no "bạn"), as vietnamese-glossary.md §1 asks.
const notSolvedMessage = "Vui lòng hoàn tất bước xác minh chống bot trước khi tiếp tục.";
const problemMessages: Record<TurnstileProblem, string> = {
  script: "Chưa tải được bước xác minh chống bot. Vui lòng kiểm tra kết nối mạng rồi tải lại trang.",
  expired: "Bước xác minh chống bot đã hết hạn. Vui lòng xác minh lại.",
  challenge: "Bước xác minh chống bot chưa thành công. Vui lòng thử lại.",
};

/** Reads the Turnstile settings and keeps the current token for one form. */
export function useTurnstile(): TurnstileController {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [hasToken, setHasToken] = useState(false);
  const [problem, setProblem] = useState<TurnstileProblem | null>(null);
  const [resetCount, setResetCount] = useState(0);
  const [reload, setReload] = useState(0);
  const settingsRequest = useRef<Promise<Settings> | null>(null);
  const failed = useRef(false);
  const token = useRef<string | null>(null);
  const problemRef = useRef<TurnstileProblem | null>(null);

  useEffect(() => {
    let active = true;
    const request = settingsApi.get<TurnstileConfigResponse>("/public/turnstile").then(
      (response): Settings => {
        const siteKey = typeof response?.siteKey === "string" ? response.siteKey.trim() : "";
        return response?.enabled === true && siteKey ? { status: "on", siteKey, failed: false } : settingsOff;
      },
      (): Settings => ({ status: "off", siteKey: null, failed: true }),
    );
    settingsRequest.current = request;
    void request.then((next) => {
      if (settingsRequest.current === request) failed.current = next.failed;
      if (active) setSettings(next);
    });
    return () => {
      active = false;
    };
  }, [reload]);

  const report = useCallback((value: string | null, nextProblem?: TurnstileProblem) => {
    token.current = value;
    problemRef.current = nextProblem ?? null;
    setHasToken(value !== null);
    setProblem(nextProblem ?? null);
  }, []);

  const prepare = useCallback(async (): Promise<TurnstileCheck> => {
    const request = settingsRequest.current;
    const current = request ? await settledWithin(request, TURNSTILE_SETTINGS_WAIT_MS, settingsUnknown) : settingsOff;
    if (current.status === "off") return { ok: true, headers: {} };
    if (!token.current) {
      const reason = problemRef.current;
      return { ok: false, message: reason && reason !== "expired" ? problemMessages[reason] : notSolvedMessage };
    }
    return { ok: true, headers: { [TURNSTILE_HEADER]: token.current } };
  }, []);

  const reset = useCallback(() => {
    token.current = null;
    setHasToken(false);
    setResetCount((value) => value + 1);
    // If the settings could not be read, try again: the server may require a token after all.
    if (failed.current) setReload((value) => value + 1);
  }, []);

  return useMemo(() => ({
    status: settings === null ? "loading" : settings.status,
    siteKey: settings?.siteKey ?? null,
    hasToken,
    problem,
    resetCount,
    prepare,
    reset,
    report,
  }), [settings, hasToken, problem, resetCount, prepare, reset, report]);
}

/**
 * The Turnstile challenge for one form. Renders nothing while Turnstile is off (or its settings are loading);
 * when it is on, loads Cloudflare's script once and renders the challenge with explicit rendering.
 */
export function TurnstileWidget({ turnstile }: { turnstile: TurnstileController }) {
  const { status, siteKey, resetCount, problem, report } = turnstile;
  const container = useRef<HTMLDivElement>(null);
  const widgetId = useRef<string | null>(null);

  useEffect(() => {
    if (status !== "on" || !siteKey) return;
    let active = true;
    loadTurnstileScript().then((api) => {
      if (!active || !container.current) return;
      try {
        widgetId.current = api.render(container.current, {
          sitekey: siteKey,
          language: "vi",
          callback: (value) => report(value),
          "expired-callback": () => report(null, "expired"),
          "error-callback": () => report(null, "challenge"),
        }) ?? null;
      } catch {
        report(null, "challenge");
      }
    }, () => {
      if (active) report(null, "script");
    });
    return () => {
      active = false;
      const id = widgetId.current;
      widgetId.current = null;
      if (id) window.turnstile?.remove(id);
    };
  }, [status, siteKey, report]);

  useEffect(() => {
    if (resetCount > 0 && widgetId.current) window.turnstile?.reset(widgetId.current);
  }, [resetCount]);

  if (status !== "on") return null;
  return (
    <div
      role="group"
      aria-label="Xác minh chống bot"
      data-testid="turnstile-widget"
      style={{ gridColumn: "1 / -1", display: "flex", flexDirection: "column", gap: "var(--space-2xs)", minWidth: 0 }}
    >
      <div ref={container} style={{ minHeight: "65px" }} />
      {problem && (
        <p
          role={problem === "expired" ? "status" : "alert"}
          style={{ margin: 0, fontSize: "var(--text-xs)", color: "var(--color-danger-ink)" }}
        >
          {problemMessages[problem]}
        </p>
      )}
    </div>
  );
}
