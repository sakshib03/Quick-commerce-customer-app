import React, { useState, useEffect, useRef, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  ScrollView,
  StatusBar,
  TextInput,
  ActivityIndicator,
  Alert,
  Animated,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Feather, Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { useCart } from "../../context/CartContext";
import { useAuth } from "../../context/AuthContext";
import { useTheme } from "../../context/ThemeContext";
import { useToast } from "../../context/ToastContext";
import { api } from "../../services/api/api";
import {
  buildOffersMap,
  getOfferForProduct,
  computeOfferPrice,
} from "../../utils/productHelpers";
import AppHeader from "../../components/AppHeader";
import AppButton from "../../components/AppButton";
import ProductVisual from "../../components/ProductVisual";

const ADDRESS_LABELS = ["Home", "Work", "Other"];

export default function CheckoutScreen({ navigation }) {
  const { colors, shadows } = useTheme();
  const { showToast } = useToast();
  const { cart, totalCartItems, clearCart, selectedStore } = useCart();
  const { isLoggedIn, user } = useAuth();

  const storeId = selectedStore?.id || 5;

  const [products, setProducts] = useState([]);
  const [offersMap, setOffersMap] = useState({});
  const [savedAddresses, setSavedAddresses] = useState([]);
  const [selectedAddressId, setSelectedAddressId] = useState(null);
  const [addingNew, setAddingNew] = useState(false);

  // New address fields
  const [addrLabel, setAddrLabel] = useState("Home");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState(selectedStore?.city || "Pune");
  const [stateName, setStateName] = useState("Maharashtra");
  const [phone, setPhone] = useState(user?.phone || "");
  const [pincode, setPincode] = useState(selectedStore?.pincode || "");
  const [serviceStatus, setServiceStatus] = useState(null);
  const [serviceMsg, setServiceMsg] = useState("");
  const pinDebounce = useRef(null);

  // Coupons
  const [couponCode, setCouponCode] = useState("");
  const [couponDiscount, setCouponDiscount] = useState(0);
  const [couponMsg, setCouponMsg] = useState("");
  const [couponValid, setCouponValid] = useState(null);
  const [validatingCoupon, setValidatingCoupon] = useState(false);
  const [appliedCouponCode, setAppliedCouponCode] = useState(null);
  const [availableCoupons, setAvailableCoupons] = useState([]);

  // Payment method
  const [paymentMethod, setPaymentMethod] = useState("COD"); // "COD" | "UPI"

  const [placing, setPlacing] = useState(false);
  const footerY = useRef(new Animated.Value(80)).current;

  useEffect(() => {
    Animated.spring(footerY, {
      toValue: 0,
      friction: 8,
      tension: 60,
      useNativeDriver: true,
    }).start();
  }, []);

  // Fetch catalog & offers for current store
  useEffect(() => {
    const loadCatalog = async () => {
      try {
        const [prodRes, offerRes] = await Promise.allSettled([
          api.get(`/products/store/${storeId}`),
          api.get(`/offers?storeId=${storeId}&activeOnly=true`),
        ]);
        if (prodRes.status === "fulfilled" && prodRes.value.data?.success) {
          setProducts(
            (prodRes.value.data.data || []).map((item) => ({
              id: item.variant_id,
              productId: item.id,
              name: item.name,
              detail: item.variant_name,
              price: parseFloat(item.price),
              imageUrl: item.image_url || null,
            }))
          );
        }
        if (offerRes.status === "fulfilled" && offerRes.value.data?.success) {
          setOffersMap(buildOffersMap(offerRes.value.data.data || []));
        }
      } catch (err) {
        console.log("Checkout catalog error:", err.message);
      }
    };
    loadCatalog();
  }, [storeId]);

  // Fetch saved addresses
  useEffect(() => {
    if (!isLoggedIn) return;
    const fetchAddresses = async () => {
      try {
        const res = await api.get("/addresses");
        if (res.data.success && res.data.data?.length > 0) {
          setSavedAddresses(res.data.data);
          const def = res.data.data.find((a) => a.is_default);
          setSelectedAddressId(def ? def.id : res.data.data[0].id);
        } else {
          setAddingNew(true);
        }
      } catch (err) {
        setAddingNew(true);
      }
    };
    fetchAddresses();
  }, [isLoggedIn]);

  // Fetch active coupons
  useEffect(() => {
    if (!isLoggedIn) return;
    const fetchCoupons = async () => {
      try {
        const res = await api.get("/coupons/active");
        if (res.data.success) {
          setAvailableCoupons(res.data.data || []);
        }
      } catch (err) {
        console.log("Coupons fetch error:", err.response?.data || err.message);
      }
    };
    fetchCoupons();
  }, [isLoggedIn]);

  // Serviceability check (debounced)
  useEffect(() => {
    if (pinDebounce.current) clearTimeout(pinDebounce.current);
    if (pincode.length !== 6) {
      setServiceStatus(null);
      setServiceMsg("");
      return;
    }
    pinDebounce.current = setTimeout(async () => {
      try {
        const res = await api.get(`/serviceability/${pincode}`);
        const ok = res.data.success && res.data.data?.is_serviceable;
        setServiceStatus(ok ? "ok" : "no");
        setServiceMsg(
          ok
            ? `Delivery available (${res.data.data?.store?.name || "Dark store ready"})`
            : res.data.data?.message || "Delivery not available to this pincode"
        );
      } catch (err) {
        setServiceStatus("no");
        setServiceMsg("Could not verify pincode serviceability");
      }
    }, 550);
    return () => clearTimeout(pinDebounce.current);
  }, [pincode]);

  const cartItems = useMemo(
    () => products.filter((p) => (cart[p.id] || 0) > 0),
    [products, cart]
  );

  const subtotal = useMemo(
    () => cartItems.reduce((sum, p) => sum + p.price * cart[p.id], 0),
    [cartItems, cart]
  );

  const offerDiscount = useMemo(() => {
    return cartItems.reduce((sum, p) => {
      const qty = cart[p.id] || 0;
      const offer = getOfferForProduct(offersMap, p);
      const { savings } = computeOfferPrice(p.price, offer);
      return sum + savings * qty;
    }, 0);
  }, [cartItems, cart, offersMap]);

  const totalAmount = Math.max(0, subtotal - offerDiscount - couponDiscount);

  const handleApplyCoupon = async (codeOverride) => {
    const codeToTry = (codeOverride ?? couponCode).trim().toUpperCase();
    if (!codeToTry) return;
    setCouponCode(codeToTry);
    setValidatingCoupon(true);
    setCouponMsg("");
    setCouponValid(null);
    try {
      const res = await api.post("/coupons/validate", {
        code: codeToTry,
        orderAmount: subtotal,
      });
      if (res.data.success) {
        // Backend returns `discountAmount` (camelCase)
        const discount = Number(
          res.data.data?.discountAmount ?? res.data.data?.discount_amount ?? 0
        );
        setCouponDiscount(discount);
        setCouponValid(true);
        setAppliedCouponCode(codeToTry);
        setCouponMsg(`Saved ₹${discount.toFixed(0)} with ${codeToTry}!`);
        showToast(`Coupon ${codeToTry} applied! Saved ₹${discount.toFixed(0)}`, "success");
      } else {
        setCouponValid(false);
        setCouponMsg(res.data.message || "Invalid coupon code");
        setCouponDiscount(0);
      }
    } catch (err) {
      const msg = err.response?.data?.message || "Invalid or expired coupon";
      setCouponValid(false);
      setCouponMsg(msg);
      setCouponDiscount(0);
      showToast(msg, "error");
    } finally {
      setValidatingCoupon(false);
    }
  };

  const handleRemoveCoupon = () => {
    setCouponDiscount(0);
    setCouponValid(null);
    setCouponMsg("");
    setCouponCode("");
    setAppliedCouponCode(null);
  };

  const handlePlaceOrder = async () => {
    let finalAddressId = selectedAddressId;

    if (addingNew || savedAddresses.length === 0) {
      if (!address.trim()) {
        Alert.alert("Missing Info", "Please enter your delivery address.");
        return;
      }
      if (!/^\d{10}$/.test(phone.trim())) {
        Alert.alert("Invalid Phone", "Please enter a valid 10-digit mobile number.");
        return;
      }
      if (!/^\d{6}$/.test(pincode.trim())) {
        Alert.alert("Invalid Pincode", "Please enter a valid 6-digit pincode.");
        return;
      }
      if (serviceStatus === "no") {
        Alert.alert("Not Serviceable", "Sorry, we don't deliver to this pincode yet.");
        return;
      }
    } else if (!finalAddressId) {
      Alert.alert("Select Address", "Please select a delivery address.");
      return;
    }

    if (cartItems.length === 0) {
      Alert.alert("Empty Cart", "Add items before placing an order.");
      return;
    }

    try {
      setPlacing(true);

      // Step 1: Get or create backend cart for this store
      let cartId = null;
      try {
        const existingCartRes = await api.get(`/carts/store/${storeId}`);
        if (existingCartRes.data.success && existingCartRes.data.data) {
          cartId = existingCartRes.data.data.id;
        }
      } catch (cartErr) {
        if (cartErr.response?.status === 404) {
          const newCartRes = await api.post("/carts", { storeId });
          cartId = newCartRes.data.data.id;
        } else {
          throw cartErr;
        }
      }
      if (!cartId) {
        const newCartRes = await api.post("/carts", { storeId });
        cartId = newCartRes.data.data.id;
      }

      // Step 2: Clear stale items in backend cart
      const existingItemsRes = await api.get(`/cart-items/cart/${cartId}`);
      if (existingItemsRes.data.success && existingItemsRes.data.data?.length > 0) {
        await Promise.all(
          existingItemsRes.data.data.map((item) => api.delete(`/cart-items/${item.id}`))
        );
      }

      // Step 3: Sync local cart items
      await Promise.all(
        cartItems.map((product) =>
          api.post("/cart-items", {
            cartId,
            variantId: product.id,
            quantity: cart[product.id],
          })
        )
      );

      // Step 4: Save new address if needed
      if (addingNew || savedAddresses.length === 0) {
        const addressRes = await api.post("/addresses", {
          receiver_name: user?.name || "Customer",
          receiver_phone: phone.trim(),
          address_line1: address.trim(),
          pincode: pincode.trim(),
          city: city.trim() || "Pune",
          state: stateName.trim() || "Maharashtra",
          label: addrLabel || "Home",
          is_default: savedAddresses.length === 0,
        });
        if (!addressRes.data.success) {
          Alert.alert("Error", "Could not save address. Please try again.");
          return;
        }
        finalAddressId = addressRes.data.data.id;
      }

      // Step 5: Place order
      const orderRes = await api.post("/orders", {
        storeId,
        addressId: finalAddressId,
        offerDiscount,
        deliveryFee: 0,
        tax: 0,
        couponCode: appliedCouponCode || undefined,
      });

      if (orderRes.data.success) {
        const placedOrder = orderRes.data.data;

        // Step 6: Record payment entry via POST /api/orders/:id/payments
        try {
          await api.post(`/orders/${placedOrder.id}/payments`, {
            gateway: paymentMethod === "UPI" ? "QUICKMART_PAY" : "COD",
            gatewayTransactionId:
              paymentMethod === "UPI" ? `UPI-${Date.now()}` : undefined,
            paymentMethod,
            amount: Number(placedOrder.total_amount || totalAmount),
            status: paymentMethod === "UPI" ? "SUCCESS" : "PENDING",
          });
        } catch (payErr) {
          console.log("Payment record log:", payErr.response?.data || payErr.message);
        }

        clearCart();
        showToast("Order placed successfully!", "success");
        Alert.alert(
          "Order Confirmed!",
          `Order ${placedOrder.order_number || `#${placedOrder.id}`} placed!\nEstimated arrival: ${selectedStore?.delivery_time_mins || 10}–20 mins.`,
          [
            {
              text: "Track Order",
              onPress: () =>
                navigation.replace("OrderTracking", {
                  orderId: placedOrder.id,
                  orderNumber: placedOrder.order_number,
                  currentStatus: placedOrder.status || "PENDING",
                }),
            },
            { text: "View Orders", onPress: () => navigation.replace("Orders") },
          ]
        );
      }
    } catch (err) {
      const errMsg = err.response?.data?.message || "Failed to place order. Please try again.";
      Alert.alert("Order Failed", errMsg);
    } finally {
      setPlacing(false);
    }
  };

  return (
    <SafeAreaView edges={["top"]} style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <StatusBar barStyle={colors.statusBarStyle} backgroundColor={colors.surface} />

      <AppHeader
        title="Checkout"
        subtitle={`${totalCartItems} item${totalCartItems !== 1 ? "s" : ""} · ₹${totalAmount.toFixed(0)}`}
        onBack={() => navigation.goBack()}
      />

      {/* Stepper Header */}
      <View
        style={[
          styles.progressBar,
          { backgroundColor: colors.surface, borderBottomColor: colors.borderSubtle },
        ]}
      >
        {[
          { num: 1, label: "Cart", done: true },
          { num: 2, label: "Address & Pay", active: true },
          { num: 3, label: "Track", active: false },
        ].map((step, i) => (
          <React.Fragment key={step.label}>
            <View style={styles.stepItem}>
              <View
                style={[
                  styles.stepCircle,
                  {
                    backgroundColor:
                      step.done || step.active ? colors.primary : colors.surfaceAlt,
                    borderColor:
                      step.done || step.active ? colors.primary : colors.border,
                  },
                ]}
              >
                {step.done ? (
                  <Ionicons name="checkmark" size={12} color="#FFFFFF" />
                ) : (
                  <Text
                    style={{
                      fontSize: 11,
                      fontWeight: "800",
                      color: step.active ? "#FFFFFF" : colors.textMuted,
                    }}
                  >
                    {step.num}
                  </Text>
                )}
              </View>
              <Text
                style={[
                  styles.stepLabel,
                  { color: step.done || step.active ? colors.primary : colors.textMuted },
                ]}
              >
                {step.label}
              </Text>
            </View>
            {i < 2 && (
              <View
                style={[
                  styles.stepLine,
                  { backgroundColor: step.done ? colors.primary : colors.border },
                ]}
              />
            )}
          </React.Fragment>
        ))}
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        {/* ── Delivery Address ── */}
        <View
          style={[
            styles.section,
            shadows.sm,
            { backgroundColor: colors.surface, borderColor: colors.borderSubtle },
          ]}
        >
          <View style={styles.sectionTitleRow}>
            <View style={[styles.sectionIcon, { backgroundColor: colors.primarySoft }]}>
              <MaterialCommunityIcons name="map-marker-outline" size={17} color={colors.primary} />
            </View>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Delivery Address</Text>
          </View>

          {savedAddresses.length > 0 && !addingNew && (
            <>
              {savedAddresses.map((addr) => {
                const isSelected = selectedAddressId === addr.id;
                return (
                  <Pressable
                    key={addr.id}
                    onPress={() => setSelectedAddressId(addr.id)}
                    style={[
                      styles.addressCard,
                      {
                        backgroundColor: isSelected ? colors.primarySoft : colors.background,
                        borderColor: isSelected ? colors.primary : colors.border,
                      },
                    ]}
                  >
                    <View style={styles.addrTop}>
                      <View style={[styles.addrTag, { backgroundColor: colors.infoSoft }]}>
                        <Text style={[styles.addrTagText, { color: colors.info }]}>
                          {addr.label || "Home"}
                        </Text>
                      </View>
                      {addr.is_default && (
                        <Text style={[styles.defaultTag, { color: colors.primary }]}>Default</Text>
                      )}
                      <View style={{ flex: 1 }} />
                      <Ionicons
                        name={isSelected ? "radio-button-on" : "radio-button-off"}
                        size={20}
                        color={isSelected ? colors.primary : colors.textMuted}
                      />
                    </View>
                    <Text style={[styles.addrLine1, { color: colors.text }]}>
                      {addr.address_line1}
                      {addr.address_line2 ? `, ${addr.address_line2}` : ""}
                    </Text>
                    <Text style={[styles.addrSub, { color: colors.textSecondary }]}>
                      {addr.city}, {addr.state} – {addr.pincode}
                    </Text>
                    <Text style={[styles.addrSub, { color: colors.textMuted }]}>
                      {addr.receiver_name} · {addr.receiver_phone}
                    </Text>
                  </Pressable>
                );
              })}

              <Pressable onPress={() => setAddingNew(true)} style={styles.addNewBtn}>
                <Feather name="plus-circle" size={16} color={colors.primary} />
                <Text style={[styles.addNewText, { color: colors.primary }]}>
                  Deliver to a new address
                </Text>
              </Pressable>
            </>
          )}

          {(addingNew || savedAddresses.length === 0) && (
            <>
              {savedAddresses.length > 0 && (
                <Pressable
                  onPress={() => {
                    setAddingNew(false);
                    setSelectedAddressId(savedAddresses[0]?.id);
                  }}
                  style={styles.backToSaved}
                >
                  <Feather name="chevron-left" size={14} color={colors.primary} />
                  <Text style={[styles.backToSavedText, { color: colors.primary }]}>
                    Use saved address
                  </Text>
                </Pressable>
              )}

              <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>Address Type</Text>
              <View style={styles.labelChipsRow}>
                {ADDRESS_LABELS.map((lbl) => {
                  const active = addrLabel === lbl;
                  return (
                    <Pressable
                      key={lbl}
                      onPress={() => setAddrLabel(lbl)}
                      style={[
                        styles.labelChip,
                        {
                          backgroundColor: active ? colors.primarySoft : colors.background,
                          borderColor: active ? colors.primary : colors.border,
                        },
                      ]}
                    >
                      <Text
                        style={{
                          fontSize: 12,
                          fontWeight: "700",
                          color: active ? colors.primary : colors.textSecondary,
                        }}
                      >
                        {lbl}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>
                House / Flat No., Street, Area *
              </Text>
              <TextInput
                style={[
                  styles.input,
                  {
                    backgroundColor: colors.background,
                    borderColor: colors.border,
                    color: colors.text,
                    minHeight: 74,
                  },
                ]}
                placeholder="e.g. Flat 302, Green Valley, Kothrud"
                placeholderTextColor={colors.textMuted}
                value={address}
                onChangeText={setAddress}
                multiline
                textAlignVertical="top"
              />

              <View style={styles.rowInputs}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>City</Text>
                  <TextInput
                    style={[
                      styles.input,
                      { backgroundColor: colors.background, borderColor: colors.border, color: colors.text },
                    ]}
                    value={city}
                    onChangeText={setCity}
                    placeholder="Pune"
                    placeholderTextColor={colors.textMuted}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>Pincode *</Text>
                  <TextInput
                    style={[
                      styles.input,
                      { backgroundColor: colors.background, borderColor: colors.border, color: colors.text },
                    ]}
                    value={pincode}
                    onChangeText={(t) => setPincode(t.replace(/[^0-9]/g, ""))}
                    placeholder="411001"
                    placeholderTextColor={colors.textMuted}
                    keyboardType="number-pad"
                    maxLength={6}
                  />
                </View>
              </View>

              {serviceMsg.length > 0 && (
                <View
                  style={[
                    styles.serviceNote,
                    {
                      backgroundColor:
                        serviceStatus === "ok" ? colors.primarySoft : colors.dangerSoft,
                    },
                  ]}
                >
                  <Ionicons
                    name={serviceStatus === "ok" ? "checkmark-circle" : "alert-circle"}
                    size={15}
                    color={serviceStatus === "ok" ? colors.primary : colors.danger}
                  />
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: "700",
                      flex: 1,
                      color: serviceStatus === "ok" ? colors.primary : colors.danger,
                    }}
                  >
                    {serviceMsg}
                  </Text>
                </View>
              )}

              <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>
                Receiver 10-Digit Phone *
              </Text>
              <TextInput
                style={[
                  styles.input,
                  { backgroundColor: colors.background, borderColor: colors.border, color: colors.text },
                ]}
                value={phone}
                onChangeText={(t) => setPhone(t.replace(/[^0-9]/g, ""))}
                placeholder="9876543210"
                placeholderTextColor={colors.textMuted}
                keyboardType="phone-pad"
                maxLength={10}
              />
            </>
          )}
        </View>

        {/* ── Coupons Section ── */}
        <View
          style={[
            styles.section,
            shadows.sm,
            { backgroundColor: colors.surface, borderColor: colors.borderSubtle },
          ]}
        >
          <View style={styles.sectionTitleRow}>
            <View style={[styles.sectionIcon, { backgroundColor: colors.purpleSoft }]}>
              <MaterialCommunityIcons name="ticket-percent-outline" size={17} color={colors.purple} />
            </View>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Coupons & Offers</Text>
          </View>

          {availableCoupons.length > 0 && !couponValid && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
              {availableCoupons.map((c) => (
                <Pressable
                  key={c.id}
                  onPress={() => handleApplyCoupon(c.code)}
                  style={[
                    styles.couponCard,
                    { backgroundColor: colors.infoSoft, borderColor: colors.info },
                  ]}
                >
                  <Text style={[styles.couponCodeTag, { color: colors.info }]}>{c.code}</Text>
                  <Text style={[styles.couponDesc, { color: colors.textSecondary }]} numberOfLines={1}>
                    {c.description ||
                      (c.discount_type === "PERCENTAGE"
                        ? `${Number(c.discount_value)}% OFF`
                        : `₹${Number(c.discount_value)} OFF`)}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          )}

          {couponValid ? (
            <View
              style={[
                styles.couponAppliedBox,
                { backgroundColor: colors.primarySoft, borderColor: colors.primaryBorder },
              ]}
            >
              <Ionicons name="checkmark-circle" size={18} color={colors.primary} />
              <Text style={[styles.couponAppliedText, { color: colors.primary }]}>
                {couponMsg}
              </Text>
              <Pressable onPress={handleRemoveCoupon} hitSlop={8}>
                <Feather name="x-circle" size={18} color={colors.danger} />
              </Pressable>
            </View>
          ) : (
            <View style={styles.couponRow}>
              <TextInput
                style={[
                  styles.couponInput,
                  {
                    backgroundColor: colors.background,
                    borderColor: colors.border,
                    color: colors.text,
                  },
                ]}
                placeholder="Enter promo code"
                placeholderTextColor={colors.textMuted}
                value={couponCode}
                onChangeText={(t) => {
                  setCouponCode(t);
                  setCouponMsg("");
                  setCouponValid(null);
                }}
                autoCapitalize="characters"
              />
              <Pressable
                onPress={() => handleApplyCoupon()}
                disabled={validatingCoupon || !couponCode.trim()}
                style={[
                  styles.applyBtn,
                  {
                    backgroundColor: colors.primary,
                    opacity: validatingCoupon || !couponCode.trim() ? 0.6 : 1,
                  },
                ]}
              >
                {validatingCoupon ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.applyBtnText}>Apply</Text>
                )}
              </Pressable>
            </View>
          )}

          {!!couponMsg && !couponValid && (
            <Text style={[styles.couponError, { color: colors.danger }]}>{couponMsg}</Text>
          )}
        </View>

        {/* ── Payment Method ── */}
        <View
          style={[
            styles.section,
            shadows.sm,
            { backgroundColor: colors.surface, borderColor: colors.borderSubtle },
          ]}
        >
          <View style={styles.sectionTitleRow}>
            <View style={[styles.sectionIcon, { backgroundColor: colors.accentSoft }]}>
              <Ionicons name="wallet-outline" size={17} color={colors.accent} />
            </View>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Payment Method</Text>
          </View>

          {[
            {
              id: "COD",
              title: "Cash on Delivery",
              sub: "Pay with cash or UPI when order arrives",
              icon: "cash-outline",
            },
            {
              id: "UPI",
              title: "Instant UPI / Online",
              sub: "Fast & contactless checkout",
              icon: "flash-outline",
            },
          ].map((pm) => {
            const active = paymentMethod === pm.id;
            return (
              <Pressable
                key={pm.id}
                onPress={() => setPaymentMethod(pm.id)}
                style={[
                  styles.paymentOption,
                  {
                    backgroundColor: active ? colors.primarySoft : colors.background,
                    borderColor: active ? colors.primary : colors.border,
                  },
                ]}
              >
                <Ionicons
                  name={pm.icon}
                  size={20}
                  color={active ? colors.primary : colors.textSecondary}
                />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.pmTitle, { color: colors.text }]}>{pm.title}</Text>
                  <Text style={[styles.pmSub, { color: colors.textMuted }]}>{pm.sub}</Text>
                </View>
                <Ionicons
                  name={active ? "radio-button-on" : "radio-button-off"}
                  size={20}
                  color={active ? colors.primary : colors.textMuted}
                />
              </Pressable>
            );
          })}
        </View>

        {/* ── Order Summary ── */}
        <View
          style={[
            styles.section,
            shadows.sm,
            { backgroundColor: colors.surface, borderColor: colors.borderSubtle },
          ]}
        >
          <View style={styles.sectionTitleRow}>
            <View style={[styles.sectionIcon, { backgroundColor: colors.primarySoft }]}>
              <MaterialCommunityIcons name="receipt" size={17} color={colors.primary} />
            </View>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Order Summary</Text>
          </View>

          {cartItems.map((p) => (
            <View key={p.id} style={styles.miniItemRow}>
              <View style={{ width: 32, height: 32 }}>
                <ProductVisual imageUrl={p.imageUrl} name={p.name} size={18} borderRadius={8} />
              </View>
              <Text style={[styles.miniName, { color: colors.text }]} numberOfLines={1}>
                {p.name}
              </Text>
              <Text style={[styles.miniQty, { color: colors.textMuted }]}>×{cart[p.id]}</Text>
              <Text style={[styles.miniPrice, { color: colors.text }]}>
                ₹{(p.price * cart[p.id]).toFixed(0)}
              </Text>
            </View>
          ))}

          <View style={[styles.divider, { backgroundColor: colors.borderSubtle }]} />

          <View style={styles.summaryRow}>
            <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>Subtotal</Text>
            <Text style={[styles.summaryVal, { color: colors.text }]}>₹{subtotal.toFixed(0)}</Text>
          </View>

          {offerDiscount > 0 && (
            <View style={styles.summaryRow}>
              <Text style={[styles.summaryLabel, { color: colors.primary }]}>Store Offers</Text>
              <Text style={[styles.summaryVal, { color: colors.primary }]}>
                −₹{offerDiscount.toFixed(0)}
              </Text>
            </View>
          )}

          {couponDiscount > 0 && (
            <View style={styles.summaryRow}>
              <Text style={[styles.summaryLabel, { color: colors.primary }]}>
                Coupon ({appliedCouponCode})
              </Text>
              <Text style={[styles.summaryVal, { color: colors.primary }]}>
                −₹{couponDiscount.toFixed(0)}
              </Text>
            </View>
          )}

          <View style={styles.summaryRow}>
            <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>Delivery Fee</Text>
            <Text style={[styles.summaryVal, { color: colors.primary }]}>FREE</Text>
          </View>

          <View style={[styles.divider, { backgroundColor: colors.border }]} />

          <View style={styles.summaryRow}>
            <Text style={[styles.totalLabel, { color: colors.text }]}>Total Payable</Text>
            <Text style={[styles.totalVal, { color: colors.primary }]}>
              ₹{totalAmount.toFixed(0)}
            </Text>
          </View>
        </View>
      </ScrollView>

      {/* Bottom Place Order Footer */}
      <Animated.View
        style={[
          styles.footer,
          shadows.lg,
          {
            backgroundColor: colors.surface,
            borderTopColor: colors.border,
            transform: [{ translateY: footerY }],
          },
        ]}
      >
        <View style={styles.footerTop}>
          <View>
            <Text style={[styles.footerPayLabel, { color: colors.textMuted }]}>To Pay</Text>
            <Text style={[styles.footerPayAmt, { color: colors.text }]}>
              ₹{totalAmount.toFixed(0)}
            </Text>
          </View>
          {(offerDiscount + couponDiscount) > 0 && (
            <View style={[styles.savingsChip, { backgroundColor: colors.primarySoft }]}>
              <Text style={{ fontSize: 11.5, fontWeight: "800", color: colors.primary }}>
                Saving ₹{(offerDiscount + couponDiscount).toFixed(0)}
              </Text>
            </View>
          )}
        </View>

        <AppButton
          title={placing ? "Placing Order..." : `Place Order · ₹${totalAmount.toFixed(0)}`}
          onPress={handlePlaceOrder}
          loading={placing}
          rightIcon={<Feather name="arrow-right" size={18} color="#FFFFFF" />}
        />
      </Animated.View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  progressBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 10,
    paddingHorizontal: 24,
    borderBottomWidth: 1,
    gap: 6,
  },
  stepItem: { alignItems: "center", gap: 3 },
  stepCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  stepLabel: { fontSize: 10, fontWeight: "700" },
  stepLine: { flex: 1, height: 2, maxWidth: 46, marginBottom: 12 },

  scrollContent: { padding: 16, paddingBottom: 24 },
  section: {
    borderRadius: 18,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
  },
  sectionTitleRow: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 14 },
  sectionIcon: { width: 32, height: 32, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  sectionTitle: { fontSize: 15, fontWeight: "800" },

  addressCard: {
    borderRadius: 14,
    padding: 12,
    borderWidth: 1.3,
    marginBottom: 10,
  },
  addrTop: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 6 },
  addrTag: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 },
  addrTagText: { fontSize: 11, fontWeight: "800" },
  defaultTag: { fontSize: 11, fontWeight: "800" },
  addrLine1: { fontSize: 14, fontWeight: "600", marginBottom: 2 },
  addrSub: { fontSize: 12, marginTop: 2 },

  addNewBtn: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 8 },
  addNewText: { fontSize: 13.5, fontWeight: "700" },
  backToSaved: { flexDirection: "row", alignItems: "center", gap: 4, marginBottom: 12 },
  backToSavedText: { fontSize: 13, fontWeight: "700" },

  labelChipsRow: { flexDirection: "row", gap: 8, marginBottom: 12 },
  labelChip: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 999, borderWidth: 1.2 },

  inputLabel: { fontSize: 12, fontWeight: "700", marginBottom: 6 },
  input: {
    borderRadius: 12,
    borderWidth: 1.2,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    marginBottom: 12,
  },
  rowInputs: { flexDirection: "row", gap: 10 },
  serviceNote: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 10,
    borderRadius: 10,
    marginBottom: 12,
  },

  couponCard: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    marginRight: 8,
    maxWidth: 170,
  },
  couponCodeTag: { fontSize: 12, fontWeight: "900", letterSpacing: 0.5 },
  couponDesc: { fontSize: 10.5, marginTop: 2 },
  couponRow: { flexDirection: "row", gap: 8 },
  couponInput: {
    flex: 1,
    height: 46,
    borderRadius: 12,
    borderWidth: 1.2,
    paddingHorizontal: 12,
    fontSize: 14,
    fontWeight: "700",
    letterSpacing: 0.8,
  },
  applyBtn: {
    height: 46,
    paddingHorizontal: 18,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  applyBtnText: { color: "#FFFFFF", fontSize: 14, fontWeight: "800" },
  couponAppliedBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  couponAppliedText: { flex: 1, fontSize: 13, fontWeight: "700" },
  couponError: { fontSize: 12, fontWeight: "600", marginTop: 6 },

  paymentOption: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1.3,
    marginBottom: 10,
  },
  pmTitle: { fontSize: 14, fontWeight: "700" },
  pmSub: { fontSize: 11.5, marginTop: 2 },

  miniItemRow: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 8 },
  miniName: { flex: 1, fontSize: 13, fontWeight: "600" },
  miniQty: { fontSize: 12, fontWeight: "700" },
  miniPrice: { fontSize: 13, fontWeight: "700" },

  divider: { height: 1, marginVertical: 10 },
  summaryRow: { flexDirection: "row", justifyContent: "space-between", marginBottom: 8 },
  summaryLabel: { fontSize: 13.5, fontWeight: "500" },
  summaryVal: { fontSize: 13.5, fontWeight: "700" },
  totalLabel: { fontSize: 16, fontWeight: "800" },
  totalVal: { fontSize: 18, fontWeight: "900" },

  footer: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderTopWidth: 1,
    gap: 10,
  },
  footerTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  footerPayLabel: { fontSize: 11.5, fontWeight: "600" },
  footerPayAmt: { fontSize: 20, fontWeight: "900" },
  savingsChip: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
});
