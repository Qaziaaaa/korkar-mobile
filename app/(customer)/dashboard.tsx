import React, { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import {
  ArrowRight,
  Bell,
  Briefcase,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  MapPin,
  Menu,
  MessageSquare,
  Navigation,
  Phone,
  Search,
  SearchX,
  ShieldCheck,
  X,
} from "lucide-react-native";
import {
  Image,
  type ImageSourcePropType,
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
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

const SERVICE_IMAGES: Record<string, ImageSourcePropType> = {
  plumber: require("../../assets/services/plumber.jpg"),
  electrician: require("../../assets/services/electrician.jpg"),
  ac: require("../../assets/services/AC.jpg"),
  carpenter: require("../../assets/services/carpenter.jpg"),
  painter: require("../../assets/services/painter.jpg"),
  mason: require("../../assets/services/mason.jpg"),
  cleaning: require("../../assets/services/cleaning.jpg"),
  pest: require("../../assets/services/pest.jpg"),
  handyman: require("../../assets/services/handyman.jpg"),
  solar: require("../../assets/services/solar setup.jpg"),
  cctv: require("../../assets/services/CCTV.jpg"),
  welder: require("../../assets/services/welder.jpg"),
  gardener: require("../../assets/services/gardner.jpg"),
  movers: require("../../assets/services/movers.jpg"),
  geyser: require("../../assets/services/geyser.jpg"),
  watertank: require("../../assets/services/water tank.jpg"),
};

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

function pickServiceImage(name: string): ImageSourcePropType | null {
  const n = name.toLowerCase();
  if (n.includes("plumb") || n.includes("pipe") || n.includes("tap")) return SERVICE_IMAGES.plumber;
  if (n.includes("electr") || n.includes("wire") || n.includes("light")) return SERVICE_IMAGES.electrician;
  if (n.includes("ac") || n.includes("air") || n.includes("cool") || n.includes("refriger")) return SERVICE_IMAGES.ac;
  if (n.includes("carpent") || n.includes("wood") || n.includes("furniture")) return SERVICE_IMAGES.carpenter;
  if (n.includes("paint") || n.includes("polish")) return SERVICE_IMAGES.painter;
  if (n.includes("mason") || n.includes("mistri") || n.includes("brick")) return SERVICE_IMAGES.mason;
  if (n.includes("clean") || n.includes("sanitary")) return SERVICE_IMAGES.cleaning;
  if (n.includes("pest") || n.includes("termite")) return SERVICE_IMAGES.pest;
  if (n.includes("handyman")) return SERVICE_IMAGES.handyman;
  if (n.includes("solar") || n.includes("ups")) return SERVICE_IMAGES.solar;
  if (n.includes("cctv") || n.includes("security")) return SERVICE_IMAGES.cctv;
  if (n.includes("weld")) return SERVICE_IMAGES.welder;
  if (n.includes("garden") || n.includes("mali")) return SERVICE_IMAGES.gardener;
  if (n.includes("mover") || n.includes("pack") || n.includes("shift")) return SERVICE_IMAGES.movers;
  if (n.includes("geyser") || n.includes("heater")) return SERVICE_IMAGES.geyser;
  if (n.includes("tank")) return SERVICE_IMAGES.watertank;
  return null;
}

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
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [showAll, setShowAll] = useState(false);
  const [visitIndex, setVisitIndex] = useState(0);
  const [otpModalVisit, setOtpModalVisit] = useState<ActiveVisitRow | null>(null);

  const { data: apiCategories = [], refetch, isRefetching } = useQuery({
    queryKey: ["categories"],
    queryFn: fetchCategories,
  });

  const isCustomerSignedIn = Boolean(getAccessToken("CUSTOMER"));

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
  const safeIndex = activeVisits.length > 0 ? Math.min(visitIndex, activeVisits.length - 1) : 0;
  const liveVisit = activeVisits[safeIndex];
  const isVisitVerified =
    liveVisit?.status === "IN_PROGRESS" ||
    liveVisit?.status === "INSPECTION_IN_PROGRESS";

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
          <Menu size={20} color="#123B5D" />
        </Pressable>

        <View className="flex-1 flex-row items-center h-10 rounded-xl border border-slate-200 bg-white px-3">
          <Search size={16} color="#94A3B8" />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search services..."
            placeholderTextColor="#94A3B8"
            className="flex-1 ml-2 text-xs font-medium text-foreground"
          />
          {searchQuery ? (
            <Pressable onPress={() => setSearchQuery("")}>
              <X size={14} color="#94A3B8" />
            </Pressable>
          ) : null}
        </View>

        <Pressable
          onPress={() => setNotifOpen(true)}
          className="relative h-10 w-10 items-center justify-center rounded-xl bg-white border border-slate-200"
        >
          <Bell size={18} color="#123B5D" />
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
        contentContainerClassName="px-4 pt-1 pb-8 gap-4"
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => {
              void refetch();
            }}
          />
        }
      >
        {/* Top Greeting Header */}
        <Text className="text-xl font-bold tracking-tight text-[#123B5D]">
          What service do you need today?
        </Text>

        {/* ActiveVisitBanner (1:1 match to active-visit-banner.tsx) */}
        {liveVisit ? (
          <Pressable
            onPress={() => {
              const targetId = liveVisit.jobId || liveVisit.job?.id || liveVisit.id;
              if (targetId) router.push(`/(customer)/jobs/${targetId}/tracking`);
            }}
            className="overflow-hidden bg-white rounded-2xl border border-[#0F8B8D]/25"
          >
            {/* Top Gradient Accent Bar */}
            <View className="h-1.5 w-full bg-[#0F8B8D]" />

            <View className="p-4 gap-3">
              {/* Top Row */}
              <View className="flex-row items-start justify-between gap-3">
                <View className="flex-row items-start gap-3 flex-1">
                  <View className="relative h-11 w-11 rounded-2xl bg-[#0F8B8D]/10 items-center justify-center">
                    <Navigation size={20} color="#0F8B8D" />
                    <View className="absolute -top-1 -right-1 h-3 w-3 rounded-full bg-emerald-500 border-2 border-white" />
                  </View>

                  <View className="flex-1 gap-1">
                    <View className="flex-row items-center gap-1.5 flex-wrap">
                      <View className="flex-row items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200">
                        <View className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
                        <Text className="text-[11px] font-bold text-emerald-700">
                          {isVisitVerified
                            ? "Technician Inside Premises"
                            : "Technician On The Way"}
                        </Text>
                      </View>
                      {isVisitVerified ? (
                        <Text className="text-xs font-bold text-[#0F8B8D]">
                          OTP Verified • Diagnosis in progress
                        </Text>
                      ) : liveVisit.etaMinutes || liveVisit.remainingDistanceKm ? (
                        <Text className="text-xs font-bold text-[#0F8B8D]">
                          {liveVisit.etaMinutes ? `~${liveVisit.etaMinutes} mins` : ""}
                          {liveVisit.etaMinutes && liveVisit.remainingDistanceKm ? " · " : ""}
                          {liveVisit.remainingDistanceKm
                            ? `${liveVisit.remainingDistanceKm.toFixed(1)} km away`
                            : ""}
                        </Text>
                      ) : null}
                    </View>

                    <Text
                      className="text-base font-extrabold text-[#123B5D]"
                      numberOfLines={1}
                    >
                      {liveVisit.job?.title || "Active Service Visit"}
                    </Text>

                    <View className="flex-row items-center gap-1">
                      <MapPin size={12} color="#0F8B8D" />
                      <Text className="text-xs font-medium text-slate-600" numberOfLines={1}>
                        {liveVisit.customerArea || liveVisit.job?.area || "Peshawar"}
                      </Text>
                    </View>
                  </View>
                </View>

                {activeVisits.length > 1 ? (
                  <View className="flex-row items-center gap-1 bg-[#0F8B8D]/10 border border-[#0F8B8D]/20 rounded-full px-2 py-0.5">
                    <Pressable
                      onPress={() =>
                        setVisitIndex((prev) =>
                          prev > 0 ? prev - 1 : activeVisits.length - 1
                        )
                      }
                    >
                      <ChevronLeft size={12} color="#0F8B8D" />
                    </Pressable>
                    <Text className="text-[11px] font-bold text-[#0F8B8D]">
                      {safeIndex + 1} / {activeVisits.length}
                    </Text>
                    <Pressable
                      onPress={() =>
                        setVisitIndex((prev) =>
                          prev < activeVisits.length - 1 ? prev + 1 : 0
                        )
                      }
                    >
                      <ChevronRight size={12} color="#0F8B8D" />
                    </Pressable>
                  </View>
                ) : null}
              </View>

              {/* Bottom Section: Technician, Visit Charges & Contact Actions */}
              <View className="pt-3 border-t border-slate-100 gap-3">
                <View className="flex-row items-center justify-between flex-wrap gap-2">
                  <View className="flex-row items-center gap-1.5">
                    <Text className="text-xs font-semibold text-slate-500">
                      Technician:
                    </Text>
                    <Text className="text-xs font-extrabold text-[#123B5D]">
                      {liveVisit.worker?.name || "Assigned Pro"}
                    </Text>
                  </View>

                  {(liveVisit.visitCharges ?? liveVisit.job?.visitCharge ?? 0) > 0 ? (
                    <View className="flex-row items-center gap-1.5">
                      <Text className="text-xs font-semibold text-slate-500">
                        Visit Charges:
                      </Text>
                      <View className="bg-[#0F8B8D]/10 border border-[#0F8B8D]/20 px-2 py-0.5 rounded-lg">
                        <Text className="text-xs font-bold text-[#0F8B8D]">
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

                <View className="flex-row items-center gap-2 flex-wrap">
                  {!isVisitVerified && (liveVisit.arrivalOtp || liveVisit.status === "ARRIVED") ? (
                    <Pressable
                      onPress={() => setOtpModalVisit(liveVisit)}
                      className="flex-row items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-600"
                    >
                      <ShieldCheck size={14} color="#FFFFFF" />
                      <Text className="text-xs font-bold text-white">
                        {liveVisit.arrivalOtp
                          ? `PIN: ${liveVisit.arrivalOtp}`
                          : "Verify Arrival"}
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
                    className="flex-row items-center gap-1.5 px-3 py-2 rounded-xl bg-[#0F8B8D]/10"
                  >
                    <MessageSquare size={14} color="#0F8B8D" />
                    <Text className="text-xs font-bold text-[#0F8B8D]">
                      Message
                    </Text>
                  </Pressable>

                  {liveVisit.worker?.phone ? (
                    <Pressable
                      onPress={() =>
                        Linking.openURL(`tel:${liveVisit.worker?.phone}`)
                      }
                      className="flex-row items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600"
                    >
                      <Phone size={14} color="#FFFFFF" />
                      <Text className="text-xs font-bold text-white">
                        Call
                      </Text>
                    </Pressable>
                  ) : null}
                </View>
              </View>
              {activeVisits.length > 1 ? (
                <View className="flex-row items-center justify-center gap-1.5 pt-1">
                  {activeVisits.map((v, idx) => (
                    <Pressable
                      key={v.id}
                      onPress={() => setVisitIndex(idx)}
                      className={`h-1.5 rounded-full ${
                        idx === safeIndex ? "w-6 bg-[#0F8B8D]" : "w-2 bg-slate-200"
                      }`}
                    />
                  ))}
                </View>
              ) : null}
            </View>
          </Pressable>
        ) : null}

        {/* ServicesGrid Section Header + Show More toggle */}
        <View className="flex-row items-center justify-between">
          <Text className="text-xs font-bold uppercase tracking-wider text-[#123B5D]">
            {isSearching ? "Search Results" : "Select Service"}
          </Text>
          {!isSearching && filteredCategories.length > 12 ? (
            <Pressable
              onPress={() => setShowAll((prev) => !prev)}
              className="flex-row items-center gap-1"
            >
              <Text className="text-xs font-bold text-[#0F8B8D]">
                {showAll ? "Show less" : "Show All Services"}
              </Text>
              {showAll ? (
                <ChevronUp size={14} color="#0F8B8D" />
              ) : (
                <ChevronDown size={14} color="#0F8B8D" />
              )}
            </Pressable>
          ) : null}
        </View>

        {/* 2-Column Photographic ServicesGrid */}
        {isSearching && displayedCategories.length === 0 ? (
          <View className="items-center justify-center py-14 gap-3">
            <SearchX size={32} color="#CBD5E1" />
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
              className="mt-1 px-4 py-2.5 rounded-full bg-[#0F8B8D]"
            >
              <Text className="text-xs font-bold text-white">
                Post a Job for "{searchQuery.trim()}"
              </Text>
            </Pressable>
          </View>
        ) : (
          <View className="flex-row flex-wrap justify-between gap-y-3">
            {displayedCategories.map((cat) => {
              const img = pickServiceImage(cat.name);
              return (
                <Pressable
                  key={cat.id}
                  onPress={() =>
                    router.push({
                      pathname: "/(customer)/post-job",
                      params: { categoryId: cat.id, categoryName: cat.name },
                    })
                  }
                  style={{ width: "48.5%" }}
                  className="rounded-2xl border border-slate-200 bg-[#F9FAFC] p-2 active:opacity-85"
                >
                  <View className="w-full h-28 rounded-xl overflow-hidden bg-slate-100 items-center justify-center">
                    {img ? (
                      <Image
                        source={img}
                        className="w-full h-full"
                        resizeMode="cover"
                      />
                    ) : (
                      <View className="h-12 w-12 rounded-2xl bg-white border border-slate-200 items-center justify-center">
                        <Briefcase size={22} color="#0F8B8D" />
                      </View>
                    )}
                  </View>

                  <View className="flex-row items-center justify-between gap-1.5 px-1 pt-2 pb-0.5 min-h-[38px]">
                    <Text
                      className="flex-1 text-xs font-bold text-[#123B5D]"
                      numberOfLines={2}
                    >
                      {cat.name}
                    </Text>
                    <ArrowRight size={14} color="#94A3B8" />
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
