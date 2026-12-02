import React, { useRef } from "react";
import { Text, Pressable, ActivityIndicator, Animated, StyleSheet } from "react-native";
import { useTheme } from "../context/ThemeContext";

export default function AppButton({
  title,
  onPress,
  variant = "primary", // primary | secondary | outline | danger
  loading = false,
  disabled = false,
  leftIcon,
  rightIcon,
  style,
  textStyle,
  accessibilityLabel,
}) {
  const { colors, shadows } = useTheme();
  const scale = useRef(new Animated.Value(1)).current;

  const isDisabled = disabled || loading;

  const onPressIn = () => {
    if (isDisabled) return;
    Animated.spring(scale, { toValue: 0.96, friction: 6, useNativeDriver: true }).start();
  };

  const onPressOut = () => {
    Animated.spring(scale, { toValue: 1, friction: 6, useNativeDriver: true }).start();
  };

  const variantStyle = {
    primary: {
      bg: colors.primary,
      text: "#FFFFFF",
      borderColor: colors.primary,
      borderWidth: 0,
      shadow: shadows.primary,
    },
    secondary: {
      bg: colors.primarySoft,
      text: colors.primary,
      borderColor: colors.primaryBorder,
      borderWidth: 1,
      shadow: {},
    },
    outline: {
      bg: "transparent",
      text: colors.primary,
      borderColor: colors.primary,
      borderWidth: 1.5,
      shadow: {},
    },
    danger: {
      bg: colors.danger,
      text: "#FFFFFF",
      borderColor: colors.danger,
      borderWidth: 0,
      shadow: {},
    },
  }[variant] || {
    bg: colors.primary,
    text: "#FFFFFF",
    borderColor: colors.primary,
    borderWidth: 0,
    shadow: shadows.primary,
  };

  return (
    <Animated.View style={[{ transform: [{ scale }] }, style]}>
      <Pressable
        onPress={onPress}
        onPressIn={onPressIn}
        onPressOut={onPressOut}
        disabled={isDisabled}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel || title}
        style={[
          styles.button,
          variantStyle.shadow,
          {
            backgroundColor: variantStyle.bg,
            borderColor: variantStyle.borderColor,
            borderWidth: variantStyle.borderWidth,
            opacity: isDisabled ? 0.6 : 1,
          },
        ]}
      >
        {loading ? (
          <ActivityIndicator size="small" color={variantStyle.text} />
        ) : (
          <>
            {leftIcon}
            <Text style={[styles.text, { color: variantStyle.text }, textStyle]}>
              {title}
            </Text>
            {rightIcon}
          </>
        )}
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  button: {
    height: 52,
    borderRadius: 14,
    paddingHorizontal: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  text: {
    fontSize: 15,
    fontWeight: "800",
    letterSpacing: -0.2,
  },
});
