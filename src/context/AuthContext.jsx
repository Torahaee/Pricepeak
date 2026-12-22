import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { apiRequest, getStoredToken, setStoredToken } from "../services/api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [wishlistItems, setWishlistItems] = useState([]);

  const loadWishlist = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setWishlistItems([]);
      return;
    }
    try {
      const items = await apiRequest("/api/wishlist");
      setWishlistItems(Array.isArray(items) ? items : []);
    } catch {
      setWishlistItems([]);
    }
  }, []);

  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      setAuthLoading(false);
      return;
    }

    apiRequest("/api/auth/me")
      .then((data) => {
        setUser(data.user);
        return loadWishlist();
      })
      .catch(() => {
        setStoredToken(null);
        localStorage.removeItem("pricepeak-user");
        setUser(null);
        setWishlistItems([]);
      })
      .finally(() => {
        setAuthLoading(false);
      });
  }, [loadWishlist]);

  const login = useCallback(async (email, password) => {
    const data = await apiRequest("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    setStoredToken(data.token);
    localStorage.setItem("pricepeak-user", JSON.stringify(data.user));
    setUser(data.user);
    await loadWishlist();
    return data.user;
  }, [loadWishlist]);

  const register = useCallback(async (name, email, password) => {
    const data = await apiRequest("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ name, email, password }),
    });
    setStoredToken(data.token);
    localStorage.setItem("pricepeak-user", JSON.stringify(data.user));
    setUser(data.user);
    setWishlistItems([]);
    return data.user;
  }, []);

  const logout = useCallback(() => {
    setStoredToken(null);
    localStorage.removeItem("pricepeak-user");
    setUser(null);
    setWishlistItems([]);
  }, []);

  const isInWishlist = useCallback(
    (productId) => wishlistItems.some((item) => item.product_id === Number(productId)),
    [wishlistItems]
  );

  const toggleWishlist = useCallback(
    async (productId) => {
      if (!user) {
        const err = new Error("Please sign in to save items to your wishlist.");
        err.requiresAuth = true;
        throw err;
      }

      const id = Number(productId);
      if (isInWishlist(id)) {
        const data = await apiRequest(`/api/wishlist/${id}`, { method: "DELETE" });
        setWishlistItems(Array.isArray(data.wishlist) ? data.wishlist : []);
        return false;
      }

      const data = await apiRequest("/api/wishlist", {
        method: "POST",
        body: JSON.stringify({ product_id: id }),
      });
      setWishlistItems(Array.isArray(data.wishlist) ? data.wishlist : []);
      return true;
    },
    [user, isInWishlist]
  );

  const value = {
    user,
    authLoading,
    isAuthenticated: Boolean(user),
    wishlistItems,
    login,
    register,
    logout,
    isInWishlist,
    toggleWishlist,
    refreshWishlist: loadWishlist,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
