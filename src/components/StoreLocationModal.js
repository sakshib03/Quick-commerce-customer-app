import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  Modal,
  Pressable,
  TextInput,
  ScrollView,
  ActivityIndicator,
  StyleSheet,
} from "react-native";
import { Feather, Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { api } from "../services/api/api";
import { useTheme } from "../context/ThemeContext";
import { useToast } from "../context/ToastContext";

export default function StoreLocationModal({
  visible,
  selectedStore,
  onSelectStore,
  onClose,
}) {
  const { colors } = useTheme();
  const { showToast } = useToast();

  const [pincode, setPincode] = useState("");
  const [checking, setChecking] = useState(false);
  const [serviceResult, setServiceResult] = useState(null);
  const [stores, setStores] = useState([]);
  const [loadingStores, setLoadingStores] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setServiceResult(null);
    const fetchStores = async () => {
      try {
        setLoadingStores(true);
        const res = await api.get("/stores");
        if (res.data.success) {
          const activeStores = (res.data.data || []).filter(
            (s) => s.status === "ACTIVE"
          );
          setStores(activeStores);
        }
      } catch (err) {
        console.log("Fetch stores error:", err.message);
      } finally {
        setLoadingStores(false);
      }
    };
    fetchStores();
  }, [visible]);

  const handleCheckPincode = async () => {
    const clean = pincode.trim();
    if (!/^\d{6}$/.test(clean)) {
      showToast("Enter a valid 6-digit pincode", "error");
      return;
    }
    try {
      setChecking(true);
      const res = await api.get(`/serviceability/${clean}`);
      if (res.data.success) {
        setServiceResult(res.data.data);
      }
    } catch (err) {
      showToast("Could not verify pincode", "error");
    } finally {
      setChecking(false);
    }
  };

  const applyStore = (storeObj) => {
    onSelectStore(storeObj);
    showToast(`Delivering from ${storeObj.name}`, "success");
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Pressable
          style={[styles.backdrop, { backgroundColor: colors.overlay }]}
          onPress={onClose}
        />
        <View style={[styles.sheet, { backgroundColor: colors.surface }]}>
          <View style={[styles.handle, { backgroundColor: colors.border }]} />

          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <View style={[styles.iconBox, { backgroundColor: colors.primarySoft }]}>
                <Ionicons name="location-sharp" size={18} color={colors.primary} />
              </View>
              <View>
                <Text style={[styles.title, { color: colors.text }]}>Select Delivery Location</Text>
                <Text style={[styles.subtitle, { color: colors.textMuted }]}>
                  Check pincode or pick a dark store
                </Text>
              </View>
            </View>
            <Pressable
              onPress={onClose}
              style={[styles.closeBtn, { backgroundColor: colors.surfaceAlt }]}
            >
              <Feather name="x" size={18} color={colors.textSecondary} />
            </Pressable>
          </View>

          {/* Pincode Checker */}
          <View style={styles.pinSection}>
            <Text style={[styles.label, { color: colors.textSecondary }]}>
              Check Delivery Pincode
            </Text>
            <View style={styles.pinRow}>
              <TextInput
                value={pincode}
                onChangeText={(t) => {
                  setPincode(t.replace(/[^0-9]/g, ""));
                  setServiceResult(null);
                }}
                placeholder="Enter 6-digit pincode (e.g. 411001)"
                placeholderTextColor={colors.textMuted}
                keyboardType="number-pad"
                maxLength={6}
                style={[
                  styles.pinInput,
                  {
                    backgroundColor: colors.background,
                    borderColor: colors.border,
                    color: colors.text,
                  },
                ]}
              />
              <Pressable
                onPress={handleCheckPincode}
                disabled={checking || pincode.length !== 6}
                style={[
                  styles.checkBtn,
                  {
                    backgroundColor: colors.primary,
                    opacity: checking || pincode.length !== 6 ? 0.6 : 1,
                  },
                ]}
              >
                {checking ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.checkBtnText}>Check</Text>
                )}
              </Pressable>
            </View>

            {serviceResult && (
              <View
                style={[
                  styles.serviceBanner,
                  {
                    backgroundColor: serviceResult.is_serviceable
                      ? colors.primarySoft
                      : colors.dangerSoft,
                    borderColor: serviceResult.is_serviceable
                      ? colors.primaryBorder
                      : colors.dangerBorder,
                  },
                ]}
              >
                <Ionicons
                  name={serviceResult.is_serviceable ? "checkmark-circle" : "close-circle"}
                  size={20}
                  color={serviceResult.is_serviceable ? colors.primary : colors.danger}
                />
                <View style={{ flex: 1 }}>
                  <Text
                    style={[
                      styles.serviceMsg,
                      { color: serviceResult.is_serviceable ? colors.primary : colors.danger },
                    ]}
                  >
                    {serviceResult.is_serviceable
                      ? `Express ${serviceResult.store?.delivery_time_mins || 10}-min delivery available!`
                      : serviceResult.message || "Not serviceable yet"}
                  </Text>
                  {serviceResult.store && (
                    <Text style={[styles.serviceStoreSub, { color: colors.textSecondary }]}>
                      {serviceResult.store.name} · {serviceResult.store.city}
                    </Text>
                  )}
                </View>
                {serviceResult.is_serviceable && serviceResult.store && (
                  <Pressable
                    onPress={() => applyStore(serviceResult.store)}
                    style={[styles.useStoreBtn, { backgroundColor: colors.primary }]}
                  >
                    <Text style={styles.useStoreBtnText}>Select</Text>
                  </Pressable>
                )}
              </View>
            )}
          </View>

          {/* Active Dark Stores */}
          <Text style={[styles.label, { color: colors.textSecondary, marginHorizontal: 20 }]}>
            Active Dark Stores
          </Text>
          <ScrollView style={styles.storesList} contentContainerStyle={{ paddingBottom: 24 }}>
            {loadingStores ? (
              <ActivityIndicator size="small" color={colors.primary} style={{ marginTop: 20 }} />
            ) : stores.length === 0 ? (
              <Text style={[styles.emptyText, { color: colors.textMuted }]}>
                No active stores found.
              </Text>
            ) : (
              stores.map((s) => {
                const isSelected = Number(selectedStore?.id) === Number(s.id);
                return (
                  <Pressable
                    key={s.id}
                    onPress={() => applyStore(s)}
                    style={[
                      styles.storeCard,
                      {
                        backgroundColor: isSelected ? colors.primarySoft : colors.background,
                        borderColor: isSelected ? colors.primary : colors.border,
                      },
                    ]}
                  >
                    <View style={[styles.storeIcon, { backgroundColor: colors.surface }]}>
                      <MaterialCommunityIcons name="storefront-outline" size={20} color={colors.primary} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <View style={styles.storeNameRow}>
                        <Text style={[styles.storeName, { color: colors.text }]} numberOfLines={1}>
                          {s.name}
                        </Text>
                        {isSelected && (
                          <View style={[styles.activeTag, { backgroundColor: colors.primary }]}>
                            <Text style={styles.activeTagText}>ACTIVE</Text>
                          </View>
                        )}
                      </View>
                      <Text style={[styles.storeAddr, { color: colors.textSecondary }]} numberOfLines={1}>
                        {[s.address_line1, s.city, s.pincode].filter(Boolean).join(", ")}
                      </Text>
                    </View>
                    <Ionicons
                      name={isSelected ? "radio-button-on" : "radio-button-off"}
                      size={20}
                      color={isSelected ? colors.primary : colors.textMuted}
                    />
                  </Pressable>
                );
              })
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: "flex-end" },
  backdrop: { ...StyleSheet.absoluteFillObject },
  sheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    maxHeight: "82%",
    paddingTop: 10,
  },
  handle: { width: 40, height: 4, borderRadius: 2, alignSelf: "center", marginBottom: 12 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    marginBottom: 16,
  },
  headerLeft: { flexDirection: "row", alignItems: "center", gap: 12 },
  iconBox: { width: 38, height: 38, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  title: { fontSize: 17, fontWeight: "800" },
  subtitle: { fontSize: 12, marginTop: 1 },
  closeBtn: { width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  pinSection: { paddingHorizontal: 20, marginBottom: 16 },
  label: { fontSize: 12, fontWeight: "700", marginBottom: 8, textTransform: "uppercase", letterSpacing: 0.4 },
  pinRow: { flexDirection: "row", gap: 8 },
  pinInput: {
    flex: 1,
    height: 46,
    borderRadius: 12,
    borderWidth: 1.2,
    paddingHorizontal: 14,
    fontSize: 14,
    fontWeight: "600",
  },
  checkBtn: {
    height: 46,
    paddingHorizontal: 18,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  checkBtnText: { color: "#FFFFFF", fontSize: 14, fontWeight: "800" },
  serviceBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    marginTop: 10,
  },
  serviceMsg: { fontSize: 13, fontWeight: "700" },
  serviceStoreSub: { fontSize: 11.5, marginTop: 2 },
  useStoreBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  useStoreBtnText: { color: "#FFFFFF", fontSize: 12, fontWeight: "800" },
  storesList: { paddingHorizontal: 20, maxHeight: 300 },
  emptyText: { textAlign: "center", marginTop: 20, fontSize: 13 },
  storeCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1.2,
    marginBottom: 10,
  },
  storeIcon: { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  storeNameRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  storeName: { fontSize: 14, fontWeight: "800", flexShrink: 1 },
  activeTag: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 },
  activeTagText: { color: "#FFFFFF", fontSize: 9, fontWeight: "900" },
  storeAddr: { fontSize: 12, marginTop: 2 },
});
