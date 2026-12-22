import React, { useMemo, useRef, useState, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  ArrowLeft,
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
import { Shadows } from "@/theme/colors";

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
      headline: "Visit Confirmed & Scheduled",
      explanation:
        "Your visit is confirmed. The technician will begin travel to your location at the scheduled time.",
      nextStep: "Live tracking will activate as soon as the technician begins traveling.",
      dotColor: "#00372c",
      barColor: "#002018",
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
    <SafeAreaView className="flex-1 bg-[#f9f9f7]" edges={["top"]}>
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

      <ScrollView
        contentContainerStyle={{ paddingBottom: 32 }}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => {
              void refetchJob();
              void refetchVisits();
            }}
            tintColor="#00372c"
          />
        }
      >
        {/* Map-First Full-Bleed Upper View */}
        <View style={{ height: 310, width: "100%", position: "relative", backgroundColor: "#eeeeec" }}>
          <MapView
            ref={mapRef}
            style={{ width: "100%", height: 310 }}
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
              <View className="h-9 w-9 rounded-full bg-[#002018] border-2 border-white items-center justify-center">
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
                  <View className="h-9 w-9 rounded-full bg-[#00372c] border-2 border-white items-center justify-center">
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
                  strokeColor="#00372c"
                  strokeWidth={3.5}
                  lineDashPattern={[6, 6]}
                />
              </>
            ) : null}
          </MapView>

          {/* Floating Top Overlay Controls */}
          <View
            style={{
              position: "absolute",
              top: 12,
              left: 14,
              right: 14,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <Pressable
              onPress={() => router.replace("/(customer)/jobs")}
              style={[
                {
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 6,
                  backgroundColor: "#FFFFFF",
                  paddingHorizontal: 12,
                  paddingVertical: 8,
                  borderRadius: 999,
                },
                Shadows.elevatedCard,
              ]}
            >
              <ArrowLeft size={16} color="#002018" />
              <Text className="text-xs font-extrabold text-[#002018]">
                My Bookings
              </Text>
            </Pressable>

            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <View
                style={[
                  {
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 6,
                    backgroundColor: "#002018",
                    paddingHorizontal: 12,
                    paddingVertical: 8,
                    borderRadius: 999,
                  },
                  Shadows.elevatedCard,
                ]}
              >
                <View
                  style={{
                    width: 7,
                    height: 7,
                    borderRadius: 999,
                    backgroundColor: isEnRoute ? "#fcaa33" : "#9fd1c1",
                  }}
                />
                <Text className="text-[11px] font-extrabold text-white">
                  {orderCode} · {isEnRoute ? "En Route" : isArrived ? "Arrived" : isCompleted ? "Done" : categoryName}
                </Text>
              </View>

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
                style={[
                  {
                    width: 36,
                    height: 36,
                    borderRadius: 999,
                    backgroundColor: "#FFFFFF",
                    alignItems: "center",
                    justifyContent: "center",
                  },
                  Shadows.elevatedCard,
                ]}
              >
                <Crosshair size={16} color="#002018" />
              </Pressable>
            </View>
          </View>
        </View>

        {/* Native Rounded Sheet Body */}
        <View
          style={[
            {
              marginTop: -24,
              borderTopLeftRadius: 28,
              borderTopRightRadius: 28,
              backgroundColor: "#f9f9f7",
              paddingTop: 10,
              paddingHorizontal: 16,
              gap: 14,
            },
            Shadows.modalSheet,
          ]}
        >
          {/* Sheet Drag Handle */}
          <View style={{ alignItems: "center", paddingBottom: 2 }}>
            <View
              style={{
                width: 40,
                height: 4,
                borderRadius: 999,
                backgroundColor: "#c0c8c4",
              }}
            />
          </View>

          {/* B. MAIN TRACKING & TIMELINE CARD */}
          <View
            style={Shadows.subtleCard}
            className="bg-white rounded-3xl overflow-hidden"
          >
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
                    <Text className="text-xl font-black tracking-widest text-[#00372c]">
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
              <View className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex-row items-start gap-3">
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
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
