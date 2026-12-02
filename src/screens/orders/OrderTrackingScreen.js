import React, { useEffect, useState, useRef, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  StatusBar,
  Animated,
  Easing,
  Dimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons, MaterialCommunityIcons, Feather } from "@expo/vector-icons";
import { api } from "../../services/api/api";
import { useTheme } from "../../context/ThemeContext";
import { ORDER_STATUS_CONFIG, ORDER_JOURNEY_STEPS } from "../../constants/theme";
import AppHeader from "../../components/AppHeader";
import { ListCardSkeleton } from "../../components/SkeletonLoader";
import EmptyState from "../../components/EmptyState";

const { width: SCREEN_WIDTH } = Dimensions.get("window");

const DELIVERY_STATUS_LABELS = {
  PENDING: "Assigning Partner",
  ASSIGNED: "Partner Assigned",
  PICKED_UP: "Picked Up from Store",
  OUT_FOR_DELIVERY: "On the Way",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
};

export default function OrderTrackingScreen({ navigation, route }) {
  const { orderId, orderNumber: initialOrderNumber, currentStatus: initialStatus } =
    route.params || {};
  const { colors, isDark, shadows } = useTheme();

  const [order, setOrder] = useState(null);
  const [statusHistory, setStatusHistory] = useState([]);
  const [delivery, setDelivery] = useState(null);
  const [deliveryHistory, setDeliveryHistory] = useState([]);
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  const truckAnim = useRef(new Animated.Value(0)).current;
  const liveOpacity = useRef(new Animated.Value(1)).current;

  const liveStatus = order?.status || initialStatus || "PENDING";
  const orderNumber = order?.order_number || initialOrderNumber || `Order #${orderId}`;
  const isCancelled = liveStatus === "CANCELLED";
  const isDelivered = liveStatus === "DELIVERED";

  const stepIndex = ORDER_JOURNEY_STEPS.indexOf(liveStatus);
  const progressRatio = stepIndex < 0 ? 0 : stepIndex / (ORDER_JOURNEY_STEPS.length - 1);

  const fetchTrackingData = useCallback(
    async (silent = false) => {
      if (!orderId) return;
      try {
        if (!silent) setLoading(true);
        setError(null);

        const [orderRes, histRes, delRes, payRes] = await Promise.allSettled([
          api.get(`/orders/${orderId}`),
          api.get(`/orders/${orderId}/status-history`),
          api.get(`/orders/${orderId}/delivery`),
          api.get(`/orders/${orderId}/payments`),
        ]);

        if (orderRes.status === "fulfilled" && orderRes.value.data?.success) {
          setOrder(orderRes.value.data.data);
        }
        if (histRes.status === "fulfilled" && histRes.value.data?.success) {
          setStatusHistory(histRes.value.data.data || []);
        } else if (histRes.status === "rejected" && !silent) {
          setError("Could not load order tracking info.");
        }

        if (delRes.status === "fulfilled" && delRes.value.data?.success) {
          const delObj = delRes.value.data.data;
          setDelivery(delObj);
          if (delObj?.id) {
            try {
              const delHistRes = await api.get(
                `/orders/${orderId}/delivery/${delObj.id}/status-history`
              );
              if (delHistRes.data?.success) {
                setDeliveryHistory(delHistRes.data.data || []);
              }
            } catch (_) {}
          }
        } else {
          setDelivery(null);
        }

        if (payRes.status === "fulfilled" && payRes.value.data?.success) {
          setPayments(payRes.value.data.data || []);
        }
      } catch (err) {
        if (!silent) setError("Could not load order tracking info.");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [orderId]
  );

  useEffect(() => {
    fetchTrackingData(false);
  }, [fetchTrackingData]);

  // Real-time polling every 12 seconds while order is in progress
  useEffect(() => {
    if (!orderId || isDelivered || isCancelled) return;
    const interval = setInterval(() => {
      fetchTrackingData(true);
    }, 12000);
    return () => clearInterval(interval);
  }, [orderId, isDelivered, isCancelled, fetchTrackingData]);

  // Animate progress bar when status updates
  useEffect(() => {
    Animated.timing(truckAnim, {
      toValue: progressRatio,
      duration: 850,
      easing: Easing.out(Easing.ease),
      useNativeDriver: false,
    }).start();
  }, [progressRatio]);

  // Blink LIVE indicator
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(liveOpacity, { toValue: 0.25, duration: 650, useNativeDriver: true }),
        Animated.timing(liveOpacity, { toValue: 1, duration: 650, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, []);

  const formatTime = (dateStr) => {
    if (!dateStr) return "";
    return new Date(dateStr).toLocaleString("en-IN", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const truckLeft = truckAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, Math.max(120, SCREEN_WIDTH - 96)],
    extrapolate: "clamp",
  });

  const currentConf = ORDER_STATUS_CONFIG[liveStatus] || ORDER_STATUS_CONFIG.PENDING;
  const addr = order?.address_snapshot;

  return (
    <SafeAreaView edges={["top"]} style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <StatusBar barStyle={colors.statusBarStyle} backgroundColor={colors.surface} />

      <AppHeader
        title="Track Order"
        subtitle={orderNumber}
        onBack={() => navigation.goBack()}
        rightComponent={
          !isCancelled && !isDelivered ? (
            <Animated.View
              style={[
                styles.liveBadge,
                {
                  backgroundColor: colors.primarySoft,
                  borderColor: colors.primaryBorder,
                  opacity: liveOpacity,
                },
              ]}
            >
              <View style={[styles.liveDot, { backgroundColor: colors.primary }]} />
              <Text style={[styles.liveText, { color: colors.primary }]}>LIVE</Text>
            </Animated.View>
          ) : null
        }
      />

      {loading ? (
        <ListCardSkeleton count={4} />
      ) : error ? (
        <EmptyState
          icon="alert-circle-outline"
          iconColor={colors.danger}
          title="Tracking Unavailable"
          subtitle={error}
          actionLabel="Retry"
          onAction={() => fetchTrackingData(false)}
        />
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                fetchTrackingData(true);
              }}
              colors={[colors.primary]}
              tintColor={colors.primary}
            />
          }
        >
          {/* Current Status Card */}
          <View
            style={[
              styles.card,
              shadows.sm,
              {
                backgroundColor: isDark ? currentConf.darkBg : currentConf.bg,
                borderColor: currentConf.color + "55",
              },
            ]}
          >
            <View style={styles.statusHeroRow}>
              <View style={[styles.statusHeroIcon, { backgroundColor: colors.surface }]}>
                <Text style={{ fontSize: 28 }}>{currentConf.emoji}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.statusMeta, { color: colors.textMuted }]}>CURRENT STATUS</Text>
                <Text style={[styles.statusHeadline, { color: currentConf.color }]}>
                  {currentConf.label}
                </Text>
                {!isCancelled && !isDelivered && (
                  <Text style={[styles.etaSub, { color: colors.textSecondary }]}>
                    Estimated arrival in ~10–20 mins · Auto-updating
                  </Text>
                )}
              </View>
            </View>
          </View>

          {/* Animated Progress Track */}
          {!isCancelled && (
            <View
              style={[
                styles.card,
                shadows.sm,
                { backgroundColor: colors.surface, borderColor: colors.borderSubtle },
              ]}
            >
              <Text style={[styles.cardTitle, { color: colors.text }]}>Delivery Progress</Text>
              <View style={styles.truckTrack}>
                <View style={[styles.trackLine, { backgroundColor: colors.border }]} />
                <View
                  style={[
                    styles.trackEndIcon,
                    { backgroundColor: colors.primarySoft, borderColor: colors.primaryBorder },
                  ]}
                >
                  <MaterialCommunityIcons name="store-outline" size={16} color={colors.primary} />
                </View>
                <View
                  style={[
                    styles.trackEndIcon,
                    {
                      right: 0,
                      left: undefined,
                      backgroundColor: colors.primarySoft,
                      borderColor: colors.primaryBorder,
                    },
                  ]}
                >
                  <Ionicons name="home-outline" size={16} color={colors.primary} />
                </View>
                <Animated.View style={[styles.animRider, { left: truckLeft }]}>
                  <Text style={{ fontSize: 22 }}>
                    {liveStatus === "OUT_FOR_DELIVERY"
                      ? "🚴"
                      : isDelivered
                      ? "✅"
                      : "📦"}
                  </Text>
                </Animated.View>
              </View>
              <View style={styles.trackLabels}>
                <Text style={[styles.trackEndLabel, { color: colors.textMuted }]}>Dark Store</Text>
                <Text style={[styles.trackPct, { color: colors.primary }]}>
                  {Math.round(progressRatio * 100)}% complete
                </Text>
                <Text style={[styles.trackEndLabel, { color: colors.textMuted }]}>Doorstep</Text>
              </View>
            </View>
          )}

          {/* Delivery Partner & Assignment Info (GET /orders/:id/delivery) */}
          {delivery && (
            <View
              style={[
                styles.card,
                shadows.sm,
                { backgroundColor: colors.surface, borderColor: colors.borderSubtle },
              ]}
            >
              <Text style={[styles.cardTitle, { color: colors.text }]}>Delivery Partner</Text>
              <View style={styles.partnerRow}>
                <View style={[styles.partnerAvatar, { backgroundColor: colors.primarySoft }]}>
                  <MaterialCommunityIcons name="bike-fast" size={22} color={colors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.partnerTitle, { color: colors.text }]}>
                    Partner #{delivery.delivery_partner_id || "Assigned"}
                  </Text>
                  <Text style={[styles.partnerSub, { color: colors.textSecondary }]}>
                    {DELIVERY_STATUS_LABELS[delivery.status] || delivery.status}
                  </Text>
                  {!!delivery.picked_up_at && (
                    <Text style={[styles.partnerTime, { color: colors.textMuted }]}>
                      Picked up: {formatTime(delivery.picked_up_at)}
                    </Text>
                  )}
                  {!!delivery.delivered_at && (
                    <Text style={[styles.partnerTime, { color: colors.primary }]}>
                      Delivered: {formatTime(delivery.delivered_at)}
                    </Text>
                  )}
                </View>
              </View>

              {deliveryHistory.length > 0 && (
                <View style={[styles.delHistWrap, { borderTopColor: colors.borderSubtle }]}>
                  {deliveryHistory.map((dh, i) => (
                    <View key={dh.id || i} style={styles.delHistRow}>
                      <View style={[styles.delHistDot, { backgroundColor: colors.primary }]} />
                      <Text style={[styles.delHistText, { color: colors.textSecondary }]}>
                        {DELIVERY_STATUS_LABELS[dh.status] || dh.status}
                        {dh.note ? ` — ${dh.note}` : ""}
                      </Text>
                      <Text style={[styles.delHistTime, { color: colors.textMuted }]}>
                        {formatTime(dh.created_at)}
                      </Text>
                    </View>
                  ))}
                </View>
              )}
            </View>
          )}

          {/* Order Journey Stepper */}
          {!isCancelled && (
            <View
              style={[
                styles.card,
                shadows.sm,
                { backgroundColor: colors.surface, borderColor: colors.borderSubtle },
              ]}
            >
              <Text style={[styles.cardTitle, { color: colors.text }]}>Order Journey</Text>
              {ORDER_JOURNEY_STEPS.map((step, idx) => {
                const conf = ORDER_STATUS_CONFIG[step];
                const isDone = idx <= stepIndex;
                const isActive = idx === stepIndex;
                const isLast = idx === ORDER_JOURNEY_STEPS.length - 1;

                return (
                  <View key={step} style={styles.stepRow}>
                    <View style={styles.stepLeft}>
                      <View
                        style={[
                          styles.stepCircle,
                          {
                            backgroundColor: isDone
                              ? isDark
                                ? conf.darkBg
                                : conf.bg
                              : colors.surfaceAlt,
                            borderColor: isDone ? conf.color : colors.border,
                          },
                        ]}
                      >
                        <MaterialCommunityIcons
                          name={conf.icon}
                          size={16}
                          color={isDone ? conf.color : colors.textMuted}
                        />
                      </View>
                      {!isLast && (
                        <View
                          style={[
                            styles.stepLine,
                            {
                              backgroundColor:
                                isDone && idx < stepIndex ? colors.primary : colors.border,
                            },
                          ]}
                        />
                      )}
                    </View>
                    <View style={styles.stepContent}>
                      <Text
                        style={[
                          styles.stepLabel,
                          {
                            color: isDone ? colors.text : colors.textMuted,
                            fontWeight: isActive ? "800" : isDone ? "700" : "500",
                          },
                        ]}
                      >
                        {conf.emoji} {conf.label}
                      </Text>
                      {isActive && (
                        <Text style={[styles.activeTag, { color: conf.color }]}>
                          Current stage
                        </Text>
                      )}
                    </View>
                  </View>
                );
              })}
            </View>
          )}

          {/* Delivery Address & Payment Summary */}
          {(addr || payments.length > 0) && (
            <View
              style={[
                styles.card,
                shadows.sm,
                { backgroundColor: colors.surface, borderColor: colors.borderSubtle },
              ]}
            >
              {addr && (
                <View style={{ marginBottom: payments.length > 0 ? 12 : 0 }}>
                  <Text style={[styles.cardTitle, { color: colors.text }]}>Delivery Address</Text>
                  <Text style={[styles.detailText, { color: colors.textSecondary }]}>
                    {addr.address_line1}
                    {addr.address_line2 ? `, ${addr.address_line2}` : ""}
                  </Text>
                  <Text style={[styles.detailSub, { color: colors.textMuted }]}>
                    {addr.city}, {addr.state} – {addr.pincode} · {addr.receiver_phone}
                  </Text>
                </View>
              )}

              {payments.length > 0 && (
                <View style={[styles.payBox, { borderTopColor: colors.borderSubtle }]}>
                  <Text style={[styles.cardTitle, { color: colors.text, marginTop: 10 }]}>
                    Payment
                  </Text>
                  <View style={styles.payRow}>
                    <Text style={[styles.detailText, { color: colors.textSecondary }]}>
                      {payments[0].payment_method} ({payments[0].gateway})
                    </Text>
                    <Text style={[styles.payStatus, { color: colors.primary }]}>
                      {payments[0].status} · ₹{parseFloat(payments[0].amount || 0).toFixed(0)}
                    </Text>
                  </View>
                </View>
              )}
            </View>
          )}

          {/* Activity Timeline */}
          <View
            style={[
              styles.card,
              shadows.sm,
              { backgroundColor: colors.surface, borderColor: colors.borderSubtle },
            ]}
          >
            <Text style={[styles.cardTitle, { color: colors.text }]}>Activity Timeline</Text>
            {statusHistory.length === 0 ? (
              <Text style={[styles.emptyTimeline, { color: colors.textMuted }]}>
                No status updates recorded yet.
              </Text>
            ) : (
              statusHistory.map((item, idx) => {
                const conf = ORDER_STATUS_CONFIG[item.status] || ORDER_STATUS_CONFIG.PENDING;
                const isLast = idx === statusHistory.length - 1;
                return (
                  <View key={item.id || idx} style={styles.timelineRow}>
                    <View style={styles.timelineLeft}>
                      <View style={[styles.timelineDot, { backgroundColor: conf.color }]} />
                      {!isLast && (
                        <View style={[styles.timelineLine, { backgroundColor: colors.border }]} />
                      )}
                    </View>
                    <View style={styles.timelineBody}>
                      <Text style={[styles.timelineTitle, { color: colors.text }]}>
                        {conf.emoji} {conf.label}
                      </Text>
                      {!!item.note && (
                        <Text style={[styles.timelineNote, { color: colors.textSecondary }]}>
                          {item.note}
                        </Text>
                      )}
                      <View style={styles.timelineTimeRow}>
                        <Feather name="clock" size={11} color={colors.textMuted} />
                        <Text style={[styles.timelineTime, { color: colors.textMuted }]}>
                          {formatTime(item.created_at)}
                        </Text>
                      </View>
                    </View>
                  </View>
                );
              })
            )}
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  liveBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  liveDot: { width: 7, height: 7, borderRadius: 3.5 },
  liveText: { fontSize: 10.5, fontWeight: "900" },

  scrollContent: { padding: 16, paddingBottom: 44 },
  card: {
    borderRadius: 18,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
  },
  cardTitle: { fontSize: 15, fontWeight: "800", marginBottom: 12 },

  statusHeroRow: { flexDirection: "row", alignItems: "center", gap: 14 },
  statusHeroIcon: {
    width: 56,
    height: 56,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  statusMeta: { fontSize: 10, fontWeight: "800", letterSpacing: 0.6 },
  statusHeadline: { fontSize: 19, fontWeight: "900", marginTop: 2 },
  etaSub: { fontSize: 12, marginTop: 3, fontWeight: "500" },

  truckTrack: { height: 46, justifyContent: "center", marginHorizontal: 14, position: "relative" },
  trackLine: { height: 4, borderRadius: 2 },
  trackEndIcon: {
    position: "absolute",
    left: -14,
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  animRider: { position: "absolute", top: 7 },
  trackLabels: { flexDirection: "row", justifyContent: "space-between", marginTop: 8 },
  trackEndLabel: { fontSize: 11, fontWeight: "600" },
  trackPct: { fontSize: 12, fontWeight: "800" },

  partnerRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  partnerAvatar: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  partnerTitle: { fontSize: 14.5, fontWeight: "800" },
  partnerSub: { fontSize: 12.5, fontWeight: "600", marginTop: 2 },
  partnerTime: { fontSize: 11.5, marginTop: 2 },
  delHistWrap: { borderTopWidth: 1, marginTop: 12, paddingTop: 10, gap: 6 },
  delHistRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  delHistDot: { width: 6, height: 6, borderRadius: 3 },
  delHistText: { flex: 1, fontSize: 12 },
  delHistTime: { fontSize: 10.5 },

  stepRow: { flexDirection: "row" },
  stepLeft: { alignItems: "center", width: 38, marginRight: 12 },
  stepCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  stepLine: { width: 2, flex: 1, minHeight: 18, marginVertical: 3 },
  stepContent: { flex: 1, paddingTop: 6, paddingBottom: 18 },
  stepLabel: { fontSize: 13.5 },
  activeTag: { fontSize: 11, fontWeight: "700", marginTop: 2 },

  detailText: { fontSize: 13.5, fontWeight: "600" },
  detailSub: { fontSize: 12, marginTop: 3 },
  payBox: { borderTopWidth: 1, paddingTop: 2 },
  payRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  payStatus: { fontSize: 13, fontWeight: "800" },

  emptyTimeline: { fontSize: 13, textAlign: "center", paddingVertical: 12 },
  timelineRow: { flexDirection: "row" },
  timelineLeft: { alignItems: "center", width: 20, marginRight: 12 },
  timelineDot: { width: 11, height: 11, borderRadius: 6, marginTop: 4 },
  timelineLine: { width: 2, flex: 1, minHeight: 22, marginVertical: 4 },
  timelineBody: { flex: 1, paddingBottom: 16 },
  timelineTitle: { fontSize: 13.5, fontWeight: "700" },
  timelineNote: { fontSize: 12.5, marginTop: 2 },
  timelineTimeRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 4 },
  timelineTime: { fontSize: 11 },
});
