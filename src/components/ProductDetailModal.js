import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  Modal,
  Pressable,
  ScrollView,
  ActivityIndicator,
  StyleSheet,
} from "react-native";
import { Feather, Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { api } from "../services/api/api";
import { useTheme } from "../context/ThemeContext";
import {
  computeOfferPrice,
  getOfferForProduct,
  formatRelativeTime,
} from "../utils/productHelpers";
import ProductVisual from "./ProductVisual";

export default function ProductDetailModal({
  visible,
  product,
  onClose,
  qty = 0,
  offersMap = {},
  isWishlisted = false,
  onToggleWishlist,
  onAdd,
  onRemove,
}) {
  const { colors, shadows } = useTheme();
  const [reviews, setReviews] = useState([]);
  const [ratingSummary, setRatingSummary] = useState(null);
  const [loadingReviews, setLoadingReviews] = useState(false);

  useEffect(() => {
    if (!visible || !product?.productId) {
      setReviews([]);
      setRatingSummary(null);
      return;
    }

    let active = true;
    const fetchReviews = async () => {
      try {
        setLoadingReviews(true);
        const res = await api.get(`/reviews/product/${product.productId}?limit=5`);
        if (active && res.data.success) {
          setReviews(res.data.data || []);
          setRatingSummary(res.data.ratingSummary || null);
        }
      } catch (err) {
        console.log("Product reviews fetch:", err.response?.data?.message || err.message);
      } finally {
        if (active) setLoadingReviews(false);
      }
    };
    fetchReviews();
    return () => {
      active = false;
    };
  }, [visible, product?.productId]);

  if (!product) return null;

  const offer = getOfferForProduct(offersMap, product);
  const { finalPrice, originalPrice, discountLabel, savings } = computeOfferPrice(
    product.price,
    offer
  );
  const avgRating = Number(ratingSummary?.average_rating || 0);
  const totalReviews = Number(ratingSummary?.total_reviews || 0);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Pressable
          style={[styles.backdrop, { backgroundColor: colors.overlay }]}
          onPress={onClose}
        />
        <View style={[styles.sheet, { backgroundColor: colors.surface }]}>
          <View style={[styles.handle, { backgroundColor: colors.border }]} />

          {/* Header Controls */}
          <View style={styles.topRow}>
            <View style={[styles.etaChip, { backgroundColor: colors.primarySoft }]}>
              <Ionicons name="flash" size={12} color={colors.primary} />
              <Text style={[styles.etaText, { color: colors.primary }]}>10 MINS DELIVERY</Text>
            </View>
            <View style={styles.topActions}>
              {onToggleWishlist && (
                <Pressable
                  onPress={() => onToggleWishlist(product)}
                  style={[styles.iconCircle, { backgroundColor: colors.surfaceAlt }]}
                >
                  <Ionicons
                    name={isWishlisted ? "heart" : "heart-outline"}
                    size={18}
                    color={isWishlisted ? "#EF4444" : colors.textSecondary}
                  />
                </Pressable>
              )}
              <Pressable
                onPress={onClose}
                style={[styles.iconCircle, { backgroundColor: colors.surfaceAlt }]}
              >
                <Feather name="x" size={18} color={colors.textSecondary} />
              </Pressable>
            </View>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollBody}>
            {/* Product Hero Image */}
            <View style={[styles.heroBox, { borderColor: colors.borderSubtle }]}>
              <ProductVisual imageUrl={product.imageUrl} name={product.name} size={76} />
              {!!discountLabel && (
                <View style={[styles.offerBadge, { backgroundColor: colors.primary }]}>
                  <Text style={styles.offerBadgeText}>{discountLabel}</Text>
                </View>
              )}
            </View>

            {/* Title & Rating */}
            <Text style={[styles.name, { color: colors.text }]}>{product.name}</Text>
            <View style={styles.metaRow}>
              <View style={[styles.unitPill, { backgroundColor: colors.surfaceAlt }]}>
                <Text style={[styles.unitText, { color: colors.textSecondary }]}>
                  {product.detail || "Standard"}
                </Text>
              </View>
              {totalReviews > 0 && (
                <View style={[styles.ratingPill, { backgroundColor: colors.accentSoft }]}>
                  <Ionicons name="star" size={12} color={colors.accent} />
                  <Text style={[styles.ratingText, { color: colors.text }]}>
                    {avgRating.toFixed(1)} ({totalReviews})
                  </Text>
                </View>
              )}
              <Text
                style={[
                  styles.stockInfo,
                  { color: product.availableQuantity <= 10 ? colors.danger : colors.primary },
                ]}
              >
                {product.availableQuantity} in stock
              </Text>
            </View>

            {/* Price Box */}
            <View style={[styles.priceCard, { backgroundColor: colors.background, borderColor: colors.borderSubtle }]}>
              <View style={styles.priceLeft}>
                <Text style={[styles.finalPrice, { color: colors.text }]}>₹{finalPrice}</Text>
                {!!originalPrice && (
                  <Text style={[styles.originalPrice, { color: colors.textMuted }]}>
                    MRP ₹{originalPrice}
                  </Text>
                )}
              </View>
              {savings > 0 && (
                <View style={[styles.saveBadge, { backgroundColor: colors.primarySoft }]}>
                  <Text style={[styles.saveText, { color: colors.primary }]}>
                    Save ₹{savings}
                  </Text>
                </View>
              )}
            </View>

            {/* Description */}
            {!!product.description && (
              <View style={styles.section}>
                <Text style={[styles.sectionTitle, { color: colors.text }]}>About Product</Text>
                <Text style={[styles.description, { color: colors.textSecondary }]}>
                  {product.description}
                </Text>
              </View>
            )}

            {/* Highlights */}
            <View style={[styles.highlightsRow, { backgroundColor: colors.background, borderColor: colors.borderSubtle }]}>
              {[
                { icon: "leaf-outline", label: "Quality Checked" },
                { icon: "shield-checkmark-outline", label: "Fresh Stock" },
                { icon: "flash-outline", label: "Express Pack" },
              ].map((h) => (
                <View key={h.label} style={styles.highlightItem}>
                  <Ionicons name={h.icon} size={16} color={colors.primary} />
                  <Text style={[styles.highlightLabel, { color: colors.textSecondary }]}>{h.label}</Text>
                </View>
              ))}
            </View>

            {/* Customer Reviews from GET /api/reviews/product/:productId */}
            <View style={styles.section}>
              <View style={styles.reviewsHeader}>
                <Text style={[styles.sectionTitle, { color: colors.text }]}>
                  Customer Reviews
                </Text>
                {totalReviews > 0 && (
                  <Text style={[styles.reviewCount, { color: colors.textMuted }]}>
                    {totalReviews} verified
                  </Text>
                )}
              </View>

              {loadingReviews ? (
                <ActivityIndicator size="small" color={colors.primary} style={{ marginVertical: 14 }} />
              ) : reviews.length === 0 ? (
                <View style={[styles.emptyReviewBox, { backgroundColor: colors.background }]}>
                  <MaterialCommunityIcons name="comment-text-outline" size={22} color={colors.textMuted} />
                  <Text style={[styles.emptyReviewText, { color: colors.textMuted }]}>
                    No reviews yet. Order & deliver to be the first to review!
                  </Text>
                </View>
              ) : (
                reviews.map((rev) => (
                  <View
                    key={rev.id}
                    style={[styles.reviewItem, { backgroundColor: colors.background, borderColor: colors.borderSubtle }]}
                  >
                    <View style={styles.reviewTop}>
                      <Text style={[styles.reviewerName, { color: colors.text }]}>
                        {rev.user_name || "Customer"}
                      </Text>
                      <View style={styles.starsRow}>
                        <Ionicons name="star" size={12} color={colors.accent} />
                        <Text style={[styles.starVal, { color: colors.text }]}>{rev.rating}</Text>
                      </View>
                    </View>
                    {!!rev.comment && (
                      <Text style={[styles.reviewComment, { color: colors.textSecondary }]}>
                        {rev.comment}
                      </Text>
                    )}
                    <Text style={[styles.reviewTime, { color: colors.textMuted }]}>
                      {formatRelativeTime(rev.created_at)}
                    </Text>
                  </View>
                ))
              )}
            </View>
          </ScrollView>

          {/* Bottom Action Bar */}
          <View
            style={[
              styles.bottomBar,
              shadows.md,
              { backgroundColor: colors.surface, borderTopColor: colors.border },
            ]}
          >
            <View>
              <Text style={[styles.bottomLabel, { color: colors.textMuted }]}>Price</Text>
              <Text style={[styles.bottomPrice, { color: colors.text }]}>₹{finalPrice}</Text>
            </View>

            {qty > 0 ? (
              <View style={[styles.bottomStepper, { backgroundColor: colors.primary }]}>
                <Pressable onPress={() => onRemove(product)} style={styles.bottomStepBtn}>
                  <Feather name="minus" size={16} color="#FFFFFF" />
                </Pressable>
                <Text style={styles.bottomStepQty}>{qty} in cart</Text>
                <Pressable onPress={() => onAdd(product)} style={styles.bottomStepBtn}>
                  <Feather name="plus" size={16} color="#FFFFFF" />
                </Pressable>
              </View>
            ) : (
              <Pressable
                onPress={() => onAdd(product)}
                style={[styles.bottomAddBtn, { backgroundColor: colors.primary }]}
              >
                <Ionicons name="cart-outline" size={18} color="#FFFFFF" />
                <Text style={styles.bottomAddText}>Add to Cart</Text>
              </Pressable>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: "flex-end" },
  backdrop: { ...StyleSheet.absoluteFillObject },
  sheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    maxHeight: "88%",
    overflow: "hidden",
  },
  handle: {
    width: 42,
    height: 4,
    borderRadius: 2,
    alignSelf: "center",
    marginTop: 10,
    marginBottom: 8,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingBottom: 10,
  },
  etaChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  etaText: { fontSize: 10.5, fontWeight: "800", letterSpacing: 0.4 },
  topActions: { flexDirection: "row", gap: 8 },
  iconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },
  scrollBody: { paddingHorizontal: 20, paddingBottom: 24 },
  heroBox: {
    height: 210,
    borderRadius: 20,
    overflow: "hidden",
    borderWidth: 1,
    position: "relative",
    marginBottom: 16,
  },
  offerBadge: {
    position: "absolute",
    top: 12,
    left: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  offerBadgeText: { color: "#FFFFFF", fontSize: 11, fontWeight: "900" },
  name: { fontSize: 20, fontWeight: "800", letterSpacing: -0.3 },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 8,
    flexWrap: "wrap",
  },
  unitPill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  unitText: { fontSize: 12, fontWeight: "700" },
  ratingPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  ratingText: { fontSize: 12, fontWeight: "700" },
  stockInfo: { fontSize: 12, fontWeight: "700", marginLeft: "auto" },
  priceCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    marginTop: 14,
  },
  priceLeft: { flexDirection: "row", alignItems: "baseline", gap: 8 },
  finalPrice: { fontSize: 22, fontWeight: "900" },
  originalPrice: { fontSize: 13, textDecorationLine: "line-through" },
  saveBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  saveText: { fontSize: 12, fontWeight: "800" },
  section: { marginTop: 18 },
  sectionTitle: { fontSize: 15, fontWeight: "800", marginBottom: 8 },
  description: { fontSize: 13.5, lineHeight: 20 },
  highlightsRow: {
    flexDirection: "row",
    justifyContent: "space-around",
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
    marginTop: 16,
  },
  highlightItem: { alignItems: "center", gap: 4 },
  highlightLabel: { fontSize: 11, fontWeight: "700" },
  reviewsHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  reviewCount: { fontSize: 12, fontWeight: "600" },
  emptyReviewBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 14,
    borderRadius: 12,
  },
  emptyReviewText: { flex: 1, fontSize: 12.5, lineHeight: 18 },
  reviewItem: {
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 8,
  },
  reviewTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  reviewerName: { fontSize: 13, fontWeight: "700" },
  starsRow: { flexDirection: "row", alignItems: "center", gap: 3 },
  starVal: { fontSize: 12, fontWeight: "800" },
  reviewComment: { fontSize: 12.5, marginTop: 4, lineHeight: 18 },
  reviewTime: { fontSize: 10.5, marginTop: 4 },
  bottomBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderTopWidth: 1,
  },
  bottomLabel: { fontSize: 11, fontWeight: "600" },
  bottomPrice: { fontSize: 20, fontWeight: "900" },
  bottomAddBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 22,
    paddingVertical: 13,
    borderRadius: 14,
  },
  bottomAddText: { color: "#FFFFFF", fontSize: 14, fontWeight: "800" },
  bottomStepper: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 14,
    paddingHorizontal: 8,
    paddingVertical: 8,
    gap: 12,
  },
  bottomStepBtn: { padding: 4 },
  bottomStepQty: { color: "#FFFFFF", fontSize: 14, fontWeight: "800" },
});
