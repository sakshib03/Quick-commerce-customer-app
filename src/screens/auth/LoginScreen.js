import React, { useState, useRef, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  TextInput,
  StatusBar,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Animated,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import { useAuth } from "../../context/AuthContext";
import { useTheme } from "../../context/ThemeContext";
import { useToast } from "../../context/ToastContext";
import AppHeader from "../../components/AppHeader";
import AppButton from "../../components/AppButton";

export default function LoginScreen({ navigation }) {
  const { login } = useAuth();
  const { colors, shadows } = useTheme();
  const { showToast } = useToast();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [focused, setFocused] = useState(null);

  const logoScale = useRef(new Animated.Value(0.6)).current;
  const formY = useRef(new Animated.Value(30)).current;
  const formOpacity = useRef(new Animated.Value(0)).current;
  const errorShake = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.spring(logoScale, { toValue: 1, friction: 6, tension: 70, useNativeDriver: true }),
      Animated.timing(formY, { toValue: 0, duration: 350, useNativeDriver: true }),
      Animated.timing(formOpacity, { toValue: 1, duration: 350, useNativeDriver: true }),
    ]).start();
  }, []);

  useEffect(() => {
    if (!error) return;
    errorShake.setValue(0);
    Animated.sequence([
      Animated.timing(errorShake, { toValue: -8, duration: 55, useNativeDriver: true }),
      Animated.timing(errorShake, { toValue: 8, duration: 55, useNativeDriver: true }),
      Animated.timing(errorShake, { toValue: -4, duration: 55, useNativeDriver: true }),
      Animated.timing(errorShake, { toValue: 0, duration: 55, useNativeDriver: true }),
    ]).start();
  }, [error]);

  const handleLogin = async () => {
    setError("");
    if (!email.trim()) {
      setError("Please enter your email address.");
      return;
    }
    if (!password.trim()) {
      setError("Please enter your password.");
      return;
    }
    try {
      setLoading(true);
      const result = await login(email.trim(), password);
      if (result.success) {
        showToast("Welcome back!", "success");
        navigation.goBack();
      } else {
        setError(result.message || "Invalid email or password.");
      }
    } catch (err) {
      setError(err.response?.data?.message || "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView edges={["top"]} style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <StatusBar barStyle={colors.statusBarStyle} backgroundColor={colors.surface} />
      <AppHeader title="Sign In" onBack={() => navigation.goBack()} />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.brandSection}>
            <Animated.View
              style={[
                styles.logoCircle,
                shadows.primary,
                { backgroundColor: colors.primary, transform: [{ scale: logoScale }] },
              ]}
            >
              <MaterialCommunityIcons name="lightning-bolt" size={34} color="#FFFFFF" />
            </Animated.View>
            <Text style={[styles.brandName, { color: colors.text }]}>QuickMart</Text>
            <Text style={[styles.brandSub, { color: colors.textMuted }]}>
              Groceries delivered in 10 minutes
            </Text>
          </View>

          <Animated.View
            style={[
              styles.card,
              shadows.md,
              {
                backgroundColor: colors.surface,
                borderColor: colors.borderSubtle,
                opacity: formOpacity,
                transform: [{ translateY: formY }],
              },
            ]}
          >
            <Text style={[styles.cardTitle, { color: colors.text }]}>Welcome Back</Text>
            <Text style={[styles.cardSub, { color: colors.textMuted }]}>
              Sign in to manage cart, addresses & live orders
            </Text>

            {error.length > 0 && (
              <Animated.View
                style={[
                  styles.errorBox,
                  {
                    backgroundColor: colors.dangerSoft,
                    borderColor: colors.dangerBorder,
                    transform: [{ translateX: errorShake }],
                  },
                ]}
              >
                <Feather name="alert-circle" size={15} color={colors.danger} />
                <Text style={[styles.errorText, { color: colors.danger }]}>{error}</Text>
              </Animated.View>
            )}

            <Text style={[styles.label, { color: colors.textSecondary }]}>Email Address</Text>
            <View
              style={[
                styles.inputWrap,
                {
                  backgroundColor: colors.background,
                  borderColor: focused === "email" ? colors.primary : colors.border,
                },
              ]}
            >
              <Feather
                name="mail"
                size={16}
                color={focused === "email" ? colors.primary : colors.textMuted}
              />
              <TextInput
                style={[styles.input, { color: colors.text }]}
                placeholder="you@example.com"
                placeholderTextColor={colors.textMuted}
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                onFocus={() => setFocused("email")}
                onBlur={() => setFocused(null)}
              />
            </View>

            <Text style={[styles.label, { color: colors.textSecondary }]}>Password</Text>
            <View
              style={[
                styles.inputWrap,
                {
                  backgroundColor: colors.background,
                  borderColor: focused === "password" ? colors.primary : colors.border,
                },
              ]}
            >
              <Feather
                name="lock"
                size={16}
                color={focused === "password" ? colors.primary : colors.textMuted}
              />
              <TextInput
                style={[styles.input, { color: colors.text }]}
                placeholder="Enter your password"
                placeholderTextColor={colors.textMuted}
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                onFocus={() => setFocused("password")}
                onBlur={() => setFocused(null)}
              />
              <Pressable onPress={() => setShowPassword((v) => !v)} hitSlop={8}>
                <Feather
                  name={showPassword ? "eye-off" : "eye"}
                  size={16}
                  color={colors.textMuted}
                />
              </Pressable>
            </View>

            <AppButton
              title="Sign In"
              onPress={handleLogin}
              loading={loading}
              rightIcon={<Feather name="arrow-right" size={17} color="#FFFFFF" />}
              style={{ marginTop: 4 }}
            />

            <View style={styles.dividerRow}>
              <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
              <Text style={[styles.dividerText, { color: colors.textMuted }]}>New to QuickMart?</Text>
              <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
            </View>

            <AppButton
              title="Create Account"
              variant="outline"
              onPress={() => navigation.navigate("Register")}
            />
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  scrollContent: { paddingHorizontal: 20, paddingBottom: 40 },
  brandSection: { alignItems: "center", paddingVertical: 28 },
  logoCircle: {
    width: 68,
    height: 68,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  brandName: { fontSize: 24, fontWeight: "900", letterSpacing: -0.5 },
  brandSub: { fontSize: 13, marginTop: 3 },
  card: {
    borderRadius: 22,
    padding: 22,
    borderWidth: 1,
  },
  cardTitle: { fontSize: 20, fontWeight: "800" },
  cardSub: { fontSize: 13, marginTop: 3, marginBottom: 18 },
  errorBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 14,
  },
  errorText: { flex: 1, fontSize: 13, fontWeight: "600" },
  label: { fontSize: 12.5, fontWeight: "700", marginBottom: 6 },
  inputWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    height: 50,
    borderRadius: 12,
    borderWidth: 1.3,
    paddingHorizontal: 14,
    marginBottom: 14,
  },
  input: { flex: 1, fontSize: 14, fontWeight: "500" },
  dividerRow: { flexDirection: "row", alignItems: "center", gap: 10, marginVertical: 18 },
  dividerLine: { flex: 1, height: 1 },
  dividerText: { fontSize: 12, fontWeight: "600" },
});
