import React, { useEffect, useState, useRef, useMemo, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  StatusBar,
  Pressable,
  TextInput,
  ScrollView,
  RefreshControl,
  Dimensions,
  Animated,
  Easing,
  Image,
  Keyboard,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons, Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import { api, getImageUrl } from "../../services/api/api";
import { useCart } from "../../context/CartContext";
import { useAuth } from "../../context/AuthContext";
import { useTheme } from "../../context/ThemeContext";
import { useToast } from "../../context/ToastContext";
import {
  getGreeting,
  buildOffersMap,
  getOfferForProduct,
  computeOfferPrice,
  getCategoryVisual,
} from "../../utils/productHelpers";
import ProductCard from "../../components/ProductCard";
import ProductDetailModal from "../../components/ProductDetailModal";
import StoreLocationModal from "../../components/StoreLocationModal";
import { ProductGridSkeleton } from "../../components/SkeletonLoader";
import EmptyState from "../../components/EmptyState";

const { width: SCREEN_WIDTH } = Dimensions.get("window");

const FALLBACK_BANNERS = [
  {
    id: "f1",
    headline: "Fresh Groceries\n& Daily Essentials",
    sub: "Hand-picked farm produce at best prices",
    tag: "EXPRESS 10 MINS",
    bg: "#0C8340",
  },
  {
    id: "f2",
    headline: "Midnight Cravings?\nSnacks & Drinks",
    sub: "Zero delivery fee on all store orders",
    tag: "FREE DELIVERY",
    bg: "#0369A1",
  },
  {
    id: "f3",
    headline: "Daily Dairy &\nFresh Bakery",
    sub: "Direct from local dark store cold chain",
    tag: "FARM FRESH",
    bg: "#065F46",
  },
];

const SEARCH_HINTS = [
  "Search 'Fresh Milk'...",
  "Search 'Tomatoes'...",
  "Search 'Crispy Chips'...",
  "Search 'Bakery Bread'...",
];

export default function HomeScreen({ navigation }) {
  const { colors, isDark, toggleTheme, shadows } = useTheme();
  const { showToast } = useToast();
  const { isLoggedIn, user } = useAuth();
  const {
    cart,
    updateCartQty,
    totalCartItems,
    selectedStore,
    setSelectedStore,
    wishlist,
    toggleWishlist,
    recentlyViewed,
    addRecentlyViewed,
    recentSearches,
    addRecentSearch,
    clearRecentSearches,
  } = useCart();

  const [search, setSearch] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [selectedSubcategory, setSelectedSubcategory] = useState("all");
  const [wishlistOnly, setWishlistOnly] = useState(false);

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [subcategories, setSubcategories] = useState([]);
  const [banners, setBanners] = useState(FALLBACK_BANNERS);
  const [activeBannerIndex, setActiveBannerIndex] = useState(0);
  const [offersMap, setOffersMap] = useState({});
  const [unreadNotifCount, setUnreadNotifCount] = useState(0);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);

  // Modals
  const [detailProduct, setDetailProduct] = useState(null);
  const [locationModalVisible, setLocationModalVisible] = useState(false);

  // Animated placeholders & UI
  const [hintIdx, setHintIdx] = useState(0);
  const hintFade = useRef(new Animated.Value(1)).current;
  const liveDotOpacity = useRef(new Animated.Value(1)).current;
  const cartBarY = useRef(new Animated.Value(100)).current;
  const cartBarOpacity = useRef(new Animated.Value(0)).current;
  const bannerScrollRef = useRef(null);
  const bannerTimer = useRef(null);

  const storeId = selectedStore?.id || 5;

  // Rotating animated search placeholder
  useEffect(() => {
    const interval = setInterval(() => {
      Animated.timing(hintFade, {
        toValue: 0,
        duration: 180,
        useNativeDriver: true,
      }).start(() => {
        setHintIdx((prev) => (prev + 1) % SEARCH_HINTS.length);
        Animated.timing(hintFade, {
          toValue: 1,
          duration: 220,
          useNativeDriver: true,
        }).start();
      });
    }, 2800);
    return () => clearInterval(interval);
  }, []);

  // LIVE dot blink
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(liveDotOpacity, { toValue: 0.25, duration: 700, useNativeDriver: true }),
        Animated.timing(liveDotOpacity, { toValue: 1, duration: 700, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, []);

  // Floating Cart Bar animation
  useEffect(() => {
    if (totalCartItems > 0) {
      Animated.parallel([
        Animated.spring(cartBarY, { toValue: 0, friction: 7, tension: 65, useNativeDriver: true }),
        Animated.timing(cartBarOpacity, { toValue: 1, duration: 220, useNativeDriver: true }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(cartBarY, { toValue: 100, duration: 220, useNativeDriver: true }),
        Animated.timing(cartBarOpacity, { toValue: 0, duration: 180, useNativeDriver: true }),
      ]).start();
    }
  }, [totalCartItems > 0]);

  const fetchAllHomeData = useCallback(
    async (isRefresh = false) => {
      try {
        if (isRefresh) setRefreshing(true);
        else setLoading(true);
        setErrorMsg(null);

        const [catRes, subRes, prodRes, bannerRes, offerRes] = await Promise.allSettled([
          api.get("/categories"),
          api.get("/subcategories"),
          api.get(`/products/store/${storeId}`),
          api.get("/banners/active"),
          api.get(`/offers?storeId=${storeId}&activeOnly=true`),
        ]);

        if (catRes.status === "fulfilled" && catRes.value.data?.success) {
          setCategories([
            { id: "all", name: "All" },
            ...(catRes.value.data.data || []).map((c) => ({
              id: String(c.id),
              name: c.name,
            })),
          ]);
        }

        if (subRes.status === "fulfilled" && subRes.value.data?.success) {
          setSubcategories(
            (subRes.value.data.data || []).map((s) => ({
              id: String(s.id),
              categoryId: String(s.category_id),
              name: s.name,
            }))
          );
        }

        if (prodRes.status === "fulfilled" && prodRes.value.data?.success) {
          const mapped = (prodRes.value.data.data || []).map((item) => ({
            id: item.variant_id,
            productId: item.id,
            name: item.name,
            description: item.description,
            detail: item.variant_name,
            price: parseFloat(item.price),
            sku: item.sku,
            availableQuantity: Number(item.available_quantity || 0),
            categoryId: String(item.subcategory_id),
            imageUrl: item.image_url || null,
          }));
          setProducts(mapped);
        } else if (prodRes.status === "rejected") {
          setErrorMsg("Could not connect to store catalog. Pull to retry.");
        }

        if (
          bannerRes.status === "fulfilled" &&
          bannerRes.value.data?.success &&
          bannerRes.value.data.data?.length > 0
        ) {
          const apiBanners = bannerRes.value.data.data.map((b, idx) => ({
            id: String(b.id),
            headline: b.title || "Special Offer",
            sub: b.redirect_type && b.redirect_type !== "NONE"
              ? `Explore ${b.redirect_type.toLowerCase()} deals`
              : "Fresh picks delivered in 10 mins",
            tag: b.redirect_type && b.redirect_type !== "NONE" ? b.redirect_type : "FEATURED",
            bg: ["#0C8340", "#0369A1", "#065F46", "#7C3AED"][idx % 4],
            imageUrl: b.image_url ? getImageUrl(b.image_url) : null,
            redirectType: b.redirect_type,
            redirectId: b.redirect_id,
          }));
          setBanners(apiBanners);
        } else {
          setBanners(FALLBACK_BANNERS);
        }

        if (offerRes.status === "fulfilled" && offerRes.value.data?.success) {
          setOffersMap(buildOffersMap(offerRes.value.data.data || []));
        } else {
          setOffersMap({});
        }
      } catch (err) {
        setErrorMsg("Unable to load products right now.");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [storeId]
  );

  useEffect(() => {
    fetchAllHomeData(false);
  }, [fetchAllHomeData]);

  // Fetch unread notification count (fixes backend field `data.unreadCount`)
  const fetchUnreadCount = useCallback(async () => {
    if (!isLoggedIn) {
      setUnreadNotifCount(0);
      return;
    }
    try {
      const res = await api.get("/notifications/unread-count");
      if (res.data?.success) {
        const count =
          res.data.data?.unreadCount ??
          res.data.data?.count ??
          res.data.unreadCount ??
          0;
        setUnreadNotifCount(Number(count) || 0);
      }
    } catch (err) {
      console.log("Notif count:", err.response?.data?.message || err.message);
    }
  }, [isLoggedIn]);

  useEffect(() => {
    fetchUnreadCount();
    const unsubscribe = navigation.addListener("focus", fetchUnreadCount);
    return unsubscribe;
  }, [navigation, fetchUnreadCount]);

  // Banner auto-scroll
  useEffect(() => {
    if (banners.length <= 1) return;
    bannerTimer.current = setInterval(() => {
      setActiveBannerIndex((prev) => {
        const next = (prev + 1) % banners.length;
        bannerScrollRef.current?.scrollTo({
          x: next * (SCREEN_WIDTH - 32),
          animated: true,
        });
        return next;
      });
    }, 3800);
    return () => clearInterval(bannerTimer.current);
  }, [banners.length]);

  // Map subcategoryId -> categoryId
  const subcategoryToCategory = useMemo(() => {
    const map = {};
    subcategories.forEach((s) => {
      map[s.id] = s.categoryId;
    });
    return map;
  }, [subcategories]);

  // Subcategories visible for currently selected parent category
  const visibleSubcategories = useMemo(() => {
    if (selectedCategory === "all") return [];
    return subcategories.filter((s) => s.categoryId === selectedCategory);
  }, [subcategories, selectedCategory]);

  // Reset subcategory when parent category changes
  useEffect(() => {
    setSelectedSubcategory("all");
  }, [selectedCategory]);

  // Filtered products
  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      const parentCatId = subcategoryToCategory[p.categoryId];
      const matchesCategory =
        selectedCategory === "all" || parentCatId === selectedCategory;
      const matchesSub =
        selectedSubcategory === "all" || p.categoryId === selectedSubcategory;
      const matchesSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        (p.detail || "").toLowerCase().includes(q) ||
        (p.description || "").toLowerCase().includes(q);
      const matchesWishlist = !wishlistOnly || !!wishlist[p.id];
      return matchesCategory && matchesSub && matchesSearch && matchesWishlist;
    });
  }, [
    products,
    subcategoryToCategory,
    selectedCategory,
    selectedSubcategory,
    search,
    wishlistOnly,
    wishlist,
  ]);

  // Products with active offers -> Deals rail
  const dealProducts = useMemo(() => {
    return products.filter((p) => !!getOfferForProduct(offersMap, p)).slice(0, 10);
  }, [products, offersMap]);

  // Featured / Recommended rail
  const featuredProducts = useMemo(() => {
    return products.slice(0, 8);
  }, [products]);

  // Popular search suggestions derived from live products
  const popularSuggestions = useMemo(() => {
    const names = products.slice(0, 6).map((p) => p.name.split(" ").slice(0, 2).join(" "));
    return Array.from(new Set(names));
  }, [products]);

  // Cart live subtotal with offers applied
  const cartTotalAmount = useMemo(() => {
    return products.reduce((sum, p) => {
      const qty = cart[p.id] || 0;
      if (qty <= 0) return sum;
      const offer = getOfferForProduct(offersMap, p);
      const { finalPrice } = computeOfferPrice(p.price, offer);
      return sum + finalPrice * qty;
    }, 0);
  }, [products, cart, offersMap]);

  // Handlers
  const handleAddItem = (product) => {
    const current = cart[product.id] || 0;
    if (current >= product.availableQuantity) {
      showToast(`Only ${product.availableQuantity} left in stock`, "info");
      return;
    }
    updateCartQty(product.id, 1, product.availableQuantity);
    if (current === 0) {
      showToast(`Added ${product.name} to cart`, "success", 1500);
    }
  };

  const handleRemoveItem = (product) => {
    updateCartQty(product.id, -1, product.availableQuantity);
  };

  const handleToggleWishlist = (product) => {
    const next = !wishlist[product.id];
    toggleWishlist(product.id);
    showToast(
      next ? `Saved ${product.name} to wishlist` : `Removed from wishlist`,
      "info",
      1400
    );
  };

  const handleOpenProduct = (product) => {
    addRecentlyViewed(product);
    setDetailProduct(product);
  };

  const handleBannerPress = (banner) => {
    if (banner.redirectType === "CATEGORY" && banner.redirectId) {
      setSelectedCategory(String(banner.redirectId));
    } else if (banner.redirectType === "PRODUCT" && banner.redirectId) {
      const match = products.find((p) => String(p.productId) === String(banner.redirectId));
      if (match) handleOpenProduct(match);
    } else if (banner.redirectType === "OFFER") {
      showToast("Showing best active store deals!", "info");
    }
  };

  const handleSubmitSearch = (term) => {
    const query = (term ?? search).trim();
    if (query) {
      addRecentSearch(query);
      setSearch(query);
    }
    setSearchFocused(false);
    Keyboard.dismiss();
  };

  const firstName = user?.name ? user.name.split(" ")[0] : null;
  const isFiltering =
    search.trim().length > 0 || selectedCategory !== "all" || wishlistOnly;

  return (
    <SafeAreaView edges={["top"]} style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <StatusBar barStyle={colors.statusBarStyle} backgroundColor={colors.surface} />

      {/* ── Top Header & Location Bar ── */}
      <View style={[styles.topHeader, { backgroundColor: colors.surface, borderBottomColor: colors.borderSubtle }]}>
        <Pressable
          onPress={() => setLocationModalVisible(true)}
          style={styles.locationBlock}
          accessibilityLabel="Change delivery location or store"
        >
          <View style={styles.etaBadgeRow}>
            <View style={[styles.etaBadge, { backgroundColor: colors.primarySoft }]}>
              <Ionicons name="flash" size={11} color={colors.primary} />
              <Text style={[styles.etaBadgeText, { color: colors.primary }]}>
                {selectedStore?.delivery_time_mins || 10} MINS
              </Text>
            </View>
            <Text style={[styles.greetingText, { color: colors.textMuted }]} numberOfLines={1}>
              {getGreeting()}
              {firstName ? `, ${firstName}` : ""}
            </Text>
          </View>

          <View style={styles.locationRow}>
            <Ionicons name="location-sharp" size={16} color={colors.primary} />
            <Text style={[styles.locationTitle, { color: colors.text }]} numberOfLines={1}>
              {selectedStore?.name || "Sakshi Grocery Store"} ({selectedStore?.pincode || "411001"})
            </Text>
            <Ionicons name="chevron-down" size={14} color={colors.textSecondary} />
          </View>
        </Pressable>

        {/* Header Action Icons */}
        <View style={styles.headerActions}>
          {/* Theme Toggle */}
          <Pressable
            onPress={toggleTheme}
            style={[styles.iconBtn, { backgroundColor: colors.surfaceAlt }]}
            accessibilityLabel="Toggle dark or light theme"
          >
            <Ionicons
              name={isDark ? "sunny-outline" : "moon-outline"}
              size={18}
              color={colors.textSecondary}
            />
          </Pressable>

          {/* Notifications */}
          <Pressable
            style={[styles.iconBtn, { backgroundColor: colors.surfaceAlt }]}
            onPress={() =>
              isLoggedIn
                ? navigation.navigate("Notifications")
                : navigation.navigate("Login")
            }
            accessibilityLabel="Notifications"
          >
            <Ionicons name="notifications-outline" size={20} color={colors.textSecondary} />
            {isLoggedIn && unreadNotifCount > 0 && (
              <View style={[styles.notifBadge, { borderColor: colors.surface }]}>
                <Text style={styles.notifBadgeText}>
                  {unreadNotifCount > 9 ? "9+" : unreadNotifCount}
                </Text>
              </View>
            )}
          </Pressable>

          {/* Profile / Login */}
          <Pressable
            style={[styles.profileBtn, { backgroundColor: colors.surfaceAlt }]}
            onPress={() =>
              isLoggedIn ? navigation.navigate("Profile") : navigation.navigate("Login")
            }
            accessibilityLabel="Profile or sign in"
          >
            {isLoggedIn ? (
              <View style={[styles.avatarCircle, { backgroundColor: colors.primary }]}>
                <Text style={styles.avatarText}>
                  {user?.name?.charAt(0).toUpperCase() || "U"}
                </Text>
              </View>
            ) : (
              <Feather name="user" size={19} color={colors.textSecondary} />
            )}
          </Pressable>
        </View>
      </View>

      {/* ── Sticky Search Bar ── */}
      <View style={[styles.searchSection, { backgroundColor: colors.surface }]}>
        <View
          style={[
            styles.searchBar,
            {
              backgroundColor: colors.background,
              borderColor: searchFocused ? colors.primary : colors.border,
            },
          ]}
        >
          <Feather name="search" size={17} color={searchFocused ? colors.primary : colors.textMuted} />
          <View style={styles.searchInputWrap}>
            {search.length === 0 && (
              <Animated.Text
                pointerEvents="none"
                style={[
                  styles.animatedPlaceholder,
                  { color: colors.textMuted, opacity: hintFade },
                ]}
              >
                {SEARCH_HINTS[hintIdx]}
              </Animated.Text>
            )}
            <TextInput
              style={[styles.searchInput, { color: colors.text }]}
              value={search}
              onChangeText={setSearch}
              onFocus={() => setSearchFocused(true)}
              onSubmitEditing={() => handleSubmitSearch()}
              returnKeyType="search"
              autoCorrect={false}
            />
          </View>
          {search.length > 0 ? (
            <Pressable onPress={() => setSearch("")} hitSlop={8}>
              <View style={[styles.clearBtn, { backgroundColor: colors.border }]}>
                <Ionicons name="close" size={13} color={colors.textSecondary} />
              </View>
            </Pressable>
          ) : (
            searchFocused && (
              <Pressable onPress={() => { setSearchFocused(false); Keyboard.dismiss(); }}>
                <Text style={[styles.cancelSearchText, { color: colors.primary }]}>Done</Text>
              </Pressable>
            )
          )}
        </View>

        {/* Search Suggestions Panel */}
        {searchFocused && search.trim().length === 0 && (
          <View
            style={[
              styles.searchPanel,
              shadows.md,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            {recentSearches.length > 0 && (
              <View style={{ marginBottom: 12 }}>
                <View style={styles.searchPanelHeader}>
                  <Text style={[styles.searchPanelTitle, { color: colors.textMuted }]}>
                    RECENT SEARCHES
                  </Text>
                  <Pressable onPress={clearRecentSearches}>
                    <Text style={{ fontSize: 11, fontWeight: "700", color: colors.danger }}>
                      Clear
                    </Text>
                  </Pressable>
                </View>
                <View style={styles.chipsWrap}>
                  {recentSearches.map((term) => (
                    <Pressable
                      key={term}
                      onPress={() => handleSubmitSearch(term)}
                      style={[
                        styles.searchChip,
                        { backgroundColor: colors.background, borderColor: colors.border },
                      ]}
                    >
                      <Feather name="clock" size={11} color={colors.textMuted} />
                      <Text style={[styles.searchChipText, { color: colors.textSecondary }]}>
                        {term}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            )}

            {popularSuggestions.length > 0 && (
              <View>
                <Text style={[styles.searchPanelTitle, { color: colors.textMuted, marginBottom: 8 }]}>
                  POPULAR IN STORE
                </Text>
                <View style={styles.chipsWrap}>
                  {popularSuggestions.map((term) => (
                    <Pressable
                      key={term}
                      onPress={() => handleSubmitSearch(term)}
                      style={[
                        styles.searchChip,
                        { backgroundColor: colors.primarySoft, borderColor: colors.primaryBorder },
                      ]}
                    >
                      <Ionicons name="trending-up" size={12} color={colors.primary} />
                      <Text style={[styles.searchChipText, { color: colors.primary }]}>
                        {term}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            )}
          </View>
        )}
      </View>

      {/* ── Main Content ── */}
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              fetchAllHomeData(true);
              fetchUnreadCount();
            }}
            colors={[colors.primary]}
            tintColor={colors.primary}
          />
        }
      >
        {/* Live Store Status Pill */}
        <Pressable
          onPress={() => setLocationModalVisible(true)}
          style={[
            styles.storeStrip,
            { backgroundColor: colors.primarySoft, borderColor: colors.primaryBorder },
          ]}
        >
          <MaterialCommunityIcons name="storefront-outline" size={16} color={colors.primary} />
          <Text style={[styles.storeStripText, { color: colors.text }]} numberOfLines={1}>
            Live inventory from <Text style={{ fontWeight: "800" }}>{selectedStore?.name}</Text>
          </Text>
          <View style={[styles.livePill, { backgroundColor: colors.surface }]}>
            <Animated.View
              style={[
                styles.liveDot,
                { backgroundColor: colors.primary, opacity: liveDotOpacity },
              ]}
            />
            <Text style={[styles.liveText, { color: colors.primary }]}>LIVE</Text>
          </View>
        </Pressable>

        {/* Promotional Banners Carousel (Hidden when actively searching) */}
        {!isFiltering && (
          <View style={styles.bannerWrap}>
            <ScrollView
              ref={bannerScrollRef}
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              decelerationRate="fast"
              snapToInterval={SCREEN_WIDTH - 32}
              onMomentumScrollEnd={(e) => {
                const idx = Math.round(
                  e.nativeEvent.contentOffset.x / (SCREEN_WIDTH - 32)
                );
                setActiveBannerIndex(idx);
              }}
            >
              {banners.map((banner) => (
                <Pressable
                  key={banner.id}
                  onPress={() => handleBannerPress(banner)}
                  style={[
                    styles.bannerCard,
                    shadows.md,
                    { backgroundColor: banner.bg, width: SCREEN_WIDTH - 32 },
                  ]}
                >
                  {banner.imageUrl ? (
                    <>
                      <Image
                        source={{ uri: banner.imageUrl }}
                        style={styles.bannerBgImg}
                        resizeMode="cover"
                      />
                      <View style={styles.bannerOverlay} />
                    </>
                  ) : (
                    <>
                      <View style={styles.bannerShape1} />
                      <View style={styles.bannerShape2} />
                    </>
                  )}
                  <View style={styles.bannerContent}>
                    <View style={styles.bannerTag}>
                      <Ionicons name="sparkles" size={10} color="#FEF08A" />
                      <Text style={styles.bannerTagText}>{banner.tag}</Text>
                    </View>
                    <Text style={styles.bannerHeadline} numberOfLines={2}>
                      {banner.headline}
                    </Text>
                    {!!banner.sub && (
                      <Text style={styles.bannerSub} numberOfLines={1}>
                        {banner.sub}
                      </Text>
                    )}
                    <View style={styles.bannerCta}>
                      <Text style={styles.bannerCtaText}>SHOP NOW</Text>
                      <Feather name="arrow-right" size={12} color="#0C8340" />
                    </View>
                  </View>
                  {!banner.imageUrl && (
                    <View style={styles.bannerArt}>
                      <MaterialCommunityIcons name="basket-fill" size={54} color="rgba(255,255,255,0.9)" />
                    </View>
                  )}
                </Pressable>
              ))}
            </ScrollView>

            {banners.length > 1 && (
              <View style={styles.dotsRow}>
                {banners.map((_, idx) => (
                  <View
                    key={idx}
                    style={[
                      styles.dot,
                      {
                        backgroundColor:
                          idx === activeBannerIndex ? colors.primary : colors.border,
                        width: idx === activeBannerIndex ? 18 : 6,
                      },
                    ]}
                  />
                ))}
              </View>
            )}
          </View>
        )}

        {/* Categories Strip */}
        <View style={styles.sectionHeader}>
          <View>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Shop by Category</Text>
            <Text style={[styles.sectionSub, { color: colors.textMuted }]}>
              Fresh everyday essentials
            </Text>
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <Pressable
              onPress={() => setWishlistOnly((v) => !v)}
              style={[
                styles.wishlistFilterBtn,
                {
                  backgroundColor: wishlistOnly ? colors.dangerSoft : colors.surface,
                  borderColor: wishlistOnly ? colors.danger : colors.border,
                },
              ]}
            >
              <Ionicons
                name={wishlistOnly ? "heart" : "heart-outline"}
                size={13}
                color={wishlistOnly ? colors.danger : colors.textSecondary}
              />
              <Text
                style={{
                  fontSize: 11,
                  fontWeight: "700",
                  color: wishlistOnly ? colors.danger : colors.textSecondary,
                }}
              >
                Saved
              </Text>
            </Pressable>
            {selectedCategory !== "all" && (
              <Pressable onPress={() => setSelectedCategory("all")}>
                <Text style={[styles.seeAll, { color: colors.primary }]}>All</Text>
              </Pressable>
            )}
          </View>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categoryScroll}
        >
          {categories.map((cat) => {
            const isSelected = selectedCategory === cat.id;
            const vis = getCategoryVisual(cat.name);
            return (
              <Pressable
                key={cat.id}
                onPress={() => setSelectedCategory(cat.id)}
                style={styles.catCard}
              >
                <View
                  style={[
                    styles.catIconBox,
                    {
                      backgroundColor: isDark
                        ? isSelected
                          ? colors.primarySoft
                          : colors.surface
                        : isSelected
                        ? vis.activeBg
                        : vis.bg,
                      borderColor: isSelected ? colors.primary : colors.borderSubtle,
                      borderWidth: isSelected ? 2 : 1,
                    },
                  ]}
                >
                  <MaterialCommunityIcons
                    name={vis.icon}
                    size={24}
                    color={isSelected ? colors.primary : vis.color}
                  />
                </View>
                <Text
                  style={[
                    styles.catName,
                    {
                      color: isSelected ? colors.primary : colors.textSecondary,
                      fontWeight: isSelected ? "800" : "600",
                    },
                  ]}
                  numberOfLines={2}
                >
                  {cat.name}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Subcategory Pills when a category is active */}
        {visibleSubcategories.length > 0 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.subCatScroll}
          >
            <Pressable
              onPress={() => setSelectedSubcategory("all")}
              style={[
                styles.subCatPill,
                {
                  backgroundColor:
                    selectedSubcategory === "all" ? colors.primary : colors.surface,
                  borderColor:
                    selectedSubcategory === "all" ? colors.primary : colors.border,
                },
              ]}
            >
              <Text
                style={[
                  styles.subCatText,
                  { color: selectedSubcategory === "all" ? "#FFFFFF" : colors.textSecondary },
                ]}
              >
                All Subcategories
              </Text>
            </Pressable>
            {visibleSubcategories.map((sub) => {
              const active = selectedSubcategory === sub.id;
              return (
                <Pressable
                  key={sub.id}
                  onPress={() => setSelectedSubcategory(sub.id)}
                  style={[
                    styles.subCatPill,
                    {
                      backgroundColor: active ? colors.primary : colors.surface,
                      borderColor: active ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.subCatText,
                      { color: active ? "#FFFFFF" : colors.textSecondary },
                    ]}
                  >
                    {sub.name}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        )}

        {/* Active Deals Horizontal Rail */}
        {!isFiltering && !loading && dealProducts.length > 0 && (
          <View style={styles.railSection}>
            <View style={styles.sectionHeader}>
              <View>
                <Text style={[styles.sectionTitle, { color: colors.text }]}>
                  🏷️ Hot Store Deals
                </Text>
                <Text style={[styles.sectionSub, { color: colors.textMuted }]}>
                  Limited-time offers in your store
                </Text>
              </View>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.railScroll}
            >
              {dealProducts.map((product, index) => (
                <ProductCard
                  key={`deal_${product.id}`}
                  product={product}
                  qty={cart[product.id] || 0}
                  offersMap={offersMap}
                  isWishlisted={!!wishlist[product.id]}
                  onToggleWishlist={handleToggleWishlist}
                  onAdd={handleAddItem}
                  onRemove={handleRemoveItem}
                  onPress={handleOpenProduct}
                  index={index}
                  variant="horizontal"
                />
              ))}
            </ScrollView>
          </View>
        )}

        {/* Recently Viewed Rail */}
        {!isFiltering && !loading && recentlyViewed.length > 0 && (
          <View style={styles.railSection}>
            <View style={styles.sectionHeader}>
              <View>
                <Text style={[styles.sectionTitle, { color: colors.text }]}>
                  👀 Recently Viewed
                </Text>
                <Text style={[styles.sectionSub, { color: colors.textMuted }]}>
                  Pick up where you left off
                </Text>
              </View>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.railScroll}
            >
              {recentlyViewed.map((product, index) => (
                <ProductCard
                  key={`recent_${product.id}`}
                  product={product}
                  qty={cart[product.id] || 0}
                  offersMap={offersMap}
                  isWishlisted={!!wishlist[product.id]}
                  onToggleWishlist={handleToggleWishlist}
                  onAdd={handleAddItem}
                  onRemove={handleRemoveItem}
                  onPress={handleOpenProduct}
                  index={index}
                  variant="horizontal"
                />
              ))}
            </ScrollView>
          </View>
        )}

        {/* Featured / Best-Selling Rail */}
        {!isFiltering && !loading && featuredProducts.length > 2 && (
          <View style={styles.railSection}>
            <View style={styles.sectionHeader}>
              <View>
                <Text style={[styles.sectionTitle, { color: colors.text }]}>
                  ⚡ Featured & Bestsellers
                </Text>
                <Text style={[styles.sectionSub, { color: colors.textMuted }]}>
                  Most ordered groceries today
                </Text>
              </View>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.railScroll}
            >
              {featuredProducts.map((product, index) => (
                <ProductCard
                  key={`feat_${product.id}`}
                  product={product}
                  qty={cart[product.id] || 0}
                  offersMap={offersMap}
                  isWishlisted={!!wishlist[product.id]}
                  onToggleWishlist={handleToggleWishlist}
                  onAdd={handleAddItem}
                  onRemove={handleRemoveItem}
                  onPress={handleOpenProduct}
                  index={index}
                  variant="horizontal"
                />
              ))}
            </ScrollView>
          </View>
        )}

        {/* All Products / Search Results Header */}
        <View style={styles.sectionHeader}>
          <View>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              {search.trim()
                ? `Results for "${search.trim()}"`
                : wishlistOnly
                ? "Saved Products"
                : "In-Stock Near You"}
            </Text>
            <Text style={[styles.sectionSub, { color: colors.textMuted }]}>
              {filteredProducts.length} items ready for 10-min delivery
            </Text>
          </View>
        </View>

        {/* Product Grid */}
        {loading ? (
          <ProductGridSkeleton count={4} />
        ) : errorMsg ? (
          <EmptyState
            icon="wifi-off"
            iconColor={colors.danger}
            title="Connection Issue"
            subtitle={errorMsg}
            actionLabel="Retry"
            onAction={() => fetchAllHomeData(false)}
          />
        ) : filteredProducts.length === 0 ? (
          <EmptyState
            icon={wishlistOnly ? "heart-outline" : "magnify"}
            title={wishlistOnly ? "No saved items yet" : "No matching products"}
            subtitle={
              wishlistOnly
                ? "Tap the heart icon on any product to save it here."
                : "Try searching for something else or resetting category filters."
            }
            actionLabel="Show All Products"
            onAction={() => {
              setSearch("");
              setSelectedCategory("all");
              setSelectedSubcategory("all");
              setWishlistOnly(false);
            }}
          />
        ) : (
          <View style={styles.productGrid}>
            {filteredProducts.map((product, index) => (
              <ProductCard
                key={product.id}
                product={product}
                qty={cart[product.id] || 0}
                offersMap={offersMap}
                isWishlisted={!!wishlist[product.id]}
                onToggleWishlist={handleToggleWishlist}
                onAdd={handleAddItem}
                onRemove={handleRemoveItem}
                onPress={handleOpenProduct}
                index={index}
                variant="grid"
              />
            ))}
          </View>
        )}
      </ScrollView>

      {/* ── Floating Cart Bar ── */}
      {totalCartItems > 0 && (
        <Animated.View
          style={[
            styles.floatingCartWrap,
            shadows.primary,
            { opacity: cartBarOpacity, transform: [{ translateY: cartBarY }] },
          ]}
        >
          <Pressable
            onPress={() => navigation.navigate("Cart")}
            style={[styles.floatingCartInner, { backgroundColor: colors.primary }]}
          >
            <View style={styles.floatingCartLeft}>
              <View style={styles.cartQtyBox}>
                <Text style={[styles.cartQtyText, { color: colors.primary }]}>
                  {totalCartItems}
                </Text>
              </View>
              <View>
                <Text style={styles.cartSummaryLabel}>
                  {totalCartItems} {totalCartItems === 1 ? "item" : "items"} · ₹
                  {cartTotalAmount.toFixed(0)}
                </Text>
                <Text style={styles.cartSubNote}>Free 10-min express delivery</Text>
              </View>
            </View>

            <View style={styles.floatingCartRight}>
              <Text style={styles.viewCartText}>View Cart</Text>
              <Feather name="arrow-right" size={16} color="#FFFFFF" />
            </View>
          </Pressable>
        </Animated.View>
      )}

      {/* Product Detail Bottom Sheet Modal */}
      <ProductDetailModal
        visible={!!detailProduct}
        product={detailProduct}
        onClose={() => setDetailProduct(null)}
        qty={detailProduct ? cart[detailProduct.id] || 0 : 0}
        offersMap={offersMap}
        isWishlisted={detailProduct ? !!wishlist[detailProduct.id] : false}
        onToggleWishlist={handleToggleWishlist}
        onAdd={handleAddItem}
        onRemove={handleRemoveItem}
      />

      {/* Store & Location Selector Modal */}
      <StoreLocationModal
        visible={locationModalVisible}
        selectedStore={selectedStore}
        onSelectStore={setSelectedStore}
        onClose={() => setLocationModalVisible(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  topHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  locationBlock: { flex: 1, marginRight: 10 },
  etaBadgeRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 3 },
  etaBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  etaBadgeText: { fontSize: 10, fontWeight: "900", letterSpacing: 0.4 },
  greetingText: { fontSize: 11.5, fontWeight: "600", flexShrink: 1 },
  locationRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  locationTitle: { fontSize: 14.5, fontWeight: "800", flexShrink: 1, letterSpacing: -0.2 },

  headerActions: { flexDirection: "row", alignItems: "center", gap: 8 },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  notifBadge: {
    position: "absolute",
    top: -3,
    right: -3,
    backgroundColor: "#EF4444",
    borderRadius: 9,
    minWidth: 17,
    height: 17,
    paddingHorizontal: 4,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
  },
  notifBadgeText: { color: "#FFFFFF", fontSize: 9, fontWeight: "900" },
  profileBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarCircle: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { color: "#FFFFFF", fontSize: 14, fontWeight: "800" },

  // Search
  searchSection: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 10,
    zIndex: 20,
  },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    height: 46,
    borderRadius: 14,
    borderWidth: 1.3,
    paddingHorizontal: 14,
  },
  searchInputWrap: { flex: 1, justifyContent: "center" },
  animatedPlaceholder: {
    position: "absolute",
    left: 0,
    fontSize: 13.5,
    fontWeight: "500",
  },
  searchInput: { fontSize: 14, fontWeight: "600", paddingVertical: 8 },
  clearBtn: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  cancelSearchText: { fontSize: 13, fontWeight: "700" },

  searchPanel: {
    marginTop: 8,
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
  },
  searchPanelHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  searchPanelTitle: { fontSize: 10.5, fontWeight: "800", letterSpacing: 0.6 },
  chipsWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  searchChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  searchChipText: { fontSize: 12, fontWeight: "600" },

  scrollContent: { paddingBottom: 110, paddingTop: 10 },

  // Store strip
  storeStrip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginHorizontal: 16,
    marginBottom: 14,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
    borderWidth: 1,
  },
  storeStripText: { flex: 1, fontSize: 12, fontWeight: "500" },
  livePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  liveDot: { width: 6, height: 6, borderRadius: 3 },
  liveText: { fontSize: 9.5, fontWeight: "900", letterSpacing: 0.5 },

  // Banners
  bannerWrap: { marginHorizontal: 16, marginBottom: 18 },
  bannerCard: {
    height: 158,
    borderRadius: 22,
    padding: 18,
    flexDirection: "row",
    overflow: "hidden",
    position: "relative",
  },
  bannerBgImg: { ...StyleSheet.absoluteFillObject },
  bannerOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(15, 23, 42, 0.48)",
  },
  bannerShape1: {
    position: "absolute",
    right: -35,
    top: -35,
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: "rgba(255,255,255,0.13)",
  },
  bannerShape2: {
    position: "absolute",
    right: 35,
    bottom: -55,
    width: 130,
    height: 130,
    borderRadius: 65,
    backgroundColor: "rgba(255,255,255,0.08)",
  },
  bannerContent: { flex: 1, zIndex: 2, justifyContent: "space-between" },
  bannerTag: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    alignSelf: "flex-start",
    backgroundColor: "rgba(0,0,0,0.28)",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  bannerTagText: { color: "#FEF08A", fontSize: 9.5, fontWeight: "900", letterSpacing: 0.5 },
  bannerHeadline: { color: "#FFFFFF", fontSize: 19, fontWeight: "900", lineHeight: 24 },
  bannerSub: { color: "rgba(255,255,255,0.88)", fontSize: 11.5, fontWeight: "500" },
  bannerCta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    alignSelf: "flex-start",
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  bannerCtaText: { color: "#0C8340", fontSize: 11, fontWeight: "900" },
  bannerArt: { width: 76, alignItems: "center", justifyContent: "center", zIndex: 2 },
  dotsRow: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 5,
    marginTop: 8,
  },
  dot: { height: 5, borderRadius: 3 },

  // Sections
  sectionHeader: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    marginBottom: 10,
  },
  sectionTitle: { fontSize: 17, fontWeight: "800", letterSpacing: -0.3 },
  sectionSub: { fontSize: 11.5, marginTop: 1, fontWeight: "500" },
  seeAll: { fontSize: 13, fontWeight: "800" },
  wishlistFilterBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },

  // Categories
  categoryScroll: { paddingHorizontal: 12, paddingBottom: 14, gap: 6 },
  catCard: { width: 74, alignItems: "center", paddingHorizontal: 4 },
  catIconBox: {
    width: 58,
    height: 58,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 6,
  },
  catName: { fontSize: 11, textAlign: "center", lineHeight: 14 },

  subCatScroll: { paddingHorizontal: 16, paddingBottom: 14, gap: 8 },
  subCatPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  subCatText: { fontSize: 12, fontWeight: "700" },

  railSection: { marginBottom: 18 },
  railScroll: { paddingHorizontal: 16, paddingVertical: 4 },

  productGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    rowGap: 14,
  },

  // Floating Cart Bar
  floatingCartWrap: {
    position: "absolute",
    left: 16,
    right: 16,
    bottom: 16,
    borderRadius: 18,
  },
  floatingCartInner: {
    borderRadius: 18,
    paddingVertical: 13,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  floatingCartLeft: { flexDirection: "row", alignItems: "center", gap: 12 },
  cartQtyBox: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },
  cartQtyText: { fontSize: 14, fontWeight: "900" },
  cartSummaryLabel: { color: "#FFFFFF", fontSize: 14, fontWeight: "800" },
  cartSubNote: { color: "rgba(255,255,255,0.85)", fontSize: 11, fontWeight: "500" },
  floatingCartRight: { flexDirection: "row", alignItems: "center", gap: 5 },
  viewCartText: { color: "#FFFFFF", fontSize: 14, fontWeight: "800" },
});
