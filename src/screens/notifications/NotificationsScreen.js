import React, { useEffect, useState, useRef, useCallback, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  FlatList,
  StatusBar,
  Alert,
  Animated,
  Easing,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Feather, Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { api } from "../../services/api/api";
import { useAuth } from "../../context/AuthContext";
import { useTheme } from "../../context/ThemeContext";
import { useToast } from "../../context/ToastContext";
import { formatRelativeTime } from "../../utils/productHelpers";
import AppHeader from "../../components/AppHeader";
import { ListCardSkeleton } from "../../components/SkeletonLoader";
import EmptyState from "../../components/EmptyState";

function NotifCard({ item, icon, index, onPress, onDelete }) {
  const { colors, shadows } = useTheme();
  const anim = useRef(new Animated.Value(0)).current;
  const slideX = useRef(new Animated.Value(30)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(anim, {
        toValue: 1,
        duration: 300,
        delay: Math.min(index, 8) * 50,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      }),
      Animated.timing(slideX, {
        toValue: 0,
        duration: 300,
        delay: Math.min(index, 8) * 50,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  const timestamp = item.received_at || item.created_at;

  return (
    <Animated.View style={{ opacity: anim, transform: [{ translateX: slideX }] }}>
      <Pressable
        onPress={onPress}
        style={[
          styles.notifCard,
          shadows.sm,
          {
            backgroundColor: item.is_read ? colors.surface : colors.primarySoft,
            borderColor: item.is_read ? colors.borderSubtle : colors.primaryBorder,
          },
        ]}
      >
        {!item.is_read && (
          <View style={[styles.accentBar, { backgroundColor: icon.color }]} />
        )}

        <View style={[styles.iconBox, { backgroundColor: icon.bg }]}>
          <MaterialCommunityIcons name={icon.name} size={22} color={icon.color} />
        </View>

        <View style={styles.content}>
          <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
            {item.title || "Notification"}
          </Text>
          <Text style={[styles.message, { color: colors.textSecondary }]} numberOfLines={2}>
            {item.message || ""}
          </Text>
          <View style={styles.metaRow}>
            <Feather name="clock" size={11} color={colors.textMuted} />
            <Text style={[styles.timeText, { color: colors.textMuted }]}>
              {formatRelativeTime(timestamp)}
            </Text>
            {!item.is_read && (
              <View style={[styles.newBadge, { backgroundColor: colors.primary }]}>
                <Text style={styles.newText}>NEW</Text>
              </View>
            )}
          </View>
        </View>

        <View style={styles.rightCol}>
          {!item.is_read && (
            <View style={[styles.unreadDot, { backgroundColor: colors.primary }]} />
          )}
          <Pressable onPress={onDelete} hitSlop={8} style={styles.deleteBtn}>
            <Feather name="trash-2" size={15} color={colors.textMuted} />
          </Pressable>
        </View>
      </Pressable>
    </Animated.View>
  );
}

export default function NotificationsScreen({ navigation }) {
  const { colors } = useTheme();
  const { showToast } = useToast();
  const { isLoggedIn } = useAuth();

  const [notifications, setNotifications] = useState([]);
  const [filter, setFilter] = useState("ALL"); // ALL | UNREAD
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchNotifications = useCallback(
    async (isRefresh = false) => {
      if (!isLoggedIn) {
        setLoading(false);
        return;
      }
      try {
        if (isRefresh) setRefreshing(true);
        else setLoading(true);
        const res = await api.get("/notifications?limit=50");
        if (res.data.success) {
          setNotifications(res.data.data || []);
        }
      } catch (err) {
        console.log("Notifications fetch error:", err.response?.data || err.message);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [isLoggedIn]
  );

  useEffect(() => {
    fetchNotifications(false);
  }, [fetchNotifications]);

  const handleMarkAllRead = async () => {
    try {
      await api.patch("/notifications/read-all");
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
      showToast("All notifications marked as read", "success");
    } catch (err) {
      showToast("Could not mark notifications as read", "error");
    }
  };

  // Backend returns recipient_id for each inbox row
  const handlePressNotif = async (notification) => {
    const recId = notification.recipient_id ?? notification.id;
    if (!notification.is_read && recId) {
      try {
        await api.patch(`/notifications/${recId}/read`);
        setNotifications((prev) =>
          prev.map((n) =>
            (n.recipient_id ?? n.id) === recId ? { ...n, is_read: true } : n
          )
        );
      } catch (err) {
        console.log("Mark read error:", err.response?.data || err.message);
      }
    }

    if (notification.data?.orderId) {
      navigation.navigate("OrderTracking", {
        orderId: notification.data.orderId,
        orderNumber: notification.data.orderNumber,
      });
    }
  };

  const handleDelete = (notification) => {
    const recId = notification.recipient_id ?? notification.id;
    if (!recId) return;

    Alert.alert("Delete Notification", "Remove this notification from your inbox?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          try {
            await api.delete(`/notifications/${recId}`);
            setNotifications((prev) =>
              prev.filter((n) => (n.recipient_id ?? n.id) !== recId)
            );
            showToast("Notification deleted", "info");
          } catch (err) {
            showToast("Could not delete notification", "error");
          }
        },
      },
    ]);
  };

  const getNotifIcon = (type = "") => {
    const lower = (type || "").toLowerCase();
    if (lower.includes("order") || lower.includes("deliver"))
      return { name: "package-variant", color: colors.primary, bg: colors.primarySoft };
    if (lower.includes("offer") || lower.includes("discount") || lower.includes("promo"))
      return { name: "tag-outline", color: colors.accent, bg: colors.accentSoft };
    if (lower.includes("coupon"))
      return { name: "ticket-percent-outline", color: colors.purple, bg: colors.purpleSoft };
    if (lower.includes("cancel"))
      return { name: "close-circle-outline", color: colors.danger, bg: colors.dangerSoft };
    return { name: "bell-outline", color: colors.info, bg: colors.infoSoft };
  };

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.is_read).length,
    [notifications]
  );

  const visibleList = useMemo(
    () => (filter === "UNREAD" ? notifications.filter((n) => !n.is_read) : notifications),
    [notifications, filter]
  );

  if (!isLoggedIn) {
    return (
      <SafeAreaView edges={["top"]} style={[styles.safeArea, { backgroundColor: colors.background }]}>
        <StatusBar barStyle={colors.statusBarStyle} backgroundColor={colors.surface} />
        <AppHeader title="Notifications" onBack={() => navigation.goBack()} />
        <EmptyState
          icon="bell-lock-outline"
          title="Sign in required"
          subtitle="Log in to see real-time order updates and exclusive offers."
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
        title="Notifications"
        subtitle={unreadCount > 0 ? `${unreadCount} unread` : "All caught up"}
        onBack={() => navigation.goBack()}
        rightComponent={
          unreadCount > 0 ? (
            <Pressable
              onPress={handleMarkAllRead}
              style={[styles.markAllBtn, { backgroundColor: colors.primarySoft }]}
            >
              <Ionicons name="checkmark-done" size={15} color={colors.primary} />
              <Text style={[styles.markAllText, { color: colors.primary }]}>Read all</Text>
            </Pressable>
          ) : null
        }
      />

      {/* Filter Tabs */}
      {!loading && notifications.length > 0 && (
        <View style={styles.filterBar}>
          {[
            { id: "ALL", label: `All (${notifications.length})` },
            { id: "UNREAD", label: `Unread (${unreadCount})` },
          ].map((tab) => {
            const active = filter === tab.id;
            return (
              <Pressable
                key={tab.id}
                onPress={() => setFilter(tab.id)}
                style={[
                  styles.filterTab,
                  {
                    backgroundColor: active ? colors.primary : colors.surface,
                    borderColor: active ? colors.primary : colors.border,
                  },
                ]}
              >
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: "700",
                    color: active ? "#FFFFFF" : colors.textSecondary,
                  }}
                >
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      )}

      {loading ? (
        <ListCardSkeleton count={4} />
      ) : visibleList.length === 0 ? (
        <EmptyState
          icon="bell-off-outline"
          title={filter === "UNREAD" ? "No unread notifications" : "All caught up!"}
          subtitle="Order updates, flash deals, and coupon alerts will appear here."
          actionLabel={filter === "UNREAD" ? "View All" : "Explore Store"}
          onAction={() =>
            filter === "UNREAD" ? setFilter("ALL") : navigation.navigate("Home")
          }
        />
      ) : (
        <FlatList
          data={visibleList}
          keyExtractor={(item, idx) =>
            String(item.recipient_id ?? item.notification_id ?? idx)
          }
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.listContent}
          onRefresh={() => fetchNotifications(true)}
          refreshing={refreshing}
          renderItem={({ item, index }) => (
            <NotifCard
              item={item}
              icon={getNotifIcon(item.type || "")}
              index={index}
              onPress={() => handlePressNotif(item)}
              onDelete={() => handleDelete(item)}
            />
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  markAllBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  markAllText: { fontSize: 12, fontWeight: "700" },
  filterBar: {
    flexDirection: "row",
    gap: 8,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 4,
  },
  filterTab: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1.2,
  },
  listContent: { padding: 14, paddingBottom: 32 },
  notifCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    gap: 12,
    overflow: "hidden",
    borderWidth: 1,
  },
  accentBar: {
    position: "absolute",
    left: 0,
    top: 0,
    bottom: 0,
    width: 4,
  },
  iconBox: {
    width: 46,
    height: 46,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  content: { flex: 1 },
  title: { fontSize: 14, fontWeight: "800", marginBottom: 3 },
  message: { fontSize: 13, lineHeight: 18 },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 6 },
  timeText: { fontSize: 11, fontWeight: "600" },
  newBadge: { paddingHorizontal: 6, paddingVertical: 1.5, borderRadius: 4 },
  newText: { color: "#FFFFFF", fontSize: 9, fontWeight: "900" },
  rightCol: { alignItems: "center", gap: 10 },
  unreadDot: { width: 9, height: 9, borderRadius: 5 },
  deleteBtn: { padding: 4 },
});
