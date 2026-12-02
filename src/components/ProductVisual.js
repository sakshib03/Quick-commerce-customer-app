import React, { useState } from "react";
import { View, Image, StyleSheet } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { getImageUrl } from "../services/api/api";
import { useTheme } from "../context/ThemeContext";
import { getProductFallbackStyle } from "../utils/productHelpers";

export default function ProductVisual({
  imageUrl,
  name = "",
  size = 48,
  style,
  borderRadius = 0,
}) {
  const { isDark } = useTheme();
  const [imgError, setImgError] = useState(false);

  const resolvedUrl = imageUrl ? getImageUrl(imageUrl) : null;
  const fallback = getProductFallbackStyle(name);
  const bg = isDark ? fallback.darkBg : fallback.bg;

  if (resolvedUrl && !imgError) {
    return (
      <View style={[styles.container, { backgroundColor: bg, borderRadius }, style]}>
        <Image
          source={{ uri: resolvedUrl }}
          style={[styles.image, { borderRadius }]}
          resizeMode="cover"
          onError={() => setImgError(true)}
        />
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: bg, borderRadius }, style]}>
      <View style={[styles.iconHalo, { backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(255,255,255,0.75)" }]}>
        <MaterialCommunityIcons name={fallback.icon} size={size} color={fallback.color} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: "100%",
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  image: {
    width: "100%",
    height: "100%",
  },
  iconHalo: {
    width: "68%",
    aspectRatio: 1,
    maxWidth: 84,
    maxHeight: 84,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
  },
});
