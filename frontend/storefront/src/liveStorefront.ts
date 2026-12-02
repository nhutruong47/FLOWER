import { useCallback, useEffect, useState } from "react";
import {
  createApiClient,
  type CategoryResponse,
  type PageResponse,
  type PublicBranchResponse,
  type StorefrontProductResponse,
} from "@flowerchain/shared";

// Public storefront reads: same origin, no customer token.
export const storefrontPublicApi = createApiClient({ sameOriginOnly: true });
const publicApi = storefrontPublicApi;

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

export interface LiveCategories {
  state: Load<CategoryResponse[]>;
  retry: () => void;
}

/** Public active product categories from the live API. */
export function useLiveCategories(enabled: boolean): LiveCategories {
  const [state, setState] = useState<Load<CategoryResponse[]>>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    publicApi.get<CategoryResponse[]>("/storefront/categories", { signal: controller.signal })
      .then((categories) => {
        if (!controller.signal.aborted) {
          setState({ status: "ready", data: Array.isArray(categories) ? categories : [] });
        }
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

export interface CrossBranchOffer {
  branch: PublicBranchResponse;
  product: StorefrontProductResponse | null;
}

/** Loads a product's price and stock across every active branch for comparison on the detail page. */
export async function fetchCrossBranchOffers(
  branches: readonly PublicBranchResponse[],
  sku: string,
  signal?: AbortSignal,
): Promise<CrossBranchOffer[]> {
  const target = sku.trim().toUpperCase();
  return Promise.all(
    branches.map(async (branch) => {
      try {
        const path = `/storefront/branches/${encodeURIComponent(branch.id)}/products?q=${encodeURIComponent(target)}&page=0&size=50`;
        const page = await publicApi.get<PageResponse<StorefrontProductResponse>>(path, { signal });
        const found = page.items.find((item) => item.sku.toUpperCase() === target) ?? null;
        return { branch, product: found };
      } catch {
        return { branch, product: null };
      }
    }),
  );
}
