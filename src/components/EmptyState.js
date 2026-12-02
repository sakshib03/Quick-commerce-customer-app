import React, { useEffect, useRef } from "react";
import { View, Text, Pressable, Animated, StyleSheet, Easing } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useTheme } from "../context/ThemeContext";
import AppButton from "./AppButton";

export default function EmptyState({
  icon = "package-variant-closed",
  iconColor,
  title,
  subtitle,
  actionLabel,
  onAction,
  chips = [],
  onChipPress,
}) {
  const { colors } = useTheme();
  const floatY = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(floatY, {
          toValue: -10,
          duration: 1300,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(floatY, {
          toValue: 0,
          duration: 1300,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, []);

  return (
    <View style={styles.container}>
      <Animated.View
        style={[
          styles.circle,
          {
            backgroundColor: colors.primarySoft,
            borderColor: colors.primaryBorder,
            transform: [{ translateY: floatY }],
          },
        ]}
      >
        <MaterialCommunityIcons
          name={icon}
          size={48}
          color={iconColor || colors.primary}
        />
      </Animated.View>

      <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
      {!!subtitle && (
        <Text style={[styles.subtitle, { color: colors.textMuted }]}>{subtitle}</Text>
      )}

      {!!actionLabel && !!onAction && (
        <AppButton
          title={actionLabel}
          onPress={onAction}
          style={{ marginTop: 18, minWidth: 190 }}
        />
      )}

      {chips.length > 0 && (
        <View style={styles.chipsRow}>
          {chips.map((chip) => (
            <Pressable
              key={chip}
              onPress={() => onChipPress && onChipPress(chip)}
              style={[
                styles.chip,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.chipText, { color: colors.textSecondary }]}>
                {chip}
              </Text>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
    paddingVertical: 40,
  },
  circle: {
    width: 104,
    height: 104,
    borderRadius: 52,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  title: {
    fontSize: 20,
    fontWeight: "800",
    textAlign: "center",
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: 13.5,
    textAlign: "center",
    marginTop: 6,
    lineHeight: 20,
  },
  chipsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 8,
    marginTop: 18,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  chipText: {
    fontSize: 12,
    fontWeight: "700",
  },
});
