'use client';

import React, { createContext, useContext, useReducer, useState, useCallback, useEffect, useRef } from 'react';
import { SessionProvider } from 'next-auth/react';
import { subscribeStoreSync } from '@/lib/sync';
import { getTabSession } from '@/lib/tabAuth';

export interface CartItem {
  id: string;
  productId: string;
  name: string;
  price: number;
  compareAtPrice?: number;
  image: string;
  size: string;
  color: string;
  quantity: number;
  slug: string;
  sku?: string;
}

export interface PublicStoreSettings {
  storeName: string;
  supportEmail: string;
  supportPhone: string;
  address: string;
  freeShippingThreshold: number;
  standardShippingCost: number;
  expressShippingCost: number;
  returnWindowDays: number;
  stripeEnabled: boolean;
  stripePublishableKey: string;
  codEnabled: boolean;
  aiEnabled: boolean;
  aiBotName: string;
}

export interface LiveCategory {
  _id: string;
  name: string;
  slug: string;
  description?: string;
  image?: string;
  productCount?: number;
}

export interface AdminUserInfo {
  id: string;
  email: string;
  name: string;
  role: string;
}

export interface StorefrontContentData {
  logoUrl: string;
  paymentIcons: { mastercard: string; visa: string };
  headerTopLinks: { label: string; href: string; underlined?: boolean }[];
  drawerTabs: {
    tab: 'WOMAN' | 'FRAGRANCES' | 'THE EDIT';
    items: {
      label: string;
      href: string;
      sublinks?: { label: string; href: string }[];
    }[];
  }[];
  editSpotlights: { title: string; subtitle: string; href: string; image: string }[];
  heroSlides: {
    id: number;
    image: string;
    mobileImage: string;
    heading: string;
    links: { label: string; href: string }[];
  }[];
  newInCards: { label: string; href: string; image: string }[];
  verticalShowcase: {
    id: string;
    title: string;
    description: string;
    image: string;
    mobileImage: string;
    links: { label: string; href: string }[];
  }[];
  trendGrid: { title: string; href: string; image: string }[];
  trendingTabs: { key: string; label: string }[];
  inspirationLooks: {
    handle: string;
    quote: string;
    href: string;
    productSlug: string;
    productName: string;
    sku: string;
    price: number;
    color: string;
    sizes: string[];
    image: string;
  }[];
  serviceBar: { label: string; href: string; icon: string }[];
  searchSuggestions: string[];
  policies: {
    id: string;
    slug: string;
    title: string;
    section: string;
    summary: string;
    keywords: string[];
  }[];
  chatbotGreeting: string;
  chatbotQuickActions: { label: string; prompt: string }[];
  categoryQuickLinks?: { label: string; href: string }[];
  sizeChart?: { size: string; chest: string; shoulder: string; length: string }[];
  filterOptions?: {
    sizes: string[];
    colors: string[];
    pricePresets: { label: string; min: string; max: string }[];
    sortOptions: { value: string; label: string }[];
  };
}

const DEFAULT_SETTINGS: PublicStoreSettings = {
  storeName: '',
  supportEmail: '',
  supportPhone: '',
  address: '',
  freeShippingThreshold: 2000,
  standardShippingCost: 200,
  expressShippingCost: 450,
  returnWindowDays: 30,
  stripeEnabled: true,
  stripePublishableKey: '',
  codEnabled: true,
  aiEnabled: true,
  aiBotName: '',
};

interface CartState {
  items: CartItem[];
  isOpen: boolean;
}

type CartAction =
  | { type: 'HYDRATE'; payload: CartItem[] }
  | { type: 'ADD_ITEM'; payload: CartItem }
  | { type: 'REMOVE_ITEM'; payload: string }
  | { type: 'UPDATE_QUANTITY'; payload: { id: string; quantity: number } }
  | { type: 'CLEAR_CART' }
  | { type: 'TOGGLE_CART' }
  | { type: 'OPEN_CART' }
  | { type: 'CLOSE_CART' };

interface CartContextValue {
  state: CartState;
  dispatch: React.Dispatch<CartAction>;
  itemCount: number;
  subtotal: number;
  addItem: (item: CartItem) => void;
  removeItem: (id: string) => void;
  updateQuantity: (id: string, quantity: number) => void;
  clearCart: () => void;
  openCart: () => void;
  closeCart: () => void;
  toggleCart: () => void;
}

interface SearchContextValue {
  isSearchOpen: boolean;
  openSearch: () => void;
  closeSearch: () => void;
  toggleSearch: () => void;
}

interface WishlistContextValue {
  wishlist: string[];
  toggleWishlist: (productId: string) => void;
  isWishlisted: (productId: string) => boolean;
}

interface StoreDataContextValue {
  settings: PublicStoreSettings;
  categories: LiveCategory[];
  storefront: StorefrontContentData | null;
  adminUser: AdminUserInfo | null;
  isAdmin: boolean;
  refreshStoreData: () => Promise<void>;
}

export const CartContext = createContext<CartContextValue | null>(null);
export const SearchContext = createContext<SearchContextValue | null>(null);
export const WishlistContext = createContext<WishlistContextValue | null>(null);
export const StoreDataContext = createContext<StoreDataContextValue | null>(null);

function cartReducer(state: CartState, action: CartAction): CartState {
  switch (action.type) {
    case 'HYDRATE':
      return { ...state, items: action.payload };
    case 'ADD_ITEM': {
      const idx = state.items.findIndex((i) => i.id === action.payload.id);
      if (idx > -1) {
        const next = [...state.items];
        next[idx] = { ...next[idx], quantity: next[idx].quantity + action.payload.quantity };
        return { ...state, items: next };
      }
      return { ...state, items: [...state.items, action.payload] };
    }
    case 'REMOVE_ITEM':
      return { ...state, items: state.items.filter((i) => i.id !== action.payload) };
    case 'UPDATE_QUANTITY': {
      if (action.payload.quantity <= 0) {
        return { ...state, items: state.items.filter((i) => i.id !== action.payload.id) };
      }
      return {
        ...state,
        items: state.items.map((i) =>
          i.id === action.payload.id ? { ...i, quantity: action.payload.quantity } : i
        ),
      };
    }
    case 'CLEAR_CART':
      return { ...state, items: [] };
    case 'TOGGLE_CART':
      return { ...state, isOpen: !state.isOpen };
    case 'OPEN_CART':
      return { ...state, isOpen: true };
    case 'CLOSE_CART':
      return { ...state, isOpen: false };
    default:
      return state;
  }
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(cartReducer, { items: [], isOpen: false });
  const hydrated = useRef(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem('sapphire_cart');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          dispatch({ type: 'HYDRATE', payload: parsed });
        }
      }
    } catch {
      // ignore storage errors
    } finally {
      hydrated.current = true;
    }
  }, []);

  useEffect(() => {
    if (!hydrated.current) return;
    try {
      localStorage.setItem('sapphire_cart', JSON.stringify(state.items));
    } catch {
      // ignore storage errors
    }
  }, [state.items]);

  const itemCount = state.items.reduce((acc, i) => acc + i.quantity, 0);
  const subtotal = state.items.reduce((acc, i) => acc + i.price * i.quantity, 0);

  return (
    <CartContext.Provider
      value={{
        state,
        dispatch,
        itemCount,
        subtotal,
        addItem: (item) => dispatch({ type: 'ADD_ITEM', payload: item }),
        removeItem: (id) => dispatch({ type: 'REMOVE_ITEM', payload: id }),
        updateQuantity: (id, quantity) =>
          dispatch({ type: 'UPDATE_QUANTITY', payload: { id, quantity } }),
        clearCart: () => dispatch({ type: 'CLEAR_CART' }),
        openCart: () => dispatch({ type: 'OPEN_CART' }),
        closeCart: () => dispatch({ type: 'CLOSE_CART' }),
        toggleCart: () => dispatch({ type: 'TOGGLE_CART' }),
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function SearchProvider({ children }: { children: React.ReactNode }) {
  const [isSearchOpen, setIsSearchOpen] = useState(false);

  return (
    <SearchContext.Provider
      value={{
        isSearchOpen,
        openSearch: () => setIsSearchOpen(true),
        closeSearch: () => setIsSearchOpen(false),
        toggleSearch: () => setIsSearchOpen((v) => !v),
      }}
    >
      {children}
    </SearchContext.Provider>
  );
}

export function WishlistProvider({ children }: { children: React.ReactNode }) {
  const [wishlist, setWishlist] = useState<string[]>([]);
  const hydrated = useRef(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem('sapphire_wishlist');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          Promise.resolve().then(() => setWishlist(parsed));
        }
      }
    } catch {
      // ignore
    } finally {
      hydrated.current = true;
    }
  }, []);

  useEffect(() => {
    if (!hydrated.current) return;
    try {
      localStorage.setItem('sapphire_wishlist', JSON.stringify(wishlist));
    } catch {
      // ignore
    }
  }, [wishlist]);

  const toggleWishlist = useCallback((productId: string) => {
    setWishlist((prev) =>
      prev.includes(productId) ? prev.filter((id) => id !== productId) : [...prev, productId]
    );
  }, []);

  const isWishlisted = useCallback(
    (productId: string) => wishlist.includes(productId),
    [wishlist]
  );

  return (
    <WishlistContext.Provider value={{ wishlist, toggleWishlist, isWishlisted }}>
      {children}
    </WishlistContext.Provider>
  );
}

export function StoreDataProvider({
  children,
  initialData,
}: {
  children: React.ReactNode;
  initialData?: {
    settings: PublicStoreSettings;
    categories: LiveCategory[];
    storefront: StorefrontContentData | null;
  };
}) {
  const [settings, setSettings] = useState<PublicStoreSettings>(
    initialData?.settings || DEFAULT_SETTINGS
  );
  const [categories, setCategories] = useState<LiveCategory[]>(initialData?.categories || []);
  const [storefront, setStorefront] = useState<StorefrontContentData | null>(
    initialData?.storefront || null
  );
  const [adminUser, setAdminUser] = useState<AdminUserInfo | null>(null);
  const hasServerInitialData = Boolean(initialData);

  const checkAdminSessionOnly = useCallback(async () => {
    try {
      const tabAuth = getTabSession();
      if (tabAuth?.role !== 'admin') {
        setAdminUser(null);
        return;
      }
      const authRes = await fetch('/api/admin/auth?optional=1', { cache: 'no-store' });
      if (authRes.ok) {
        const authJson = await authRes.json();
        setAdminUser(authJson.authenticated && tabAuth?.role === 'admin' ? authJson.user : null);
      } else {
        setAdminUser(null);
      }
    } catch {
      setAdminUser(null);
    }
  }, []);

  const refreshStoreData = useCallback(async () => {
    try {
      const tabAuth = getTabSession();
      const [setRes, catRes, sfRes, authRes] = await Promise.all([
        fetch('/api/settings/public', { cache: 'no-store' }),
        fetch('/api/categories', { cache: 'no-store' }),
        fetch('/api/storefront', { cache: 'no-store' }),
        tabAuth?.role === 'admin'
          ? fetch('/api/admin/auth?optional=1', { cache: 'no-store' })
          : Promise.resolve(null),
      ]);

      if (setRes.ok) {
        const setJson = await setRes.json();
        if (setJson.data) {
          setSettings((prev) => ({ ...prev, ...setJson.data }));
        }
      }

      if (catRes.ok) {
        const catJson = await catRes.json();
        if (Array.isArray(catJson.data)) {
          setCategories(catJson.data);
        }
      }

      if (sfRes.ok) {
        const sfJson = await sfRes.json();
        if (sfJson.data) {
          setStorefront(sfJson.data as StorefrontContentData);
        }
      }

      if (authRes && authRes.ok) {
        const authJson = await authRes.json();
        setAdminUser(authJson.authenticated && tabAuth?.role === 'admin' ? authJson.user : null);
      } else {
        setAdminUser(null);
      }
    } catch {
      // keep existing state when offline
    }
  }, []);

  useEffect(() => {
    if (hasServerInitialData) {
      void Promise.resolve().then(() => checkAdminSessionOnly());
    } else {
      void Promise.resolve().then(() => refreshStoreData());
    }
    return subscribeStoreSync((topic) => {
      if (
        topic === 'all' ||
        topic === 'settings' ||
        topic === 'categories' ||
        topic === 'storefront' ||
        topic === 'auth'
      ) {
        void refreshStoreData();
      }
    });
  }, [hasServerInitialData, checkAdminSessionOnly, refreshStoreData]);

  return (
    <StoreDataContext.Provider
      value={{
        settings,
        categories,
        storefront,
        adminUser,
        isAdmin: Boolean(adminUser),
        refreshStoreData,
      }}
    >
      {children}
    </StoreDataContext.Provider>
  );
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used within CartProvider');
  return ctx;
}

export function useSearch(): SearchContextValue {
  const ctx = useContext(SearchContext);
  if (!ctx) throw new Error('useSearch must be used within SearchProvider');
  return ctx;
}

export function useWishlist(): WishlistContextValue {
  const ctx = useContext(WishlistContext);
  if (!ctx) throw new Error('useWishlist must be used within WishlistProvider');
  return ctx;
}

export function useStoreData(): StoreDataContextValue {
  const ctx = useContext(StoreDataContext);
  if (!ctx) throw new Error('useStoreData must be used within StoreDataProvider');
  return ctx;
}

export default function Providers({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider refetchOnWindowFocus={false}>
      <CartProvider>
        <SearchProvider>
          <WishlistProvider>{children}</WishlistProvider>
        </SearchProvider>
      </CartProvider>
    </SessionProvider>
  );
}
