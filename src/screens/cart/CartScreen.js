import React, { useEffect, useState, useRef, useCallback, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  ScrollView,
  StatusBar,
  RefreshControl,
  Alert,
  Animated,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Feather, Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { api } from "../../services/api/api";
import { useCart } from "../../context/CartContext";
import { useAuth } from "../../context/AuthContext";
import { useTheme } from "../../context/ThemeContext";
import { useToast } from "../../context/ToastContext";
import {
  buildOffersMap,
  getOfferForProduct,
  computeOfferPrice,
} from "../../utils/productHelpers";
import AppHeader from "../../components/AppHeader";
import ProductVisual from "../../components/ProductVisual";
import { ListCardSkeleton } from "../../components/SkeletonLoader";
import EmptyState from "../../components/EmptyState";

export default function CartScreen({ navigation }) {
  const { colors, shadows } = useTheme();
  const { showToast } = useToast();
  const { cart, updateCartQty, clearCart, selectedStore } = useCart();
  const { isLoggedIn } = useAuth();

  const [products, setProducts] = useState([]);
  const [offersMap, setOffersMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  const bottomBarSlide = useRef(new Animated.Value(90)).current;
  const storeId = selectedStore?.id || 5;

  const fetchCartCatalog = useCallback(
    async (isRefresh = false) => {
      try {
        if (isRefresh) setRefreshing(true);
        else setLoading(true);
        setError(null);

        const [prodRes, offerRes] = await Promise.allSettled([
          api.get(`/products/store/${storeId}`),
          api.get(`/offers?storeId=${storeId}&activeOnly=true`),
        ]);

        if (prodRes.status === "fulfilled" && prodRes.value.data?.success) {
          const mapped = (prodRes.value.data.data || []).map((item) => ({
            id: item.variant_id,
            productId: item.id,
            name: item.name,
            detail: item.variant_name,
            price: parseFloat(item.price),
            availableQuantity: Number(item.available_quantity || 0),
            imageUrl: item.image_url || null,
          }));
          setProducts(mapped);
        } else {
          setError("Failed to load cart items. Please try again.");
        }

        if (offerRes.status === "fulfilled" && offerRes.value.data?.success) {
          setOffersMap(buildOffersMap(offerRes.value.data.data || []));
        }
      } catch (err) {
        setError("Failed to load cart. Please try again.");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [storeId]
  );

  useEffect(() => {
    fetchCartCatalog(false);
  }, [fetchCartCatalog]);

  useEffect(() => {
    Animated.spring(bottomBarSlide, {
      toValue: 0,
      friction: 8,
      tension: 55,
      useNativeDriver: true,
    }).start();
  }, []);

  const cartItems = useMemo(
    () => products.filter((p) => (cart[p.id] || 0) > 0),
    [products, cart]
  );

  const pricing = useMemo(() => {
    let mrpTotal = 0;
    let finalTotal = 0;
    let totalCount = 0;

    cartItems.forEach((p) => {
      const qty = cart[p.id] || 0;
      const offer = getOfferForProduct(offersMap, p);
      const { finalPrice } = computeOfferPrice(p.price, offer);
      mrpTotal += p.price * qty;
      finalTotal += finalPrice * qty;
      totalCount += qty;
    });

    return {
      mrpTotal,
      finalTotal,
      offerSavings: Math.max(0, mrpTotal - finalTotal),
      totalCount,
    };
  }, [cartItems, cart, offersMap]);

  const handleClearCart = () => {
    Alert.alert("Clear Cart", "Remove all items from your cart?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Clear",
        style: "destructive",
        onPress: () => {
          clearCart();
          showToast("Cart cleared", "info");
        },
      },
    ]);
  };

  return (
    <SafeAreaView edges={["top"]} style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <StatusBar barStyle={colors.statusBarStyle} backgroundColor={colors.surface} />

      <AppHeader
        title="My Cart"
        subtitle={
          cartItems.length > 0
            ? `${pricing.totalCount} item${pricing.totalCount > 1 ? "s" : ""} · ${selectedStore?.name}`
            : undefined
        }
        onBack={() => navigation.goBack()}
        rightComponent={
          cartItems.length > 0 ? (
            <Pressable onPress={handleClearCart} hitSlop={8}>
              <Text style={[styles.clearText, { color: colors.danger }]}>Clear</Text>
            </Pressable>
          ) : null
        }
      />

      {loading ? (
        <ListCardSkeleton count={3} />
      ) : error ? (
        <EmptyState
          icon="alert-circle-outline"
          iconColor={colors.danger}
          title="Could Not Load Cart"
          subtitle={error}
          actionLabel="Try Again"
          onAction={() => fetchCartCatalog(false)}
        />
      ) : cartItems.length === 0 ? (
        <EmptyState
          icon="cart-outline"
          title="Your cart is empty"
          subtitle="Explore fresh groceries, dairy, snacks, and daily essentials delivered in 10 minutes."
          actionLabel="Start Shopping"
          onAction={() => navigation.navigate("Home")}
          chips={["🥛 Dairy", "🥦 Veggies", "🍎 Fruits", "🍪 Snacks"]}
          onChipPress={() => navigation.navigate("Home")}
        />
      ) : (
        <>
          {/* Delivery Promise Bar */}
          <View
            style={[
              styles.deliveryBar,
              { backgroundColor: colors.primarySoft, borderBottomColor: colors.primaryBorder },
            ]}
          >
            <MaterialCommunityIcons name="lightning-bolt" size={16} color={colors.primary} />
            <Text style={[styles.deliveryText, { color: colors.text }]}>
              Delivery in{" "}
              <Text style={{ fontWeight: "800", color: colors.primary }}>
                {selectedStore?.delivery_time_mins || 10} minutes
              </Text>{" "}
              from {selectedStore?.name}
            </Text>
            <View style={[styles.freePill, { backgroundColor: colors.primary }]}>
              <Text style={styles.freePillText}>FREE</Text>
            </View>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollContent}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={() => fetchCartCatalog(true)}
                colors={[colors.primary]}
                tintColor={colors.primary}
              />
            }
          >
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionLabel, { color: colors.textMuted }]}>
                REVIEW ITEMS ({cartItems.length})
              </Text>
            </View>

            {cartItems.map((product) => {
              const qty = cart[product.id];
              const offer = getOfferForProduct(offersMap, product);
              const { finalPrice, originalPrice } = computeOfferPrice(product.price, offer);

              return (
                <View
                  key={product.id}
                  style={[
                    styles.itemCard,
                    shadows.sm,
                    { backgroundColor: colors.surface, borderColor: colors.borderSubtle },
                  ]}
                >
                  <View style={styles.thumbWrap}>
                    <ProductVisual
                      imageUrl={product.imageUrl}
                      name={product.name}
                      size={28}
                      borderRadius={12}
                    />
                  </View>

                  <View style={styles.itemInfo}>
                    <Text style={[styles.itemName, { color: colors.text }]} numberOfLines={2}>
                      {product.name}
                    </Text>
                    <Text style={[styles.itemDetail, { color: colors.textMuted }]}>
                      {product.detail}
                    </Text>
                    <View style={styles.unitPriceRow}>
                      <Text style={[styles.itemPrice, { color: colors.primary }]}>
                        ₹{finalPrice}
                      </Text>
                      {!!originalPrice && (
                        <Text style={[styles.itemOldPrice, { color: colors.textMuted }]}>
                          ₹{originalPrice}
                        </Text>
                      )}
                    </View>
                  </View>

                  <View style={styles.itemRight}>
                    <Text style={[styles.itemTotal, { color: colors.text }]}>
                      ₹{(finalPrice * qty).toFixed(0)}
                    </Text>
                    <View style={[styles.stepper, { backgroundColor: colors.primary }]}>
                      <Pressable
                        onPress={() => updateCartQty(product.id, -1, product.availableQuantity)}
                        style={styles.stepBtn}
                        accessibilityLabel={`Decrease ${product.name}`}
                      >
                        <Feather name="minus" size={13} color="#FFFFFF" />
                      </Pressable>
                      <Text style={styles.stepVal}>{qty}</Text>
                      <Pressable
                        onPress={() => {
                          if (qty >= product.availableQuantity) {
                            showToast(`Max available stock is ${product.availableQuantity}`, "info");
                            return;
                          }
                          updateCartQty(product.id, 1, product.availableQuantity);
                        }}
                        style={styles.stepBtn}
                        accessibilityLabel={`Increase ${product.name}`}
                      >
                        <Feather name="plus" size={13} color="#FFFFFF" />
                      </Pressable>
                    </View>
                  </View>
                </View>
              );
            })}

            {/* Add More Items CTA */}
            <Pressable
              onPress={() => navigation.navigate("Home")}
              style={[
                styles.addMoreBtn,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Feather name="plus-circle" size={16} color={colors.primary} />
              <Text style={[styles.addMoreText, { color: colors.primary }]}>Add more items</Text>
            </Pressable>

            {/* Bill Breakdown */}
            <Text style={[styles.sectionLabel, { color: colors.textMuted, marginTop: 18, marginBottom: 10 }]}>
              BILL DETAILS
            </Text>
            <View
              style={[
                styles.billCard,
                shadows.sm,
                { backgroundColor: colors.surface, borderColor: colors.borderSubtle },
              ]}
            >
              <View style={styles.billRow}>
                <Text style={[styles.billLabel, { color: colors.textSecondary }]}>
                  Items Total ({pricing.totalCount})
                </Text>
                <Text style={[styles.billValue, { color: colors.text }]}>
                  ₹{pricing.mrpTotal.toFixed(0)}
                </Text>
              </View>

              {pricing.offerSavings > 0 && (
                <View style={styles.billRow}>
                  <Text style={[styles.billLabel, { color: colors.primary }]}>
                    Store Offer Savings
                  </Text>
                  <Text style={[styles.billValue, { color: colors.primary }]}>
                    −₹{pricing.offerSavings.toFixed(0)}
                  </Text>
                </View>
              )}

              <View style={styles.billRow}>
                <Text style={[styles.billLabel, { color: colors.textSecondary }]}>Delivery Fee</Text>
                <Text style={[styles.billFree, { color: colors.primary }]}>FREE</Text>
              </View>

              <View style={styles.billRow}>
                <Text style={[styles.billLabel, { color: colors.textSecondary }]}>Handling Charge</Text>
                <Text style={[styles.billFree, { color: colors.primary }]}>FREE</Text>
              </View>

              <View style={[styles.divider, { backgroundColor: colors.borderSubtle }]} />

              <View style={styles.billRow}>
                <Text style={[styles.billTotalLabel, { color: colors.text }]}>To Pay</Text>
                <Text style={[styles.billTotalValue, { color: colors.primary }]}>
                  ₹{pricing.finalTotal.toFixed(0)}
                </Text>
              </View>
            </View>
          </ScrollView>

          {/* Bottom Checkout Bar */}
          <Animated.View
            style={[
              styles.bottomBar,
              shadows.lg,
              {
                backgroundColor: colors.surface,
                borderTopColor: colors.border,
                transform: [{ translateY: bottomBarSlide }],
              },
            ]}
          >
            <View>
              <Text style={[styles.bottomSub, { color: colors.textMuted }]}>To Pay</Text>
              <Text style={[styles.bottomAmt, { color: colors.text }]}>
                ₹{pricing.finalTotal.toFixed(0)}
              </Text>
              {pricing.offerSavings > 0 && (
                <Text style={[styles.bottomSaved, { color: colors.primary }]}>
                  Saving ₹{pricing.offerSavings.toFixed(0)}
                </Text>
              )}
            </View>

            <Pressable
              onPress={() => navigation.navigate(isLoggedIn ? "Checkout" : "Login")}
              style={[styles.checkoutBtn, shadows.primary, { backgroundColor: colors.primary }]}
            >
              <Text style={styles.checkoutText}>
                {isLoggedIn ? "Proceed to Checkout" : "Login to Checkout"}
              </Text>
              <Feather name="arrow-right" size={16} color="#FFFFFF" />
            </Pressable>
          </Animated.View>
        </>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  clearText: { fontSize: 13, fontWeight: "700" },
  deliveryBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  deliveryText: { flex: 1, fontSize: 12.5, fontWeight: "500" },
  freePill: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 },
  freePillText: { color: "#FFFFFF", fontSize: 10, fontWeight: "900" },
  scrollContent: { padding: 16, paddingBottom: 32 },
  sectionHeader: { marginBottom: 10 },
  sectionLabel: { fontSize: 11, fontWeight: "800", letterSpacing: 0.7 },
  itemCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: 16,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
  },
  thumbWrap: { width: 58, height: 58 },
  itemInfo: { flex: 1 },
  itemName: { fontSize: 14, fontWeight: "700", lineHeight: 19 },
  itemDetail: { fontSize: 11.5, marginTop: 2 },
  unitPriceRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 4 },
  itemPrice: { fontSize: 13, fontWeight: "800" },
  itemOldPrice: { fontSize: 11, textDecorationLine: "line-through" },
  itemRight: { alignItems: "flex-end", gap: 8 },
  itemTotal: { fontSize: 15, fontWeight: "800" },
  stepper: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 10,
    overflow: "hidden",
  },
  stepBtn: { width: 30, height: 30, alignItems: "center", justifyContent: "center" },
  stepVal: { color: "#FFFFFF", fontSize: 13, fontWeight: "800", minWidth: 22, textAlign: "center" },
  addMoreBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderStyle: "dashed",
    marginTop: 4,
  },
  addMoreText: { fontSize: 13, fontWeight: "700" },
  billCard: {
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    gap: 10,
  },
  billRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  billLabel: { fontSize: 13.5, fontWeight: "500" },
  billValue: { fontSize: 13.5, fontWeight: "700" },
  billFree: { fontSize: 13.5, fontWeight: "800" },
  divider: { height: 1, marginVertical: 4 },
  billTotalLabel: { fontSize: 16, fontWeight: "800" },
  billTotalValue: { fontSize: 18, fontWeight: "900" },
  bottomBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderTopWidth: 1,
  },
  bottomSub: { fontSize: 11, fontWeight: "600" },
  bottomAmt: { fontSize: 22, fontWeight: "900" },
  bottomSaved: { fontSize: 11, fontWeight: "700" },
  checkoutBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderRadius: 14,
  },
  checkoutText: { color: "#FFFFFF", fontSize: 14, fontWeight: "800" },
});
