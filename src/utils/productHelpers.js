// Shared product, pricing, offer, and formatting helpers

export function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

/**
 * Computes effective selling price & discount badge info using backend offersMap.
 * offersMap entries: { discountType: "PERCENTAGE" | "FLAT", discountValue: number, title?: string }
 */
export function computeOfferPrice(basePrice, offer) {
  const price = Number(basePrice) || 0;
  if (!offer || !offer.discountValue || Number(offer.discountValue) <= 0) {
    return {
      finalPrice: price,
      originalPrice: null,
      discountLabel: null,
      savings: 0,
    };
  }

  const val = Number(offer.discountValue);
  let discountAmt = 0;

  if ((offer.discountType || "").toUpperCase() === "PERCENTAGE") {
    discountAmt = (price * val) / 100;
    const finalPrice = Math.max(0, Math.round(price - discountAmt));
    return {
      finalPrice,
      originalPrice: price > finalPrice ? price : null,
      discountLabel: `${Math.round(val)}% OFF`,
      savings: Math.max(0, price - finalPrice),
    };
  }

  // FLAT
  discountAmt = Math.min(val, price);
  const finalPrice = Math.max(0, Math.round(price - discountAmt));
  return {
    finalPrice,
    originalPrice: price > finalPrice ? price : null,
    discountLabel: `₹${Math.round(val)} OFF`,
    savings: Math.max(0, price - finalPrice),
  };
}

export function buildOffersMap(offersList = []) {
  const map = {};
  offersList.forEach((offer) => {
    const val = Number(offer.discount_value ?? offer.discount_percent ?? 0);
    if (val <= 0) return;
    const entry = {
      discountType: offer.discount_type || "PERCENTAGE",
      discountValue: val,
      title: offer.title || "",
    };
    if (offer.product_id) {
      map[`p_${offer.product_id}`] = entry;
    }
    if (offer.variant_id) {
      map[`v_${offer.variant_id}`] = entry;
    }
    if (!offer.product_id && !offer.variant_id) {
      // Store-wide offer fallback
      map["__store__"] = entry;
    }
  });
  return map;
}

export function getOfferForProduct(offersMap = {}, product) {
  if (!product) return null;
  return (
    offersMap[`v_${product.id}`] ||
    offersMap[`p_${product.productId}`] ||
    offersMap["__store__"] ||
    null
  );
}

export function getProductFallbackStyle(name = "") {
  const n = name.toLowerCase();
  if (n.includes("milk") || n.includes("dairy") || n.includes("curd") || n.includes("paneer") || n.includes("butter"))
    return { icon: "bottle-tonic-outline", color: "#2563EB", bg: "#EFF6FF", darkBg: "#0F1E3A" };
  if (n.includes("tomato") || n.includes("vegetable") || n.includes("onion") || n.includes("potato") || n.includes("broccoli") || n.includes("carrot"))
    return { icon: "carrot", color: "#059669", bg: "#ECFDF5", darkBg: "#052E16" };
  if (n.includes("fruit") || n.includes("apple") || n.includes("banana") || n.includes("mango") || n.includes("orange"))
    return { icon: "food-apple-outline", color: "#DC2626", bg: "#FEF2F2", darkBg: "#2D1215" };
  if (n.includes("snack") || n.includes("chip") || n.includes("biscuit") || n.includes("cookie"))
    return { icon: "cookie-outline", color: "#D97706", bg: "#FFFBEB", darkBg: "#271E06" };
  if (n.includes("bread") || n.includes("bakery") || n.includes("bun") || n.includes("cake"))
    return { icon: "bread-slice-outline", color: "#EA580C", bg: "#FFF7ED", darkBg: "#2A1506" };
  if (n.includes("drink") || n.includes("juice") || n.includes("cola") || n.includes("water") || n.includes("soda"))
    return { icon: "bottle-soda-classic-outline", color: "#DB2777", bg: "#FDF2F8", darkBg: "#2B0D1D" };
  if (n.includes("charger") || n.includes("cable") || n.includes("usb") || n.includes("electronic"))
    return { icon: "power-plug-outline", color: "#7C3AED", bg: "#F5F3FF", darkBg: "#1E1633" };
  return { icon: "shopping-outline", color: "#0C8340", bg: "#ECFDF5", darkBg: "#052E16" };
}

export function getCategoryVisual(name = "") {
  const lower = name.toLowerCase();
  if (lower.includes("all"))
    return { icon: "view-grid-outline", color: "#0C8340", bg: "#ECFDF5", activeBg: "#D1FAE5" };
  if (lower.includes("vegetable") || lower.includes("veggie"))
    return { icon: "carrot", color: "#059669", bg: "#ECFDF5", activeBg: "#D1FAE5" };
  if (lower.includes("fruit"))
    return { icon: "food-apple-outline", color: "#DC2626", bg: "#FEF2F2", activeBg: "#FEE2E2" };
  if (lower.includes("dairy") || lower.includes("milk"))
    return { icon: "bottle-tonic-outline", color: "#2563EB", bg: "#EFF6FF", activeBg: "#DBEAFE" };
  if (lower.includes("munchies") || lower.includes("snack"))
    return { icon: "cookie-outline", color: "#D97706", bg: "#FFFBEB", activeBg: "#FEF3C7" };
  if (lower.includes("drink") || lower.includes("beverage"))
    return { icon: "bottle-soda-classic-outline", color: "#DB2777", bg: "#FDF2F8", activeBg: "#FCE7F3" };
  if (lower.includes("bakery") || lower.includes("bread"))
    return { icon: "bread-slice-outline", color: "#EA580C", bg: "#FFF7ED", activeBg: "#FFEDD5" };
  if (lower.includes("electronic") || lower.includes("cable"))
    return { icon: "lightning-bolt-outline", color: "#7C3AED", bg: "#F5F3FF", activeBg: "#EDE9FE" };
  return { icon: "basket-outline", color: "#475569", bg: "#F8FAFC", activeBg: "#E2E8F0" };
}

export function formatRelativeTime(dateStr) {
  if (!dateStr) return "";
  const date = new Date(dateStr);
  if (isNaN(date.getTime())) return "";
  const diffMin = Math.floor((Date.now() - date.getTime()) / 60000);
  if (diffMin < 1) return "Just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}
