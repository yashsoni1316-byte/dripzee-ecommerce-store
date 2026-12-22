import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import api from '../services/api';
import { useAuth } from './AuthContext';

const CartContext = createContext(null);
const GUEST_CART_KEY = 'dripzee_guest_cart_v1';

function getEffectivePrice(product) {
  if (!product) return 0;
  if (
    product.discountPrice !== null &&
    product.discountPrice !== undefined &&
    Number(product.discountPrice) > 0 &&
    Number(product.discountPrice) < Number(product.price)
  ) {
    return Number(product.discountPrice);
  }
  return Number(product.price) || 0;
}

function computeGuestPricing(items, settings) {
  const shippingCharge = Number(settings?.shippingCharge ?? 149);
  const freeShippingThreshold = Number(settings?.freeShippingThreshold ?? 2999);

  const subtotal = items.reduce(
    (sum, item) => sum + Number(item.unitPrice) * Number(item.quantity),
    0
  );
  const qualifiesFree =
    subtotal === 0 ||
    (freeShippingThreshold > 0 && subtotal >= freeShippingThreshold);
  const shippingFee = qualifiesFree ? 0 : shippingCharge;

  return {
    subtotal,
    shippingFee,
    total: subtotal + shippingFee,
    currency: 'INR',
    shippingCharge,
    freeShippingThreshold,
  };
}

function readGuestCart() {
  try {
    const raw = localStorage.getItem(GUEST_CART_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function CartProvider({ children }) {
  const { isAuthenticated } = useAuth();
  const [storeSettings, setStoreSettings] = useState({
    shippingCharge: 149,
    freeShippingThreshold: 2999,
    codEnabled: true,
    onlineGatewayEnabled: false,
  });
  const [items, setItems] = useState([]);
  const [pricing, setPricing] = useState(() => computeGuestPricing([], storeSettings));
  const [loading, setLoading] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const refreshSettings = useCallback(async () => {
    try {
      const { data } = await api.get('/settings');
      if (data.settings) {
        setStoreSettings(data.settings);
        return data.settings;
      }
    } catch {
      // keep defaults
    }
    return storeSettings;
  }, []);

  const loadCart = useCallback(async () => {
    const latestSettings = await refreshSettings();

    if (!isAuthenticated) {
      const guestItems = readGuestCart();
      setItems(guestItems);
      setPricing(computeGuestPricing(guestItems, latestSettings));
      return;
    }

    setLoading(true);
    try {
      const guestItems = readGuestCart();
      if (guestItems.length > 0) {
        const syncPayload = guestItems.map((g) => ({
          productId: g.product?._id || g.productId,
          size: g.size,
          color: g.color,
          quantity: g.quantity,
        }));
        const { data } = await api.post('/cart/sync', { items: syncPayload });
        localStorage.removeItem(GUEST_CART_KEY);
        setItems(data.items || []);
        setPricing(data.pricing || computeGuestPricing(data.items || [], latestSettings));
      } else {
        const { data } = await api.get('/cart');
        setItems(data.items || []);
        setPricing(data.pricing || computeGuestPricing(data.items || [], latestSettings));
      }
    } catch {
      // Fallback safely
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, refreshSettings]);

  useEffect(() => {
    loadCart();
  }, [loadCart]);

  const saveGuestCart = (nextItems) => {
    localStorage.setItem(GUEST_CART_KEY, JSON.stringify(nextItems));
    setItems(nextItems);
    setPricing(computeGuestPricing(nextItems, storeSettings));
  };

  const addToCart = async ({ product, size, color, quantity = 1 }) => {
    const sizeUpper = String(size).toUpperCase();
    const sizeEntry = product.sizes?.find((s) => s.size.toUpperCase() === sizeUpper);
    if (!sizeEntry || sizeEntry.stock <= 0) {
      throw new Error(`Size ${sizeUpper} is out of stock.`);
    }

    if (isAuthenticated) {
      const { data } = await api.post('/cart/items', {
        productId: product._id,
        size: sizeUpper,
        color,
        quantity,
      });
      setItems(data.items);
      setPricing(data.pricing);
      setDrawerOpen(true);
      return;
    }

    const unitPrice = getEffectivePrice(product);
    const current = readGuestCart();
    const existingIdx = current.findIndex(
      (i) =>
        (i.product?._id || i.productId) === product._id &&
        i.size === sizeUpper &&
        i.color.toLowerCase() === color.toLowerCase()
    );

    const existingQty = existingIdx >= 0 ? current[existingIdx].quantity : 0;
    if (existingQty + quantity > sizeEntry.stock) {
      throw new Error(`Only ${sizeEntry.stock} unit(s) available in size ${sizeUpper}.`);
    }

    let next;
    if (existingIdx >= 0) {
      next = current.map((item, idx) =>
        idx === existingIdx
          ? {
              ...item,
              quantity: item.quantity + quantity,
              unitPrice,
              lineTotal: unitPrice * (item.quantity + quantity),
            }
          : item
      );
    } else {
      next = [
        ...current,
        {
          _id: `${product._id}-${sizeUpper}-${color}`,
          productId: product._id,
          product,
          size: sizeUpper,
          color,
          quantity,
          unitPrice,
          lineTotal: unitPrice * quantity,
          availableStock: sizeEntry.stock,
        },
      ];
    }
    saveGuestCart(next);
    setDrawerOpen(true);
  };

  const updateCartItem = async (itemId, { quantity, size }) => {
    if (isAuthenticated) {
      const { data } = await api.patch(`/cart/items/${itemId}`, { quantity, size });
      setItems(data.items);
      setPricing(data.pricing);
      return;
    }

    const current = readGuestCart();
    const target = current.find((i) => i._id === itemId);
    if (!target) return;

    const newSize = size ? String(size).toUpperCase() : target.size;
    const newQty = quantity !== undefined ? Number(quantity) : target.quantity;
    const sizeEntry = target.product?.sizes?.find(
      (s) => s.size.toUpperCase() === newSize
    );
    if (!sizeEntry || sizeEntry.stock <= 0) {
      throw new Error(`Size ${newSize} is out of stock.`);
    }
    if (newQty > sizeEntry.stock) {
      throw new Error(`Only ${sizeEntry.stock} unit(s) available in size ${newSize}.`);
    }

    const unitPrice = getEffectivePrice(target.product);
    const next = current.map((i) =>
      i._id === itemId
        ? {
            ...i,
            _id: `${i.product._id}-${newSize}-${i.color}`,
            size: newSize,
            quantity: newQty,
            unitPrice,
            lineTotal: unitPrice * newQty,
            availableStock: sizeEntry.stock,
          }
        : i
    );

    const deduped = [];
    for (const item of next) {
      const match = deduped.find(
        (d) =>
          d.product._id === item.product._id &&
          d.size === item.size &&
          d.color.toLowerCase() === item.color.toLowerCase()
      );
      if (match) {
        const mergedQty = Math.min(match.quantity + item.quantity, item.availableStock);
        match.quantity = mergedQty;
        match.lineTotal = match.unitPrice * mergedQty;
      } else {
        deduped.push(item);
      }
    }

    saveGuestCart(deduped);
  };

  const removeFromCart = async (itemId) => {
    if (isAuthenticated) {
      const { data } = await api.delete(`/cart/items/${itemId}`);
      setItems(data.items);
      setPricing(data.pricing);
      return;
    }

    const next = readGuestCart().filter((i) => i._id !== itemId);
    saveGuestCart(next);
  };

  const clearCart = async () => {
    if (isAuthenticated) {
      const { data } = await api.delete('/cart');
      setItems(data.items);
      setPricing(data.pricing);
      return;
    }
    saveGuestCart([]);
  };

  const itemCount = items.reduce((sum, i) => sum + Number(i.quantity || 0), 0);

  return (
    <CartContext.Provider
      value={{
        items,
        pricing,
        storeSettings,
        itemCount,
        loading,
        drawerOpen,
        setDrawerOpen,
        loadCart,
        refreshSettings,
        addToCart,
        updateCartItem,
        removeFromCart,
        clearCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside CartProvider');
  return ctx;
}
