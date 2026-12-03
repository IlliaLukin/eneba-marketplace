import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { CartItem } from '../api/types';

const CART_STORAGE_KEY = 'eneba_cart_items';

interface CartContextValue {
  items: CartItem[];
  isOpen: boolean;
  totalCount: number;
  totalCents: number;
  openCart: () => void;
  closeCart: () => void;
  addItem: (item: Omit<CartItem, 'quantity'>, quantity?: number) => void;
  updateQuantity: (offerId: string, quantity: number) => void;
  removeItem: (offerId: string) => void;
  clearCart: () => void;
}

const CartContext = createContext<CartContextValue | null>(null);

function readStoredCart(): CartItem[] {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>(readStoredCart);
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
  }, [items]);

  const openCart = useCallback(() => setIsOpen(true), []);
  const closeCart = useCallback(() => setIsOpen(false), []);

  const addItem = useCallback((incoming: Omit<CartItem, 'quantity'>, quantity = 1) => {
    setItems((prev) => {
      const existing = prev.find((i) => i.offerId === incoming.offerId);
      const limit = Math.min(incoming.maxStock || 10, 10);
      if (existing) {
        return prev.map((i) =>
          i.offerId === incoming.offerId
            ? { ...i, quantity: Math.min(i.quantity + quantity, limit) }
            : i,
        );
      }
      return [...prev, { ...incoming, quantity: Math.min(quantity, limit) }];
    });
    setIsOpen(true);
  }, []);

  const updateQuantity = useCallback((offerId: string, quantity: number) => {
    setItems((prev) => {
      if (quantity <= 0) {
        return prev.filter((i) => i.offerId !== offerId);
      }
      return prev.map((i) => {
        if (i.offerId !== offerId) return i;
        const limit = Math.min(i.maxStock || 10, 10);
        return { ...i, quantity: Math.min(quantity, limit) };
      });
    });
  }, []);

  const removeItem = useCallback((offerId: string) => {
    setItems((prev) => prev.filter((i) => i.offerId !== offerId));
  }, []);

  const clearCart = useCallback(() => setItems([]), []);

  const totalCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const totalCents = items.reduce((sum, item) => sum + item.unitPriceCents * item.quantity, 0);

  return (
    <CartContext.Provider
      value={{
        items,
        isOpen,
        totalCount,
        totalCents,
        openCart,
        closeCart,
        addItem,
        updateQuantity,
        removeItem,
        clearCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside CartProvider');
  return ctx;
}
