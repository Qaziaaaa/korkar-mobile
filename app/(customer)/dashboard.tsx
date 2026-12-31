import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useFocusEffect, useRouter } from "expo-router";
import {
  ArrowRight,
  BadgeCheck,
  Banknote,
  Bell,
  Briefcase,
  Brush,
  Bug,
  Camera,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Droplets,
  Flame,
  Hammer,
  Layers,
  MapPin,
  Menu,
  MessageSquare,
  Navigation,
  PaintRoller,
  Phone,
  Plug,
  Search,
  SearchX,
  ShieldCheck,
  Snowflake,
  Sprout,
  Sun,
  Thermometer,
  Truck,
  Wrench,
  X,
} from "lucide-react-native";
import {
  BackHandler,
  Linking,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  ToastAndroid,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { CustomerArrivalOtpModal } from "@/components/customer/customer-arrival-otp-modal";
import { CustomerDrawer } from "@/components/customer/customer-drawer";
import { NotificationsModal } from "@/components/customer/notifications-modal";
import {
  fetchCategories,
  fetchCustomerNotifications,
  fetchCustomerVisits,
} from "@/features/customer/customer-api";
import { getAccessToken } from "@/lib/auth-storage";
import { formatRs } from "@/lib/money";
import { Shadows } from "@/theme/colors";

function pickServiceIcon(name: string) {
  const n = name.toLowerCase();
  if (n.includes("electri")) return Plug;
  if (n.includes("plumb")) return Wrench;
  if (n.includes("ac") || n.includes("cool") || n.includes("hvac") || n.includes("fridge"))
    return Snowflake;
  if (n.includes("clean")) return Brush;
  if (n.includes("paint")) return PaintRoller;
  if (n.includes("carpent") || n.includes("wood")) return Hammer;
  if (n.includes("mason") || n.includes("tile")) return Layers;
  if (n.includes("pest")) return Bug;
  if (n.includes("solar")) return Sun;
  if (n.includes("cctv") || n.includes("camera")) return Camera;
  if (n.includes("weld")) return Flame;
  if (n.includes("garden")) return Sprout;
  if (n.includes("mov") || n.includes("shift")) return Truck;
  if (n.includes("geyser") || n.includes("water heat")) return Thermometer;
  if (n.includes("tank")) return Droplets;
  return Briefcase;
}

const DEFAULT_CATEGORIES = [
  { id: "plumbing", name: "Plumbing" },
  { id: "electrical", name: "Electrical" },
  { id: "ac", name: "AC & Refrigeration" },
  { id: "carpentry", name: "Carpentry" },
  { id: "painting", name: "Painting" },
  { id: "cleaning", name: "Cleaning" },
  { id: "masonry", name: "Masonry" },
  { id: "pest", name: "Pest Control" },
  { id: "handyman", name: "General Handyman" },
  { id: "solar", name: "Solar & UPS" },
  { id: "cctv", name: "CCTV & Security" },
  { id: "welder", name: "Welder" },
  { id: "gardener", name: "Gardener (Mali)" },
  { id: "movers", name: "Movers & Packers" },
];

interface ActiveVisitRow {
  id: string;
  jobId?: string;
  status?: string;
  arrivalOtp?: string;
  visitCharges?: number;
  customerArea?: string;
  etaMinutes?: number;
  remainingDistanceKm?: number;
  job?: { id?: string; title?: string; area?: string; visitCharge?: number };
  worker?: { name?: string; phone?: string };
}

export default function CustomerDashboardScreen() {
  const router = useRouter();
  const { width: windowWidth } = useWindowDimensions();
  const carouselRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [showAll, setShowAll] = useState(false);
  const [carouselIndex, setCarouselIndex] = useState(0);
  const [otpModalVisit, setOtpModalVisit] = useState<ActiveVisitRow | null>(null);

  const { data: apiCategories = [], refetch, isRefetching } = useQuery({
    queryKey: ["categories"],
    queryFn: fetchCategories,
  });

  const isCustomerSignedIn = Boolean(getAccessToken("CUSTOMER"));
  const lastBackPressRef = useRef(0);

  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== "android") return;
      const onBackPress = () => {
        const now = Date.now();
        if (now - lastBackPressRef.current < 2000) {
          return false;
        }
        lastBackPressRef.current = now;
        ToastAndroid.show("Press back again to exit", ToastAndroid.SHORT);
        return true;
      };
      const sub = BackHandler.addEventListener("hardwareBackPress", onBackPress);
      return () => sub.remove();
    }, [])
  );

  const { data: visits = [] } = useQuery({
    queryKey: ["customer", "visits"],
    queryFn: fetchCustomerVisits,
    enabled: isCustomerSignedIn,
  });

  const { data: notifications = [] } = useQuery({
    queryKey: ["customer", "notifications"],
    queryFn: fetchCustomerNotifications,
    enabled: isCustomerSignedIn,
  });

  const unreadCount = notifications.filter((n) => !(n.isRead ?? n.read)).length;
  const categories = apiCategories.length > 0 ? apiCategories : DEFAULT_CATEGORIES;

  const filteredCategories = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return categories;
    return categories.filter((c) => c.name.toLowerCase().includes(q));
  }, [categories, searchQuery]);

  const isSearching = searchQuery.trim().length > 0;
  const displayedCategories =
    isSearching || showAll ? filteredCategories : filteredCategories.slice(0, 12);

  const activeVisits = (visits as ActiveVisitRow[]).filter(
    (v) => v.status !== "COMPLETED" && v.status !== "CANCELLED" && v.status !== "PAID"
  );
  const totalCarouselSlides = activeVisits.length > 0 ? activeVisits.length + 1 : 1;
  const activeCarouselIndex = Math.min(carouselIndex, totalCarouselSlides - 1);

  const renderHeroBanner = () => (
    <View
      style={[
        {
          backgroundColor: "#002018",
          borderRadius: 20,
          padding: 20,
          minHeight: 226,
          flex: 1,
          justifyContent: "space-between",
          overflow: "hidden",
          position: "relative",
        },
        Shadows.elevatedCard,
      ]}
    >
      <View
        style={{
          position: "absolute",
          top: -36,
          right: -36,
          width: 150,
          height: 150,
          borderRadius: 999,
          backgroundColor: "rgba(255, 255, 255, 0.05)",
        }}
      />

      <View
        style={{
          alignSelf: "flex-start",
          backgroundColor: "#9fd1c1",
          borderRadius: 999,
          paddingHorizontal: 10,
          paddingVertical: 4,
        }}
      >
        <Text
          style={{
            fontSize: 10,
            fontWeight: "800",
            color: "#002018",
            letterSpacing: 0.6,
            textTransform: "uppercase",
          }}
        >
          ZERO BOOKING FEE
        </Text>
      </View>

      <Text
        style={{
          marginTop: 12,
          fontSize: 22,
          fontWeight: "900",
          color: "#FFFFFF",
          lineHeight: 28,
        }}
      >
        Trusted Home Services in Peshawar
      </Text>

      <View
        style={{
          marginTop: 10,
          flexDirection: "row",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 6,
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
          <BadgeCheck size={14} color="#9fd1c1" />
          <Text style={{ fontSize: 11.5, fontWeight: "600", color: "#bbeddc" }}>
            Verified Technicians
          </Text>
        </View>
        <Text style={{ fontSize: 11.5, color: "#71a192" }}>•</Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
          <Banknote size={14} color="#9fd1c1" />
          <Text style={{ fontSize: 11.5, fontWeight: "600", color: "#bbeddc" }}>
            Cash on Completion
          </Text>
        </View>
      </View>

      <Pressable
        onPress={() => {
          const elec = filteredCategories.find((c) =>
            c.name.toLowerCase().includes("electri")
          );
          router.push({
            pathname: "/(customer)/post-job",
            params: elec
              ? { categoryId: elec.id, categoryName: elec.name }
              : undefined,
          });
        }}
        style={[
          {
            marginTop: 16,
            alignSelf: "flex-start",
            backgroundColor: "#fcaa33",
            borderRadius: 12,
            paddingHorizontal: 18,
            paddingVertical: 11,
            flexDirection: "row",
            alignItems: "center",
            gap: 8,
          },
          Shadows.secondaryCta,
        ]}
      >
        <Text style={{ fontSize: 13, fontWeight: "800", color: "#002018" }}>
          Book Electrician Now
        </Text>
        <ArrowRight size={15} color="#002018" strokeWidth={2.5} />
      </Pressable>
    </View>
  );

  const renderActiveVisitCard = (liveVisit: ActiveVisitRow) => {
    const isVisitVerified =
      liveVisit.status === "IN_PROGRESS" ||
      liveVisit.status === "INSPECTION_IN_PROGRESS";
    const isArrived = liveVisit.status === "ARRIVED";
    const currentStep = isVisitVerified ? 3 : isArrived ? 2 : 1;

    return (
      <View style={[{ borderRadius: 16, minHeight: 226, flex: 1 }, Shadows.elevatedCard]}>
        <Pressable
          onPress={() => {
            const targetId = liveVisit.jobId || liveVisit.job?.id || liveVisit.id;
            if (targetId) router.push(`/(customer)/jobs/${targetId}/tracking`);
          }}
          className="flex-1 overflow-hidden bg-white rounded-2xl border border-[#00372c]/25"
        >
          {/* Top Gradient Accent Bar */}
          <View className="h-1.5 w-full bg-[#00372c]" />

          <View className="p-4 gap-2.5 flex-1 justify-between">
            {/* Top Row */}
            <View className="flex-row items-start justify-between gap-3">
              <View className="flex-row items-start gap-3 flex-1">
                <View className="relative h-11 w-11 rounded-2xl bg-[#00372c]/10 items-center justify-center">
                  <Navigation size={20} color="#00372c" />
                  <View className="absolute -top-1 -right-1 h-3 w-3 rounded-full bg-emerald-500 border-2 border-white" />
                </View>

                <View className="flex-1 gap-0.5">
                  <View className="flex-row items-center gap-1.5 flex-wrap">
                    <View className="flex-row items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200">
                      <View className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
                      <Text className="text-[11px] font-bold text-emerald-700">
                        {isVisitVerified
                          ? "Technician Inside Premises"
                          : isArrived
                          ? "Technician Arrived"
                          : "Technician On The Way"}
                      </Text>
                    </View>
                    {isVisitVerified ? (
                      <Text className="text-xs font-bold text-[#00372c]">
                        OTP Verified
                      </Text>
                    ) : liveVisit.etaMinutes || liveVisit.remainingDistanceKm ? (
                      <Text className="text-xs font-bold text-[#00372c]">
                        {liveVisit.etaMinutes ? `~${liveVisit.etaMinutes} mins` : ""}
                        {liveVisit.etaMinutes && liveVisit.remainingDistanceKm ? " · " : ""}
                        {liveVisit.remainingDistanceKm
                          ? `${liveVisit.remainingDistanceKm.toFixed(1)} km`
                          : ""}
                      </Text>
                    ) : null}
                  </View>

                  <Text
                    className="text-base font-extrabold text-[#002018]"
                    numberOfLines={1}
                  >
                    {liveVisit.job?.title || "Active Service Visit"}
                  </Text>

                  <View className="flex-row items-center gap-1">
                    <MapPin size={12} color="#00372c" />
                    <Text className="text-xs font-medium text-slate-600" numberOfLines={1}>
                      {liveVisit.customerArea || liveVisit.job?.area || "Peshawar"}
                    </Text>
                  </View>
                </View>
              </View>
            </View>

            {/* Middle Live Progress Strip */}
            <View
              style={Shadows.innerCard}
              className="flex-row items-center justify-between rounded-xl bg-[#f9f9f7] border border-[#c0c8c4]/70 px-3 py-2"
            >
              <View className="flex-row items-center gap-2 flex-1">
                {[
                  { step: 1, label: "On Way" },
                  { step: 2, label: "Arrived" },
                  { step: 3, label: "On-Site" },
                ].map((s, idx) => {
                  const done = currentStep >= s.step;
                  const active = currentStep === s.step;
                  return (
                    <React.Fragment key={s.step}>
                      <View className="flex-row items-center gap-1">
                        <View
                          className={`h-2 w-2 rounded-full ${
                            active
                              ? "bg-[#2a6959]"
                              : done
                              ? "bg-[#00372c]"
                              : "bg-[#c0c8c4]"
                          }`}
                        />
                        <Text
                          className={`text-[11px] ${
                            done
                              ? "font-bold text-[#002018]"
                              : "font-medium text-[#707975]"
                          }`}
                        >
                          {s.label}
                        </Text>
                      </View>
                      {idx < 2 ? (
                        <View
                          className={`h-[1.5px] flex-1 max-w-[18px] ${
                            currentStep > s.step ? "bg-[#00372c]" : "bg-[#c0c8c4]"
                          }`}
                        />
                      ) : null}
                    </React.Fragment>
                  );
                })}
              </View>

              <View className="flex-row items-center gap-0.5 pl-2">
                <Text className="text-[11px] font-bold text-[#00372c]">Track</Text>
                <ChevronRight size={13} color="#00372c" />
              </View>
            </View>

            {/* Bottom Section: Technician, Visit Charges & Contact Actions */}
            <View className="pt-2 border-t border-slate-100 gap-2">
              <View className="flex-row items-center justify-between flex-wrap gap-2">
                <View className="flex-row items-center gap-1.5">
                  <Text className="text-xs font-semibold text-slate-500">
                    Technician:
                  </Text>
                  <Text className="text-xs font-extrabold text-[#002018]">
                    {liveVisit.worker?.name || "Assigned Pro"}
                  </Text>
                </View>

                {(liveVisit.visitCharges ?? liveVisit.job?.visitCharge ?? 0) > 0 ? (
                  <View className="flex-row items-center gap-1.5">
                    <Text className="text-xs font-semibold text-slate-500">
                      Visit Fee:
                    </Text>
                    <View className="bg-[#00372c]/10 border border-[#00372c]/20 px-2 py-0.5 rounded-lg">
                      <Text className="text-xs font-bold text-[#00372c]">
                        {formatRs(
                          liveVisit.visitCharges ??
                            liveVisit.job?.visitCharge ??
                            0
                        )}
                      </Text>
                    </View>
                  </View>
                ) : null}
              </View>

              <View className="flex-row items-center gap-2">
                {!isVisitVerified && (liveVisit.arrivalOtp || liveVisit.status === "ARRIVED") ? (
                  <Pressable
                    onPress={() => setOtpModalVisit(liveVisit)}
                    className="flex-1 flex-row items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-amber-600"
                  >
                    <ShieldCheck size={14} color="#FFFFFF" />
                    <Text className="text-xs font-bold text-white">
                      {liveVisit.arrivalOtp
                        ? `PIN: ${liveVisit.arrivalOtp}`
                        : "Verify"}
                    </Text>
                  </Pressable>
                ) : null}

                <Pressable
                  onPress={() =>
                    router.push({
                      pathname: "/(customer)/chat",
                      params: {
                        visitId: liveVisit.id,
                        ...(liveVisit.jobId || liveVisit.job?.id
                          ? { jobId: liveVisit.jobId || liveVisit.job?.id }
                          : {}),
                      },
                    })
                  }
                  className="flex-1 flex-row items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#00372c]/10"
                >
                  <MessageSquare size={14} color="#00372c" />
                  <Text className="text-xs font-bold text-[#00372c]">
                    Message
                  </Text>
                </Pressable>

                {liveVisit.worker?.phone ? (
                  <Pressable
                    onPress={() =>
                      Linking.openURL(`tel:${liveVisit.worker?.phone}`)
                    }
                    className="flex-1 flex-row items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#2a6959]"
                  >
                    <Phone size={14} color="#FFFFFF" />
                    <Text className="text-xs font-bold text-white">
                      Call
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            </View>
          </View>
        </Pressable>
      </View>
    );
  };

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
      <CustomerDrawer visible={drawerOpen} onClose={() => setDrawerOpen(false)} />
      <NotificationsModal visible={notifOpen} onClose={() => setNotifOpen(false)} />
      <CustomerArrivalOtpModal
        visible={Boolean(otpModalVisit)}
        onClose={() => setOtpModalVisit(null)}
        otp={otpModalVisit?.arrivalOtp || ""}
        visitId={otpModalVisit?.id}
        jobId={otpModalVisit?.jobId || otpModalVisit?.job?.id}
        workerName={otpModalVisit?.worker?.name}
        jobTitle={otpModalVisit?.job?.title}
      />

      {/* Top Header matching CustomerHeader */}
      <View className="flex-row items-center justify-between gap-2.5 px-4 py-2.5 bg-background">
        <Pressable
          onPress={() => setDrawerOpen(true)}
          className="h-10 w-10 items-center justify-center rounded-xl bg-white border border-slate-200"
        >
          <Menu size={20} color="#002018" />
        </Pressable>

        <View className="flex-1 flex-row items-center h-10 rounded-xl border border-slate-200 bg-white px-3">
          <Search size={16} color="#707975" />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search services..."
            placeholderTextColor="#707975"
            className="flex-1 ml-2 text-xs font-medium text-foreground"
          />
          {searchQuery ? (
            <Pressable onPress={() => setSearchQuery("")}>
              <X size={14} color="#707975" />
            </Pressable>
          ) : null}
        </View>

        <Pressable
          onPress={() => setNotifOpen(true)}
          className="relative h-10 w-10 items-center justify-center rounded-xl bg-white border border-slate-200"
        >
          <Bell size={18} color="#002018" />
          {unreadCount > 0 ? (
            <View className="absolute -top-1 -right-1 h-4 min-w-[16px] px-1 rounded-full bg-rose-500 items-center justify-center">
              <Text className="text-[9px] font-extrabold text-white">
                {unreadCount > 9 ? "9+" : unreadCount}
              </Text>
            </View>
          ) : null}
        </Pressable>
      </View>

      <ScrollView
        contentContainerClassName="px-4 pt-2 pb-8 gap-4"
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => {
              void refetch();
            }}
          />
        }
      >
        {/* Top Carousel: Active Job Visit(s) first, then Hero Banner (or only Hero Banner when no active job) */}
        {!isSearching ? (
          activeVisits.length > 0 ? (
            <View>
              <ScrollView
                ref={carouselRef}
                horizontal
                pagingEnabled
                showsHorizontalScrollIndicator={false}
                style={{ marginHorizontal: -16 }}
                contentContainerStyle={{ paddingVertical: 4, alignItems: "stretch" }}
                onMomentumScrollEnd={(e) => {
                  if (windowWidth > 0) {
                    const idx = Math.round(e.nativeEvent.contentOffset.x / windowWidth);
                    setCarouselIndex(idx);
                  }
                }}
              >
                {activeVisits.map((visit) => (
                  <View key={visit.id} style={{ width: windowWidth, paddingHorizontal: 16 }}>
                    {renderActiveVisitCard(visit)}
                  </View>
                ))}
                <View key="hero-banner" style={{ width: windowWidth, paddingHorizontal: 16 }}>
                  {renderHeroBanner()}
                </View>
              </ScrollView>

              <View className="flex-row items-center justify-center gap-1.5 pt-2">
                {Array.from({ length: totalCarouselSlides }).map((_, idx) => (
                  <Pressable
                    key={idx}
                    onPress={() => {
                      carouselRef.current?.scrollTo({
                        x: idx * windowWidth,
                        animated: true,
                      });
                      setCarouselIndex(idx);
                    }}
                    className={`h-1.5 rounded-full ${
                      idx === activeCarouselIndex
                        ? "w-5 bg-[#002018]"
                        : "w-2 bg-[#c0c8c4]"
                    }`}
                  />
                ))}
              </View>
            </View>
          ) : (
            renderHeroBanner()
          )
        ) : null}

        {/* ServicesGrid Section Header + Show More toggle */}
        <View className="flex-row items-end justify-between">
          <View className="flex-1">
            <Text className="text-lg font-extrabold text-[#002018]">
              {isSearching ? "Search Results" : "Our Services"}
            </Text>
          </View>
          {!isSearching && filteredCategories.length > 12 ? (
            <Pressable
              onPress={() => setShowAll((prev) => !prev)}
              className="flex-row items-center gap-1 pb-0.5"
            >
              <Text className="text-xs font-bold text-[#00372c]">
                {showAll ? "Show less" : "Show All"}
              </Text>
              {showAll ? (
                <ChevronUp size={14} color="#00372c" />
              ) : (
                <ChevronDown size={14} color="#00372c" />
              )}
            </Pressable>
          ) : null}
        </View>

        {/* 2-Column Icon ServicesGrid (100% Pixel Match) */}
        {isSearching && displayedCategories.length === 0 ? (
          <View className="items-center justify-center py-14 gap-3">
            <SearchX size={32} color="#c0c8c4" />
            <Text className="text-sm font-bold text-slate-500">
              No results found
            </Text>
            <Text className="text-xs text-slate-400">
              Try a different search term or post a custom request
            </Text>
            <Pressable
              onPress={() =>
                router.push({
                  pathname: "/(customer)/post-job",
                  params: { initialSearch: searchQuery.trim() },
                })
              }
              className="mt-1 px-4 py-2.5 rounded-full bg-[#00372c]"
            >
              <Text className="text-xs font-bold text-white">
                Post a Job for "{searchQuery.trim()}"
              </Text>
            </Pressable>
          </View>
        ) : (
          <View className="flex-row flex-wrap justify-between gap-y-2.5">
            {displayedCategories.map((cat) => {
              const IconComp = pickServiceIcon(cat.name);
              const catMeta = cat as {
                minVisitCharge?: number;
                baseVisitCharge?: number;
                visitCharge?: number;
              };
              const minFee =
                catMeta.minVisitCharge ??
                catMeta.baseVisitCharge ??
                catMeta.visitCharge ??
                500;
              return (
                <Pressable
                  key={cat.id}
                  onPress={() =>
                    router.push({
                      pathname: "/(customer)/post-job",
                      params: { categoryId: cat.id, categoryName: cat.name },
                    })
                  }
                  style={[
                    {
                      width: "48.3%",
                      backgroundColor: "#FFFFFF",
                      borderRadius: 16,
                      borderWidth: 1,
                      borderColor: "rgba(192, 200, 196, 0.55)",
                      paddingVertical: 12,
                      paddingHorizontal: 10,
                      alignItems: "center",
                    },
                    Shadows.subtleCard,
                  ]}
                >
                  <View
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: 999,
                      backgroundColor: "#e6f5ef",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <IconComp size={20} color="#002018" strokeWidth={2} />
                  </View>

                  <Text
                    style={{
                      marginTop: 7,
                      fontSize: 13,
                      fontWeight: "800",
                      color: "#1a1c1b",
                      textAlign: "center",
                    }}
                    numberOfLines={1}
                  >
                    {cat.name}
                  </Text>

                  <View
                    style={{
                      marginTop: 5,
                      backgroundColor: "#ffddb7",
                      borderRadius: 6,
                      paddingHorizontal: 9,
                      paddingVertical: 2,
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 10,
                        fontWeight: "700",
                        color: "#653e00",
                      }}
                    >
                      From PKR {Number(minFee).toLocaleString()}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
