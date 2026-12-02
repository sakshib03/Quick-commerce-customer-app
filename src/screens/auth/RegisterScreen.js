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
  Easing,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Feather, Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { useAuth } from "../../context/AuthContext";
import { useTheme } from "../../context/ThemeContext";
import { useToast } from "../../context/ToastContext";
import AppHeader from "../../components/AppHeader";
import AppButton from "../../components/AppButton";

export default function RegisterScreen({ navigation }) {
  const { register, login } = useAuth();
  const { colors, shadows } = useTheme();
  const { showToast } = useToast();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [focused, setFocused] = useState(null);

  const formOpacity = useRef(new Animated.Value(0)).current;
  const formY = useRef(new Animated.Value(30)).current;
  const errorShake = useRef(new Animated.Value(0)).current;
  const strengthAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(formOpacity, { toValue: 1, duration: 350, useNativeDriver: true }),
      Animated.timing(formY, { toValue: 0, duration: 350, easing: Easing.out(Easing.ease), useNativeDriver: true }),
    ]).start();
  }, []);

  const getStrength = (pw) => {
    if (!pw) return 0;
    if (pw.length < 6) return 1;
    if (pw.length < 10) return 2;
    return 3;
  };
  const strength = getStrength(password);
  const strengthColors = [colors.border, colors.danger, colors.accent, colors.primary];
  const strengthLabels = ["", "Weak", "Medium", "Strong"];

  useEffect(() => {
    Animated.timing(strengthAnim, {
      toValue: strength,
      duration: 300,
      useNativeDriver: false,
    }).start();
  }, [strength]);

  const strengthWidth = strengthAnim.interpolate({
    inputRange: [0, 1, 2, 3],
    outputRange: ["0%", "33%", "66%", "100%"],
  });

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

  const handleRegister = async () => {
    setError("");
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError("Please enter your full name.");
      return;
    }
    if (!/^[A-Za-z]+(?: [A-Za-z]+)*$/.test(trimmedName)) {
      setError("Name can contain only letters and spaces.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Please enter a valid email address.");
      return;
    }
    if (phone.trim() && !/^\d{10}$/.test(phone.trim())) {
      setError("Phone number must be exactly 10 digits.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    try {
      setLoading(true);
      const result = await register(
        trimmedName,
        email.trim(),
        password,
        confirmPassword,
        phone.trim()
      );
      if (result.success) {
        const loginRes = await login(email.trim(), password);
        showToast("Account created! Welcome to QuickMart", "success");
        if (loginRes.success) navigation.navigate("Home");
        else navigation.navigate("Login");
      } else {
        setError(result.message || "Registration failed.");
      }
    } catch (err) {
      setError(err.response?.data?.message || "Something went wrong. Try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView edges={["top"]} style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <StatusBar barStyle={colors.statusBarStyle} backgroundColor={colors.surface} />
      <AppHeader title="Create Account" onBack={() => navigation.goBack()} />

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
            <View style={[styles.logoCircle, shadows.primary, { backgroundColor: colors.primary }]}>
              <MaterialCommunityIcons name="account-plus-outline" size={32} color="#FFFFFF" />
            </View>
            <Text style={[styles.brandTitle, { color: colors.text }]}>Join QuickMart</Text>
            <Text style={[styles.brandSub, { color: colors.textMuted }]}>
              Fresh groceries & essentials in 10 minutes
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

            <Text style={[styles.label, { color: colors.textSecondary }]}>Full Name *</Text>
            <View
              style={[
                styles.inputWrap,
                {
                  backgroundColor: colors.background,
                  borderColor: focused === "name" ? colors.primary : colors.border,
                },
              ]}
            >
              <Feather
                name="user"
                size={16}
                color={focused === "name" ? colors.primary : colors.textMuted}
              />
              <TextInput
                style={[styles.input, { color: colors.text }]}
                placeholder="e.g. Sakshi Bhagat"
                placeholderTextColor={colors.textMuted}
                value={name}
                onChangeText={setName}
                onFocus={() => setFocused("name")}
                onBlur={() => setFocused(null)}
              />
              {/^[A-Za-z]+(?: [A-Za-z]+)*$/.test(name.trim()) && (
                <Ionicons name="checkmark-circle" size={17} color={colors.primary} />
              )}
            </View>

            <Text style={[styles.label, { color: colors.textSecondary }]}>Email Address *</Text>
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

            <Text style={[styles.label, { color: colors.textSecondary }]}>
              Phone Number (optional)
            </Text>
            <View
              style={[
                styles.inputWrap,
                {
                  backgroundColor: colors.background,
                  borderColor: focused === "phone" ? colors.primary : colors.border,
                },
              ]}
            >
              <Feather
                name="phone"
                size={16}
                color={focused === "phone" ? colors.primary : colors.textMuted}
              />
              <TextInput
                style={[styles.input, { color: colors.text }]}
                placeholder="10-digit mobile number"
                placeholderTextColor={colors.textMuted}
                value={phone}
                onChangeText={(t) => setPhone(t.replace(/[^0-9]/g, ""))}
                keyboardType="phone-pad"
                maxLength={10}
                onFocus={() => setFocused("phone")}
                onBlur={() => setFocused(null)}
              />
            </View>

            <Text style={[styles.label, { color: colors.textSecondary }]}>Password *</Text>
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
                placeholder="At least 6 characters"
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

            {password.length > 0 && (
              <View style={styles.strengthRow}>
                <View style={[styles.strengthBg, { backgroundColor: colors.border }]}>
                  <Animated.View
                    style={[
                      styles.strengthBar,
                      { width: strengthWidth, backgroundColor: strengthColors[strength] },
                    ]}
                  />
                </View>
                <Text style={[styles.strengthLabel, { color: strengthColors[strength] }]}>
                  {strengthLabels[strength]}
                </Text>
              </View>
            )}

            <Text style={[styles.label, { color: colors.textSecondary }]}>Confirm Password *</Text>
            <View
              style={[
                styles.inputWrap,
                {
                  backgroundColor: colors.background,
                  borderColor: focused === "confirm" ? colors.primary : colors.border,
                },
              ]}
            >
              <Feather
                name="check-square"
                size={16}
                color={focused === "confirm" ? colors.primary : colors.textMuted}
              />
              <TextInput
                style={[styles.input, { color: colors.text }]}
                placeholder="Re-enter password"
                placeholderTextColor={colors.textMuted}
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                secureTextEntry={!showConfirm}
                autoCapitalize="none"
                onFocus={() => setFocused("confirm")}
                onBlur={() => setFocused(null)}
              />
              <Pressable onPress={() => setShowConfirm((v) => !v)} hitSlop={8}>
                <Feather
                  name={showConfirm ? "eye-off" : "eye"}
                  size={16}
                  color={colors.textMuted}
                />
              </Pressable>
            </View>

            <AppButton
              title="Create Account"
              onPress={handleRegister}
              loading={loading}
              rightIcon={<Feather name="arrow-right" size={17} color="#FFFFFF" />}
              style={{ marginTop: 4 }}
            />

            <View style={styles.dividerRow}>
              <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
              <Text style={[styles.dividerText, { color: colors.textMuted }]}>
                Already have an account?
              </Text>
              <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
            </View>

            <AppButton
              title="Sign In Instead"
              variant="outline"
              onPress={() => navigation.navigate("Login")}
            />
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  scrollContent: { paddingHorizontal: 20, paddingBottom: 48 },
  brandSection: { alignItems: "center", paddingVertical: 22 },
  logoCircle: {
    width: 64,
    height: 64,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
  },
  brandTitle: { fontSize: 23, fontWeight: "900", letterSpacing: -0.4 },
  brandSub: { fontSize: 13, marginTop: 3 },
  card: {
    borderRadius: 22,
    padding: 22,
    borderWidth: 1,
  },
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
  strengthRow: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: -6, marginBottom: 12 },
  strengthBg: { flex: 1, height: 4, borderRadius: 2, overflow: "hidden" },
  strengthBar: { height: 4, borderRadius: 2 },
  strengthLabel: { fontSize: 11, fontWeight: "800", minWidth: 46, textAlign: "right" },
  dividerRow: { flexDirection: "row", alignItems: "center", gap: 10, marginVertical: 18 },
  dividerLine: { flex: 1, height: 1 },
  dividerText: { fontSize: 12, fontWeight: "600" },
});
