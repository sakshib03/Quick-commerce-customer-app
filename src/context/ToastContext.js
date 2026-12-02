import React, { createContext, useContext, useState, useRef, useCallback } from "react";
import { View, Text, StyleSheet, Animated, Platform } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const ToastContext = createContext();

const TOAST_STYLES = {
  success: { bg: "#0C8340", icon: "checkmark-circle" },
  error: { bg: "#DC2626", icon: "alert-circle" },
  info: { bg: "#0F172A", icon: "information-circle" },
};

export function ToastProvider({ children }) {
  const [toast, setToast] = useState(null);
  const translateY = useRef(new Animated.Value(-90)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  const hideTimer = useRef(null);
  const insets = useSafeAreaInsets();

  const showToast = useCallback((message, type = "success", duration = 2200) => {
    if (!message) return;
    if (hideTimer.current) clearTimeout(hideTimer.current);

    setToast({ message, type });
    translateY.setValue(-90);
    opacity.setValue(0);

    Animated.parallel([
      Animated.spring(translateY, {
        toValue: 0,
        friction: 8,
        tension: 75,
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 1,
        duration: 200,
        useNativeDriver: true,
      }),
    ]).start();

    hideTimer.current = setTimeout(() => {
      Animated.parallel([
        Animated.timing(translateY, {
          toValue: -90,
          duration: 240,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0,
          duration: 220,
          useNativeDriver: true,
        }),
      ]).start(() => setToast(null));
    }, duration);
  }, []);

  const conf = TOAST_STYLES[toast?.type] || TOAST_STYLES.success;

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      {toast && (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.toastWrap,
            {
              top: (insets.top || (Platform.OS === "ios" ? 44 : 16)) + 8,
              backgroundColor: conf.bg,
              opacity,
              transform: [{ translateY }],
            },
          ]}
        >
          <Ionicons name={conf.icon} size={18} color="#FFFFFF" />
          <Text style={styles.toastText} numberOfLines={2}>
            {toast.message}
          </Text>
        </Animated.View>
      )}
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}

const styles = StyleSheet.create({
  toastWrap: {
    position: "absolute",
    left: 16,
    right: 16,
    zIndex: 9999,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.22,
    shadowRadius: 12,
    elevation: 12,
  },
  toastText: {
    flex: 1,
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "700",
  },
});
