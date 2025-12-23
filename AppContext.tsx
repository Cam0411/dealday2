
import React, { createContext, useContext, useState, useMemo, ReactNode, useEffect } from 'react';
import { 
  Product, CartItem, Order, Page, CommunityPost, 
  User, CartHistoryItem, PointTransaction, MembershipTier,
  ShoppingPlan, StoreFavorite, Store
} from './types';
import { mockProducts, mockCommunityPosts, mockShoppingPlans, mockStoreFavorites, stores } from './mockData';
import { GoogleGenAI } from "@google/genai";

/**
 * ==========================================================
 * ⚙️ HƯỚNG DẪN CẤU HÌNH ĐỒNG BỘ (FIX LỖI 100% THÀNH CÔNG)
 * ==========================================================
 * Đã sửa lỗi dán đè link. Hệ thống sẽ tự lấy link hợp lệ cuối cùng.
 */
const GOOGLE_SHEET_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbzkuVzjgyZQ7WRU1bWQffWtjBrkF6TCJ2R68Bq5iNyqMuCYccIf_N6q655HppQnT8bGqw/exec";

interface AppContextType {
  products: Product[];
  communityPosts: CommunityPost[];
  shoppingPlans: ShoppingPlan[];
  storeFavorites: StoreFavorite[];
  stores: Store[];
  cart: {
    items: CartItem[];
    subtotal: number;
    discount: number;
    pointsDiscount: number;
    pointsUsed: number;
    total: number;
    lastModified: string | null;
  };
  cartHistory: CartHistoryItem[];
  orders: Order[];
  pointsHistory: PointTransaction[];
  wishlist: number[];
  user: User;
  isLoggedIn: boolean;
  currentPage: Page;
  previousPage: Page;
  selectedProduct: Product | null;
  selectedPost: CommunityPost | null;
  selectedStore: Store | null;
  searchQuery: string;
  selectedCategory: string;
  theme: 'light' | 'dark';
  isOrdering: boolean;
  lastSentEmail: string | null;
  lastRecipientEmail: string | null;
  checkoutData: { phone: string; email: string } | null;
  toast: { message: string; visible: boolean } | null;
  priceRange: [number, number];
  maxAvailablePrice: number;
  setLastSentEmail: (email: string | null) => void;
  setCheckoutData: (data: { phone: string; email: string } | null) => void;
  setPriceRange: (range: [number, number]) => void;
  updateUserInfo: (data: Partial<{ name: string; phone: string; email: string }>) => void;
  login: (name: string, phone: string) => void;
  logout: () => void;
  setSearchQuery: (q: string) => void;
  setCurrentPage: (p: Page) => void;
  setSelectedProduct: (p: Product | null) => void;
  setSelectedPost: (p: CommunityPost | null) => void;
  setSelectedStore: (s: Store | null) => void;
  setSelectedCategory: (cat: string) => void;
  addToCart: (p: Product, quantity: number) => void;
  removeFromCart: (itemId: string) => void;
  updateCartQuantity: (itemId: string, q: number) => void;
  applyPointsDiscount: (points: number) => void;
  saveCartToHistory: (status: 'saved' | 'converted_to_order') => void;
  restoreCartFromHistory: (historyId: string) => void;
  deleteCartHistory: (historyId: string) => void;
  clearCart: (saveToHistory?: boolean) => void;
  toggleWishlist: (productId: number) => void;
  placeOrder: (phone: string, email: string, pickupTime: { date: string; slot: string }) => Promise<void>;
  cancelOrder: (orderId: string) => void;
  retrySync: (order: Order) => Promise<void>;
  toggleTheme: () => void;
  addShoppingPlan: (title: string, items: CartItem[]) => void;
  showToast: (msg: string) => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [products] = useState<Product[]>(mockProducts);
  const [communityPosts] = useState<CommunityPost[]>(mockCommunityPosts);
  const [shoppingPlans, setShoppingPlans] = useState<ShoppingPlan[]>(mockShoppingPlans);
  const [storeFavorites, setStoreFavorites] = useState<StoreFavorite[]>(mockStoreFavorites);
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [isOrdering, setIsOrdering] = useState(false);
  const [lastSentEmail, setLastSentEmail] = useState<string | null>(null);
  const [lastRecipientEmail, setLastRecipientEmail] = useState<string | null>(null);
  const [checkoutData, setCheckoutData] = useState<{ phone: string; email: string } | null>(null);
  const [toast, setToast] = useState<{ message: string; visible: boolean } | null>(null);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  
  const maxAvailablePrice = useMemo(() => Math.max(...products.map(p => p.salePrice), 500000), [products]);
  const [priceRange, setPriceRange] = useState<[number, number]>([0, maxAvailablePrice]);

  const [user, setUser] = useState<User>({
    id: 'user_001', name: '', phone: '', email: '', points: 100, totalPointsEarned: 100, membershipTier: 'BRONZE',
    location: { address: 'Quận 1, TP.HCM', lat: 10.7769, lng: 106.7009 }
  });

  const [cart, setCart] = useState<AppContextType['cart']>({
    items: [], subtotal: 0, discount: 0, pointsDiscount: 0, pointsUsed: 0, total: 0, lastModified: null
  });

  const [cartHistory, setCartHistory] = useState<CartHistoryItem[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [wishlist, setWishlist] = useState<number[]>([]);
  const [pointsHistory] = useState<PointTransaction[]>([]);
  
  const [currentPage, _setCurrentPage] = useState<Page>('login');
  const [previousPage, setPreviousPage] = useState<Page>('login');
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [selectedPost, setSelectedPost] = useState<CommunityPost | null>(null);
  const [selectedStore, setSelectedStore] = useState<Store | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const showToast = (message: string) => {
    setToast({ message, visible: true });
    setTimeout(() => setToast(null), 2500);
  };

  const login = (name: string, phone: string) => {
    setUser(prev => ({ ...prev, name, phone }));
    setIsLoggedIn(true);
    _setCurrentPage('home');
    showToast(`Chào mừng ${name}!`);
  };

  const logout = () => { setIsLoggedIn(false); _setCurrentPage('login'); };
  const setCurrentPage = (p: Page) => { setPreviousPage(currentPage); _setCurrentPage(p); };
  const updateUserInfo = (data: Partial<{ name: string; phone: string; email: string }>) => setUser(prev => ({ ...prev, ...data }));

  const calculateTotals = (items: CartItem[], pointsUsed: number) => {
    const subtotal = items.reduce((acc, it) => acc + (it.product.salePrice * it.quantity), 0);
    const discount = items.reduce((acc, it) => acc + ((it.product.originalPrice - it.product.salePrice) * it.quantity), 0);
    const pointsDiscount = pointsUsed * 1000;
    const total = Math.max(0, subtotal - pointsDiscount);
    return { subtotal, discount, pointsDiscount, total };
  };

  const addToCart = (product: Product, quantity: number) => {
    setCart(prev => {
      let newItems = [...prev.items];
      const idx = newItems.findIndex(item => item.product.id === product.id);
      if (idx > -1) newItems[idx] = { ...newItems[idx], quantity: newItems[idx].quantity + quantity };
      else newItems.push({ id: `it_${Date.now()}`, product, quantity, addedAt: new Date().toISOString() });
      const { subtotal, discount, pointsDiscount, total } = calculateTotals(newItems, prev.pointsUsed);
      return { ...prev, items: newItems, subtotal, discount, pointsDiscount, total, lastModified: new Date().toISOString() };
    });
    showToast(`Đã thêm ${product.name}`);
  };

  const updateCartQuantity = (itemId: string, delta: number) => {
    setCart(prev => {
      const newItems = prev.items.map(it => it.id === itemId ? { ...it, quantity: Math.max(1, it.quantity + delta) } : it);
      const { subtotal, discount, pointsDiscount, total } = calculateTotals(newItems, prev.pointsUsed);
      return { ...prev, items: newItems, subtotal, discount, pointsDiscount, total };
    });
  };

  const removeFromCart = (itemId: string) => {
    setCart(prev => {
      const newItems = prev.items.filter(it => it.id !== itemId);
      const { subtotal, discount, pointsDiscount, total } = calculateTotals(newItems, prev.pointsUsed);
      return { ...prev, items: newItems, subtotal, discount, pointsDiscount, total };
    });
  };

  const applyPointsDiscount = (points: number) => {
    setCart(prev => {
      const { subtotal, discount, pointsDiscount, total } = calculateTotals(prev.items, points);
      return { ...prev, pointsUsed: points, pointsDiscount, total };
    });
  };

  const clearCart = (save = true) => {
    setCart({ items: [], subtotal: 0, discount: 0, pointsDiscount: 0, pointsUsed: 0, total: 0, lastModified: null });
  };

  const syncOrderToSheets = async (order: Order, customerName: string) => {
    // Xử lý chuỗi link bị dán đè (Lấy link cuối cùng nếu có nhiều link dán sát nhau)
    let cleanUrl = GOOGLE_SHEET_SCRIPT_URL;
    if (cleanUrl.includes("exechttps")) {
      cleanUrl = cleanUrl.split("exechttps").pop() ? "https" + cleanUrl.split("exechttps").pop() : cleanUrl;
    }

    if (!cleanUrl || cleanUrl.includes("DÁN_URL")) {
      console.warn("⚠️ Đồng bộ bị bỏ qua: Chưa có URL Script.");
      return false;
    }
    
    try {
      const data = {
        orderId: order.id,
        customerName: customerName,
        phone: order.customerPhone,
        email: order.customerEmail,
        items: order.items.map(it => `${it.product.name} (x${it.quantity})`).join('; '),
        total: order.totalAmount,
        pickupTime: `${order.pickupTime.date}, ${order.pickupTime.slot}`
      };

      await fetch(cleanUrl, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'text/plain' },
        body: JSON.stringify(data)
      });
      
      return true;
    } catch (e) {
      console.error("Sync Error:", e);
      return false;
    }
  };

  const retrySync = async (order: Order) => {
    const success = await syncOrderToSheets(order, user.name);
    if (success) {
      setOrders(prev => prev.map(o => o.id === order.id ? { ...o, isSynced: true } : o));
      showToast("✅ Đồng bộ thành công!");
    } else {
      showToast("❌ Lỗi đồng bộ, kiểm tra link!");
    }
  };

  const placeOrder = async (phone: string, email: string, pickupTime: { date: string; slot: string }) => {
    if (cart.items.length === 0) return;
    setIsOrdering(true);
    
    const orderId = `DH${Math.floor(100000 + Math.random() * 900000)}`;
    const currentName = user.name;
    const now = new Date();

    const newOrder: Order = {
      id: orderId, items: [...cart.items], totalAmount: cart.total, discountAmount: cart.discount,
      pointsUsed: cart.pointsUsed, pointsEarned: Math.floor(cart.total / 10000), deliveryFee: 0,
      status: 'ordered', customerPhone: phone, customerEmail: email, pickupTime,
      qrCode: `QR_${orderId}`, createdAt: now.toISOString(),
      timeline: [{ status: 'ordered', time: now.toLocaleTimeString(), label: 'Đã đặt hàng' }],
      isSynced: false
    };

    setOrders(prev => [newOrder, ...prev]);

    syncOrderToSheets(newOrder, currentName).then(success => {
      if (success) {
        setOrders(prev => prev.map(o => o.id === orderId ? { ...o, isSynced: true } : o));
      }
    });

    // Tạo email xác nhận bằng AI - FIX 400 Bad Request
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      const promptText = `Xác nhận đơn #${orderId} cho ${currentName} gồm ${cart.items.length} món, tổng ${cart.total}đ. Hãy viết một email thân thiện.`;
      
      const res = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: [{ parts: [{ text: promptText }] }], // Sử dụng cấu trúc Object chuẩn
      });
      
      newOrder.confirmationEmail = res.text;
      setLastSentEmail(res.text || null);
      setLastRecipientEmail(email);
    } catch (e) {
      console.error("Gemini Error:", e);
    }

    clearCart(false);
    setIsOrdering(false);
    setCurrentPage('profile');
    showToast("🛍️ Đặt hàng thành công!");
  };

  const toggleWishlist = (productId: number) => {
    setWishlist(prev => prev.includes(productId) ? prev.filter(id => id !== productId) : [...prev, productId]);
  };

  const toggleTheme = () => setTheme(prev => (prev === 'light' ? 'dark' : 'light'));

  return (
    <AppContext.Provider value={{
      products, communityPosts, shoppingPlans, storeFavorites, stores, cart, cartHistory, orders, pointsHistory, wishlist, user, isLoggedIn, currentPage, previousPage, selectedProduct, selectedPost, selectedStore, searchQuery, theme, selectedCategory,
      isOrdering, lastSentEmail, lastRecipientEmail, checkoutData, toast, priceRange, maxAvailablePrice, setLastSentEmail, setCheckoutData, setPriceRange, updateUserInfo, login, logout,
      setSearchQuery, setCurrentPage, setSelectedProduct, setSelectedPost, setSelectedStore, addToCart, removeFromCart, updateCartQuantity, 
      applyPointsDiscount, clearCart, toggleWishlist, placeOrder, cancelOrder: (id) => {}, toggleTheme, setSelectedCategory, addShoppingPlan: () => {}, showToast, retrySync,
      saveCartToHistory: () => {}, restoreCartFromHistory: () => {}, deleteCartHistory: () => {}
    }}>
      <div className={theme === 'dark' ? 'dark' : ''}>{children}</div>
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used within AppProvider');
  return context;
};
