import React, { useEffect, useState, useRef, useCallback, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  ScrollView,
  RefreshControl,
  StatusBar,
  ActivityIndicator,
  Alert,
  TextInput,
  Modal,
  Animated,
  Easing,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Feather, Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { api } from "../../services/api/api";
import { useAuth } from "../../context/AuthContext";
import { useCart } from "../../context/CartContext";
import { useTheme } from "../../context/ThemeContext";
import { useToast } from "../../context/ToastContext";
import { ORDER_STATUS_CONFIG } from "../../constants/theme";
import AppHeader from "../../components/AppHeader";
import AppButton from "../../components/AppButton";
import { ListCardSkeleton } from "../../components/SkeletonLoader";
import EmptyState from "../../components/EmptyState";

const FILTER_TABS = [
  { id: "ALL", label: "All" },
  { id: "ACTIVE", label: "Active" },
  { id: "DELIVERED", label: "Delivered" },
  { id: "CANCELLED", label: "Cancelled" },
];

const ACTIVE_STATUSES = [
  "PENDING",
  "CONFIRMED",
  "PREPARING",
  "READY_FOR_PICKUP",
  "OUT_FOR_DELIVERY",
];

function OrderCard({
  order,
  index,
  isExpanded,
  onToggleExpand,
  onCancel,
  onReorder,
  items,
  loadingItems,
  variantToProduct,
  onOpenReview,
  navigation,
}) {
  const { colors, isDark, shadows } = useTheme();
  const opacity = useRef(new Animated.Value(0)).current;
  const slideY = useRef(new Animated.Value(20)).current;
  const chevronRot = useRef(new Animated.Value(0)).current;

  const statusConf = ORDER_STATUS_CONFIG[order.status] || ORDER_STATUS_CONFIG.PENDING;
  const canCancel = order.status === "PENDING" || order.status === "CONFIRMED";
  const isActive = ACTIVE_STATUSES.includes(order.status);
  const isDelivered = order.status === "DELIVERED";
  const addr = order.address_snapshot;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 320,
        delay: Math.min(index, 8) * 55,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      }),
      Animated.timing(slideY, {
        toValue: 0,
        duration: 320,
        delay: Math.min(index, 8) * 55,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  useEffect(() => {
    Animated.timing(chevronRot, {
      toValue: isExpanded ? 1 : 0,
      duration: 220,
      useNativeDriver: true,
    }).start();
  }, [isExpanded]);

  const deg = chevronRot.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "180deg"] });

  const formatDate = (d) =>
    new Date(d).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });

  return (
    <Animated.View
      style={[
        styles.orderCard,
        shadows.sm,
        {
          backgroundColor: colors.surface,
          borderColor: colors.borderSubtle,
          opacity,
          transform: [{ translateY: slideY }],
        },
      ]}
    >
      <View style={[styles.accentBar, { backgroundColor: statusConf.color }]} />

      <Pressable onPress={() => onToggleExpand(order.id)} style={styles.cardHeader}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.orderNum, { color: colors.text }]}>
            {order.order_number || `Order #${order.id}`}
          </Text>
          <Text style={[styles.orderDate, { color: colors.textMuted }]}>
            {formatDate(order.created_at)}
          </Text>
        </View>

        <View style={styles.headerRight}>
          <View
            style={[
              styles.statusBadge,
              { backgroundColor: isDark ? statusConf.darkBg : statusConf.bg },
            ]}
          >
            <Text style={{ fontSize: 11 }}>{statusConf.emoji}</Text>
            <Text style={[styles.statusText, { color: statusConf.color }]}>
              {statusConf.label}
            </Text>
          </View>
          <Animated.View style={{ transform: [{ rotate: deg }] }}>
            <Feather name="chevron-down" size={16} color={colors.textMuted} />
          </Animated.View>
        </View>
      </Pressable>

      <View style={[styles.divider, { backgroundColor: colors.borderSubtle }]} />

      {/* Meta Info */}
      <View style={styles.infoRow}>
        <View style={styles.infoItem}>
          <Ionicons name="cash-outline" size={14} color={colors.textMuted} />
          <Text style={[styles.infoVal, { color: colors.text }]}>
            ₹{parseFloat(order.total_amount || 0).toFixed(0)}
          </Text>
        </View>
        <View style={styles.infoItem}>
          <MaterialCommunityIcons name="lightning-bolt" size={14} color={colors.primary} />
          <Text style={[styles.infoVal, { color: colors.primary }]}>Express</Text>
        </View>
        {canCancel && (
          <Pressable
            onPress={() => onCancel(order.id)}
            style={[styles.cancelBtn, { borderColor: colors.danger }]}
          >
            <Text style={[styles.cancelText, { color: colors.danger }]}>Cancel</Text>
          </Pressable>
        )}
      </View>

      {addr && (
        <View style={styles.addrRow}>
          <Ionicons name="location-outline" size={13} color={colors.textMuted} />
          <Text style={[styles.addrText, { color: colors.textSecondary }]} numberOfLines={1}>
            {[addr.address_line1, addr.city, addr.pincode].filter(Boolean).join(", ")}
          </Text>
        </View>
      )}

      {/* Action Buttons */}
      <View style={styles.actionsRow}>
        <Pressable
          onPress={() =>
            navigation.navigate("OrderTracking", {
              orderId: order.id,
              orderNumber: order.order_number || `Order #${order.id}`,
              currentStatus: order.status,
            })
          }
          style={[
            styles.trackBtn,
            { backgroundColor: colors.primarySoft, borderColor: colors.primaryBorder },
          ]}
        >
          {isActive && <View style={[styles.liveDot, { backgroundColor: colors.primary }]} />}
          <MaterialCommunityIcons name="map-marker-path" size={14} color={colors.primary} />
          <Text style={[styles.trackText, { color: colors.primary }]}>
            {isActive ? "Track Live" : "Order Timeline"}
          </Text>
        </Pressable>

        <Pressable
          onPress={() => onReorder(order.id)}
          style={[
            styles.reorderBtn,
            { backgroundColor: colors.background, borderColor: colors.border },
          ]}
        >
          <Feather name="repeat" size={13} color={colors.textSecondary} />
          <Text style={[styles.reorderText, { color: colors.textSecondary }]}>Reorder</Text>
        </Pressable>
      </View>

      {/* Expanded Order Items */}
      {isExpanded && (
        <View style={styles.itemsSection}>
          <View style={[styles.divider, { backgroundColor: colors.borderSubtle }]} />
          <Text style={[styles.itemsTitle, { color: colors.textSecondary }]}>
            Items Ordered
          </Text>

          {loadingItems ? (
            <ActivityIndicator size="small" color={colors.primary} style={{ marginVertical: 10 }} />
          ) : items.length === 0 ? (
            <Text style={[styles.noItems, { color: colors.textMuted }]}>No items found.</Text>
          ) : (
            items.map((item, idx) => {
              const unitPrice = parseFloat(item.unit_price || 0);
              const finalPrice = parseFloat(item.final_price || item.quantity * unitPrice || 0);
              const resolvedProductId =
                item.product_id || variantToProduct[String(item.variant_id)];

              return (
                <View key={item.id || idx} style={styles.itemRow}>
                  <View style={[styles.itemIcon, { backgroundColor: colors.primarySoft }]}>
                    <MaterialCommunityIcons name="shopping-outline" size={16} color={colors.primary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.itemName, { color: colors.text }]} numberOfLines={1}>
                      {item.product_name || item.variant_name || `Item #${item.id}`}
                    </Text>
                    <Text style={[styles.itemDetail, { color: colors.textMuted }]}>
                      {item.variant_name ? `${item.variant_name} · ` : ""}Qty {item.quantity} × ₹
                      {unitPrice.toFixed(0)}
                    </Text>
                  </View>
                  <View style={{ alignItems: "flex-end", gap: 4 }}>
                    <Text style={[styles.itemPrice, { color: colors.text }]}>
                      ₹{finalPrice.toFixed(0)}
                    </Text>
                    {isDelivered && resolvedProductId && (
                      <Pressable
                        onPress={() =>
                          onOpenReview({
                            orderId: order.id,
                            productId: resolvedProductId,
                            productName: item.product_name || "Product",
                          })
                        }
                        style={[styles.miniReviewBtn, { backgroundColor: colors.accentSoft }]}
                      >
                        <Ionicons name="star" size={10} color={colors.accent} />
                        <Text style={[styles.miniReviewText, { color: colors.accent }]}>
                          Review
                        </Text>
                      </Pressable>
                    )}
                  </View>
                </View>
              );
            })
          )}
        </View>
      )}
    </Animated.View>
  );
}

export default function OrdersScreen({ navigation }) {
  const { colors, shadows } = useTheme();
  const { showToast } = useToast();
  const { isLoggedIn } = useAuth();
  const { setItemQty, selectedStore } = useCart();

  const [orders, setOrders] = useState([]);
  const [filter, setFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  const [expandedOrderId, setExpandedOrderId] = useState(null);
  const [orderItems, setOrderItems] = useState({});
  const [loadingItems, setLoadingItems] = useState({});
  const [variantToProduct, setVariantToProduct] = useState({});

  // Review modal state
  const [reviewModal, setReviewModal] = useState(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);

  // Map variantId -> productId using /product-variants for accurate review submission
  useEffect(() => {
    const loadVariants = async () => {
      try {
        const res = await api.get("/product-variants");
        if (res.data?.success) {
          const map = {};
          (res.data.data || []).forEach((v) => {
            map[String(v.id)] = v.product_id;
          });
          setVariantToProduct(map);
        }
      } catch (err) {
        console.log("Variants lookup:", err.message);
      }
    };
    loadVariants();
  }, []);

  const fetchOrders = useCallback(
    async (isRefresh = false) => {
      if (!isLoggedIn) {
        setLoading(false);
        return;
      }
      try {
        if (isRefresh) setRefreshing(true);
        else setLoading(true);
        setError(null);
        const res = await api.get("/orders");
        if (res.data.success) {
          setOrders(res.data.data || []);
        }
      } catch (err) {
        setError("Could not load orders. Please try again.");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [isLoggedIn]
  );

  useEffect(() => {
    fetchOrders(false);
  }, [fetchOrders]);

  const loadOrderItems = async (orderId) => {
    if (orderItems[orderId]) return orderItems[orderId];
    setLoadingItems((prev) => ({ ...prev, [orderId]: true }));
    try {
      const res = await api.get(`/orders/${orderId}/items`);
      const list = res.data?.success ? res.data.data || [] : [];
      setOrderItems((prev) => ({ ...prev, [orderId]: list }));
      return list;
    } catch (err) {
      setOrderItems((prev) => ({ ...prev, [orderId]: [] }));
      return [];
    } finally {
      setLoadingItems((prev) => ({ ...prev, [orderId]: false }));
    }
  };

  const toggleExpand = async (orderId) => {
    if (expandedOrderId === orderId) {
      setExpandedOrderId(null);
      return;
    }
    setExpandedOrderId(orderId);
    await loadOrderItems(orderId);
  };

  const handleCancelOrder = (orderId) => {
    Alert.alert("Cancel Order", "Are you sure you want to cancel this order?", [
      { text: "No", style: "cancel" },
      {
        text: "Yes, Cancel",
        style: "destructive",
        onPress: async () => {
          try {
            await api.patch(`/orders/${orderId}/cancel`, {
              note: "Cancelled by customer",
            });
            setOrders((prev) =>
              prev.map((o) => (o.id === orderId ? { ...o, status: "CANCELLED" } : o))
            );
            showToast("Order cancelled", "info");
          } catch (err) {
            Alert.alert(
              "Cannot Cancel",
              err.response?.data?.message || "Could not cancel this order."
            );
          }
        },
      },
    ]);
  };

  const handleReorder = async (orderId) => {
    try {
      const items = await loadOrderItems(orderId);
      if (!items || items.length === 0) {
        showToast("No items found to reorder", "error");
        return;
      }
      // Check store availability so we don't exceed stock
      let addedCount = 0;
      const storeRes = await api.get(`/products/store/${selectedStore?.id || 5}`);
      const stockMap = {};
      if (storeRes.data?.success) {
        (storeRes.data.data || []).forEach((p) => {
          stockMap[String(p.variant_id)] = Number(p.available_quantity || 0);
        });
      }
      items.forEach((item) => {
        const vId = item.variant_id;
        const maxStock = stockMap[String(vId)] || 0;
        if (vId && maxStock > 0) {
          setItemQty(vId, Math.min(item.quantity, maxStock), maxStock);
          addedCount += 1;
        }
      });
      if (addedCount > 0) {
        showToast(`Added ${addedCount} item(s) to cart!`, "success");
        navigation.navigate("Cart");
      } else {
        showToast("Items from this order are currently out of stock", "info");
      }
    } catch (err) {
      showToast("Could not reorder right now", "error");
    }
  };

  const handleSubmitReview = async () => {
    if (!reviewModal) return;
    setSubmittingReview(true);
    try {
      await api.post("/reviews", {
        productId: reviewModal.productId,
        orderId: reviewModal.orderId,
        rating: reviewRating,
        comment: reviewComment.trim(),
      });
      showToast("Review submitted! Thank you", "success");
      setReviewModal(null);
      setReviewComment("");
      setReviewRating(5);
    } catch (err) {
      Alert.alert(
        "Review Error",
        err.response?.data?.message || "Could not submit review."
      );
    } finally {
      setSubmittingReview(false);
    }
  };

  const filteredOrders = useMemo(() => {
    if (filter === "ALL") return orders;
    if (filter === "ACTIVE") return orders.filter((o) => ACTIVE_STATUSES.includes(o.status));
    return orders.filter((o) => o.status === filter);
  }, [orders, filter]);

  const totalSpent = orders
    .filter((o) => o.status !== "CANCELLED")
    .reduce((sum, o) => sum + parseFloat(o.total_amount || 0), 0);
  const deliveredCount = orders.filter((o) => o.status === "DELIVERED").length;

  if (!isLoggedIn) {
    return (
      <SafeAreaView edges={["top"]} style={[styles.safeArea, { backgroundColor: colors.background }]}>
        <StatusBar barStyle={colors.statusBarStyle} backgroundColor={colors.surface} />
        <AppHeader title="My Orders" onBack={() => navigation.goBack()} />
        <EmptyState
          icon="account-lock-outline"
          title="Sign in required"
          subtitle="Please sign in to view, track, and manage your orders."
          actionLabel="Sign In"
          onAction={() => navigation.navigate("Login")}
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={["top"]} style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <StatusBar barStyle={colors.statusBarStyle} backgroundColor={colors.surface} />

      <AppHeader
        title="My Orders"
        subtitle={`${orders.length} order${orders.length !== 1 ? "s" : ""}`}
        onBack={() => navigation.goBack()}
        rightComponent={
          <Pressable
            onPress={() => fetchOrders(true)}
            style={[styles.refreshBtn, { backgroundColor: colors.primarySoft }]}
            hitSlop={8}
          >
            <Feather name="refresh-cw" size={16} color={colors.primary} />
          </Pressable>
        }
      />

      {loading ? (
        <ListCardSkeleton count={3} />
      ) : error ? (
        <EmptyState
          icon="alert-circle-outline"
          iconColor={colors.danger}
          title="Could Not Load Orders"
          subtitle={error}
          actionLabel="Retry"
          onAction={() => fetchOrders(false)}
        />
      ) : orders.length === 0 ? (
        <EmptyState
          icon="package-variant-closed"
          title="No orders yet"
          subtitle="Your fresh grocery orders will appear here once placed."
          actionLabel="Start Shopping"
          onAction={() => navigation.navigate("Home")}
        />
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => fetchOrders(true)}
              colors={[colors.primary]}
              tintColor={colors.primary}
            />
          }
        >
          {/* Stats Summary Strip */}
          <View
            style={[
              styles.summaryStrip,
              shadows.sm,
              { backgroundColor: colors.surface, borderColor: colors.borderSubtle },
            ]}
          >
            <View style={styles.summaryItem}>
              <Text style={[styles.summaryVal, { color: colors.text }]}>{orders.length}</Text>
              <Text style={[styles.summaryLabel, { color: colors.textMuted }]}>Total</Text>
            </View>
            <View style={[styles.summaryDivider, { backgroundColor: colors.borderSubtle }]} />
            <View style={styles.summaryItem}>
              <Text style={[styles.summaryVal, { color: colors.success }]}>{deliveredCount}</Text>
              <Text style={[styles.summaryLabel, { color: colors.textMuted }]}>Delivered</Text>
            </View>
            <View style={[styles.summaryDivider, { backgroundColor: colors.borderSubtle }]} />
            <View style={styles.summaryItem}>
              <Text style={[styles.summaryVal, { color: colors.primary }]}>
                ₹{totalSpent.toFixed(0)}
              </Text>
              <Text style={[styles.summaryLabel, { color: colors.textMuted }]}>Spent</Text>
            </View>
          </View>

          {/* Filter Pills */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterRow}
          >
            {FILTER_TABS.map((t) => {
              const active = filter === t.id;
              return (
                <Pressable
                  key={t.id}
                  onPress={() => setFilter(t.id)}
                  style={[
                    styles.filterPill,
                    {
                      backgroundColor: active ? colors.primary : colors.surface,
                      borderColor: active ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <Text
                    style={{
                      fontSize: 12.5,
                      fontWeight: "700",
                      color: active ? "#FFFFFF" : colors.textSecondary,
                    }}
                  >
                    {t.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {filteredOrders.length === 0 ? (
            <EmptyState
              icon="filter-variant"
              title={`No ${filter.toLowerCase()} orders`}
              subtitle="Switch tabs to view your other orders."
              actionLabel="Show All Orders"
              onAction={() => setFilter("ALL")}
            />
          ) : (
            filteredOrders.map((order, index) => (
              <OrderCard
                key={order.id}
                order={order}
                index={index}
                isExpanded={expandedOrderId === order.id}
                onToggleExpand={toggleExpand}
                onCancel={handleCancelOrder}
                onReorder={handleReorder}
                items={orderItems[order.id] || []}
                loadingItems={!!loadingItems[order.id]}
                variantToProduct={variantToProduct}
                onOpenReview={(payload) => {
                  setReviewModal(payload);
                  setReviewRating(5);
                  setReviewComment("");
                }}
                navigation={navigation}
              />
            ))
          )}
        </ScrollView>
      )}

      {/* Review Bottom Sheet Modal */}
      <Modal
        visible={!!reviewModal}
        transparent
        animationType="slide"
        onRequestClose={() => setReviewModal(null)}
      >
        <View style={styles.modalOverlay}>
          <Pressable
            style={[styles.modalBackdrop, { backgroundColor: colors.overlay }]}
            onPress={() => setReviewModal(null)}
          />
          <View style={[styles.reviewSheet, { backgroundColor: colors.surface }]}>
            <View style={[styles.sheetHandle, { backgroundColor: colors.border }]} />
            <Text style={[styles.reviewTitle, { color: colors.text }]}>Rate Your Product</Text>
            <Text style={[styles.reviewSub, { color: colors.textMuted }]} numberOfLines={1}>
              {reviewModal?.productName}
            </Text>

            <View style={styles.starRow}>
              {[1, 2, 3, 4, 5].map((s) => (
                <Pressable key={s} onPress={() => setReviewRating(s)} hitSlop={8}>
                  <Ionicons
                    name={s <= reviewRating ? "star" : "star-outline"}
                    size={36}
                    color={colors.accent}
                  />
                </Pressable>
              ))}
            </View>
            <Text style={[styles.ratingLabel, { color: colors.textSecondary }]}>
              {["", "Poor", "Fair", "Good", "Very Good", "Excellent!"][reviewRating]}
            </Text>

            <TextInput
              style={[
                styles.reviewInput,
                {
                  backgroundColor: colors.background,
                  borderColor: colors.border,
                  color: colors.text,
                },
              ]}
              placeholder="Share your feedback (optional)..."
              placeholderTextColor={colors.textMuted}
              value={reviewComment}
              onChangeText={setReviewComment}
              multiline
              textAlignVertical="top"
            />

            <View style={styles.reviewActions}>
              <AppButton
                title="Cancel"
                variant="outline"
                onPress={() => setReviewModal(null)}
                style={{ flex: 1 }}
              />
              <AppButton
                title="Submit"
                onPress={handleSubmitReview}
                loading={submittingReview}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  refreshBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  scrollContent: { padding: 16, paddingBottom: 40 },
  summaryStrip: {
    flexDirection: "row",
    borderRadius: 18,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
  },
  summaryItem: { flex: 1, alignItems: "center" },
  summaryVal: { fontSize: 18, fontWeight: "900" },
  summaryLabel: { fontSize: 11, marginTop: 3, fontWeight: "600" },
  summaryDivider: { width: 1 },

  filterRow: { gap: 8, paddingBottom: 14 },
  filterPill: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1.2,
  },

  orderCard: {
    borderRadius: 18,
    padding: 16,
    paddingLeft: 18,
    marginBottom: 12,
    borderWidth: 1,
    overflow: "hidden",
  },
  accentBar: { position: "absolute", left: 0, top: 0, bottom: 0, width: 4 },
  cardHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
  orderNum: { fontSize: 15, fontWeight: "800" },
  orderDate: { fontSize: 11.5, marginTop: 2 },
  headerRight: { flexDirection: "row", alignItems: "center", gap: 8 },
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
  },
  statusText: { fontSize: 11, fontWeight: "800" },
  divider: { height: 1, marginVertical: 10 },

  infoRow: { flexDirection: "row", alignItems: "center", gap: 14 },
  infoItem: { flexDirection: "row", alignItems: "center", gap: 4 },
  infoVal: { fontSize: 13, fontWeight: "700" },
  cancelBtn: {
    marginLeft: "auto",
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1.2,
  },
  cancelText: { fontSize: 11.5, fontWeight: "700" },

  addrRow: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 8 },
  addrText: { fontSize: 12, flex: 1 },

  actionsRow: { flexDirection: "row", gap: 10, marginTop: 12 },
  trackBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  liveDot: { width: 7, height: 7, borderRadius: 4 },
  trackText: { fontSize: 12, fontWeight: "800" },
  reorderBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  reorderText: { fontSize: 12, fontWeight: "700" },

  itemsSection: { marginTop: 2 },
  itemsTitle: { fontSize: 12, fontWeight: "800", marginBottom: 8, textTransform: "uppercase" },
  noItems: { fontSize: 12, textAlign: "center", paddingVertical: 6 },
  itemRow: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 10 },
  itemIcon: { width: 34, height: 34, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  itemName: { fontSize: 13, fontWeight: "700" },
  itemDetail: { fontSize: 11, marginTop: 2 },
  itemPrice: { fontSize: 13, fontWeight: "800" },
  miniReviewBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  miniReviewText: { fontSize: 10.5, fontWeight: "800" },

  modalOverlay: { flex: 1, justifyContent: "flex-end" },
  modalBackdrop: { ...StyleSheet.absoluteFillObject },
  reviewSheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 24,
    gap: 12,
  },
  sheetHandle: { width: 40, height: 4, borderRadius: 2, alignSelf: "center", marginBottom: 6 },
  reviewTitle: { fontSize: 19, fontWeight: "800", textAlign: "center" },
  reviewSub: { fontSize: 13.5, textAlign: "center" },
  starRow: { flexDirection: "row", gap: 12, justifyContent: "center", paddingVertical: 6 },
  ratingLabel: { fontSize: 13, fontWeight: "700", textAlign: "center" },
  reviewInput: {
    borderRadius: 12,
    borderWidth: 1.2,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    minHeight: 86,
  },
  reviewActions: { flexDirection: "row", gap: 10, marginTop: 4 },
});
