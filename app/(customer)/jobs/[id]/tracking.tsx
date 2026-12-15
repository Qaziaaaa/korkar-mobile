import React, { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  LockKeyhole,
  MapPin,
  MessageSquare,
  Phone,
  ShieldCheck,
  X,
} from "lucide-react-native";
import {
  Alert,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import MapView, { Marker } from "react-native-maps";
import { SafeAreaView } from "react-native-safe-area-context";
import { CustomerArrivalOtpModal } from "@/components/customer/customer-arrival-otp-modal";
import { CustomerRepairQuoteModal } from "@/components/customer/customer-repair-quote-modal";
import { CustomerReviewModal } from "@/components/customer/customer-review-modal";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  fetchCustomerJobDetail,
  fetchCustomerVisits,
  fetchInitialWorkerLocation,
} from "@/features/customer/customer-api";
import { http } from "@/lib/api-client";
import { getSocket } from "@/lib/socket";
import { SOCKET_EVENTS } from "@/lib/socket-events";

const STAGES = [
  "Technician Assigned",
  "On the Way",
  "Arrived & PIN Verified",
  "Inspection / Repair",
  "Completed",
];

const TIME_SLOTS = [
  "8:00 AM - 12:00 PM",
  "12:00 PM - 4:00 PM",
  "4:00 PM - 8:00 PM",
];

export default function CustomerJobTrackingScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();

  const { data: job } = useQuery({
    queryKey: ["customer", "job", id],
    queryFn: () => fetchCustomerJobDetail(id!),
    enabled: Boolean(id),
  });

  const { data: visits = [] } = useQuery({
    queryKey: ["customer", "visits"],
    queryFn: fetchCustomerVisits,
  });

  const activeVisit = (
    visits as Array<{
      id: string;
      jobId?: string;
      arrivalOtp?: string;
      status?: string;
    }>
  ).find((v) => v.jobId === id);

  const [workerCoords, setWorkerCoords] = useState({
    latitude: 34.0151,
    longitude: 71.5249,
  });
  const [socketConnected, setSocketConnected] = useState(false);
  const [rescheduleOpen, setRescheduleOpen] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState(TIME_SLOTS[0]);
  const [selectedDateOffset, setSelectedDateOffset] = useState(0);
  const [rescheduleReason, setRescheduleReason] = useState("");
  const [rescheduling, setRescheduling] = useState(false);
  const [otpModalOpen, setOtpModalOpen] = useState(false);
  const [quoteModalOpen, setQuoteModalOpen] = useState(false);
  const [reviewModalOpen, setReviewModalOpen] = useState(false);

  useEffect(() => {
    const socket = getSocket("CUSTOMER");
    setSocketConnected(socket.connected);

    const onConnect = () => setSocketConnected(true);
    const onDisconnect = () => setSocketConnected(false);
    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);

    if (id) {
      socket.emit(SOCKET_EVENTS.locationTrackStart, { jobId: id });
      void fetchInitialWorkerLocation(id).then((loc) => {
        if (
          loc &&
          typeof loc.latitude === "number" &&
          typeof loc.longitude === "number"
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
      socket.off("connect", onConnect);
      socket.off("disconnect", onDisconnect);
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

  const handleReschedule = async () => {
    setRescheduleOpen(false);
    const targetDate = new Date();
    targetDate.setDate(targetDate.getDate() + selectedDateOffset);
    const dateLabel = targetDate.toISOString().split("T")[0];
    setRescheduleReason("");
    Alert.alert(
      "Request Reschedule",
      `Reschedule requests (${dateLabel}, ${selectedSlot}) are coordinated directly with your assigned technician in Chat or via Support.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Message Technician",
          onPress: () =>
            router.push({
              pathname: "/(customer)/chat",
              params: { jobId: job?.id || id },
            }),
        },
      ]
    );
  };

  const rawStatus = (job?.status || "").toUpperCase();
  const activeStageIndex =
    rawStatus === "COMPLETED" || rawStatus === "PAID" || rawStatus === "REVIEWED"
      ? 4
      : rawStatus === "IN_PROGRESS" ||
        rawStatus === "REPAIR_IN_PROGRESS" ||
        rawStatus === "REPAIR_PROPOSED" ||
        rawStatus === "REPAIR_NEGOTIATING" ||
        rawStatus === "REPAIR_APPROVED" ||
        rawStatus === "INSPECTION_DONE" ||
        rawStatus === "VISIT_COMPLETED"
      ? 3
      : rawStatus === "VISIT_IN_PROGRESS" ||
        rawStatus === "INSPECTION_IN_PROGRESS" ||
        rawStatus === "ARRIVED"
      ? 2
      : rawStatus === "DISPATCHED" || rawStatus === "ON_THE_WAY"
      ? 1
      : 0;

  const displayOtp =
    activeVisit?.arrivalOtp || job?.arrivalOtp || job?.securityPin;
  const pendingRepair = job?.repairs?.find(
    (r) => r.status === "PROPOSED" || r.status === "COUNTERED"
  );
  const isCompleted =
    rawStatus === "COMPLETED" || rawStatus === "PAID" || rawStatus === "REVIEWED";

  return (
    <SafeAreaView className="flex-1 bg-[#F8FAFC]" edges={["top"]}>
      <CustomerArrivalOtpModal
        visible={otpModalOpen}
        onClose={() => setOtpModalOpen(false)}
        otp={displayOtp || ""}
        visitId={activeVisit?.id}
        jobId={job?.id || id}
        workerName={job?.worker?.name}
        jobTitle={job?.title}
      />
      {pendingRepair ? (
        <CustomerRepairQuoteModal
          visible={quoteModalOpen}
          onClose={() => setQuoteModalOpen(false)}
          repairId={pendingRepair.id}
          proposedAmount={pendingRepair.proposedAmount}
          visitCharge={job?.visitCharge ?? 500}
          description={pendingRepair.description}
          workerName={job?.worker?.name}
          workerPhone={job?.worker?.phone}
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
          workerName={job.worker?.name}
          onSubmitted={() => {
            void queryClient.invalidateQueries({ queryKey: ["customer", "job", id] });
          }}
        />
      ) : null}
      {/* Top Bar */}
      <View className="flex-row items-center justify-between border-b border-slate-200 bg-white px-4 py-3">
        <Pressable
          onPress={() => router.back()}
          className="flex-row items-center gap-1.5"
        >
          <ArrowLeft size={18} color="#123B5D" />
          <Text className="text-sm font-extrabold text-[#123B5D]">
            Live Visit Tracking
          </Text>
        </Pressable>

        <View className="flex-row items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-1">
          <View
            className={`h-2 w-2 rounded-full ${
              socketConnected ? "bg-emerald-500" : "bg-amber-500"
            }`}
          />
          <Text className="text-[10px] font-bold text-emerald-700">
            {socketConnected ? "Live GPS" : "Connecting"}
          </Text>
        </View>
      </View>

      <ScrollView contentContainerClassName="pb-10 gap-4">
        {/* MapView */}
        <View className="h-72 w-full border-b border-slate-200">
          <MapView
            style={{ flex: 1 }}
            region={{
              latitude: workerCoords.latitude,
              longitude: workerCoords.longitude,
              latitudeDelta: 0.025,
              longitudeDelta: 0.025,
            }}
          >
            <Marker
              coordinate={workerCoords}
              title={job?.worker?.name || "Technician"}
              description="Live location"
            />
            {job?.latitude && job?.longitude ? (
              <Marker
                coordinate={{
                  latitude: job.latitude,
                  longitude: job.longitude,
                }}
                pinColor="#0F766E"
                title="Your Location"
              />
            ) : null}
          </MapView>
        </View>

        <View className="px-4 gap-4">
          {/* Active Doorstep Arrival PIN / Verify */}
          {displayOtp || rawStatus === "ARRIVED" ? (
            <Pressable
              onPress={() => setOtpModalOpen(true)}
              className="bg-white rounded-2xl border border-[#0F766E]/30 p-4 flex-row items-center justify-between"
            >
              <View className="flex-row items-center gap-2.5">
                <View className="h-10 w-10 rounded-xl bg-[#0F766E]/10 items-center justify-center">
                  <LockKeyhole size={18} color="#0F766E" />
                </View>
                <View>
                  <Text className="text-xs font-bold text-[#123B5D]">
                    {displayOtp ? "Doorstep Arrival PIN" : "Verify Technician Arrival"}
                  </Text>
                  <Text className="text-[11px] text-slate-500">
                    {displayOtp ? "Share only upon arrival" : "Tap to enter 4-digit OTP"}
                  </Text>
                </View>
              </View>
              {displayOtp ? (
                <Text className="text-2xl font-black tracking-widest text-[#0F766E]">
                  {displayOtp}
                </Text>
              ) : (
                <Text className="text-xs font-bold text-[#0F766E]">Verify →</Text>
              )}
            </Pressable>
          ) : null}

          {pendingRepair ? (
            <Pressable
              onPress={() => setQuoteModalOpen(true)}
              className="rounded-2xl bg-amber-50 border border-amber-200 p-4 flex-row items-center justify-between"
            >
              <View className="flex-1 pr-2">
                <Text className="text-xs font-bold text-amber-800">
                  Repair Quote Proposed
                </Text>
                <Text className="text-xs text-amber-700 mt-0.5">
                  Tap to approve, decline, or counter offer.
                </Text>
              </View>
              <Text className="text-xs font-bold text-[#0F766E]">Review →</Text>
            </Pressable>
          ) : null}

          {isCompleted && !job?.hasReviewed ? (
            <Pressable
              onPress={() => setReviewModalOpen(true)}
              className="rounded-2xl bg-[#F59E0B] p-3.5 items-center"
            >
              <Text className="text-xs font-bold text-white">
                Rate & Review Technician
              </Text>
            </Pressable>
          ) : null}

          {/* Technician Card */}
          <View className="bg-white rounded-2xl border border-slate-200 p-4 flex-row items-center justify-between gap-3">
            <View className="flex-row items-center gap-3 flex-1">
              <Avatar
                uri={job?.worker?.avatarUrl}
                name={job?.worker?.name || "T"}
                size={46}
              />
              <View className="flex-1">
                <Text className="text-sm font-extrabold text-[#123B5D]">
                  {job?.worker?.name || "Assigned Technician"}
                </Text>
                <View className="flex-row items-center gap-1 mt-0.5">
                  <ShieldCheck size={12} color="#0F766E" />
                  <Text className="text-xs font-semibold text-[#0F766E]">
                    Verified Pro • {job?.title || "Service Visit"}
                  </Text>
                </View>
              </View>
            </View>

            <View className="flex-row gap-2">
              {job?.worker?.phone ? (
                <Pressable
                  onPress={() => Linking.openURL(`tel:${job.worker?.phone}`)}
                  className="h-10 w-10 rounded-xl bg-[#0F766E]/10 items-center justify-center"
                >
                  <Phone size={16} color="#0F766E" />
                </Pressable>
              ) : null}
              <Pressable
                onPress={() =>
                  router.push({
                    pathname: "/(customer)/chat",
                    params: id ? { jobId: id } : undefined,
                  })
                }
                className="h-10 w-10 rounded-xl bg-[#123B5D] items-center justify-center"
              >
                <MessageSquare size={16} color="#FFFFFF" />
              </Pressable>
            </View>
          </View>

          {/* Visit Progress Timeline */}
          <View className="bg-white rounded-2xl border border-slate-200 p-4 gap-3">
            <View className="flex-row items-center justify-between">
              <Text className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Visit Progress Timeline
              </Text>
              {activeVisit ? (
                <Pressable
                  onPress={() => setRescheduleOpen(true)}
                  className="flex-row items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100"
                >
                  <Calendar size={12} color="#123B5D" />
                  <Text className="text-[11px] font-bold text-[#123B5D]">
                    Reschedule
                  </Text>
                </Pressable>
              ) : null}
            </View>
            <View className="gap-3">
              {STAGES.map((stage, idx) => {
                const done = idx <= activeStageIndex;
                return (
                  <View key={stage} className="flex-row items-center gap-3">
                    <View
                      className={`h-6 w-6 rounded-full items-center justify-center ${
                        done ? "bg-[#0F766E]" : "bg-slate-200"
                      }`}
                    >
                      <CheckCircle2
                        size={14}
                        color={done ? "#FFFFFF" : "#94A3B8"}
                      />
                    </View>
                    <Text
                      className={`text-xs font-bold ${
                        done ? "text-[#123B5D]" : "text-slate-400"
                      }`}
                    >
                      {stage}
                    </Text>
                  </View>
                );
              })}
            </View>
          </View>

          {/* Address Card */}
          <View className="bg-white rounded-2xl border border-slate-200 p-4 flex-row items-center gap-2.5">
            <MapPin size={16} color="#0F766E" />
            <Text className="flex-1 text-xs font-medium text-slate-600">
              {job?.address || job?.area || "Peshawar"}
            </Text>
          </View>
        </View>
      </ScrollView>

      {/* Reschedule Modal */}
      <Modal
        visible={rescheduleOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setRescheduleOpen(false)}
      >
        <KeyboardAvoidingView
          className="flex-1 justify-end bg-slate-900/60"
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <View className="bg-white rounded-t-3xl p-5 gap-4">
            <View className="flex-row items-center justify-between border-b border-slate-100 pb-3">
              <Text className="text-base font-extrabold text-[#123B5D]">
                Reschedule Visit
              </Text>
              <Pressable
                onPress={() => setRescheduleOpen(false)}
                className="h-8 w-8 rounded-full bg-slate-100 items-center justify-center"
              >
                <X size={16} color="#475569" />
              </Pressable>
            </View>

            <View className="flex-row gap-2">
              {[0, 1, 2].map((offset) => {
                const label = offset === 0 ? "Today" : offset === 1 ? "Tomorrow" : "In 2 Days";
                const active = selectedDateOffset === offset;
                return (
                  <Pressable
                    key={offset}
                    onPress={() => setSelectedDateOffset(offset)}
                    className={`flex-1 py-2 rounded-xl border items-center ${
                      active
                        ? "border-[#0F766E] bg-[#0F766E]/10"
                        : "border-slate-200 bg-white"
                    }`}
                  >
                    <Text
                      className={`text-xs font-bold ${
                        active ? "text-[#0F766E]" : "text-slate-600"
                      }`}
                    >
                      {label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View className="gap-2">
              {TIME_SLOTS.map((slot) => (
                <Pressable
                  key={slot}
                  onPress={() => setSelectedSlot(slot)}
                  className={`rounded-xl border p-3.5 ${
                    selectedSlot === slot
                      ? "border-[#0F766E] bg-[#0F766E]/10"
                      : "border-slate-200 bg-slate-50"
                  }`}
                >
                  <Text className="text-xs font-bold text-[#123B5D]">
                    {slot}
                  </Text>
                </Pressable>
              ))}
            </View>

            <Button
              loading={rescheduling}
              onPress={handleReschedule}
              className="bg-[#0F766E]"
            >
              Confirm Reschedule
            </Button>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}
