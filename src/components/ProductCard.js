import React, { useEffect, useRef } from "react";
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  Animated,
  Easing,
  Dimensions,
} from "react-native";
import { Feather, Ionicons } from "@expo/vector-icons";
import { useTheme } from "../context/ThemeContext";
import { computeOfferPrice, getOfferForProduct } from "../utils/productHelpers";
import ProductVisual from "./ProductVisual";

const { width: SCREEN_WIDTH } = Dimensions.get("window");

export default function ProductCard({
  product,
  qty = 0,
  offersMap = {},
  isWishlisted = false,
  onToggleWishlist,
  onAdd,
  onRemove,
  onPress,
  index = 0,
  variant = "grid", // "grid" | "horizontal"
}) {
  const { colors, shadows } = useTheme();

  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(24)).current;
  const addScale = useRef(new Animated.Value(1)).current;
  const heartScale = useRef(new Animated.Value(1)).current;
  const stepperScale = useRef(new Animated.Value(qty > 0 ? 1 : 0.85)).current;

  const offer = getOfferForProduct(offersMap, product);
  const { finalPrice, originalPrice, discountLabel } = computeOfferPrice(
    product.price,
    offer
  );
  const isLowStock = Number(product.availableQuantity) <= 10;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 320,
        delay: Math.min(index, 8) * 45,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      }),
      Animated.timing(translateY, {
        toValue: 0,
        duration: 320,
        delay: Math.min(index, 8) * 45,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  const prevQty = useRef(qty);
  useEffect(() => {
    if (qty > 0 && prevQty.current === 0) {
      stepperScale.setValue(0.8);
      Animated.spring(stepperScale, {
        toValue: 1,
        friction: 5,
        tension: 90,
        useNativeDriver: true,
      }).start();
    }
    prevQty.current = qty;
  }, [qty]);

  const handleHeartPress = () => {
    Animated.sequence([
      Animated.spring(heartScale, { toValue: 1.35, friction: 3, useNativeDriver: true }),
      Animated.spring(heartScale, { toValue: 1, friction: 4, useNativeDriver: true }),
    ]).start();
    onToggleWishlist && onToggleWishlist(product);
  };

  const handleAddPress = () => {
    Animated.sequence([
      Animated.spring(addScale, { toValue: 0.9, friction: 4, useNativeDriver: true }),
      Animated.spring(addScale, { toValue: 1, friction: 4, useNativeDriver: true }),
    ]).start();
    onAdd && onAdd(product);
  };

  const cardWidth = variant === "horizontal" ? 156 : (SCREEN_WIDTH - 42) / 2;

  return (
    <Animated.View
      style={[
        styles.card,
        shadows.sm,
        {
          width: cardWidth,
          backgroundColor: colors.surface,
          borderColor: colors.borderSubtle,
          opacity,
          transform: [{ translateY }],
        },
        variant === "horizontal" && { marginRight: 12 },
      ]}
    >
      <Pressable
        onPress={() => onPress && onPress(product)}
        accessibilityRole="button"
        accessibilityLabel={`${product.name}, ${product.detail || ""}, ₹${finalPrice}`}
        style={{ flex: 1 }}
      >
        {/* Image Container */}
        <View style={[styles.imageWrap, variant === "horizontal" && { height: 112 }]}>
          <ProductVisual
            imageUrl={product.imageUrl}
            name={product.name}
            size={variant === "horizontal" ? 40 : 46}
          />

          {/* Discount Badge */}
          {!!discountLabel && (
            <View style={[styles.discountBadge, { backgroundColor: colors.primary }]}>
              <Text style={styles.discountText}>{discountLabel}</Text>
            </View>
          )}

          {/* Wishlist Heart */}
          {onToggleWishlist && (
            <Pressable
              onPress={handleHeartPress}
              hitSlop={8}
              accessibilityLabel={isWishlisted ? "Remove from wishlist" : "Add to wishlist"}
              style={[styles.wishlistBtn, { backgroundColor: colors.surface }]}
            >
              <Animated.View style={{ transform: [{ scale: heartScale }] }}>
                <Ionicons
                  name={isWishlisted ? "heart" : "heart-outline"}
                  size={15}
                  color={isWishlisted ? "#EF4444" : colors.textMuted}
                />
              </Animated.View>
            </Pressable>
          )}

          {/* Delivery ETA / Low Stock Pill */}
          <View
            style={[
              styles.stockBadge,
              {
                backgroundColor: isLowStock ? colors.dangerSoft : colors.surface,
                borderColor: isLowStock ? colors.dangerBorder : colors.border,
              },
            ]}
          >
            <Ionicons
              name={isLowStock ? "flame" : "flash"}
              size={10}
              color={isLowStock ? colors.danger : colors.primary}
            />
            <Text
              style={[
                styles.stockText,
                { color: isLowStock ? colors.danger : colors.text },
              ]}
            >
              {isLowStock ? `${product.availableQuantity} left` : "10 mins"}
            </Text>
          </View>
        </View>

        {/* Details */}
        <View style={styles.body}>
          <Text style={[styles.title, { color: colors.text }]} numberOfLines={2}>
            {product.name}
          </Text>
          <Text style={[styles.unit, { color: colors.textMuted }]} numberOfLines={1}>
            {product.detail || "Standard pack"}
          </Text>

          <View style={styles.footerRow}>
            <View style={styles.priceWrap}>
              <Text style={[styles.price, { color: colors.text }]}>₹{finalPrice}</Text>
              {!!originalPrice && (
                <Text style={[styles.oldPrice, { color: colors.textMuted }]}>
                  ₹{originalPrice}
                </Text>
              )}
            </View>

            {qty > 0 ? (
              <Animated.View
                style={[
                  styles.stepper,
                  { backgroundColor: colors.primary, transform: [{ scale: stepperScale }] },
                ]}
              >
                <Pressable
                  onPress={() => onRemove && onRemove(product)}
                  hitSlop={6}
                  style={styles.stepBtn}
                  accessibilityLabel={`Decrease quantity of ${product.name}`}
                >
                  <Feather name="minus" size={13} color="#FFFFFF" />
                </Pressable>
                <Text style={styles.stepQty}>{qty}</Text>
                <Pressable
                  onPress={handleAddPress}
                  hitSlop={6}
                  style={styles.stepBtn}
                  accessibilityLabel={`Increase quantity of ${product.name}`}
                >
                  <Feather name="plus" size={13} color="#FFFFFF" />
                </Pressable>
              </Animated.View>
            ) : (
              <Animated.View style={{ transform: [{ scale: addScale }] }}>
                <Pressable
                  onPress={handleAddPress}
                  accessibilityLabel={`Add ${product.name} to cart`}
                  style={[
                    styles.addBtn,
                    { backgroundColor: colors.primarySoft, borderColor: colors.primary },
                  ]}
                >
                  <Text style={[styles.addBtnText, { color: colors.primary }]}>ADD</Text>
                </Pressable>
              </Animated.View>
            )}
          </View>
        </View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 18,
    overflow: "hidden",
    borderWidth: 1,
  },
  imageWrap: {
    height: 126,
    position: "relative",
  },
  discountBadge: {
    position: "absolute",
    top: 8,
    left: 8,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
  },
  discountText: {
    color: "#FFFFFF",
    fontSize: 9.5,
    fontWeight: "900",
    letterSpacing: 0.3,
  },
  wishlistBtn: {
    position: "absolute",
    top: 8,
    right: 8,
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    elevation: 2,
  },
  stockBadge: {
    position: "absolute",
    bottom: 7,
    left: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
  },
  stockText: {
    fontSize: 9.5,
    fontWeight: "800",
  },
  body: {
    padding: 10,
    flex: 1,
    justifyContent: "space-between",
  },
  title: {
    fontSize: 13,
    fontWeight: "700",
    lineHeight: 17,
    minHeight: 34,
  },
  unit: {
    fontSize: 11,
    fontWeight: "600",
    marginTop: 2,
    marginBottom: 8,
  },
  footerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 2,
  },
  priceWrap: {
    flexShrink: 1,
  },
  price: {
    fontSize: 15,
    fontWeight: "800",
  },
  oldPrice: {
    fontSize: 10.5,
    textDecorationLine: "line-through",
    marginTop: 1,
  },
  addBtn: {
    borderWidth: 1.4,
    borderRadius: 9,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  addBtnText: {
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 0.4,
  },
  stepper: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 9,
    paddingHorizontal: 2,
    paddingVertical: 3,
  },
  stepBtn: {
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  stepQty: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "800",
    minWidth: 18,
    textAlign: "center",
  },
});
