import React, { useEffect, useState, useRef, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  ScrollView,
  RefreshControl,
  StatusBar,
  ActivityIndicator,
  Alert,
  TextInput,
  Modal,
  Switch,
  Animated,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Feather, Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { api } from "../../services/api/api";
import { useAuth } from "../../context/AuthContext";
import { useTheme } from "../../context/ThemeContext";
import { useToast } from "../../context/ToastContext";
import AppHeader from "../../components/AppHeader";
import AppButton from "../../components/AppButton";
import { ListCardSkeleton } from "../../components/SkeletonLoader";
import EmptyState from "../../components/EmptyState";

export default function ProfileScreen({ navigation }) {
  const { colors, isDark, toggleTheme, shadows } = useTheme();
  const { showToast } = useToast();
  const { isLoggedIn, user, logout } = useAuth();

  const [profile, setProfile] = useState(null);
  const [addresses, setAddresses] = useState([]);
  const [myReviews, setMyReviews] = useState([]);
  const [ordersCount, setOrdersCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Add / Edit Address modal
  const [addressModalMode, setAddressModalMode] = useState(null); // null | "add" | addressObj
  const [addrLabel, setAddrLabel] = useState("Home");
  const [addrLine1, setAddrLine1] = useState("");
  const [addrLine2, setAddrLine2] = useState("");
  const [addrCity, setAddrCity] = useState("Pune");
  const [addrState, setAddrState] = useState("Maharashtra");
  const [addrPincode, setAddrPincode] = useState("");
  const [addrPhone, setAddrPhone] = useState("");
  const [addrReceiver, setAddrReceiver] = useState("");
  const [savingAddr, setSavingAddr] = useState(false);

  // Edit Review modal
  const [editReviewModal, setEditReviewModal] = useState(null);
  const [editRating, setEditRating] = useState(5);
  const [editComment, setEditComment] = useState("");
  const [savingReview, setSavingReview] = useState(false);

  const avatarScale = useRef(new Animated.Value(0.6)).current;

  useEffect(() => {
    Animated.spring(avatarScale, {
      toValue: 1,
      friction: 6,
      tension: 70,
      useNativeDriver: true,
    }).start();
  }, []);

  const fetchAll = useCallback(
    async (isRefresh = false) => {
      if (!isLoggedIn || !user?.id) {
        setLoading(false);
        return;
      }
      try {
        if (isRefresh) setRefreshing(true);
        else setLoading(true);

        const [userRes, addrRes, revRes, ordRes] = await Promise.allSettled([
          api.get(`/users/${user.id}`),
          api.get("/addresses"),
          api.get("/reviews/my-reviews"),
          api.get("/orders"),
        ]);

        if (userRes.status === "fulfilled" && userRes.value.data?.success) {
          setProfile(userRes.value.data.data);
        }
        if (addrRes.status === "fulfilled" && addrRes.value.data?.success) {
          setAddresses(addrRes.value.data.data || []);
        }
        if (revRes.status === "fulfilled" && revRes.value.data?.success) {
          setMyReviews(revRes.value.data.data || []);
        }
        if (ordRes.status === "fulfilled" && ordRes.value.data?.success) {
          setOrdersCount((ordRes.value.data.data || []).length);
        }
      } catch (err) {
        console.log("Profile fetch error:", err.message);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [isLoggedIn, user?.id]
  );

  useEffect(() => {
    fetchAll(false);
  }, [fetchAll]);

  const handleSetDefault = async (addressId) => {
    try {
      await api.patch(`/addresses/${addressId}/default`);
      setAddresses((prev) => prev.map((a) => ({ ...a, is_default: a.id === addressId })));
      showToast("Default address updated", "success");
    } catch (err) {
      showToast("Could not set default address", "error");
    }
  };

  const openAddAddress = () => {
    setAddressModalMode("add");
    setAddrLabel("Home");
    setAddrLine1("");
    setAddrLine2("");
    setAddrCity("Pune");
    setAddrState("Maharashtra");
    setAddrPincode("");
    setAddrPhone(profile?.phone || user?.phone || "");
    setAddrReceiver(profile?.name || user?.name || "");
  };

  const openEditAddress = (addr) => {
    setAddressModalMode(addr);
    setAddrLabel(addr.label || "Home");
    setAddrLine1(addr.address_line1 || "");
    setAddrLine2(addr.address_line2 || "");
    setAddrCity(addr.city || "Pune");
    setAddrState(addr.state || "Maharashtra");
    setAddrPincode(addr.pincode || "");
    setAddrPhone(addr.receiver_phone || "");
    setAddrReceiver(addr.receiver_name || profile?.name || "");
  };

  const handleSaveAddress = async () => {
    if (!addrReceiver.trim()) {
      Alert.alert("Missing", "Receiver name is required.");
      return;
    }
    if (!addrLine1.trim()) {
      Alert.alert("Missing", "Address line 1 is required.");
      return;
    }
    if (!/^\d{6}$/.test(addrPincode.trim())) {
      Alert.alert("Invalid Pincode", "Pincode must be exactly 6 digits.");
      return;
    }
    if (!/^\d{10}$/.test(addrPhone.trim())) {
      Alert.alert("Invalid Phone", "Phone number must be exactly 10 digits.");
      return;
    }

    setSavingAddr(true);
    try {
      const payload = {
        label: addrLabel.trim() || "Home",
        receiver_name: addrReceiver.trim(),
        receiver_phone: addrPhone.trim(),
        address_line1: addrLine1.trim(),
        address_line2: addrLine2.trim() || null,
        city: addrCity.trim() || "Pune",
        state: addrState.trim() || "Maharashtra",
        pincode: addrPincode.trim(),
      };

      if (addressModalMode === "add") {
        await api.post("/addresses", {
          ...payload,
          is_default: addresses.length === 0,
        });
        showToast("Address added!", "success");
      } else {
        await api.put(`/addresses/${addressModalMode.id}`, payload);
        showToast("Address updated!", "success");
      }

      const r = await api.get("/addresses");
      if (r.data?.success) setAddresses(r.data.data || []);
      setAddressModalMode(null);
    } catch (err) {
      Alert.alert("Error", err.response?.data?.message || "Could not save address.");
    } finally {
      setSavingAddr(false);
    }
  };

  const handleDeleteAddress = (addressId) => {
    Alert.alert("Delete Address", "Are you sure you want to remove this address?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          try {
            await api.delete(`/addresses/${addressId}`);
            setAddresses((prev) => prev.filter((a) => a.id !== addressId));
            showToast("Address removed", "info");
          } catch (err) {
            showToast("Could not delete address", "error");
          }
        },
      },
    ]);
  };

  const handleSaveReviewEdit = async () => {
    if (!editReviewModal) return;
    setSavingReview(true);
    try {
      const res = await api.patch(`/reviews/${editReviewModal.id}`, {
        rating: editRating,
        comment: editComment.trim(),
      });
      if (res.data?.success) {
        setMyReviews((prev) =>
          prev.map((r) =>
            r.id === editReviewModal.id
              ? { ...r, rating: editRating, comment: editComment.trim() }
              : r
          )
        );
        showToast("Review updated!", "success");
        setEditReviewModal(null);
      }
    } catch (err) {
      showToast(err.response?.data?.message || "Could not update review", "error");
    } finally {
      setSavingReview(false);
    }
  };

  const handleDeleteReview = (reviewId) => {
    Alert.alert("Delete Review", "Remove this review permanently?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          try {
            await api.delete(`/reviews/${reviewId}`);
            setMyReviews((prev) => prev.filter((r) => r.id !== reviewId));
            showToast("Review deleted", "info");
          } catch (err) {
            showToast("Could not delete review", "error");
          }
        },
      },
    ]);
  };

  const handleLogout = () => {
    Alert.alert("Log Out", "Are you sure you want to sign out?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Log Out",
        style: "destructive",
        onPress: () => {
          logout();
          showToast("Signed out", "info");
          navigation.navigate("Home");
        },
      },
    ]);
  };

  const displayName = profile?.name || user?.name || "Customer";
  const displayEmail = profile?.email || user?.email || "";

  if (!isLoggedIn) {
    return (
      <SafeAreaView edges={["top"]} style={[styles.safeArea, { backgroundColor: colors.background }]}>
        <StatusBar barStyle={colors.statusBarStyle} backgroundColor={colors.surface} />
        <AppHeader title="My Profile" onBack={() => navigation.goBack()} />
        <EmptyState
          icon="account-lock-outline"
          title="You're not signed in"
          subtitle="Sign in to view your orders, saved addresses, and reviews."
          actionLabel="Sign In"
          onAction={() => navigation.navigate("Login")}
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={["top"]} style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <StatusBar barStyle={colors.statusBarStyle} backgroundColor={colors.surface} />

      <AppHeader
        title="My Profile"
        onBack={() => navigation.goBack()}
        rightComponent={
          <Pressable
            onPress={handleLogout}
            hitSlop={8}
            style={[styles.logoutTopBtn, { backgroundColor: colors.dangerSoft }]}
          >
            <Feather name="log-out" size={17} color={colors.danger} />
          </Pressable>
        }
      />

      {loading ? (
        <ListCardSkeleton count={4} />
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => fetchAll(true)}
              colors={[colors.primary]}
              tintColor={colors.primary}
            />
          }
        >
          {/* Profile Hero Card */}
          <View
            style={[
              styles.heroCard,
              shadows.sm,
              { backgroundColor: colors.surface, borderColor: colors.borderSubtle },
            ]}
          >
            <View style={[styles.heroBanner, { backgroundColor: colors.primary }]} />
            <View style={styles.heroBody}>
              <Animated.View
                style={[
                  styles.avatarCircle,
                  {
                    backgroundColor: colors.primary,
                    borderColor: colors.surface,
                    transform: [{ scale: avatarScale }],
                  },
                ]}
              >
                <Text style={styles.avatarLetter}>
                  {displayName.charAt(0).toUpperCase()}
                </Text>
              </Animated.View>

              <Text style={[styles.userName, { color: colors.text }]}>{displayName}</Text>
              <Text style={[styles.userEmail, { color: colors.textMuted }]}>{displayEmail}</Text>
              {!!profile?.phone && (
                <Text style={[styles.userPhone, { color: colors.textSecondary }]}>
                  {profile.phone}
                </Text>
              )}

              <View
                style={[
                  styles.verifiedChip,
                  { backgroundColor: colors.primarySoft, borderColor: colors.primaryBorder },
                ]}
              >
                <MaterialCommunityIcons name="shield-check" size={13} color={colors.primary} />
                <Text style={[styles.verifiedText, { color: colors.primary }]}>
                  Verified Customer
                </Text>
              </View>
            </View>
          </View>

          {/* Stats Strip */}
          <View style={styles.statsRow}>
            {[
              {
                icon: "package-variant",
                color: colors.primary,
                bg: colors.primarySoft,
                val: ordersCount,
                label: "Orders",
                onPress: () => navigation.navigate("Orders"),
              },
              {
                icon: "map-marker-outline",
                color: colors.info,
                bg: colors.infoSoft,
                val: addresses.length,
                label: "Addresses",
              },
              {
                icon: "star-outline",
                color: colors.accent,
                bg: colors.accentSoft,
                val: myReviews.length,
                label: "Reviews",
              },
            ].map((s) => (
              <Pressable
                key={s.label}
                onPress={s.onPress}
                style={[
                  styles.statCard,
                  shadows.sm,
                  { backgroundColor: colors.surface, borderColor: colors.borderSubtle },
                ]}
              >
                <View style={[styles.statIcon, { backgroundColor: s.bg }]}>
                  <MaterialCommunityIcons name={s.icon} size={20} color={s.color} />
                </View>
                <Text style={[styles.statVal, { color: colors.text }]}>{s.val}</Text>
                <Text style={[styles.statLabel, { color: colors.textMuted }]}>{s.label}</Text>
              </Pressable>
            ))}
          </View>

          {/* Preferences & Quick Navigation */}
          <View
            style={[
              styles.section,
              shadows.sm,
              { backgroundColor: colors.surface, borderColor: colors.borderSubtle },
            ]}
          >
            <View style={[styles.sectionHeader, { borderBottomColor: colors.borderSubtle }]}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>Account & Settings</Text>
            </View>

            <View style={[styles.menuRow, { borderBottomColor: colors.borderSubtle }]}>
              <View style={[styles.menuIcon, { backgroundColor: colors.purpleSoft }]}>
                <Ionicons
                  name={isDark ? "moon" : "sunny-outline"}
                  size={19}
                  color={colors.purple}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.menuLabel, { color: colors.text }]}>Dark Mode</Text>
                <Text style={[styles.menuSub, { color: colors.textMuted }]}>
                  Switch between light and dark theme
                </Text>
              </View>
              <Switch
                value={isDark}
                onValueChange={toggleTheme}
                trackColor={{ false: colors.border, true: colors.primary }}
                thumbColor="#FFFFFF"
              />
            </View>

            {[
              {
                icon: "package-variant",
                color: colors.primary,
                bg: colors.primarySoft,
                label: "My Orders",
                sub: "Track active orders & reorder",
                onPress: () => navigation.navigate("Orders"),
              },
              {
                icon: "bell-outline",
                color: colors.info,
                bg: colors.infoSoft,
                label: "Notifications",
                sub: "Order alerts & promotions",
                onPress: () => navigation.navigate("Notifications"),
              },
            ].map((item, idx) => (
              <Pressable
                key={item.label}
                onPress={item.onPress}
                style={[
                  styles.menuRow,
                  idx === 1 && { borderBottomWidth: 0 },
                  { borderBottomColor: colors.borderSubtle },
                ]}
              >
                <View style={[styles.menuIcon, { backgroundColor: item.bg }]}>
                  <MaterialCommunityIcons name={item.icon} size={20} color={item.color} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.menuLabel, { color: colors.text }]}>{item.label}</Text>
                  <Text style={[styles.menuSub, { color: colors.textMuted }]}>{item.sub}</Text>
                </View>
                <Feather name="chevron-right" size={18} color={colors.textMuted} />
              </Pressable>
            ))}
          </View>

          {/* Saved Addresses */}
          <View
            style={[
              styles.section,
              shadows.sm,
              { backgroundColor: colors.surface, borderColor: colors.borderSubtle },
            ]}
          >
            <View style={[styles.sectionHeader, { borderBottomColor: colors.borderSubtle }]}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>
                Saved Addresses ({addresses.length})
              </Text>
              <Pressable
                onPress={openAddAddress}
                style={[styles.addAddrBtn, { backgroundColor: colors.primarySoft }]}
              >
                <Feather name="plus" size={14} color={colors.primary} />
                <Text style={[styles.addAddrText, { color: colors.primary }]}>Add New</Text>
              </Pressable>
            </View>

            <View style={{ padding: 14 }}>
              {addresses.length === 0 ? (
                <Text style={[styles.emptyNote, { color: colors.textMuted }]}>
                  No saved addresses yet. Tap "Add New" to save one!
                </Text>
              ) : (
                addresses.map((addr) => (
                  <View
                    key={addr.id}
                    style={[
                      styles.addressCard,
                      {
                        backgroundColor: addr.is_default
                          ? colors.primarySoft
                          : colors.background,
                        borderColor: addr.is_default ? colors.primary : colors.border,
                      },
                    ]}
                  >
                    <View style={styles.addrTop}>
                      <View style={[styles.addrLabel, { backgroundColor: colors.infoSoft }]}>
                        <Text style={[styles.addrLabelText, { color: colors.info }]}>
                          {addr.label || "Home"}
                        </Text>
                      </View>
                      {addr.is_default && (
                        <Text style={[styles.defaultTag, { color: colors.primary }]}>
                          Default
                        </Text>
                      )}
                      <View style={{ flex: 1 }} />
                      <Pressable
                        onPress={() => openEditAddress(addr)}
                        hitSlop={8}
                        style={[styles.addrIconBtn, { backgroundColor: colors.surface }]}
                      >
                        <Feather name="edit-2" size={13} color={colors.textSecondary} />
                      </Pressable>
                      <Pressable
                        onPress={() => handleDeleteAddress(addr.id)}
                        hitSlop={8}
                        style={[styles.addrIconBtn, { backgroundColor: colors.dangerSoft }]}
                      >
                        <Feather name="trash-2" size={13} color={colors.danger} />
                      </Pressable>
                    </View>

                    <Text style={[styles.addrText, { color: colors.text }]}>
                      {addr.address_line1}
                      {addr.address_line2 ? `, ${addr.address_line2}` : ""}
                    </Text>
                    <Text style={[styles.addrSub, { color: colors.textSecondary }]}>
                      {addr.city}, {addr.state} – {addr.pincode}
                    </Text>
                    <Text style={[styles.addrSub, { color: colors.textMuted }]}>
                      {addr.receiver_name} · {addr.receiver_phone}
                    </Text>

                    {!addr.is_default && (
                      <Pressable
                        onPress={() => handleSetDefault(addr.id)}
                        style={[
                          styles.setDefaultBtn,
                          { backgroundColor: colors.surface, borderColor: colors.primaryBorder },
                        ]}
                      >
                        <Text style={[styles.setDefaultText, { color: colors.primary }]}>
                          Set as Default
                        </Text>
                      </Pressable>
                    )}
                  </View>
                ))
              )}
            </View>
          </View>

          {/* My Reviews */}
          {myReviews.length > 0 && (
            <View
              style={[
                styles.section,
                shadows.sm,
                { backgroundColor: colors.surface, borderColor: colors.borderSubtle },
              ]}
            >
              <View style={[styles.sectionHeader, { borderBottomColor: colors.borderSubtle }]}>
                <Text style={[styles.sectionTitle, { color: colors.text }]}>
                  My Reviews ({myReviews.length})
                </Text>
              </View>
              <View style={{ padding: 14 }}>
                {myReviews.map((rev, idx) => (
                  <View
                    key={rev.id || idx}
                    style={[
                      styles.reviewCard,
                      { backgroundColor: colors.background, borderColor: colors.border },
                    ]}
                  >
                    <View style={styles.reviewHeader}>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.revProduct, { color: colors.text }]} numberOfLines={1}>
                          {rev.product_name || `Product #${rev.product_id}`}
                        </Text>
                        <View style={styles.starsRow}>
                          {[1, 2, 3, 4, 5].map((s) => (
                            <Ionicons
                              key={s}
                              name={s <= rev.rating ? "star" : "star-outline"}
                              size={13}
                              color={colors.accent}
                            />
                          ))}
                        </View>
                      </View>
                      <Pressable
                        onPress={() => {
                          setEditReviewModal(rev);
                          setEditRating(rev.rating);
                          setEditComment(rev.comment || "");
                        }}
                        hitSlop={8}
                        style={[styles.addrIconBtn, { backgroundColor: colors.surface }]}
                      >
                        <Feather name="edit-2" size={13} color={colors.textSecondary} />
                      </Pressable>
                      <Pressable
                        onPress={() => handleDeleteReview(rev.id)}
                        hitSlop={8}
                        style={[styles.addrIconBtn, { backgroundColor: colors.dangerSoft }]}
                      >
                        <Feather name="trash-2" size={13} color={colors.danger} />
                      </Pressable>
                    </View>
                    {!!rev.comment && (
                      <Text style={[styles.revComment, { color: colors.textSecondary }]}>
                        "{rev.comment}"
                      </Text>
                    )}
                  </View>
                ))}
              </View>
            </View>
          )}

          {/* Logout */}
          <Pressable
            onPress={handleLogout}
            style={[
              styles.logoutCard,
              { backgroundColor: colors.surface, borderColor: colors.dangerBorder },
            ]}
          >
            <View style={styles.logoutLeft}>
              <View style={[styles.logoutIcon, { backgroundColor: colors.dangerSoft }]}>
                <Feather name="log-out" size={18} color={colors.danger} />
              </View>
              <Text style={[styles.logoutTitle, { color: colors.danger }]}>Log Out</Text>
            </View>
            <Feather name="chevron-right" size={18} color={colors.danger} />
          </Pressable>
        </ScrollView>
      )}

      {/* Add / Edit Address Modal */}
      <Modal
        visible={!!addressModalMode}
        transparent
        animationType="slide"
        onRequestClose={() => setAddressModalMode(null)}
      >
        <View style={styles.modalOverlay}>
          <Pressable
            style={[styles.modalBackdrop, { backgroundColor: colors.overlay }]}
            onPress={() => setAddressModalMode(null)}
          />
          <View style={[styles.modalSheet, { backgroundColor: colors.surface }]}>
            <View style={[styles.modalHandle, { backgroundColor: colors.border }]} />
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>
                {addressModalMode === "add" ? "Add Address" : "Edit Address"}
              </Text>
              <Pressable onPress={() => setAddressModalMode(null)}>
                <Feather name="x" size={20} color={colors.textSecondary} />
              </Pressable>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>Label</Text>
              <TextInput
                style={[styles.modalInput, { backgroundColor: colors.background, borderColor: colors.border, color: colors.text }]}
                value={addrLabel}
                onChangeText={setAddrLabel}
                placeholder="Home / Work / Other"
                placeholderTextColor={colors.textMuted}
              />

              <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>Receiver Name *</Text>
              <TextInput
                style={[styles.modalInput, { backgroundColor: colors.background, borderColor: colors.border, color: colors.text }]}
                value={addrReceiver}
                onChangeText={setAddrReceiver}
                placeholder="Full name"
                placeholderTextColor={colors.textMuted}
              />

              <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>Address Line 1 *</Text>
              <TextInput
                style={[styles.modalInput, { backgroundColor: colors.background, borderColor: colors.border, color: colors.text }]}
                value={addrLine1}
                onChangeText={setAddrLine1}
                placeholder="House/Flat no., street, area"
                placeholderTextColor={colors.textMuted}
                multiline
              />

              <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>Landmark</Text>
              <TextInput
                style={[styles.modalInput, { backgroundColor: colors.background, borderColor: colors.border, color: colors.text }]}
                value={addrLine2}
                onChangeText={setAddrLine2}
                placeholder="Optional landmark"
                placeholderTextColor={colors.textMuted}
              />

              <View style={{ flexDirection: "row", gap: 10 }}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>City</Text>
                  <TextInput
                    style={[styles.modalInput, { backgroundColor: colors.background, borderColor: colors.border, color: colors.text }]}
                    value={addrCity}
                    onChangeText={setAddrCity}
                    placeholder="Pune"
                    placeholderTextColor={colors.textMuted}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>Pincode *</Text>
                  <TextInput
                    style={[styles.modalInput, { backgroundColor: colors.background, borderColor: colors.border, color: colors.text }]}
                    value={addrPincode}
                    onChangeText={(t) => setAddrPincode(t.replace(/[^0-9]/g, ""))}
                    placeholder="411001"
                    placeholderTextColor={colors.textMuted}
                    keyboardType="number-pad"
                    maxLength={6}
                  />
                </View>
              </View>

              <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>Phone (10 digits) *</Text>
              <TextInput
                style={[styles.modalInput, { backgroundColor: colors.background, borderColor: colors.border, color: colors.text }]}
                value={addrPhone}
                onChangeText={(t) => setAddrPhone(t.replace(/[^0-9]/g, ""))}
                placeholder="9876543210"
                placeholderTextColor={colors.textMuted}
                keyboardType="phone-pad"
                maxLength={10}
              />

              <AppButton
                title="Save Address"
                onPress={handleSaveAddress}
                loading={savingAddr}
                style={{ marginTop: 6, marginBottom: 16 }}
              />
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Edit Review Modal */}
      <Modal
        visible={!!editReviewModal}
        transparent
        animationType="slide"
        onRequestClose={() => setEditReviewModal(null)}
      >
        <View style={styles.modalOverlay}>
          <Pressable
            style={[styles.modalBackdrop, { backgroundColor: colors.overlay }]}
            onPress={() => setEditReviewModal(null)}
          />
          <View style={[styles.modalSheet, { backgroundColor: colors.surface }]}>
            <View style={[styles.modalHandle, { backgroundColor: colors.border }]} />
            <Text style={[styles.modalTitle, { color: colors.text, marginBottom: 12 }]}>
              Edit Review
            </Text>
            <View style={{ flexDirection: "row", justifyContent: "center", gap: 12, marginBottom: 12 }}>
              {[1, 2, 3, 4, 5].map((s) => (
                <Pressable key={s} onPress={() => setEditRating(s)}>
                  <Ionicons
                    name={s <= editRating ? "star" : "star-outline"}
                    size={32}
                    color={colors.accent}
                  />
                </Pressable>
              ))}
            </View>
            <TextInput
              style={[
                styles.modalInput,
                {
                  backgroundColor: colors.background,
                  borderColor: colors.border,
                  color: colors.text,
                  minHeight: 80,
                },
              ]}
              value={editComment}
              onChangeText={setEditComment}
              placeholder="Update comment..."
              placeholderTextColor={colors.textMuted}
              multiline
              textAlignVertical="top"
            />
            <AppButton
              title="Update Review"
              onPress={handleSaveReviewEdit}
              loading={savingReview}
              style={{ marginBottom: 16 }}
            />
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  logoutTopBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  scrollContent: { paddingBottom: 40 },
  heroCard: {
    margin: 16,
    borderRadius: 22,
    overflow: "hidden",
    borderWidth: 1,
  },
  heroBanner: { height: 74 },
  heroBody: { alignItems: "center", paddingBottom: 20, paddingHorizontal: 16, marginTop: -38 },
  avatarCircle: {
    width: 78,
    height: 78,
    borderRadius: 39,
    borderWidth: 4,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarLetter: { fontSize: 32, fontWeight: "900", color: "#FFFFFF" },
  userName: { fontSize: 20, fontWeight: "800", marginTop: 10 },
  userEmail: { fontSize: 13, marginTop: 2 },
  userPhone: { fontSize: 12.5, marginTop: 3 },
  verifiedChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
    marginTop: 10,
  },
  verifiedText: { fontSize: 11.5, fontWeight: "700" },

  statsRow: { flexDirection: "row", paddingHorizontal: 16, gap: 10, marginBottom: 14 },
  statCard: {
    flex: 1,
    borderRadius: 16,
    padding: 12,
    alignItems: "center",
    borderWidth: 1,
    gap: 4,
  },
  statIcon: { width: 38, height: 38, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  statVal: { fontSize: 18, fontWeight: "900" },
  statLabel: { fontSize: 11, fontWeight: "600" },

  section: {
    marginHorizontal: 16,
    marginBottom: 14,
    borderRadius: 18,
    borderWidth: 1,
    overflow: "hidden",
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderBottomWidth: 1,
  },
  sectionTitle: { fontSize: 15, fontWeight: "800" },
  menuRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderBottomWidth: 1,
  },
  menuIcon: { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  menuLabel: { fontSize: 14, fontWeight: "700" },
  menuSub: { fontSize: 11.5, marginTop: 1 },

  addAddrBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  addAddrText: { fontSize: 12, fontWeight: "800" },
  emptyNote: { textAlign: "center", fontSize: 13, paddingVertical: 12 },

  addressCard: { borderRadius: 14, padding: 12, borderWidth: 1.2, marginBottom: 10 },
  addrTop: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 6 },
  addrLabel: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 },
  addrLabelText: { fontSize: 11, fontWeight: "800" },
  defaultTag: { fontSize: 11, fontWeight: "800" },
  addrIconBtn: { width: 30, height: 30, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  addrText: { fontSize: 13.5, fontWeight: "600", marginBottom: 2 },
  addrSub: { fontSize: 12, marginTop: 2 },
  setDefaultBtn: {
    marginTop: 8,
    alignSelf: "flex-start",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
  },
  setDefaultText: { fontSize: 11.5, fontWeight: "700" },

  reviewCard: { borderRadius: 12, padding: 12, borderWidth: 1, marginBottom: 10 },
  reviewHeader: { flexDirection: "row", alignItems: "center", gap: 8 },
  revProduct: { fontSize: 13.5, fontWeight: "700" },
  starsRow: { flexDirection: "row", gap: 2, marginTop: 3 },
  revComment: { fontSize: 12.5, fontStyle: "italic", marginTop: 6 },

  logoutCard: {
    marginHorizontal: 16,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1.2,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  logoutLeft: { flexDirection: "row", alignItems: "center", gap: 12 },
  logoutIcon: { width: 38, height: 38, borderRadius: 11, alignItems: "center", justifyContent: "center" },
  logoutTitle: { fontSize: 15, fontWeight: "800" },

  modalOverlay: { flex: 1, justifyContent: "flex-end" },
  modalBackdrop: { ...StyleSheet.absoluteFillObject },
  modalSheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 20,
    maxHeight: "88%",
  },
  modalHandle: { width: 40, height: 4, borderRadius: 2, alignSelf: "center", marginBottom: 12 },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  modalTitle: { fontSize: 18, fontWeight: "800" },
  inputLabel: { fontSize: 12, fontWeight: "700", marginBottom: 5 },
  modalInput: {
    borderRadius: 12,
    borderWidth: 1.2,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    marginBottom: 12,
  },
});
