import React, { useEffect, useRef } from "react";
import { View, Animated, StyleSheet, Dimensions } from "react-native";
import { useTheme } from "../context/ThemeContext";

const { width: SCREEN_WIDTH } = Dimensions.get("window");

export function SkeletonBox({ width = "100%", height = 16, borderRadius = 8, style }) {
  const { colors } = useTheme();
  const opacity = useRef(new Animated.Value(0.4)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 1, duration: 650, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.4, duration: 650, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, []);

  return (
    <Animated.View
      style={[
        {
          width,
          height,
          borderRadius,
          backgroundColor: colors.skeletonBase,
          opacity,
        },
        style,
      ]}
    />
  );
}

export function ProductGridSkeleton({ count = 4 }) {
  const { colors, shadows } = useTheme();
  const cardWidth = (SCREEN_WIDTH - 42) / 2;

  return (
    <View style={styles.grid}>
      {Array.from({ length: count }).map((_, idx) => (
        <View
          key={idx}
          style={[
            styles.gridCard,
            shadows.sm,
            { width: cardWidth, backgroundColor: colors.surface, borderColor: colors.borderSubtle },
          ]}
        >
          <SkeletonBox width="100%" height={124} borderRadius={0} />
          <View style={styles.gridBody}>
            <SkeletonBox width="85%" height={13} />
            <SkeletonBox width="50%" height={10} style={{ marginTop: 6 }} />
            <View style={styles.rowBetween}>
              <SkeletonBox width={44} height={18} />
              <SkeletonBox width={58} height={30} borderRadius={8} />
            </View>
          </View>
        </View>
      ))}
    </View>
  );
}

export function ListCardSkeleton({ count = 3 }) {
  const { colors, shadows } = useTheme();
  return (
    <View style={{ padding: 16, gap: 12 }}>
      {Array.from({ length: count }).map((_, idx) => (
        <View
          key={idx}
          style={[
            styles.listCard,
            shadows.sm,
            { backgroundColor: colors.surface, borderColor: colors.borderSubtle },
          ]}
        >
          <SkeletonBox width={48} height={48} borderRadius={14} />
          <View style={{ flex: 1, gap: 8 }}>
            <SkeletonBox width="70%" height={14} />
            <SkeletonBox width="90%" height={11} />
            <SkeletonBox width="40%" height={10} />
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    rowGap: 14,
  },
  gridCard: {
    borderRadius: 18,
    overflow: "hidden",
    borderWidth: 1,
  },
  gridBody: { padding: 10 },
  rowBetween: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 12,
  },
  listCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
  },
});
