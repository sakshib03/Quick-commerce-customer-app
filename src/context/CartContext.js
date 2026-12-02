import React, { createContext, useContext, useState } from "react";

const CartContext = createContext();

const DEFAULT_STORE = {
  id: 5,
  name: "Sakshi Grocery Store",
  address: "Kothrud / Pune Central",
  city: "Pune",
  pincode: "411001",
  delivery_time_mins: 10,
};

export function CartProvider({ children }) {
  const [cart, setCart] = useState({});
  const [selectedStore, setSelectedStoreState] = useState(DEFAULT_STORE);
  const [wishlist, setWishlist] = useState({});
  const [recentlyViewed, setRecentlyViewed] = useState([]);
  const [recentSearches, setRecentSearches] = useState([]);

  const updateCartQty = (productId, delta, maxAvailable = 999) => {
    setCart((current) => {
      const currentQty = current[productId] || 0;
      const nextQty = currentQty + delta;
      if (nextQty <= 0) {
        const { [productId]: _, ...rest } = current;
        return rest;
      }
      if (nextQty > maxAvailable) return current;
      return { ...current, [productId]: nextQty };
    });
  };

  const setItemQty = (productId, qty, maxAvailable = 999) => {
    setCart((current) => {
      if (qty <= 0) {
        const { [productId]: _, ...rest } = current;
        return rest;
      }
      const clamped = Math.min(qty, maxAvailable);
      return { ...current, [productId]: clamped };
    });
  };

  const clearCart = () => {
    setCart({});
  };

  const setSelectedStore = (storeObj) => {
    if (!storeObj) return;
    const nextId = Number(storeObj.id);
    if (nextId !== Number(selectedStore.id)) {
      // Clear store-specific cart when switching dark store
      setCart({});
    }
    setSelectedStoreState({
      id: nextId,
      name: storeObj.name || "QuickMart Dark Store",
      address: storeObj.address || storeObj.address_line1 || storeObj.city || "Pune",
      city: storeObj.city || "Pune",
      pincode: storeObj.pincode || "411001",
      delivery_time_mins: storeObj.delivery_time_mins || 10,
    });
  };

  const toggleWishlist = (variantId) => {
    setWishlist((prev) => ({
      ...prev,
      [variantId]: !prev[variantId],
    }));
  };

  const addRecentlyViewed = (product) => {
    if (!product?.id) return;
    setRecentlyViewed((prev) => {
      const filtered = prev.filter((item) => item.id !== product.id);
      return [product, ...filtered].slice(0, 10);
    });
  };

  const addRecentSearch = (term) => {
    const clean = (term || "").trim();
    if (!clean || clean.length < 2) return;
    setRecentSearches((prev) => {
      const filtered = prev.filter((s) => s.toLowerCase() !== clean.toLowerCase());
      return [clean, ...filtered].slice(0, 8);
    });
  };

  const clearRecentSearches = () => setRecentSearches([]);

  const totalCartItems = Object.values(cart).reduce((sum, qty) => sum + qty, 0);

  return (
    <CartContext.Provider
      value={{
        cart,
        updateCartQty,
        setItemQty,
        totalCartItems,
        clearCart,
        selectedStore,
        setSelectedStore,
        wishlist,
        toggleWishlist,
        recentlyViewed,
        addRecentlyViewed,
        recentSearches,
        addRecentSearch,
        clearRecentSearches,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  return useContext(CartContext);
}
