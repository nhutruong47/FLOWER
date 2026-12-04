import { useCallback, useEffect, useMemo, useState } from "react";
import type { CustomerAuthResponse, StorefrontProductResponse } from "@flowerchain/shared";

export interface LiveCartItem {
  productId: string;
  sku: string;
  name: string;
  imageUrl?: string | null;
  unitPrice: string;
  availableStock: number;
  quantity: number;
  occasion?: string;
  giftNote?: string;
}

const CART_STORAGE_KEY = "flowerchain:live-cart:v1";

function readStoredCart(): LiveCartItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is LiveCartItem =>
        Boolean(item) &&
        typeof item.productId === "string" &&
        typeof item.sku === "string" &&
        typeof item.name === "string" &&
        typeof item.unitPrice === "string" &&
        typeof item.quantity === "number" &&
        item.quantity > 0,
    );
  } catch {
    return [];
  }
}

function writeStoredCart(items: LiveCartItem[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage errors in private browsing or test environments without storage.
  }
}

export interface LiveCartController {
  items: LiveCartItem[];
  totalCount: number;
  subtotal: number;
  addItem: (
    product: StorefrontProductResponse,
    quantity?: number,
    options?: { occasion?: string; giftNote?: string },
  ) => void;
  /** availableStock, when given, is the stock at the shop the customer is looking at now; it replaces the stored one. */
  setQuantity: (productId: string, quantity: number, availableStock?: number) => void;
  removeItem: (productId: string) => void;
  clear: () => void;
}

export function useLiveCart(): LiveCartController {
  const [items, setItems] = useState<LiveCartItem[]>(() => readStoredCart());

  useEffect(() => {
    writeStoredCart(items);
  }, [items]);

  const addItem = useCallback(
    (
      product: StorefrontProductResponse,
      quantity = 1,
      options?: { occasion?: string; giftNote?: string },
    ) => {
      const safeQty = Math.max(1, Math.floor(quantity));
      const cleanOccasion = options?.occasion?.trim() || undefined;
      const cleanNote = options?.giftNote?.trim() || undefined;
      setItems((prev) => {
        const existing = prev.find((line) => line.productId === product.productId);
        const maxStock = Math.max(1, product.availableStock || 1);
        if (existing) {
          const nextQty = Math.min(maxStock, existing.quantity + safeQty);
          return prev.map((line) =>
            line.productId === product.productId
              ? {
                  ...line,
                  unitPrice: product.unitPrice,
                  availableStock: product.availableStock,
                  imageUrl: product.imageUrl ?? line.imageUrl,
                  quantity: nextQty,
                  occasion: cleanOccasion ?? line.occasion,
                  giftNote: cleanNote ?? line.giftNote,
                }
              : line,
          );
        }
        return [
          ...prev,
          {
            productId: product.productId,
            sku: product.sku,
            name: product.name,
            imageUrl: product.imageUrl,
            unitPrice: product.unitPrice,
            availableStock: product.availableStock,
            quantity: Math.min(maxStock, safeQty),
            occasion: cleanOccasion,
            giftNote: cleanNote,
          },
        ];
      });
    },
    [],
  );

  const setQuantity = useCallback((productId: string, quantity: number, availableStock?: number) => {
    setItems((prev) => {
      if (quantity <= 0) {
        return prev.filter((line) => line.productId !== productId);
      }
      return prev.map((line) => {
        if (line.productId !== productId) return line;
        const stock = availableStock ?? line.availableStock;
        return { ...line, availableStock: stock, quantity: Math.min(Math.max(1, stock || 99), Math.floor(quantity)) };
      });
    });
  }, []);

  const removeItem = useCallback((productId: string) => {
    setItems((prev) => prev.filter((line) => line.productId !== productId));
  }, []);

  const clear = useCallback(() => {
    setItems([]);
  }, []);

  const totalCount = useMemo(() => items.reduce((sum, line) => sum + line.quantity, 0), [items]);
  const subtotal = useMemo(
    () => items.reduce((sum, line) => sum + Number(line.unitPrice) * line.quantity, 0),
    [items],
  );

  return { items, totalCount, subtotal, addItem, setQuantity, removeItem, clear };
}

/**
 * In-memory customer auth session shared across Storefront pages (Account, Orders, Live Delivery).
 * Token is intentionally never written to localStorage or sessionStorage (security rule TEST-024).
 */
export function useCustomerSession() {
  const [session, setSession] = useState<CustomerAuthResponse | null>(null);
  return { session, setSession };
}
