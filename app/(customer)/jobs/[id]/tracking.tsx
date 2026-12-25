import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import {
  Bell,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  LockKeyhole,
  MapPin,
  Menu,
  MessageSquare,
  Navigation,
  Phone,
  ShieldCheck,
  Star,
  UserCheck,
  Wrench,
} from "lucide-react-native";
import {
  BackHandler,
  Linking,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import Animated, {
  cancelAnimation,
  Extrapolation,
  FadeInUp,
  FadeOutDown,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import MapView, { Marker, Polyline } from "react-native-maps";
import { StatusBar } from "expo-status-bar";
import { SafeAreaView } from "react-native-safe-area-context";
import { CustomerArrivalOtpModal } from "@/components/customer/customer-arrival-otp-modal";
import { CustomerDrawer } from "@/components/customer/customer-drawer";
import { CustomerRepairQuoteModal } from "@/components/customer/customer-repair-quote-modal";
import { CustomerReviewModal } from "@/components/customer/customer-review-modal";
import { Avatar } from "@/components/ui/avatar";
import {
  fetchCustomerJobDetail,
  fetchCustomerNotifications,
  fetchCustomerVisits,
  fetchInitialWorkerLocation,
  resolveMediaUrl,
} from "@/features/customer/customer-api";
import { formatRs } from "@/lib/money";
import { formatOrderCode } from "@/lib/order-code";
import { getSocket } from "@/lib/socket";
import { SOCKET_EVENTS } from "@/lib/socket-events";
import { Shadows } from "@/theme/colors";

type StepStatus = "completed" | "current" | "pending";

interface TimelineStep {
  id: string;
  label: string;
  description: string;
  status: StepStatus;
  timestamp?: string;
}

type LatLng = { latitude: number; longitude: number };
const osrmCustomerRouteCache = new Map<string, LatLng[]>();

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export default function CustomerJobTrackingScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();

  const mapRef = useRef<MapView>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [otpModalOpen, setOtpModalOpen] = useState(false);
  const [arrivalPending, setArrivalPending] = useState(false);
  const [quoteModalOpen, setQuoteModalOpen] = useState(false);
  const [reviewModalOpen, setReviewModalOpen] = useState(false);
  const [workerCoords, setWorkerCoords] = useState<{
    latitude: number | null;
    longitude: number | null;
  }>({ latitude: null, longitude: null });

  const {
    data: job,
    refetch: refetchJob,
    isRefetching,
  } = useQuery({
    queryKey: ["customer", "job", id],
    queryFn: () => fetchCustomerJobDetail(id!),
    enabled: Boolean(id),
  });

  const { data: visits = [], refetch: refetchVisits } = useQuery({
    queryKey: ["customer", "visits"],
    queryFn: fetchCustomerVisits,
  });

  const { data: notifications = [] } = useQuery({
    queryKey: ["customer", "notifications"],
    queryFn: fetchCustomerNotifications,
  });

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.isRead).length,
    [notifications]
  );

  const activeVisit = (
    visits as Array<{
      id: string;
      jobId?: string;
      arrivalOtp?: string;
      isArrivalPending?: boolean;
      arrivalPending?: boolean;
      status?: string;
    }>
  ).find((v) => v.jobId === id || (job?.id && v.jobId === job.id));

  const trackingJobId = job?.id || id;

  useEffect(() => {
    const socket = getSocket("CUSTOMER");
    if (trackingJobId) {
      socket.emit(SOCKET_EVENTS.locationTrackStart, { jobId: trackingJobId });
      void fetchInitialWorkerLocation(trackingJobId).then((loc) => {
        if (
          loc &&
          typeof loc.latitude === "number" &&
          typeof loc.longitude === "number" &&
          loc.latitude !== 0 &&
          loc.longitude !== 0
        ) {
          setWorkerCoords({
            latitude: loc.latitude,
            longitude: loc.longitude,
          });
        }
      });
    }

    const handleUpdate = (payload: {
      jobId?: string;
      latitude?: number;
      longitude?: number;
    }) => {
      if (
        (!payload.jobId || payload.jobId === id) &&
        typeof payload.latitude === "number" &&
        typeof payload.longitude === "number"
      ) {
        setWorkerCoords({
          latitude: payload.latitude,
          longitude: payload.longitude,
        });
      }
    };

    const matchesCurrentJob = (payload?: { jobId?: string; visitId?: string }) => {
      if (!payload?.jobId && !payload?.visitId) return true;
      if (payload.jobId && (payload.jobId === id || (job?.id && payload.jobId === job.id))) {
        return true;
      }
      if (payload.visitId && activeVisit?.id && payload.visitId === activeVisit.id) {
        return true;
      }
      return false;
    };

    const handleStatusRefresh = (payload?: {
      jobId?: string;
      visitId?: string;
      arrivalPending?: boolean;
    }) => {
      if (payload?.arrivalPending && matchesCurrentJob(payload)) {
        setArrivalPending(true);
        setOtpModalOpen(true);
      }
      void queryClient.invalidateQueries({ queryKey: ["customer", "job", id] });
      void queryClient.invalidateQueries({ queryKey: ["customer", "visits"] });
    };

    const handleVisitArrived = (payload?: { jobId?: string; visitId?: string }) => {
      if (matchesCurrentJob(payload)) {
        setArrivalPending(true);
        setOtpModalOpen(true);
      }
      void queryClient.invalidateQueries({ queryKey: ["customer", "job", id] });
      void queryClient.invalidateQueries({ queryKey: ["customer", "visits"] });
    };

    const handleOtpVerified = (payload?: { jobId?: string; visitId?: string }) => {
      if (matchesCurrentJob(payload)) {
        setArrivalPending(false);
      }
      void queryClient.invalidateQueries({ queryKey: ["customer", "job", id] });
      void queryClient.invalidateQueries({ queryKey: ["customer", "visits"] });
    };

    socket.on(SOCKET_EVENTS.locationUpdate, handleUpdate);
    socket.on(SOCKET_EVENTS.jobStatusChanged, handleStatusRefresh);
    socket.on(SOCKET_EVENTS.visitArrived, handleVisitArrived);
    socket.on(SOCKET_EVENTS.jobCompleted, handleStatusRefresh);
    socket.on("job:status:changed", handleStatusRefresh);
    socket.on("visit:otp:verified", handleOtpVerified);

    return () => {
      socket.off(SOCKET_EVENTS.locationUpdate, handleUpdate);
      socket.off(SOCKET_EVENTS.jobStatusChanged, handleStatusRefresh);
      socket.off(SOCKET_EVENTS.visitArrived, handleVisitArrived);
      socket.off(SOCKET_EVENTS.jobCompleted, handleStatusRefresh);
      socket.off("job:status:changed", handleStatusRefresh);
      socket.off("visit:otp:verified", handleOtpVerified);
      if (trackingJobId) {
        socket.emit(SOCKET_EVENTS.locationTrackStop, { jobId: trackingJobId });
      }
    };
  }, [id, job?.id, activeVisit?.id, trackingJobId, queryClient]);

  const rawStatus = (job?.status || "WORKER_ASSIGNED").toUpperCase();
  const isCompleted = ["COMPLETED", "PAID", "REVIEWED"].includes(rawStatus);
  const isInspection = [
    "INSPECTING",
    "INSPECTION_IN_PROGRESS",
    "INSPECTION_SUBMITTED",
    "INSPECTION_DONE",
    "VISIT_COMPLETED",
    "REPAIR_PROPOSED",
    "REPAIR_NEGOTIATING",
    "REPAIR_APPROVED",
    "REPAIR_IN_PROGRESS",
    "IN_PROGRESS",
  ].includes(rawStatus);
  const isVisitArrivalPending = Boolean(
    activeVisit?.isArrivalPending ||
      activeVisit?.arrivalPending ||
      activeVisit?.arrivalOtp
  );
  const isArrived =
    rawStatus === "ARRIVED" ||
    ((arrivalPending || isVisitArrivalPending) && !isInspection && !isCompleted);
  const didAutoOpenOtpRef = useRef(false);

  useEffect(() => {
    if (isInspection || isCompleted) {
      setArrivalPending(false);
    }
  }, [isInspection, isCompleted]);

  useEffect(() => {
    if (isArrived && !didAutoOpenOtpRef.current) {
      didAutoOpenOtpRef.current = true;
      setOtpModalOpen(true);
    } else if (!isArrived) {
      didAutoOpenOtpRef.current = false;
    }
  }, [isArrived]);
  const isEnRoute =
    rawStatus === "VISIT_IN_PROGRESS" ||
    rawStatus === "EN_ROUTE" ||
    rawStatus === "DISPATCHED" ||
    rawStatus === "ON_THE_WAY";

  const currentStepIdx = isCompleted
    ? 4
    : isInspection
    ? 3
    : isArrived
    ? 2
    : isEnRoute
    ? 1
    : 0;

  const scheduledTimeLabel = useMemo(() => {
    const raw = job?.preferredVisitTime || job?.createdAt;
    if (!raw) return undefined;
    try {
      return new Date(raw).toLocaleTimeString([], {
        hour: "numeric",
        minute: "2-digit",
      });
    } catch {
      return undefined;
    }
  }, [job?.preferredVisitTime, job?.createdAt]);

  const isImmediate =
    ["URGENT", "EMERGENCY", "HIGH", "IMMEDIATE"].includes(
      (job?.urgency || "").toUpperCase()
    ) || !job?.preferredVisitTime;

  const timelineSteps: TimelineStep[] = useMemo(() => {
    const base = [
      {
        id: "SCHEDULED",
        label: isImmediate ? "Visit Confirmed" : "Visit Scheduled",
        description: "Confirmed with technician",
        timestamp: scheduledTimeLabel,
      },
      {
        id: "EN_ROUTE",
        label: "Heading to Location",
        description: "Technician on route",
      },
      {
        id: "ARRIVED",
        label: "Doorstep Arrival",
        description: "Doorstep PIN verification",
      },
      {
        id: "INSPECTION",
        label: "On-Site Inspection",
        description: "Diagnosing fault on-site",
      },
      {
        id: "COMPLETED",
        label: "Visit Completed",
        description: "Inspection & visit finished",
      },
    ];
    return base.map((s, idx) => ({
      ...s,
      status:
        idx < currentStepIdx || isCompleted
          ? "completed"
          : idx === currentStepIdx
          ? "current"
          : "pending",
    }));
  }, [currentStepIdx, isCompleted, scheduledTimeLabel]);

  const stageMeta = useMemo(() => {
    if (isCompleted) {
      return {
        headline: "Visit Completed & Settled",
        explanation:
          "Your technician has completed the visit. Review the summary or leave feedback below.",
        nextStep: "Service complete. You can rate your technician anytime from My Bookings.",
        dotColor: "#2a6959",
        barColor: "#2a6959",
      };
    }
    if (isInspection) {
      return {
        headline: "On-Site Inspection In Progress",
        explanation:
          "Doorstep PIN verified. The technician is inside inspecting the fault and preparing next steps.",
        nextStep:
          "Wait for the diagnostic findings or repair quote approval prompt if repairs are needed.",
        dotColor: "#2a6959",
        barColor: "#00372c",
      };
    }
    if (isArrived) {
      return {
        headline: "Technician Arrived at Your Doorstep",
        explanation:
          "Your technician is outside. Ask for their 4-digit Doorstep PIN before allowing entry.",
        nextStep: "Verify the 4-digit Doorstep PIN to begin the on-site inspection.",
        dotColor: "#fcaa33",
        barColor: "#fcaa33",
      };
    }
    if (isEnRoute) {
      return {
        headline: "Technician is Heading to Your Location",
        explanation:
          "Your assigned technician has started the trip and is sharing live GPS location updates.",
        nextStep: "Once the technician arrives, you will receive a Doorstep PIN verification prompt.",
        dotColor: "#2a6959",
        barColor: "#00372c",
      };
    }
    return {
      headline: isImmediate ? "Visit Confirmed" : "Visit Confirmed & Scheduled",
      explanation: isImmediate
        ? "Your visit is confirmed. The technician will begin travel to your location shortly."
        : "Your visit is confirmed. The technician will begin travel to your location at the scheduled time.",
      nextStep: "Live tracking will activate as soon as the technician begins traveling.",
      dotColor: "#00372c",
      barColor: "#002018",
    };
  }, [isArrived, isCompleted, isEnRoute, isImmediate, isInspection]);

  const tech = job?.worker || job?.selectedWorker;
  const techName = tech?.name || "Assigned Technician";
  const techAvatar = resolveMediaUrl(tech?.avatarUrl);
  const techPhone = tech?.phone;
  const techRating =
    typeof tech?.rating === "number"
      ? tech.rating
      : typeof (tech?.rating as { average?: number } | undefined)?.average === "number"
      ? (tech?.rating as { average?: number }).average
      : null;

  const orderCode = formatOrderCode(job?.orderCode || job?.id || id || "");
  const categoryName = job?.category?.name || job?.categoryName || "Service";
  const visitCharge =
    job?.lockedVisitCharge ?? job?.visitCharge ?? job?.estimatedBudget ?? 500;
  const custLat = job?.latitude && job.latitude !== 0 ? job.latitude : 34.0048;
  const custLng = job?.longitude && job.longitude !== 0 ? job.longitude : 71.5113;

  const displayOtp =
    activeVisit?.arrivalOtp || job?.arrivalOtp || job?.securityPin;
  const pendingRepair = job?.repairs?.find(
    (r) => r.status === "PROPOSED" || r.status === "COUNTERED"
  );
  const rawPendingAmount = Number(
    (pendingRepair as { proposedAmount?: unknown; amount?: unknown; lockedAmount?: unknown } | undefined)
      ?.proposedAmount ??
      (pendingRepair as { amount?: unknown } | undefined)?.amount ??
      (pendingRepair as { lockedAmount?: unknown } | undefined)?.lockedAmount ??
      0
  );
  const pendingRepairAmount = Number.isFinite(rawPendingAmount)
    ? rawPendingAmount
    : 0;

  const dateStr = useMemo(() => {
    const raw = job?.preferredVisitTime || job?.createdAt;
    if (!raw) return "Today";
    try {
      return new Date(raw).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      });
    } catch {
      return "Today";
    }
  }, [job?.preferredVisitTime, job?.createdAt]);

  const { height: windowHeight } = useWindowDimensions();
  const EXPANDED_Y = Math.round(windowHeight * 0.1);
  const COLLAPSED_Y = Math.round(windowHeight * 0.37);

  const [isSheetExpanded, setIsSheetExpanded] = useState(false);
  const [exitToastVisible, setExitToastVisible] = useState(false);
  const lastBackPressRef = useRef(0);
  const sheetY = useSharedValue(COLLAPSED_Y);
  const dragStartYRef = useRef(COLLAPSED_Y);
  const scrollOffsetRef = useRef(0);
  const scrollViewRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const isExpandedRef = useRef(false);
  const touchStartYRef = useRef(0);

  const isJobTerminal =
    Boolean(job) &&
    (isCompleted || (job?.status || "").toUpperCase() === "CANCELLED");

  useEffect(() => {
    if (!isJobTerminal) return;
    void queryClient.invalidateQueries({ queryKey: ["customer", "jobs"] });
    void queryClient.invalidateQueries({ queryKey: ["customer", "visits"] });
    router.replace("/(customer)/dashboard");
  }, [isJobTerminal, queryClient, router]);

  useFocusEffect(
    useCallback(() => {
      if (isJobTerminal) return;
      const sub = BackHandler.addEventListener("hardwareBackPress", () => {
        const now = Date.now();
        if (now - lastBackPressRef.current < 2000) {
          BackHandler.exitApp();
          return true;
        }
        lastBackPressRef.current = now;
        setExitToastVisible(true);
        setTimeout(() => setExitToastVisible(false), 2000);
        return true;
      });
      return () => sub.remove();
    }, [isJobTerminal])
  );

  const sheetAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: sheetY.value }],
  }));

  const mapScrimAnimatedStyle = useAnimatedStyle(() => ({
    opacity: interpolate(
      sheetY.value,
      [EXPANDED_Y, COLLAPSED_Y],
      [0.48, 0],
      Extrapolation.CLAMP
    ),
  }));

  const handleAnimatedStyle = useAnimatedStyle(() => ({
    width: interpolate(
      sheetY.value,
      [EXPANDED_Y, COLLAPSED_Y],
      [54, 42],
      Extrapolation.CLAMP
    ),
  }));

  const snapSheet = (expand: boolean, velocityY = 0) => {
    isExpandedRef.current = expand;
    setIsSheetExpanded(expand);
    if (!expand) {
      scrollOffsetRef.current = 0;
      scrollViewRef.current?.scrollTo({ y: 0, animated: false });
    }
    sheetY.value = withSpring(expand ? EXPANDED_Y : COLLAPSED_Y, {
      damping: 28,
      stiffness: 190,
      mass: 0.9,
      velocity: velocityY,
    });
  };

  const sheetPanResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponderCapture: (_, g) => {
          if (Math.abs(g.dy) < 2 || Math.abs(g.dy) <= Math.abs(g.dx)) return false;
          if (!isExpandedRef.current) return true;
          return scrollOffsetRef.current <= 2 && g.dy > 2;
        },
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: () => {
          cancelAnimation(sheetY);
          dragStartYRef.current = sheetY.value;
        },
        onPanResponderMove: (_, g) => {
          const next = Math.max(
            EXPANDED_Y,
            Math.min(COLLAPSED_Y, dragStartYRef.current + g.dy)
          );
          sheetY.value = next;
        },
        onPanResponderRelease: (_, g) => {
          const midpoint = (EXPANDED_Y + COLLAPSED_Y) / 2;
          const velocityPx = g.vy * 1000;
          if (g.vy < -0.35) {
            snapSheet(true, velocityPx);
          } else if (g.vy > 0.35) {
            snapSheet(false, velocityPx);
          } else {
            snapSheet(sheetY.value < midpoint, velocityPx);
          }
        },
      }),
    [COLLAPSED_Y, EXPANDED_Y]
  );

  const handlePanResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => false,
        onMoveShouldSetPanResponder: (_, g) =>
          Math.abs(g.dy) > 4 && Math.abs(g.dy) > Math.abs(g.dx),
        onPanResponderGrant: () => {
          cancelAnimation(sheetY);
          dragStartYRef.current = sheetY.value;
        },
        onPanResponderMove: (_, g) => {
          const next = Math.max(
            EXPANDED_Y,
            Math.min(COLLAPSED_Y, dragStartYRef.current + g.dy)
          );
          sheetY.value = next;
        },
        onPanResponderRelease: (_, g) => {
          const midpoint = (EXPANDED_Y + COLLAPSED_Y) / 2;
          const velocityPx = g.vy * 1000;
          if (g.vy < -0.35) {
            snapSheet(true, velocityPx);
          } else if (g.vy > 0.35) {
            snapSheet(false, velocityPx);
          } else {
            snapSheet(sheetY.value < midpoint, velocityPx);
          }
        },
      }),
    [COLLAPSED_Y, EXPANDED_Y]
  );

  const hasWorkerCoords =
    typeof workerCoords.latitude === "number" &&
    typeof workerCoords.longitude === "number" &&
    workerCoords.latitude !== 0 &&
    workerCoords.longitude !== 0;

  const showTechnicianPin = Boolean(tech) || hasWorkerCoords;
  const effectiveWorkerLat = hasWorkerCoords
    ? workerCoords.latitude!
    : Number((custLat - 0.015).toFixed(6));
  const effectiveWorkerLng = hasWorkerCoords
    ? workerCoords.longitude!
    : Number((custLng - 0.012).toFixed(6));

  const routeCacheKey = `${job?.id || id}:${custLat.toFixed(4)},${custLng.toFixed(4)}`;
  const [routeCoords, setRouteCoords] = useState<LatLng[]>(
    () => osrmCustomerRouteCache.get(routeCacheKey) ?? []
  );
  const lastFetchedOriginRef = useRef<LatLng | null>(null);

  useEffect(() => {
    if (!showTechnicianPin) return;
    let cancelled = false;
    const prev = lastFetchedOriginRef.current;
    const movedKm = prev
      ? haversineKm(prev.latitude, prev.longitude, effectiveWorkerLat, effectiveWorkerLng)
      : Infinity;
    const cached = osrmCustomerRouteCache.get(routeCacheKey);
    if (cached && cached.length > 1 && routeCoords.length <= 1) {
      setRouteCoords(cached);
    }
    if (prev && movedKm < 0.08 && (routeCoords.length > 1 || (cached && cached.length > 1))) {
      return;
    }

    const fetchRoute = async (attempt = 0): Promise<void> => {
      try {
        const url = `https://router.project-osrm.org/route/v1/driving/${effectiveWorkerLng},${effectiveWorkerLat};${custLng},${custLat}?overview=full&geometries=geojson`;
        const res = await fetch(url);
        if (!res.ok) throw new Error(`OSRM ${res.status}`);
        const json = (await res.json()) as {
          routes?: Array<{ geometry?: { coordinates?: Array<[number, number]> } }>;
        };
        const raw = json?.routes?.[0]?.geometry?.coordinates;
        if (!cancelled && Array.isArray(raw) && raw.length > 1) {
          const pts = raw.map(([lng, lat]) => ({ latitude: lat, longitude: lng }));
          osrmCustomerRouteCache.set(routeCacheKey, pts);
          lastFetchedOriginRef.current = {
            latitude: effectiveWorkerLat,
            longitude: effectiveWorkerLng,
          };
          setRouteCoords(pts);
          mapRef.current?.fitToCoordinates(pts, {
            edgePadding: {
              top: 40,
              right: 50,
              bottom: Math.round(windowHeight * 0.65),
              left: 50,
            },
            animated: true,
          });
        }
      } catch {
        if (!cancelled && attempt < 2) {
          setTimeout(() => {
            if (!cancelled) void fetchRoute(attempt + 1);
          }, 1500 * (attempt + 1));
        }
      }
    };
    void fetchRoute();
    return () => {
      cancelled = true;
    };
  }, [
    showTechnicianPin,
    effectiveWorkerLat,
    effectiveWorkerLng,
    custLat,
    custLng,
    routeCacheKey,
    windowHeight,
  ]);

  const activePolyline =
    routeCoords.length > 1
      ? routeCoords
      : [
          { latitude: effectiveWorkerLat, longitude: effectiveWorkerLng },
          { latitude: custLat, longitude: custLng },
        ];

  return (
    <SafeAreaView className="flex-1 bg-[#f9f9f7]" edges={["bottom"]}>
      <StatusBar style={isSheetExpanded ? "light" : "dark"} />
      <CustomerDrawer visible={drawerOpen} onClose={() => setDrawerOpen(false)} />

      <CustomerArrivalOtpModal
        visible={otpModalOpen}
        onClose={() => setOtpModalOpen(false)}
        otp=""
        visitId={activeVisit?.id}
        jobId={job?.id || id}
        workerName={techName}
        jobTitle={job?.title}
        onVerified={() => {
          setArrivalPending(false);
          void queryClient.invalidateQueries({ queryKey: ["customer", "job", id] });
          void queryClient.invalidateQueries({ queryKey: ["customer", "visits"] });
        }}
      />

      {pendingRepair ? (
        <CustomerRepairQuoteModal
          visible={quoteModalOpen}
          onClose={() => setQuoteModalOpen(false)}
          repairId={pendingRepair.id}
          proposedAmount={pendingRepairAmount}
          visitCharge={visitCharge}
          description={pendingRepair.description}
          onUpdated={() => {
            void queryClient.invalidateQueries({ queryKey: ["customer", "job", id] });
          }}
        />
      ) : null}

      {job?.id ? (
        <CustomerReviewModal
          visible={reviewModalOpen}
          onClose={() => setReviewModalOpen(false)}
          jobId={job.id}
          workerName={techName}
          onSubmitted={() => {
            void queryClient.invalidateQueries({ queryKey: ["customer", "job", id] });
          }}
        />
      ) : null}

      <View className="flex-1 bg-[#eeeeec]">
        {/* Full-Bleed Fixed Interactive Map (20% visible when sheet expanded, 46% when collapsed) */}
        <MapView
          ref={mapRef}
          style={StyleSheet.absoluteFill}
          mapType="standard"
          onMapReady={() => {
            if (showTechnicianPin) {
              mapRef.current?.fitToCoordinates(activePolyline, {
                edgePadding: {
                  top: 40,
                  right: 50,
                  bottom: Math.round(windowHeight * 0.56),
                  left: 50,
                },
                animated: false,
              });
            }
          }}
          initialRegion={{
            latitude: showTechnicianPin ? (effectiveWorkerLat + custLat) / 2 : custLat,
            longitude: showTechnicianPin ? (effectiveWorkerLng + custLng) / 2 : custLng,
            latitudeDelta: 0.035,
            longitudeDelta: 0.035,
          }}
        >
          {showTechnicianPin ? (
            <>
              <Polyline
                key={`c-outline-${routeCoords.length > 1 ? routeCoords.length : "straight"}`}
                coordinates={activePolyline}
                strokeColor="#FFFFFF"
                strokeWidth={8}
              />
              <Polyline
                key={`c-line-${routeCoords.length > 1 ? routeCoords.length : "straight"}`}
                coordinates={activePolyline}
                strokeColor="#00372c"
                strokeWidth={4.5}
              />
            </>
          ) : null}

          <Marker
            coordinate={{ latitude: custLat, longitude: custLng }}
            title="Service Address"
          >
            <View className="items-center">
              <View className="h-9 w-9 rounded-full bg-[#002018] border-2 border-white items-center justify-center">
                <MapPin size={16} color="#FFFFFF" />
              </View>
              <View className="mt-0.5 rounded-md bg-[#002018] px-1.5 py-0.5">
                <Text className="text-[9.5px] font-bold text-white">Service</Text>
              </View>
            </View>
          </Marker>

          {showTechnicianPin ? (
            <Marker
              coordinate={{
                latitude: effectiveWorkerLat,
                longitude: effectiveWorkerLng,
              }}
              title={techName}
            >
              <View className="items-center">
                <View className="h-9 w-9 rounded-full bg-[#00372c] border-2 border-white items-center justify-center">
                  <Navigation size={15} color="#FFFFFF" />
                </View>
                <View className="mt-0.5 rounded-md bg-[#00372c] px-1.5 py-0.5">
                  <Text className="text-[9.5px] font-bold text-white">
                    {techName.split(" ")[0] || "Tech"}
                  </Text>
                </View>
              </View>
            </Marker>
          ) : null}
        </MapView>

        {/* Map Dimming Scrim during Sheet Expansion */}
        <Animated.View
          pointerEvents={isSheetExpanded ? "auto" : "none"}
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: "#000000", zIndex: 1 },
            mapScrimAnimatedStyle,
          ]}
        >
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => snapSheet(false)}
          />
        </Animated.View>

        {/* Draggable InDrive-Style Bottom Sheet (snaps between 37% collapsed and 10% expanded) */}
        <Animated.View
          {...sheetPanResponder.panHandlers}
          onTouchStart={(e) => {
            touchStartYRef.current = e.nativeEvent.pageY;
          }}
          style={[
            {
              position: "absolute",
              left: 0,
              right: 0,
              top: 0,
              height: windowHeight + 80,
              borderTopLeftRadius: 28,
              borderTopRightRadius: 28,
              backgroundColor: "#f9f9f7",
              zIndex: 2,
            },
            sheetAnimatedStyle,
            Shadows.modalSheet,
          ]}
        >
          {/* Sheet Drag Handle */}
          <Pressable
            {...handlePanResponder.panHandlers}
            onPress={() => snapSheet(!isSheetExpanded)}
            style={{ alignItems: "center", paddingTop: 10, paddingBottom: 8 }}
          >
            <Animated.View
              style={[
                {
                  height: 4.5,
                  borderRadius: 999,
                  backgroundColor: "#c0c8c4",
                },
                handleAnimatedStyle,
              ]}
            />
          </Pressable>

          <ScrollView
            ref={scrollViewRef}
            scrollEnabled={isSheetExpanded}
            bounces={false}
            overScrollMode="never"
            scrollEventThrottle={16}
            onScroll={(e) => {
              scrollOffsetRef.current = e.nativeEvent.contentOffset.y;
            }}
            onScrollEndDrag={(e) => {
              if (
                isExpandedRef.current &&
                e.nativeEvent.contentOffset.y <= 2 &&
                (e.nativeEvent.velocity?.y ?? 0) <= 0
              ) {
                snapSheet(false);
              }
            }}
            onTouchEnd={(e) => {
              if (
                isExpandedRef.current &&
                scrollOffsetRef.current <= 2 &&
                e.nativeEvent.pageY - touchStartYRef.current > 35
              ) {
                snapSheet(false);
              }
            }}
            style={{ maxHeight: windowHeight - EXPANDED_Y }}
            contentContainerStyle={{
              paddingHorizontal: 16,
              paddingBottom: 56,
              gap: 14,
            }}
            showsVerticalScrollIndicator={false}
          >

        {/* B. MAIN TRACKING & TIMELINE CARD */}
        <View style={[{ borderRadius: 24 }, Shadows.subtleCard]}>
          <View className="bg-white rounded-3xl overflow-hidden">
            {/* Top Status Accent Bar */}
            <View style={{ height: 6, width: "100%", backgroundColor: stageMeta.barColor }} />

            <View className="p-5 gap-5">
              {/* Doorstep Arrival PIN Callout */}
              {isArrived ? (
                <Pressable
                  onPress={() => setOtpModalOpen(true)}
                  className="p-4 rounded-2xl bg-amber-50 border border-amber-300 flex-row items-center justify-between gap-3"
                >
                  <View className="flex-row items-center gap-3 flex-1">
                    <View className="h-10 w-10 rounded-xl bg-amber-500 items-center justify-center">
                      <LockKeyhole size={18} color="#FFFFFF" />
                    </View>
                    <View className="flex-1">
                      <Text className="text-xs font-extrabold text-amber-900">
                        {`${techName} arrived at your doorstep!`}
                      </Text>
                      <Text className="text-[11px] text-amber-800 mt-0.5">
                        Ask the technician for the 4-digit OTP and tap to verify
                      </Text>
                    </View>
                  </View>
                  <View className="px-3 py-1.5 rounded-xl bg-amber-600">
                    <Text className="text-[11px] font-bold text-white">
                      Enter PIN
                    </Text>
                  </View>
                </Pressable>
              ) : null}

              {/* Pending Repair Quote Callout */}
              {pendingRepair ? (
                <Pressable
                  onPress={() => setQuoteModalOpen(true)}
                  className="p-4 rounded-2xl bg-amber-50 border border-amber-300 flex-row items-center justify-between gap-3"
                >
                  <View className="flex-1">
                    <Text className="text-xs font-extrabold text-amber-900">
                      Repair Quote Proposed ({formatRs(pendingRepairAmount)})
                    </Text>
                    <Text className="text-[11px] text-amber-800 mt-0.5">
                      Tap to approve or decline.
                    </Text>
                  </View>
                  <View className="px-3 py-1.5 rounded-xl bg-[#00372c]">
                    <Text className="text-[11px] font-bold text-white">Review</Text>
                  </View>
                </Pressable>
              ) : null}

              {/* Completed Review Callout */}
              {isCompleted && !job?.hasReviewed ? (
                <Pressable
                  onPress={() => setReviewModalOpen(true)}
                  className="p-4 rounded-2xl bg-amber-50 border border-amber-300 flex-row items-center justify-between gap-3"
                >
                  <View className="flex-row items-center gap-3 flex-1">
                    <View className="h-10 w-10 rounded-xl bg-amber-500 items-center justify-center">
                      <Star size={18} color="#FFFFFF" fill="#FFFFFF" />
                    </View>
                    <View className="flex-1">
                      <Text className="text-xs font-extrabold text-[#002018]">
                        Job Completed! Rate Technician
                      </Text>
                      <Text className="text-[11px] text-slate-600 mt-0.5">
                        Share feedback on {techName}&apos;s service quality.
                      </Text>
                    </View>
                  </View>
                  <View className="px-3 py-1.5 rounded-xl bg-amber-500">
                    <Text className="text-[11px] font-bold text-[#1a1c1b]">
                      Rate Now
                    </Text>
                  </View>
                </Pressable>
              ) : null}

              {/* Status Header & Headline */}
              <View className="gap-1.5">
                <View className="flex-row items-center gap-2.5">
                  <View
                    style={{
                      width: 12,
                      height: 12,
                      borderRadius: 999,
                      backgroundColor: stageMeta.dotColor,
                    }}
                  />
                  <Text className="text-base font-extrabold text-[#002018] flex-1">
                    {stageMeta.headline}
                  </Text>
                </View>
                <Text className="text-xs text-slate-600 leading-5 pl-[22px]">
                  {stageMeta.explanation}
                </Text>
              </View>

              {/* 5-Step Vertical Timeline */}
              <View className="pt-4 border-t border-slate-100">
                {timelineSteps.map((step, idx) => {
                  const isStepDone = step.status === "completed";
                  const isStepCurrent = step.status === "current";
                  const isLast = idx === timelineSteps.length - 1;

                  const StepIcon =
                    idx === 0
                      ? Calendar
                      : idx === 1
                      ? Navigation
                      : idx === 2
                      ? MapPin
                      : idx === 3
                      ? Wrench
                      : ShieldCheck;

                  return (
                    <View key={step.id} className="flex-row items-start gap-3.5 relative">
                      {/* Vertical Connecting Line */}
                      {!isLast ? (
                        <View
                          style={{
                            position: "absolute",
                            left: 17,
                            top: 36,
                            bottom: 0,
                            width: 2,
                            backgroundColor: isStepDone ? "#2a6959" : "#c0c8c4",
                          }}
                        />
                      ) : null}

                      {/* Circle Node */}
                      <View
                        style={{
                          width: 36,
                          height: 36,
                          borderRadius: 999,
                          alignItems: "center",
                          justifyContent: "center",
                          backgroundColor: isStepDone
                            ? "#2a6959"
                            : isStepCurrent
                            ? "#00372c"
                            : "#FFFFFF",
                          borderWidth: isStepDone || isStepCurrent ? 0 : 1.5,
                          borderColor: "#c0c8c4",
                          zIndex: 1,
                        }}
                      >
                        {isStepDone ? (
                          <Check size={16} color="#FFFFFF" strokeWidth={2.8} />
                        ) : isStepCurrent ? (
                          <StepIcon size={16} color="#FFFFFF" strokeWidth={2.4} />
                        ) : (
                          <Text className="text-xs font-bold text-slate-400">
                            {idx + 1}
                          </Text>
                        )}
                      </View>

                      {/* Step Content */}
                      <View className={`flex-1 ${isLast ? "pb-1" : "pb-5"}`}>
                        <View className="flex-row items-center justify-between gap-2">
                          <Text
                            className={`text-xs ${
                              isStepCurrent
                                ? "font-extrabold text-[#00372c]"
                                : isStepDone
                                ? "font-bold text-[#002018]"
                                : "font-medium text-slate-400"
                            }`}
                          >
                            {step.label}
                          </Text>
                          {isStepCurrent ? (
                            <View className="flex-row items-center gap-1 px-2 py-0.5 rounded-full bg-[#00372c]/10 border border-[#00372c]/20">
                              <View className="h-1.5 w-1.5 rounded-full bg-[#00372c]" />
                              <Text className="text-[10px] font-bold text-[#00372c]">
                                Current
                              </Text>
                            </View>
                          ) : isStepDone ? (
                            <View className="px-2 py-0.5 rounded-full bg-[#2a6959]/10">
                              <Text className="text-[10px] font-semibold text-[#2a6959]">
                                Done
                              </Text>
                            </View>
                          ) : null}
                        </View>

                        <Text className="text-[11px] text-slate-500 mt-0.5">
                          {step.description}
                        </Text>

                        {step.timestamp ? (
                          <View className="self-start mt-1.5 px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200">
                            <Text className="text-[10px] font-semibold text-slate-600">
                              {step.timestamp}
                            </Text>
                          </View>
                        ) : null}
                      </View>
                    </View>
                  );
                })}
              </View>

              {/* What to Expect Next */}
              <View style={Shadows.innerCard} className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex-row items-start gap-3">
                <View className="h-8 w-8 rounded-xl bg-[#00372c]/10 items-center justify-center mt-0.5">
                  <Clock size={16} color="#00372c" />
                </View>
                <View className="flex-1 gap-0.5">
                  <Text className="text-[10.5px] font-bold text-slate-400 uppercase tracking-wider">
                    What to expect next
                  </Text>
                  <Text className="text-xs font-medium text-slate-700 leading-5">
                    {stageMeta.nextStep}
                  </Text>
                </View>
              </View>
            </View>
          </View>
          </View>

          {/* C. ASSIGNED TECHNICIAN CARD */}
          <View style={Shadows.subtleCard} className="bg-white rounded-3xl p-5 gap-4">
            <View className="flex-row items-center justify-between pb-3 border-b border-slate-100">
              <Text className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                Assigned Technician
              </Text>
              <View className="flex-row items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#00372c]/10">
                <UserCheck size={12} color="#00372c" />
                <Text className="text-[11px] font-bold text-[#00372c]">
                  Confirmed
                </Text>
              </View>
            </View>

            <View className="flex-row items-center gap-3.5">
              <Avatar uri={techAvatar} name={techName} size={54} />
              <View className="flex-1 gap-0.5">
                <View className="flex-row items-center gap-1.5 flex-wrap">
                  <Text className="text-sm font-extrabold text-[#002018]">
                    {techName}
                  </Text>
                  <View className="flex-row items-center gap-1 px-2 py-0.5 rounded bg-[#00372c]/10">
                    <ShieldCheck size={11} color="#00372c" />
                    <Text className="text-[10px] font-bold text-[#00372c]">
                      Verified Pro
                    </Text>
                  </View>
                </View>
                <Text className="text-xs text-slate-500 font-medium">
                  Professional Technician
                </Text>
                {techRating && techRating > 0 ? (
                  <View className="flex-row items-center gap-1 pt-0.5">
                    <Star size={13} color="#fcaa33" fill="#fcaa33" />
                    <Text className="text-xs font-bold text-amber-600">
                      {techRating.toFixed(1)}
                    </Text>
                  </View>
                ) : null}
              </View>
            </View>

            <View className="flex-row items-center gap-2.5 pt-1">
              {techPhone ? (
                <Pressable
                  onPress={() => void Linking.openURL(`tel:${techPhone}`)}
                  style={Shadows.primaryButton}
                  className="flex-1 flex-row items-center justify-center gap-2 py-3 rounded-xl bg-[#2a6959]"
                >
                  <Phone size={15} color="#FFFFFF" />
                  <Text className="text-xs font-bold text-white">Call</Text>
                </Pressable>
              ) : null}
              <Pressable
                onPress={() =>
                  router.push({
                    pathname: "/(customer)/chat",
                    params: { jobId: job?.id || id },
                  })
                }
                style={Shadows.innerCard}
                className="flex-1 flex-row items-center justify-center gap-2 py-3 rounded-xl bg-white border border-[#00372c]"
              >
                <MessageSquare size={15} color="#00372c" />
                <Text className="text-xs font-bold text-[#00372c]">Message</Text>
              </Pressable>
            </View>
          </View>

          {/* D. VISIT DETAILS CARD */}
          <View style={Shadows.subtleCard} className="bg-white rounded-3xl p-5 gap-4">
            <Text className="text-xs font-bold text-slate-400 uppercase tracking-wider pb-3 border-b border-slate-100">
              Visit Details
            </Text>

            <View className="gap-3.5">
              <View className="flex-row items-start gap-3">
                <View className="h-8 w-8 rounded-xl bg-[#00372c]/10 items-center justify-center">
                  <Wrench size={15} color="#00372c" />
                </View>
                <View className="flex-1">
                  <Text className="text-[11px] font-medium text-slate-400">
                    Service Requested
                  </Text>
                  <Text className="text-xs font-bold text-[#002018] mt-0.5">
                    {job?.title || "Service Request"}
                  </Text>
                </View>
              </View>

              <View className="flex-row items-start gap-3">
                <View className="h-8 w-8 rounded-xl bg-[#00372c]/10 items-center justify-center">
                  <Calendar size={15} color="#00372c" />
                </View>
                <View className="flex-1">
                  <Text className="text-[11px] font-medium text-slate-400">
                    Scheduled Date & Time
                  </Text>
                  <Text className="text-xs font-bold text-[#002018] mt-0.5">
                    {dateStr} • {isImmediate ? "Immediate" : scheduledTimeLabel || "Scheduled"}
                  </Text>
                </View>
              </View>

              <View className="flex-row items-start gap-3">
                <View className="h-8 w-8 rounded-xl bg-emerald-50 items-center justify-center">
                  <Text className="text-xs font-extrabold text-emerald-600">Rs</Text>
                </View>
                <View className="flex-1">
                  <Text className="text-[11px] font-medium text-slate-400">
                    Agreed Visit Charge
                  </Text>
                  <Text className="text-sm font-extrabold text-[#00372c] mt-0.5">
                    {formatRs(visitCharge)}
                  </Text>
                </View>
              </View>

              {job?.address ? (
                <View className="flex-row items-start gap-3 pt-3 border-t border-slate-100">
                  <View className="h-8 w-8 rounded-xl bg-slate-100 items-center justify-center">
                    <MapPin size={15} color="#00372c" />
                  </View>
                  <View className="flex-1">
                    <Text className="text-[11px] font-medium text-slate-400">
                      Service Address
                    </Text>
                    <Text className="text-xs font-semibold text-[#002018] leading-5 mt-0.5">
                      {job.address}
                    </Text>
                  </View>
                </View>
              ) : null}
            </View>
          </View>

          {/* E. DOORSTEP SAFETY CHECKLIST CARD */}
          <View style={Shadows.subtleCard} className="bg-white rounded-3xl p-5 gap-3.5">
            <View className="flex-row items-center gap-3 pb-3 border-b border-slate-100">
              <View className="h-9 w-9 rounded-2xl bg-[#00372c]/10 items-center justify-center">
                <ShieldCheck size={18} color="#00372c" />
              </View>
              <View className="flex-1">
                <Text className="text-xs font-bold text-[#002018]">
                  Doorstep Safety Checklist
                </Text>
                <Text className="text-[11px] text-slate-500">
                  Verify before granting home entrance
                </Text>
              </View>
            </View>

            {[
              {
                title: "1. Match Identity & Badge",
                desc: "Confirm technician face matches the profile picture and verified badge shown above.",
              },
              {
                title: "2. Demand Doorstep PIN",
                desc: "Ask the technician for their 4-digit Doorstep PIN to authenticate entry.",
              },
              {
                title: "3. On-Site Quality Check",
                desc: "Inspect and confirm satisfaction with the visit before concluding service.",
              },
            ].map((item) => (
              <View
                key={item.title}
                style={Shadows.innerCard}
                className="flex-row items-start gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200"
              >
                <CheckCircle2 size={16} color="#00372c" className="mt-0.5" />
                <View className="flex-1 gap-0.5">
                  <Text className="text-xs font-bold text-[#002018]">
                    {item.title}
                  </Text>
                  <Text className="text-[11px] text-slate-500 leading-4">
                    {item.desc}
                  </Text>
                </View>
              </View>
            ))}
          </View>
          </ScrollView>
        </Animated.View>

        {exitToastVisible ? (
          <Animated.View
            entering={FadeInUp.duration(180)}
            exiting={FadeOutDown.duration(180)}
            pointerEvents="none"
            style={{
              position: "absolute",
              bottom: 28,
              left: 0,
              right: 0,
              alignItems: "center",
              zIndex: 20,
            }}
          >
            <View
              style={[
                {
                  backgroundColor: "#002018",
                  paddingHorizontal: 16,
                  paddingVertical: 9,
                  borderRadius: 999,
                },
                Shadows.floatingCta,
              ]}
            >
              <Text style={{ fontSize: 12, fontWeight: "700", color: "#FFFFFF" }}>
                Press back again to exit
              </Text>
            </View>
          </Animated.View>
        ) : null}
      </View>
    </SafeAreaView>
  );
}
