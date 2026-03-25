import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface CartItem {
  id: string;
  title: string;
  price: number;
  imageUrl?: string;
  sellerId: string;
}

interface CartState {
  items: CartItem[];
  addItem: (item: CartItem) => void;
  removeItem: (id: string) => void;
  clearCart: () => void;
  total: number;
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      addItem: (item) => {
        const currentItems = get().items;
        if (!currentItems.find((i) => i.id === item.id)) {
          set({ items: [...currentItems, item] });
        }
      },
      removeItem: (id) => {
        set({ items: get().items.filter((i) => i.id !== id) });
      },
      clearCart: () => {
        set({ items: [] });
      },
      get total() {
        return 0; // Handled dynamically in components
      },
    }),
    {
      name: 'campcart-cart',
    }
  )
);

export const getCartTotal = (items: CartItem[]) => {
  return items.reduce((sum, item) => sum + item.price, 0);
};
