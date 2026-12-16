import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import * as Location from "expo-location";
import { useRouter } from "expo-router";
import {
  AlertTriangle,
  Clock,
  EyeOff,
  MapPin,
  Menu,
  Navigation,
  RotateCcw,
  Settings,
  Star,
  Volume2,
  Wrench,
  Zap,
} from "lucide-react-native";
import {
  Animated,
  Easing,
  FlatList,
  Image,
  Modal,
  Pressable,
  RefreshControl,
  Switch,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Circle, Line, Path } from "react-native-svg";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { LoadingState } from "@/components/ui/states";
import { JobRequestModal } from "@/components/worker/job-request-modal";
import { WalletTopUpModal } from "@/components/worker/wallet-topup-modal";
import { WorkerDrawer } from "@/components/worker/worker-drawer";
import {
  fetchAvailableJobs,
  fetchMyOffers,
  fetchWorkerMe,
  fetchWorkerWalletBalance,
  resolveWorkerMediaUrl,
  setWorkerAvailability,
  type WorkerJobItem,
} from "@/features/worker/worker-api";
import { formatRs } from "@/lib/money";
import { getSocket } from "@/lib/socket";
import { SOCKET_EVENTS } from "@/lib/socket-events";

const FALLBACK_COORDS = { lat: 33.98, lng: 71.43 };

const RADAR_SIZE = 288;
const RADAR_DOTS = [
  { id: 1, topPct: 23.5, leftPct: 76.5, halo: false },
  { id: 2, topPct: 62.5, leftPct: 28.35, halo: true },
  { id: 3, topPct: 86.2, leftPct: 40.3, halo: false },
  { id: 4, topPct: 60.6, leftPct: 72.7, halo: false },
];

function formatRelativeTime(iso?: string): string {
  if (!iso) return "Just now";
  const diffMin = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60000));
  if (diffMin < 1) return "Just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  const h = Math.floor(diffMin / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

function RadarSearchView({ isOnline }: { isOnline: boolean }) {
  const spin = useRef(new Animated.Value(0)).current;
  const ping = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!isOnline) return;
    const spinLoop = Animated.loop(
      Animated.timing(spin, {
        toValue: 1,
        duration: 4000,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );
    const pingLoop = Animated.loop(
      Animated.timing(ping, {
        toValue: 1,
        duration: 2400,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      })
    );
    spinLoop.start();
    pingLoop.start();
    return () => {
      spinLoop.stop();
      pingLoop.stop();
    };
  }, [isOnline, spin, ping]);

  const rotate = spin.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "360deg"],
  });
  const pingScale = ping.interpolate({ inputRange: [0, 1], outputRange: [1, 1.55] });
  const pingOpacity = ping.interpolate({ inputRange: [0, 1], outputRange: [0.6, 0] });

  const cx = RADAR_SIZE / 2;
  const r = RADAR_SIZE / 2 - 1;

  // 12-slice angular conic sweep (0deg -> 65deg) matching CSS conic-gradient
  const sweepSlices = Array.from({ length: 12 }, (_, idx) => {
    const startDeg = idx * (65 / 12);
    const endDeg = (idx + 1) * (65 / 12);
    const a1 = (startDeg * Math.PI) / 180;
    const a2 = (endDeg * Math.PI) / 180;
    const x1 = cx + r * Math.sin(a1);
    const y1 = cx - r * Math.cos(a1);
    const x2 = cx + r * Math.sin(a2);
    const y2 = cx - r * Math.cos(a2);
    const opacity = Number((0.22 * (1 - idx / 12)).toFixed(3));
    return {
      d: `M ${cx} ${cx} L ${x1} ${y1} A ${r} ${r} 0 0 1 ${x2} ${y2} Z`,
      opacity,
    };
  });

  return (
    <View
      style={{
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "#FFFFFF",
        paddingHorizontal: 16,
        paddingVertical: 32,
      }}
    >
      {/* Concentric Radar Container (288x288, exact match to web) */}
      <View
        style={{
          width: RADAR_SIZE,
          height: RADAR_SIZE,
          position: "relative",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {/* Crisp SVG Concentric Rings + Crosshairs */}
        <Svg
          width={RADAR_SIZE}
          height={RADAR_SIZE}
          style={{ position: "absolute", top: 0, left: 0 }}
        >
          {/* Outer ring (100%) */}
          <Circle
            cx={cx}
            cy={cx}
            r={r}
            fill="rgba(248, 250, 252, 0.35)"
            stroke="rgba(226, 232, 240, 0.85)"
            strokeWidth={1}
          />
          {/* 3rd ring (75%) */}
          <Circle
            cx={cx}
            cy={cx}
            r={r * 0.75}
            fill="none"
            stroke="rgba(226, 232, 240, 0.9)"
            strokeWidth={1}
          />
          {/* 2nd ring (50%) */}
          <Circle
            cx={cx}
            cy={cx}
            r={r * 0.5}
            fill="rgba(15, 139, 141, 0.025)"
            stroke="rgba(15, 139, 141, 0.22)"
            strokeWidth={1}
          />
          {/* Inner ring (25%) */}
          <Circle
            cx={cx}
            cy={cx}
            r={r * 0.25}
            fill="none"
            stroke="rgba(15, 139, 141, 0.32)"
            strokeWidth={1}
          />
          {/* Crosshairs */}
          <Line
            x1={cx}
            y1={0}
            x2={cx}
            y2={RADAR_SIZE}
            stroke="rgba(226, 232, 240, 0.8)"
            strokeWidth={1}
          />
          <Line
            x1={0}
            y1={cx}
            x2={RADAR_SIZE}
            y2={cx}
            stroke="rgba(226, 232, 240, 0.8)"
            strokeWidth={1}
          />
        </Svg>

        {/* Rotating Angular Conic Sweep Beam */}
        {isOnline ? (
          <Animated.View
            style={{
              position: "absolute",
              width: RADAR_SIZE,
              height: RADAR_SIZE,
              transform: [{ rotate }],
            }}
            pointerEvents="none"
          >
            <Svg width={RADAR_SIZE} height={RADAR_SIZE}>
              {sweepSlices.map((slice, idx) => (
                <Path
                  key={idx}
                  d={slice.d}
                  fill="#0F8B8D"
                  fillOpacity={slice.opacity}
                />
              ))}
            </Svg>
          </Animated.View>
        ) : null}

        {/* 4 Radar Signal Dots */}
        {isOnline
          ? RADAR_DOTS.map((dot) => {
              const top = (dot.topPct / 100) * RADAR_SIZE - 5;
              const left = (dot.leftPct / 100) * RADAR_SIZE - 5;
              return (
                <View
                  key={dot.id}
                  style={{
                    position: "absolute",
                    top,
                    left,
                    width: 10,
                    height: 10,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  {dot.halo ? (
                    <View
                      style={{
                        position: "absolute",
                        width: 22,
                        height: 22,
                        borderRadius: 999,
                        backgroundColor: "rgba(15, 139, 141, 0.22)",
                        borderWidth: 1,
                        borderColor: "rgba(15, 139, 141, 0.35)",
                      }}
                    />
                  ) : null}
                  <View
                    style={{
                      width: 10,
                      height: 10,
                      borderRadius: 999,
                      backgroundColor: "#0F766E",
                      borderWidth: 2,
                      borderColor: "#FFFFFF",
                    }}
                  />
                </View>
              );
            })
          : null}

        {/* Center Beacon */}
        <View style={{ position: "relative", alignItems: "center", justifyContent: "center" }}>
          {isOnline ? (
            <Animated.View
              style={{
                position: "absolute",
                width: 52,
                height: 52,
                borderRadius: 999,
                borderWidth: 1.5,
                borderColor: "rgba(15, 139, 141, 0.45)",
                transform: [{ scale: pingScale }],
                opacity: pingOpacity,
              }}
            />
          ) : null}
          <View
            style={{
              width: 56,
              height: 56,
              borderRadius: 999,
              backgroundColor: "rgba(15, 139, 141, 0.2)",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <View
              style={{
                width: 46,
                height: 46,
                borderRadius: 999,
                backgroundColor: "#0F8B8D",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <View style={{ transform: [{ rotate: "-45deg" }] }}>
                <Navigation size={20} color="#FFFFFF" fill="#FFFFFF" />
              </View>
            </View>
          </View>
        </View>
      </View>

      <Text
        style={{
          marginTop: 28,
          fontSize: 20,
          fontWeight: "800",
          color: "#123B5D",
          letterSpacing: -0.3,
        }}
      >
        {isOnline ? "Searching for new jobs..." : "You are currently offline"}
      </Text>
    </View>
  );
}

export default function WorkerDashboardScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [onlyRelevant, setOnlyRelevant] = useState(false);
  const [isOnline, setIsOnline] = useState(true);
  const [coords, setCoords] = useState(FALLBACK_COORDS);
  const [hiddenJobIds, setHiddenJobIds] = useState<string[]>([]);
  const [selectedJob, setSelectedJob] = useState<WorkerJobItem | null>(null);
  const [topUpOpen, setTopUpOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((curr) => (curr === msg ? null : curr));
    }, 3000);
  }, []);

  const { data: workerMe } = useQuery({
    queryKey: ["worker", "me"],
    queryFn: fetchWorkerMe,
  });

  useEffect(() => {
    if (!workerMe) return;
    const wp = workerMe.workerProfile;
    if (!wp || wp.verificationStatus === "NOT_SUBMITTED") {
      router.replace("/(worker)/onboarding");
      return;
    }
    if (wp.verificationStatus && wp.verificationStatus !== "APPROVED") {
      router.replace("/(worker)/verification-status");
      return;
    }
    if (typeof wp.isAvailable === "boolean") {
      setIsOnline(wp.isAvailable);
    }
  }, [workerMe, router]);

  useEffect(() => {
    void (async () => {
      try {
        const perm = await Location.requestForegroundPermissionsAsync();
        if (perm.status !== "granted") return;
        const pos = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      } catch {
        // Fallback Peshawar coordinates
      }
    })();
  }, []);

  const { data: walletInfo } = useQuery({
    queryKey: ["worker", "wallet", "balance"],
    queryFn: fetchWorkerWalletBalance,
  });
  const walletBalance = walletInfo?.balance ?? 0;

  const { data: myOffers = [] } = useQuery({
    queryKey: ["worker", "offers", "my"],
    queryFn: fetchMyOffers,
  });

  const {
    data: availableJobs = [],
    isLoading,
    refetch,
    isRefetching,
  } = useQuery({
    queryKey: ["worker", "jobs", "available", coords.lat, coords.lng, onlyRelevant],
    queryFn: () =>
      fetchAvailableJobs({
        lat: coords.lat,
        lng: coords.lng,
        radiusKm: 25,
        onlyRelevant,
      }),
    refetchInterval: 30_000,
  });

  useEffect(() => {
    const socket = getSocket("WORKER");
    const invalidateFeed = () => {
      void queryClient.invalidateQueries({ queryKey: ["worker", "jobs", "available"] });
      void queryClient.invalidateQueries({ queryKey: ["worker", "offers", "my"] });
      void queryClient.invalidateQueries({ queryKey: ["worker", "jobs", "my"] });
    };
    const onBalance = (payload: { balance?: number }) => {
      void queryClient.invalidateQueries({ queryKey: ["worker", "wallet", "balance"] });
      if (typeof payload?.balance === "number" && payload.balance < 0) {
        setIsOnline(false);
      }
    };

    socket.on(SOCKET_EVENTS.jobNew, invalidateFeed);
    socket.on(SOCKET_EVENTS.jobClosed, invalidateFeed);
    socket.on(SOCKET_EVENTS.jobOfferAccepted, invalidateFeed);
    socket.on(SOCKET_EVENTS.jobOfferRejected, invalidateFeed);
    socket.on(SOCKET_EVENTS.jobCancelled, invalidateFeed);
    socket.on(SOCKET_EVENTS.walletBalanceUpdated, onBalance);

    return () => {
      socket.off(SOCKET_EVENTS.jobNew, invalidateFeed);
      socket.off(SOCKET_EVENTS.jobClosed, invalidateFeed);
      socket.off(SOCKET_EVENTS.jobOfferAccepted, invalidateFeed);
      socket.off(SOCKET_EVENTS.jobOfferRejected, invalidateFeed);
      socket.off(SOCKET_EVENTS.jobCancelled, invalidateFeed);
      socket.off(SOCKET_EVENTS.walletBalanceUpdated, onBalance);
    };
  }, [queryClient]);

  const handleToggleOnline = async (next: boolean) => {
    if (next && walletBalance < 0) {
      setTopUpOpen(true);
      showToast("Negative wallet balance. Please top up to go online.");
      return;
    }
    setIsOnline(next);
    try {
      await setWorkerAvailability(next);
    } catch {
      setIsOnline(!next);
      showToast("Could not update availability.");
    }
  };

  const workerSkills = useMemo(() => {
    const raw = workerMe?.workerProfile?.skillCategories || workerMe?.workerProfile?.skills || [];
    return raw.map((s) => (typeof s === "string" ? s : s.name || "")).filter(Boolean);
  }, [workerMe]);

  const visibleJobs = useMemo(() => {
    const filtered = availableJobs.filter((j) => !hiddenJobIds.includes(j.id));
    if (workerSkills.length === 0) return filtered;
    return [...filtered].sort((a, b) => {
      const aMatch = workerSkills.some((s) =>
        (a.category?.name || "").toLowerCase().includes(s.toLowerCase())
      );
      const bMatch = workerSkills.some((s) =>
        (b.category?.name || "").toLowerCase().includes(s.toLowerCase())
      );
      if (aMatch === bMatch) return 0;
      return aMatch ? -1 : 1;
    });
  }, [availableJobs, hiddenJobIds, workerSkills]);

  const activePendingElsewhere = useMemo(() => {
    if (!selectedJob) return false;
    return myOffers.some(
      (o) => o.status === "PENDING" && o.jobId !== selectedJob.id
    );
  }, [myOffers, selectedJob]);

  const renderJobCard = ({ item }: { item: WorkerJobItem }) => {
    const isUrgent =
      ["URGENT", "EMERGENCY", "HIGH", "IMMEDIATE"].includes(
        (item.urgency || "").toUpperCase()
      ) || (item.timing || "").toUpperCase() === "IMMEDIATE";
    const matchedSkill = workerSkills.some((s) =>
      (item.category?.name || "").toLowerCase().includes(s.toLowerCase())
    );
    const thumbs = (item.images || [])
      .slice(0, 2)
      .map((u) => resolveWorkerMediaUrl(u))
      .filter((u): u is string => Boolean(u));
    const custName = item.customer?.name || "Customer";
    const custFirst = custName.split(" ")[0] || "Customer";
    const custOrders = item.customer?.totalOrders ?? 0;

    return (
      <Pressable
        onPress={() => setSelectedJob(item)}
        style={{
          flexDirection: "row",
          gap: 12,
          backgroundColor: "#FFFFFF",
          padding: 14,
          borderBottomWidth: 1.5,
          borderBottomColor: "#E2E8F0",
        }}
      >
        {/* LEFT SIDE — Customer Profile */}
        <View
          style={{
            width: 72,
            alignItems: "center",
            paddingRight: 10,
            borderRightWidth: matchedSkill || workerSkills.length === 0 ? 2 : 1,
            borderRightColor:
              matchedSkill || workerSkills.length === 0 ? "#0F8B8D" : "#F1F5F9",
          }}
        >
          <View
            style={{
              width: 44,
              height: 44,
              borderRadius: 999,
              borderWidth: 1,
              borderColor: "rgba(18, 59, 93, 0.2)",
              backgroundColor: "rgba(18, 59, 93, 0.08)",
              alignItems: "center",
              justifyContent: "center",
              marginBottom: 4,
              overflow: "hidden",
            }}
          >
            {item.customer?.avatarUrl ? (
              <Avatar
                uri={resolveWorkerMediaUrl(item.customer.avatarUrl)}
                name={custName}
                size={44}
              />
            ) : (
              <Text
                style={{
                  fontSize: 15,
                  fontWeight: "900",
                  color: "#123B5D",
                }}
              >
                {custName.trim().charAt(0).toUpperCase() || "C"}
              </Text>
            )}
          </View>

          <Text
            style={{
              fontSize: 12.5,
              fontWeight: "800",
              color: "#123B5D",
              textAlign: "center",
            }}
            numberOfLines={1}
          >
            {custFirst}
          </Text>

          <View
            style={{
              marginTop: 3,
              flexDirection: "row",
              alignItems: "center",
              gap: 3,
            }}
          >
            <Star size={11} color="#F59E0B" fill="#F59E0B" />
            <Text style={{ fontSize: 11, fontWeight: "800", color: "#F59E0B" }}>
              {(item.customer?.rating ?? 5).toFixed(1)}
            </Text>
          </View>

          <Text
            style={{
              marginTop: 2,
              fontSize: 9.5,
              fontWeight: "700",
              color: "#64748B",
            }}
            numberOfLines={1}
          >
            {custOrders} {custOrders === 1 ? "order" : "orders"}
          </Text>

          <Text
            style={{
              marginTop: 2,
              fontSize: 9.5,
              fontWeight: "500",
              color: "#94A3B8",
            }}
          >
            {formatRelativeTime(item.createdAt)}
          </Text>
        </View>

        {/* MIDDLE SECTION — Job Request Information */}
        <View style={{ flex: 1, gap: 6 }}>
          {/* Top Row: Distance Pill + Location Area */}
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 4,
                borderRadius: 999,
                backgroundColor: "rgba(15, 139, 141, 0.1)",
                paddingHorizontal: 8,
                paddingVertical: 3,
              }}
            >
              <MapPin size={12} color="#0F8B8D" />
              <Text style={{ fontSize: 11.5, fontWeight: "800", color: "#0F8B8D" }}>
                {typeof item.distanceKm === "number"
                  ? `${item.distanceKm.toFixed(1)} km`
                  : "Nearby"}
              </Text>
            </View>

            <Text
              style={{
                flex: 1,
                fontSize: 14.5,
                fontWeight: "800",
                color: "#123B5D",
              }}
              numberOfLines={1}
            >
              {item.area || item.address || "Peshawar"}
            </Text>
          </View>

          {/* Row 2: Urgent + Category Pill */}
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
            {isUrgent ? (
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 3,
                  borderRadius: 999,
                  backgroundColor: "rgba(245, 158, 11, 0.15)",
                  borderWidth: 1,
                  borderColor: "rgba(245, 158, 11, 0.3)",
                  paddingHorizontal: 8,
                  paddingVertical: 2,
                }}
              >
                <Zap size={11} color="#D97706" fill="#D97706" />
                <Text style={{ fontSize: 10.5, fontWeight: "800", color: "#B45309" }}>
                  Immediate
                </Text>
              </View>
            ) : null}

            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 4,
                borderRadius: 999,
                backgroundColor: "#F1F5F9",
                paddingHorizontal: 8,
                paddingVertical: 3,
              }}
            >
              <Wrench size={11} color="#0F8B8D" />
              <Text style={{ fontSize: 10.5, fontWeight: "700", color: "#123B5D" }}>
                {item.category?.name || "Service"}
              </Text>
            </View>
          </View>

          {/* Row 3: Job Title */}
          <Text
            style={{
              fontSize: 13.5,
              fontWeight: "700",
              color: "#123B5D",
              lineHeight: 18,
            }}
            numberOfLines={2}
          >
            {item.title}
          </Text>

          {/* Voice Note Pill */}
          {item.voiceNoteUrl ? (
            <View
              style={{
                alignSelf: "flex-start",
                flexDirection: "row",
                alignItems: "center",
                gap: 4,
                borderRadius: 999,
                backgroundColor: "rgba(15, 139, 141, 0.1)",
                borderWidth: 1,
                borderColor: "rgba(15, 139, 141, 0.2)",
                paddingHorizontal: 8,
                paddingVertical: 3,
              }}
            >
              <Volume2 size={11} color="#0F8B8D" />
              <Text style={{ fontSize: 10.5, fontWeight: "700", color: "#0F8B8D" }}>
                Voice Note Attached
              </Text>
            </View>
          ) : null}

          {/* 2 Image Thumbnails */}
          {thumbs.length > 0 ? (
            <View
              style={{
                marginTop: 4,
                paddingTop: 6,
                borderTopWidth: 1,
                borderTopColor: "#F1F5F9",
                flexDirection: "row",
                gap: 6,
              }}
            >
              {thumbs.map((uri, i) => (
                <Image
                  key={i}
                  source={{ uri }}
                  style={{
                    width: 42,
                    height: 42,
                    borderRadius: 8,
                    borderWidth: 1,
                    borderColor: "#F1F5F9",
                  }}
                  resizeMode="cover"
                />
              ))}
            </View>
          ) : null}
        </View>
      </Pressable>
    );
  };

  return (
    <SafeAreaView className="flex-1 bg-white" edges={["top"]}>
      {/* Header matching Web DashboardHeader pixel-by-pixel */}
      <View className="flex-row items-center justify-between border-b border-slate-200 bg-white px-4 py-2.5">
        <Pressable
          onPress={() => setDrawerOpen(true)}
          hitSlop={8}
          className="p-2 rounded-xl"
        >
          <Menu size={20} color="#334155" />
        </Pressable>

        {/* Center: Offline (left) | Online (right) Segmented Pill */}
        <View
          style={{
            flexDirection: "row",
            height: 36,
            width: 148,
            alignItems: "center",
            borderRadius: 999,
            backgroundColor: "#E2E8F0",
            overflow: "hidden",
          }}
        >
          <Pressable
            onPress={() => void handleToggleOnline(false)}
            style={{
              flex: 1,
              height: 36,
              alignItems: "center",
              justifyContent: "center",
              borderRadius: 999,
              backgroundColor: !isOnline ? "#EF4444" : "transparent",
            }}
          >
            <Text
              style={{
                fontSize: 12,
                fontWeight: "800",
                color: !isOnline ? "#FFFFFF" : "#64748B",
              }}
            >
              Offline
            </Text>
          </Pressable>
          <Pressable
            onPress={() => void handleToggleOnline(true)}
            style={{
              flex: 1,
              height: 36,
              alignItems: "center",
              justifyContent: "center",
              borderRadius: 999,
              backgroundColor: isOnline ? "#16A34A" : "transparent",
            }}
          >
            <Text
              style={{
                fontSize: 12,
                fontWeight: "800",
                color: isOnline ? "#FFFFFF" : "#64748B",
              }}
            >
              Online
            </Text>
          </Pressable>
        </View>

        <Pressable
          onPress={() => setSettingsOpen(true)}
          hitSlop={8}
          className="p-2 rounded-xl"
        >
          <Settings size={20} color={settingsOpen ? "#0F8B8D" : "#334155"} />
        </Pressable>
      </View>

      {walletBalance < 0 ? (
        <Pressable
          onPress={() => setTopUpOpen(true)}
          className="mx-4 mt-3 flex-row items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5"
        >
          <View className="flex-row items-center gap-2 flex-1">
            <AlertTriangle size={16} color="#DC2626" />
            <Text className="flex-1 text-xs font-semibold text-rose-800">
              Wallet balance ({formatRs(walletBalance)}) is negative. Tap to top up.
            </Text>
          </View>
        </Pressable>
      ) : null}

      {hiddenJobIds.length > 0 ? (
        <View className="mx-4 mt-3 flex-row items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2">
          <Text className="text-xs font-medium text-slate-600">
            {hiddenJobIds.length} job request(s) hidden
          </Text>
          <Pressable
            onPress={() => setHiddenJobIds([])}
            className="flex-row items-center gap-1"
          >
            <RotateCcw size={12} color="#0F8B8D" />
            <Text className="text-xs font-bold text-[#0F8B8D]">Reset & show all</Text>
          </Pressable>
        </View>
      ) : null}

      {isLoading ? (
        <LoadingState label="Scanning nearby jobs..." />
      ) : !isOnline || visibleJobs.length === 0 ? (
        <FlatList
          data={[]}
          keyExtractor={() => "empty"}
          renderItem={() => null}
          contentContainerStyle={{ flexGrow: 1 }}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={() => void refetch()}
              tintColor="#0F8B8D"
            />
          }
          ListEmptyComponent={<RadarSearchView isOnline={isOnline} />}
        />
      ) : (
        <FlatList
          data={visibleJobs}
          keyExtractor={(item) => item.id}
          renderItem={renderJobCard}
          contentContainerStyle={{ backgroundColor: "#FFFFFF", paddingBottom: 32 }}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={() => void refetch()}
              tintColor="#0F8B8D"
            />
          }
        />
      )}

      {toastMsg ? (
        <View className="absolute bottom-6 left-6 right-6 items-center">
          <View className="flex-row items-center gap-2 rounded-full bg-[#123B5D] px-4 py-2.5 shadow-lg">
            <Clock size={14} color="#F59E0B" />
            <Text className="text-xs font-bold text-white">{toastMsg}</Text>
          </View>
        </View>
      ) : null}

      <Modal
        visible={settingsOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setSettingsOpen(false)}
      >
        <Pressable
          onPress={() => setSettingsOpen(false)}
          className="flex-1 justify-start items-end bg-slate-900/30 pt-20 pr-4"
        >
          <View className="w-64 rounded-2xl border border-slate-200 bg-white p-4 gap-3 shadow-lg">
            <Text className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
              Radar Preferences
            </Text>
            <View className="flex-row items-center justify-between">
              <Text className="text-xs font-bold text-[#123B5D]">
                Show Relevant Jobs Only
              </Text>
              <Switch
                value={onlyRelevant}
                onValueChange={setOnlyRelevant}
                trackColor={{ false: "#CBD5E1", true: "#0F8B8D" }}
              />
            </View>
          </View>
        </Pressable>
      </Modal>

      <JobRequestModal
        visible={Boolean(selectedJob)}
        job={selectedJob}
        walletBalance={walletBalance}
        hasActivePendingOfferElsewhere={activePendingElsewhere}
        onClose={() => setSelectedJob(null)}
        onOpenTopUp={() => {
          setSelectedJob(null);
          setTopUpOpen(true);
        }}
        onOfferOutcome={(outcome) => {
          showToast(
            outcome === "declined"
              ? "Customer declined the offer."
              : outcome === "expired"
              ? "Offer expired after 50s."
              : "Job is no longer available."
          );
          void refetch();
        }}
      />

      <WalletTopUpModal
        visible={topUpOpen}
        balance={walletBalance}
        onClose={() => setTopUpOpen(false)}
      />

      <WorkerDrawer visible={drawerOpen} onClose={() => setDrawerOpen(false)} />
    </SafeAreaView>
  );
}
