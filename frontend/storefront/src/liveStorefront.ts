import { useCallback, useEffect, useState } from "react";
import {
  createApiClient,
  type PageResponse,
  type PublicBranchResponse,
  type StorefrontProductResponse,
} from "@flowerchain/shared";

// Public storefront reads: same origin, no customer token.
const publicApi = createApiClient({ sameOriginOnly: true });

export type Load<T> = { status: "loading" } | { status: "error" } | { status: "ready"; data: T };

export interface LiveBranches {
  state: Load<PublicBranchResponse[]>;
  retry: () => void;
}

/** The live shop list. Loads while `enabled`; a request that is no longer wanted is cancelled. */
export function useLiveBranches(enabled: boolean): LiveBranches {
  const [state, setState] = useState<Load<PublicBranchResponse[]>>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    publicApi.get<PublicBranchResponse[]>("/storefront/branches", { signal: controller.signal })
      .then((branches) => {
        if (!controller.signal.aborted) setState({ status: "ready", data: Array.isArray(branches) ? branches : [] });
      })
      .catch(() => {
        if (!controller.signal.aborted) setState({ status: "error" });
      });
    return () => controller.abort();
  }, [enabled, attempt]);

  const retry = useCallback(() => {
    setState({ status: "loading" });
    setAttempt((value) => value + 1);
  }, []);

  return { state, retry };
}

export interface LiveProducts {
  state: Load<PageResponse<StorefrontProductResponse>>;
  retry: () => void;
}

/**
 * One page of a shop's live products. Every answer is stored with the shop it belongs to, and only an
 * answer for the shop on screen is shown: when the shop changes quickly, a late answer for an earlier
 * shop is cancelled and, if it still arrives, ignored.
 */
export function useLiveBranchProducts(branchId: string | null, pageSize: number): LiveProducts {
  const [result, setResult] = useState<{ branchId: string; state: LiveProducts["state"] } | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!branchId) return;
    const controller = new AbortController();
    const path = `/storefront/branches/${encodeURIComponent(branchId)}/products?page=0&size=${pageSize}`;
    publicApi.get<PageResponse<StorefrontProductResponse>>(path, { signal: controller.signal })
      .then((page) => {
        if (controller.signal.aborted) return;
        setResult({
          branchId,
          state: page && Array.isArray(page.items) ? { status: "ready", data: page } : { status: "error" },
        });
      })
      .catch(() => {
        if (!controller.signal.aborted) setResult({ branchId, state: { status: "error" } });
      });
    return () => controller.abort();
  }, [branchId, pageSize, attempt]);

  const retry = useCallback(() => {
    setResult(null);
    setAttempt((value) => value + 1);
  }, []);

  const state: LiveProducts["state"] = result && result.branchId === branchId ? result.state : { status: "loading" };
  return { state, retry };
}
