import React, { useMemo, useRef, useState, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  Bell,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Crosshair,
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
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from "react-native";
import MapView, { Marker, Polyline } from "react-native-maps";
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

type StepStatus = "completed" | "current" | "pending";

interface TimelineStep {
  id: string;
  label: string;
  description: string;
  status: StepStatus;
  timestamp?: string;
}

export default function CustomerJobTrackingScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();

  const mapRef = useRef<MapView>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [otpModalOpen, setOtpModalOpen] = useState(false);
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
      status?: string;
    }>
  ).find((v) => v.jobId === id);

  useEffect(() => {
    const socket = getSocket("CUSTOMER");
    if (id) {
      socket.emit(SOCKET_EVENTS.locationTrackStart, { jobId: id });
      void fetchInitialWorkerLocation(id).then((loc) => {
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

    const handleStatusRefresh = () => {
      void queryClient.invalidateQueries({ queryKey: ["customer", "job", id] });
      void queryClient.invalidateQueries({ queryKey: ["customer", "visits"] });
    };

    socket.on(SOCKET_EVENTS.locationUpdate, handleUpdate);
    socket.on(SOCKET_EVENTS.jobStatusChanged, handleStatusRefresh);
    socket.on(SOCKET_EVENTS.visitArrived, handleStatusRefresh);
    socket.on(SOCKET_EVENTS.jobCompleted, handleStatusRefresh);
    socket.on("job:status:changed", handleStatusRefresh);
    socket.on("visit:otp:verified", handleStatusRefresh);

    return () => {
      socket.off(SOCKET_EVENTS.locationUpdate, handleUpdate);
      socket.off(SOCKET_EVENTS.jobStatusChanged, handleStatusRefresh);
      socket.off(SOCKET_EVENTS.visitArrived, handleStatusRefresh);
      socket.off(SOCKET_EVENTS.jobCompleted, handleStatusRefresh);
      socket.off("job:status:changed", handleStatusRefresh);
      socket.off("visit:otp:verified", handleStatusRefresh);
      if (id) {
        socket.emit(SOCKET_EVENTS.locationTrackStop, { jobId: id });
      }
    };
  }, [id, queryClient]);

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
  const isArrived = rawStatus === "ARRIVED";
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

  const timelineSteps: TimelineStep[] = useMemo(() => {
    const base = [
      {
        id: "SCHEDULED",
        label: "Visit Scheduled",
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
        dotColor: "#16A34A",
        barColor: "#16A34A",
      };
    }
    if (isInspection) {
      return {
        headline: "On-Site Inspection In Progress",
        explanation:
          "Doorstep PIN verified. The technician is inside inspecting the fault and preparing next steps.",
        nextStep:
          "Wait for the diagnostic findings or repair quote approval prompt if repairs are needed.",
        dotColor: "#16A34A",
        barColor: "#0F766E",
      };
    }
    if (isArrived) {
      return {
        headline: "Technician Arrived at Your Doorstep",
        explanation:
          "Your technician is outside. Ask for their 4-digit Doorstep PIN before allowing entry.",
        nextStep: "Verify the 4-digit Doorstep PIN to begin the on-site inspection.",
        dotColor: "#F59E0B",
        barColor: "#F59E0B",
      };
    }
    if (isEnRoute) {
      return {
        headline: "Technician is Heading to Your Location",
        explanation:
          "Your assigned technician has started the trip and is sharing live GPS location updates.",
        nextStep: "Once the technician arrives, you will receive a Doorstep PIN verification prompt.",
        dotColor: "#16A34A",
        barColor: "#0F766E",
      };
    }
    return {
      headline: "Visit Confirmed & Scheduled",
      explanation:
        "Your visit is confirmed. The technician will begin travel to your location at the scheduled time.",
      nextStep: "Live tracking will activate as soon as the technician begins traveling.",
      dotColor: "#0F766E",
      barColor: "#123B5D",
    };
  }, [isArrived, isCompleted, isEnRoute, isInspection]);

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

  const isImmediate =
    ["URGENT", "EMERGENCY", "HIGH", "IMMEDIATE"].includes(
      (job?.urgency || "").toUpperCase()
    ) || !job?.preferredVisitTime;

  const hasWorkerCoords =
    typeof workerCoords.latitude === "number" &&
    typeof workerCoords.longitude === "number" &&
    workerCoords.latitude !== 0 &&
    workerCoords.longitude !== 0;

  return (
    <SafeAreaView className="flex-1 bg-[#F8FAFC]" edges={["top"]}>
      <CustomerDrawer visible={drawerOpen} onClose={() => setDrawerOpen(false)} />

      <CustomerArrivalOtpModal
        visible={otpModalOpen}
        onClose={() => setOtpModalOpen(false)}
        otp={displayOtp || ""}
        visitId={activeVisit?.id}
        jobId={job?.id || id}
        workerName={techName}
        jobTitle={job?.title}
      />

      {pendingRepair ? (
        <CustomerRepairQuoteModal
          visible={quoteModalOpen}
          onClose={() => setQuoteModalOpen(false)}
          repairId={pendingRepair.id}
          proposedAmount={pendingRepair.proposedAmount}
          visitCharge={visitCharge}
          description={pendingRepair.description}
          workerName={techName}
          workerPhone={techPhone}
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

      {/* Top Bar matching CustomerHeader */}
      <View className="flex-row items-center justify-between px-4 py-2.5 bg-[#F8FAFC]">
        <Pressable
          onPress={() => setDrawerOpen(true)}
          hitSlop={8}
          className="h-10 w-10 items-center justify-center rounded-xl"
        >
          <Menu size={22} color="#123B5D" />
        </Pressable>

        <Pressable
          onPress={() => router.push("/(customer)/notifications")}
          hitSlop={8}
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
        contentContainerStyle={{ paddingBottom: 32 }}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => {
              void refetchJob();
              void refetchVisits();
            }}
            tintColor="#0F766E"
          />
        }
      >
        {/* A. PAGE HEADER */}
        <View className="px-4 pt-4 pb-4 border-b border-slate-200 bg-[#F8FAFC] gap-2.5">
          <View className="flex-row items-center gap-2 flex-wrap">
            <View className="px-2.5 py-0.5 rounded-full bg-[#123B5D]/5 border border-[#123B5D]/10">
              <Text className="text-xs font-bold text-[#123B5D]">{orderCode}</Text>
            </View>
            <View className="px-2.5 py-0.5 rounded-full bg-[#0F766E]/10 border border-[#0F766E]/20">
              <Text className="text-xs font-semibold text-[#0F766E]">
                {categoryName}
              </Text>
            </View>
          </View>

          <Text className="text-2xl font-extrabold text-[#123B5D] tracking-tight">
            Track Your Visit
          </Text>

          <Pressable
            onPress={() => router.replace("/(customer)/jobs")}
            className="self-start px-4 py-2 rounded-xl bg-[#123B5D]"
          >
            <Text className="text-xs font-bold text-white">My Bookings</Text>
          </Pressable>
        </View>

        <View className="px-4 pt-4 gap-4">
          {/* B. MAIN TRACKING & TIMELINE CARD */}
          <View className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-xs">
            {/* Top Status Accent Bar */}
            <View style={{ height: 6, width: "100%", backgroundColor: stageMeta.barColor }} />

            <View className="p-5 gap-5">
              {/* Doorstep Arrival PIN Callout */}
              {isArrived || displayOtp ? (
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
                        {displayOtp
                          ? "Doorstep Arrival PIN"
                          : `${techName} arrived at your doorstep!`}
                      </Text>
                      <Text className="text-[11px] text-amber-800 mt-0.5">
                        {displayOtp
                          ? "Verify this 4-digit PIN before granting entry"
                          : "Tap to enter the 4-digit Doorstep PIN"}
                      </Text>
                    </View>
                  </View>
                  {displayOtp ? (
                    <Text className="text-xl font-black tracking-widest text-[#0F766E]">
                      {displayOtp}
                    </Text>
                  ) : (
                    <View className="px-3 py-1.5 rounded-xl bg-amber-600">
                      <Text className="text-[11px] font-bold text-white">
                        Enter PIN
                      </Text>
                    </View>
                  )}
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
                      Repair Quote Proposed ({formatRs(pendingRepair.proposedAmount)})
                    </Text>
                    <Text className="text-[11px] text-amber-800 mt-0.5">
                      Tap to approve, decline, or send a counter-offer.
                    </Text>
                  </View>
                  <View className="px-3 py-1.5 rounded-xl bg-[#0F766E]">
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
                      <Text className="text-xs font-extrabold text-[#123B5D]">
                        Job Completed! Rate Technician
                      </Text>
                      <Text className="text-[11px] text-slate-600 mt-0.5">
                        Share feedback on {techName}&apos;s service quality.
                      </Text>
                    </View>
                  </View>
                  <View className="px-3 py-1.5 rounded-xl bg-amber-500">
                    <Text className="text-[11px] font-bold text-[#0F172A]">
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
                  <Text className="text-base font-extrabold text-[#123B5D] flex-1">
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
                            backgroundColor: isStepDone ? "#16A34A" : "#E2E8F0",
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
                            ? "#16A34A"
                            : isStepCurrent
                            ? "#0F766E"
                            : "#FFFFFF",
                          borderWidth: isStepDone || isStepCurrent ? 0 : 1.5,
                          borderColor: "#CBD5E1",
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
                                ? "font-extrabold text-[#0F766E]"
                                : isStepDone
                                ? "font-bold text-[#123B5D]"
                                : "font-medium text-slate-400"
                            }`}
                          >
                            {step.label}
                          </Text>
                          {isStepCurrent ? (
                            <View className="flex-row items-center gap-1 px-2 py-0.5 rounded-full bg-[#0F766E]/10 border border-[#0F766E]/20">
                              <View className="h-1.5 w-1.5 rounded-full bg-[#0F766E]" />
                              <Text className="text-[10px] font-bold text-[#0F766E]">
                                Current
                              </Text>
                            </View>
                          ) : isStepDone ? (
                            <View className="px-2 py-0.5 rounded-full bg-[#16A34A]/10">
                              <Text className="text-[10px] font-semibold text-[#16A34A]">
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
              <View className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex-row items-start gap-3">
                <View className="h-8 w-8 rounded-xl bg-[#0F766E]/10 items-center justify-center mt-0.5">
                  <Clock size={16} color="#0F766E" />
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

          {/* C. LOCATION & LIVE TRACKING MAP CARD */}
          <View className="bg-white rounded-3xl border border-slate-200 p-5 gap-4 shadow-xs">
            <View className="flex-row items-center justify-between">
              <View className="flex-row items-center gap-2.5">
                <View className="h-8 w-8 rounded-xl bg-[#0F766E]/10 items-center justify-center">
                  <MapPin size={16} color="#0F766E" />
                </View>
                <View>
                  <Text className="text-sm font-bold text-[#123B5D]">
                    Location & Live Tracking
                  </Text>
                  <Text className="text-[11px] text-slate-500">
                    {isEnRoute
                      ? "Live GPS approach updates"
                      : "Confirmed service address"}
                  </Text>
                </View>
              </View>

              {isEnRoute ? (
                <View className="flex-row items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#16A34A]/10">
                  <View className="h-1.5 w-1.5 rounded-full bg-[#16A34A]" />
                  <Text className="text-[11px] font-bold text-[#16A34A]">
                    Active Trip
                  </Text>
                </View>
              ) : null}
            </View>

            {/* Native Map */}
            <View
              style={{
                borderRadius: 16,
                borderWidth: 1,
                borderColor: "#E2E8F0",
                backgroundColor: "#F1F5F9",
              }}
            >
              <View style={{ height: 260, width: "100%", position: "relative" }}>
                <MapView
                  ref={mapRef}
                  style={{ width: "100%", height: 260 }}
                  mapType="standard"
                  region={{
                    latitude: isEnRoute && hasWorkerCoords ? workerCoords.latitude! : custLat,
                    longitude: isEnRoute && hasWorkerCoords ? workerCoords.longitude! : custLng,
                    latitudeDelta: 0.02,
                    longitudeDelta: 0.02,
                  }}
                >
                  <Marker
                    coordinate={{ latitude: custLat, longitude: custLng }}
                    title="Service Address"
                  >
                    <View className="h-9 w-9 rounded-full bg-[#123B5D] border-2 border-white items-center justify-center shadow">
                      <MapPin size={16} color="#FFFFFF" />
                    </View>
                  </Marker>
                  {isEnRoute && hasWorkerCoords ? (
                    <>
                      <Marker
                        coordinate={{
                          latitude: workerCoords.latitude!,
                          longitude: workerCoords.longitude!,
                        }}
                        title={techName}
                      >
                        <View className="h-9 w-9 rounded-full bg-[#0F766E] border-2 border-white items-center justify-center shadow">
                          <Navigation size={15} color="#FFFFFF" />
                        </View>
                      </Marker>
                      <Polyline
                        coordinates={[
                          {
                            latitude: workerCoords.latitude!,
                            longitude: workerCoords.longitude!,
                          },
                          { latitude: custLat, longitude: custLng },
                        ]}
                        strokeColor="#0F766E"
                        strokeWidth={3.5}
                        lineDashPattern={[6, 6]}
                      />
                    </>
                  ) : null}
                </MapView>

                {/* Top-Left Floating Status Pill */}
                <View className="absolute top-3 left-3 flex-row items-center gap-1.5 bg-white/95 border border-slate-200 rounded-full px-3 py-1.5 shadow-xs">
                  <MapPin size={12} color="#0F766E" />
                  <Text className="text-[11px] font-bold text-[#123B5D]">
                    {isEnRoute ? "Technician En Route" : "Confirmed Service Address"}
                  </Text>
                </View>

                {/* Top-Right Recenter Button */}
                <Pressable
                  onPress={() =>
                    mapRef.current?.animateToRegion(
                      {
                        latitude: isEnRoute && hasWorkerCoords ? workerCoords.latitude! : custLat,
                        longitude: isEnRoute && hasWorkerCoords ? workerCoords.longitude! : custLng,
                        latitudeDelta: 0.02,
                        longitudeDelta: 0.02,
                      },
                      350
                    )
                  }
                  className="absolute top-3 right-3 h-8 w-8 rounded-full bg-white/95 border border-slate-200 items-center justify-center shadow-xs"
                >
                  <Crosshair size={15} color="#123B5D" />
                </Pressable>
              </View>

              {/* Map Bottom Address Bar */}
              <View className="flex-row items-center justify-between gap-2 bg-white px-3 py-2.5 border-t border-slate-200">
                <View className="flex-row items-center gap-1.5 flex-1">
                  <MapPin size={13} color="#0F766E" />
                  <Text
                    className="text-[11px] font-semibold text-slate-700 flex-1"
                    numberOfLines={1}
                  >
                    {job?.address || job?.area || "Service address"}
                  </Text>
                </View>
                <View className="px-2.5 py-0.5 rounded-full bg-[#0F766E]/10">
                  <Text className="text-[10.5px] font-bold text-[#0F766E]">
                    Service Address
                  </Text>
                </View>
              </View>
            </View>
          </View>

          {/* D. ASSIGNED TECHNICIAN CARD */}
          <View className="bg-white rounded-3xl border border-slate-200 p-5 gap-4 shadow-xs">
            <View className="flex-row items-center justify-between pb-3 border-b border-slate-100">
              <Text className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                Assigned Technician
              </Text>
              <View className="flex-row items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#0F766E]/10">
                <UserCheck size={12} color="#0F766E" />
                <Text className="text-[11px] font-bold text-[#0F766E]">
                  Confirmed
                </Text>
              </View>
            </View>

            <View className="flex-row items-center gap-3.5">
              <Avatar uri={techAvatar} name={techName} size={54} />
              <View className="flex-1 gap-0.5">
                <View className="flex-row items-center gap-1.5 flex-wrap">
                  <Text className="text-sm font-extrabold text-[#123B5D]">
                    {techName}
                  </Text>
                  <View className="flex-row items-center gap-1 px-2 py-0.5 rounded bg-[#0F766E]/10">
                    <ShieldCheck size={11} color="#0F766E" />
                    <Text className="text-[10px] font-bold text-[#0F766E]">
                      Verified Pro
                    </Text>
                  </View>
                </View>
                <Text className="text-xs text-slate-500 font-medium">
                  Professional Technician
                </Text>
                {techRating && techRating > 0 ? (
                  <View className="flex-row items-center gap-1 pt-0.5">
                    <Star size={13} color="#F59E0B" fill="#F59E0B" />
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
                  className="flex-1 flex-row items-center justify-center gap-2 py-3 rounded-xl bg-[#16A34A]"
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
                className="flex-1 flex-row items-center justify-center gap-2 py-3 rounded-xl bg-white border border-[#0F766E]"
              >
                <MessageSquare size={15} color="#0F766E" />
                <Text className="text-xs font-bold text-[#0F766E]">Message</Text>
              </Pressable>
            </View>
          </View>

          {/* E. VISIT DETAILS CARD */}
          <View className="bg-white rounded-3xl border border-slate-200 p-5 gap-4 shadow-xs">
            <Text className="text-xs font-bold text-slate-400 uppercase tracking-wider pb-3 border-b border-slate-100">
              Visit Details
            </Text>

            <View className="gap-3.5">
              <View className="flex-row items-start gap-3">
                <View className="h-8 w-8 rounded-xl bg-[#0F766E]/10 items-center justify-center">
                  <Wrench size={15} color="#0F766E" />
                </View>
                <View className="flex-1">
                  <Text className="text-[11px] font-medium text-slate-400">
                    Service Requested
                  </Text>
                  <Text className="text-xs font-bold text-[#123B5D] mt-0.5">
                    {job?.title || "Service Request"}
                  </Text>
                </View>
              </View>

              <View className="flex-row items-start gap-3">
                <View className="h-8 w-8 rounded-xl bg-[#0F766E]/10 items-center justify-center">
                  <Calendar size={15} color="#0F766E" />
                </View>
                <View className="flex-1">
                  <Text className="text-[11px] font-medium text-slate-400">
                    Scheduled Date & Time
                  </Text>
                  <Text className="text-xs font-bold text-[#123B5D] mt-0.5">
                    {dateStr} • {isImmediate ? "⚡ Immediate" : scheduledTimeLabel || "Scheduled"}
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
                  <Text className="text-sm font-extrabold text-[#0F766E] mt-0.5">
                    {formatRs(visitCharge)}
                  </Text>
                </View>
              </View>

              {job?.address ? (
                <View className="flex-row items-start gap-3 pt-3 border-t border-slate-100">
                  <View className="h-8 w-8 rounded-xl bg-slate-100 items-center justify-center">
                    <MapPin size={15} color="#0F766E" />
                  </View>
                  <View className="flex-1">
                    <Text className="text-[11px] font-medium text-slate-400">
                      Service Address
                    </Text>
                    <Text className="text-xs font-semibold text-[#123B5D] leading-5 mt-0.5">
                      {job.address}
                    </Text>
                  </View>
                </View>
              ) : null}
            </View>
          </View>

          {/* F. DOORSTEP SAFETY CHECKLIST CARD */}
          <View className="bg-white rounded-3xl border border-slate-200 p-5 gap-3.5 shadow-xs">
            <View className="flex-row items-center gap-3 pb-3 border-b border-slate-100">
              <View className="h-9 w-9 rounded-2xl bg-[#0F766E]/10 items-center justify-center">
                <ShieldCheck size={18} color="#0F766E" />
              </View>
              <View className="flex-1">
                <Text className="text-xs font-bold text-[#123B5D]">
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
                className="flex-row items-start gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200"
              >
                <CheckCircle2 size={16} color="#0F766E" className="mt-0.5" />
                <View className="flex-1 gap-0.5">
                  <Text className="text-xs font-bold text-[#123B5D]">
                    {item.title}
                  </Text>
                  <Text className="text-[11px] text-slate-500 leading-4">
                    {item.desc}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
