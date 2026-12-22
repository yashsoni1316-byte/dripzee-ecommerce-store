import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import api from '../services/api';
import { useAuth } from './AuthContext';

const WishlistContext = createContext(null);
const GUEST_WISHLIST_KEY = 'dripzee_guest_wishlist_v1';

function readGuestWishlist() {
  try {
    const raw = localStorage.getItem(GUEST_WISHLIST_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function WishlistProvider({ children }) {
  const { isAuthenticated } = useAuth();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);

  const loadWishlist = useCallback(async () => {
    if (!isAuthenticated) {
      setItems(readGuestWishlist());
      return;
    }

    setLoading(true);
    try {
      const guestItems = readGuestWishlist();
      if (guestItems.length > 0) {
        const productIds = guestItems.map((p) => p._id).filter(Boolean);
        const { data } = await api.post('/wishlist/sync', { productIds });
        localStorage.removeItem(GUEST_WISHLIST_KEY);
        setItems(data.products || []);
      } else {
        const { data } = await api.get('/wishlist');
        setItems(data.products || []);
      }
    } catch {
      // Fallback safely
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    loadWishlist();
  }, [loadWishlist]);

  const isWishlisted = (productId) =>
    items.some((item) => String(item._id) === String(productId));

  const toggleWishlist = async (product) => {
    if (!product?._id) return false;

    if (isAuthenticated) {
      const { data } = await api.post(`/wishlist/toggle/${product._id}`);
      setItems(data.products || []);
      return data.added;
    }

    const current = readGuestWishlist();
    const exists = current.some((p) => String(p._id) === String(product._id));
    const next = exists
      ? current.filter((p) => String(p._id) !== String(product._id))
      : [product, ...current];
    localStorage.setItem(GUEST_WISHLIST_KEY, JSON.stringify(next));
    setItems(next);
    return !exists;
  };

  const removeFromWishlist = async (productId) => {
    if (isAuthenticated) {
      const { data } = await api.delete(`/wishlist/${productId}`);
      setItems(data.products || []);
      return;
    }
    const next = readGuestWishlist().filter(
      (p) => String(p._id) !== String(productId)
    );
    localStorage.setItem(GUEST_WISHLIST_KEY, JSON.stringify(next));
    setItems(next);
  };

  return (
    <WishlistContext.Provider
      value={{
        items,
        wishlistCount: items.length,
        loading,
        isWishlisted,
        toggleWishlist,
        removeFromWishlist,
        loadWishlist,
      }}
    >
      {children}
    </WishlistContext.Provider>
  );
}

export function useWishlist() {
  const ctx = useContext(WishlistContext);
  if (!ctx) throw new Error('useWishlist must be used inside WishlistProvider');
  return ctx;
}
