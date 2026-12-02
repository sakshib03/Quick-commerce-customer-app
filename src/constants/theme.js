// Unified Design System for QuickMart Customer App
// Supports Light & Dark themes, typography scale, spacing, radii, shadows, and status tokens.

export const PALETTE = {
  brand: "#0C8340",
  brandDark: "#065F46",
  brandLight: "#10B981",
  brandTint: "#ECFDF5",
  brandTintDark: "#064E3B",
  accent: "#F59E0B",
  accentTint: "#FFFBEB",
  info: "#3B82F6",
  infoTint: "#EFF6FF",
  purple: "#8B5CF6",
  purpleTint: "#F5F3FF",
  danger: "#EF4444",
  dangerTint: "#FEF2F2",
  success: "#10B981",
  successTint: "#ECFDF5",
};

export const LIGHT_COLORS = {
  mode: "light",
  primary: PALETTE.brand,
  primaryDark: PALETTE.brandDark,
  primarySoft: "#ECFDF5",
  primaryBorder: "#A7F3D0",
  secondary: "#0F172A",
  accent: PALETTE.accent,
  accentSoft: "#FFFBEB",
  info: PALETTE.info,
  infoSoft: "#EFF6FF",
  purple: PALETTE.purple,
  purpleSoft: "#F5F3FF",
  danger: PALETTE.danger,
  dangerSoft: "#FEF2F2",
  dangerBorder: "#FECACA",
  success: PALETTE.success,
  successSoft: "#ECFDF5",

  background: "#F8FAFC",
  surface: "#FFFFFF",
  surfaceAlt: "#F1F5F9",
  surfaceElevated: "#FFFFFF",
  border: "#E2E8F0",
  borderSubtle: "#F1F5F9",

  text: "#0F172A",
  textSecondary: "#475569",
  textMuted: "#94A3B8",
  textInverse: "#FFFFFF",

  skeletonBase: "#E2E8F0",
  skeletonHighlight: "#F1F5F9",
  overlay: "rgba(15, 23, 42, 0.45)",
  statusBarStyle: "dark-content",
};

export const DARK_COLORS = {
  mode: "dark",
  primary: "#16A34A",
  primaryDark: "#15803D",
  primarySoft: "#052E16",
  primaryBorder: "#14532D",
  secondary: "#F8FAFC",
  accent: "#FBBF24",
  accentSoft: "#271E06",
  info: "#60A5FA",
  infoSoft: "#0F1E3A",
  purple: "#A78BFA",
  purpleSoft: "#1E1633",
  danger: "#F87171",
  dangerSoft: "#2D1215",
  dangerBorder: "#7F1D1D",
  success: "#34D399",
  successSoft: "#052E16",

  background: "#0B0F17",
  surface: "#131926",
  surfaceAlt: "#1C2434",
  surfaceElevated: "#182030",
  border: "#263145",
  borderSubtle: "#1D2638",

  text: "#F8FAFC",
  textSecondary: "#CBD5E1",
  textMuted: "#64748B",
  textInverse: "#FFFFFF",

  skeletonBase: "#1E293B",
  skeletonHighlight: "#293548",
  overlay: "rgba(0, 0, 0, 0.7)",
  statusBarStyle: "light-content",
};

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
};

export const RADIUS = {
  xs: 6,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 26,
  pill: 999,
};

export const TYPOGRAPHY = {
  hero: { fontSize: 26, fontWeight: "900", letterSpacing: -0.6 },
  h1: { fontSize: 22, fontWeight: "800", letterSpacing: -0.4 },
  h2: { fontSize: 18, fontWeight: "800", letterSpacing: -0.3 },
  h3: { fontSize: 15, fontWeight: "800", letterSpacing: -0.2 },
  body: { fontSize: 14, fontWeight: "500", lineHeight: 20 },
  bodyBold: { fontSize: 14, fontWeight: "700", lineHeight: 20 },
  caption: { fontSize: 12, fontWeight: "600", lineHeight: 16 },
  small: { fontSize: 11, fontWeight: "600", lineHeight: 15 },
  micro: { fontSize: 10, fontWeight: "800", letterSpacing: 0.4 },
};

export const SHADOWS = {
  sm: {
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  md: {
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.07,
    shadowRadius: 10,
    elevation: 3,
  },
  lg: {
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 6,
  },
  primary: {
    shadowColor: "#0C8340",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.28,
    shadowRadius: 10,
    elevation: 5,
  },
};

export const ORDER_STATUS_CONFIG = {
  PENDING:          { color: "#F59E0B", bg: "#FFFBEB", darkBg: "#271E06", label: "Order Placed",     icon: "clock-outline",        emoji: "📋" },
  CONFIRMED:        { color: "#3B82F6", bg: "#EFF6FF", darkBg: "#0F1E3A", label: "Confirmed",        icon: "check-circle-outline", emoji: "✅" },
  PREPARING:        { color: "#8B5CF6", bg: "#F5F3FF", darkBg: "#1E1633", label: "Preparing",        icon: "chef-hat",             emoji: "👨‍🍳" },
  READY_FOR_PICKUP: { color: "#0EA5E9", bg: "#F0F9FF", darkBg: "#0B2436", label: "Ready for Pickup", icon: "package-variant",      emoji: "📦" },
  OUT_FOR_DELIVERY: { color: "#0C8340", bg: "#ECFDF5", darkBg: "#052E16", label: "Out for Delivery", icon: "bike-fast",            emoji: "🚴" },
  DELIVERED:        { color: "#10B981", bg: "#ECFDF5", darkBg: "#052E16", label: "Delivered",        icon: "check-all",            emoji: "🎉" },
  CANCELLED:        { color: "#EF4444", bg: "#FEF2F2", darkBg: "#2D1215", label: "Cancelled",        icon: "close-circle-outline", emoji: "❌" },
};

export const ORDER_JOURNEY_STEPS = [
  "PENDING",
  "CONFIRMED",
  "PREPARING",
  "READY_FOR_PICKUP",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
];
