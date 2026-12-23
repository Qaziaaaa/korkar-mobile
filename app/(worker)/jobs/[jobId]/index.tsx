import React, { useCallback, useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import * as ImagePicker from "expo-image-picker";
import * as Linking from "expo-linking";
import * as Location from "expo-location";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  MapPin,
  MessageSquare,
  Navigation,
  Phone,
  ShieldCheck,
  Star,
  Wrench,
  XCircle,
} from "lucide-react-native";
import { Alert, BackHandler, Image, Platform, Pressable, ScrollView, Text, ToastAndroid, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { VoiceNotePlayer } from "@/components/shared/voice-note";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ScreenHeader } from "@/components/ui/screen-header";
import { LoadingState } from "@/components/ui/states";
import { WorkerArrivalOtpModal } from "@/components/worker/worker-arrival-otp-modal";
import { WorkerStep2InspectionView } from "@/components/worker/worker-step2-inspection-view";
import { WorkerStep3DecisionView } from "@/components/worker/worker-step3-decision-view";
import { WorkerStep4CompletedView } from "@/components/worker/worker-step4-completed-view";
import { WorkerVisitTrackingView } from "@/components/worker/worker-visit-tracking-view";
import {
  arriveAtDoorstep,
  cancelWorkerJob,
  completeWorkerJob,
  fetchWorkerJobDetail,
  resolveWorkerMediaUrl,
  startWorkerVisit,
  submitCustomerReview,
  submitRepairEstimate,
  submitVisitInspection,
  submitWorkerOffer,
  trackWorkerLocation,
  uploadInspectionPhoto,
  type WorkerJobItem,
} from "@/features/worker/worker-api";
import { formatRs } from "@/lib/money";
import { getSocket } from "@/lib/socket";
import { SOCKET_EVENTS } from "@/lib/socket-events";

export default function WorkerJobDetailScreen() {
  const { jobId } = useLocalSearchParams<{ jobId: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();

  const [offerMessage, setOfferMessage] = useState("");
  const [diagnosis, setDiagnosis] = useState("");
  const [repairPlan, setRepairPlan] = useState("");
  const [repairEstimate, setRepairEstimate] = useState("");
  const [inspectionPhotos, setInspectionPhotos] = useState<string[]>([]);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const [otpModalOpen, setOtpModalOpen] = useState(false);
  const [arrivalOtp, setArrivalOtp] = useState<string | undefined>();
  const [cancelReason, setCancelReason] = useState("");
  const [showCancelBox, setShowCancelBox] = useState(false);

  const [rating, setRating] = useState(5);
  const [reviewComment, setReviewComment] = useState("");
  const [reviewed, setReviewed] = useState(false);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { data: job, isLoading, refetch } = useQuery({
    queryKey: ["worker", "job", jobId],
    queryFn: () => fetchWorkerJobDetail(jobId!),
    enabled: Boolean(jobId),
    initialData: () => {
      if (!jobId) return undefined;
      const pools = [
        queryClient.getQueryData<WorkerJobItem[]>(["worker", "jobs", "my"]),
        queryClient.getQueryData<WorkerJobItem[]>(["worker", "jobs", "available"]),
        queryClient.getQueryData<WorkerJobItem[]>(["worker", "jobs", "history"]),
      ];
      for (const list of pools) {
        const hit = list?.find((item) => item.id === jobId);
        if (hit) return hit;
      }
      return undefined;
    },
  });

  // Real-time Socket.IO sync
  useEffect(() => {
    if (!jobId) return;
    const socket = getSocket("WORKER");
    const refresh = (payload?: { jobId?: string }) => {
      if (payload?.jobId && payload.jobId !== jobId) return;
      void refetch();
    };
    socket.on(SOCKET_EVENTS.jobStatusChanged, refresh);
    socket.on(SOCKET_EVENTS.visitOtpVerified, refresh);
    socket.on(SOCKET_EVENTS.repairApproved, refresh);
    socket.on(SOCKET_EVENTS.repairRejected, refresh);
    socket.on(SOCKET_EVENTS.jobCompleted, refresh);
    return () => {
      socket.off(SOCKET_EVENTS.jobStatusChanged, refresh);
      socket.off(SOCKET_EVENTS.visitOtpVerified, refresh);
      socket.off(SOCKET_EVENTS.repairApproved, refresh);
      socket.off(SOCKET_EVENTS.repairRejected, refresh);
      socket.off(SOCKET_EVENTS.jobCompleted, refresh);
    };
  }, [jobId, refetch]);

  // GPS tracking while En Route
  const statusUpper = (job?.status || "").toUpperCase();
  const isUrgentJob = Boolean(
    job &&
      (["URGENT", "EMERGENCY", "HIGH", "IMMEDIATE"].includes(
        (job.urgency || "").toUpperCase()
      ) ||
        (job.timing || "").toUpperCase() === "IMMEDIATE")
  );
  const isAssignedPendingStart = [
    "WORKER_ASSIGNED",
    "ACCEPTED",
    "OFFER_ACCEPTED",
    "VISIT_SCHEDULED",
  ].includes(statusUpper);
  const isEnRoute =
    statusUpper === "VISIT_IN_PROGRESS" ||
    statusUpper === "EN_ROUTE" ||
    (isAssignedPendingStart && isUrgentJob);
  const autoStartedRef = useRef(false);

  useEffect(() => {
    if (!job || !isAssignedPendingStart || autoStartedRef.current) return;
    if (isUrgentJob) {
      autoStartedRef.current = true;
      void startWorkerVisit(job.visitId || job.id, !job.visitId)
        .then(() => void refetch())
        .catch(() => {});
    } else {
      router.replace("/(worker)/jobs");
    }
  }, [job, isAssignedPendingStart, isUrgentJob, refetch, router]);

  useEffect(() => {
    if (["CANCELLED", "EXPIRED", "DECLINED"].includes(statusUpper)) {
      router.replace("/(worker)/jobs");
    }
  }, [statusUpper, router]);
  const isLockedJourney = [
    "VISIT_IN_PROGRESS",
    "EN_ROUTE",
    "ARRIVED",
    "VISIT_COMPLETED",
    "INSPECTION_DONE",
    "REPAIR_NEGOTIATING",
    "REPAIR_APPROVED",
    "REPAIR_DECLINED",
    "IN_PROGRESS",
    "COMPLETED",
  ].includes(statusUpper);

  const lastBackPressRef = useRef<number>(0);

  useFocusEffect(
    useCallback(() => {
      if (!isLockedJourney) return;
      const sub = BackHandler.addEventListener("hardwareBackPress", () => {
        const now = Date.now();
        if (now - lastBackPressRef.current < 2000) {
          BackHandler.exitApp();
          return true;
        }
        lastBackPressRef.current = now;
        if (Platform.OS === "android") {
          ToastAndroid.show("Press back again to exit", ToastAndroid.SHORT);
        }
        return true;
      });
      return () => sub.remove();
    }, [isLockedJourney])
  );

  useEffect(() => {
    if (!jobId || !isEnRoute) return;
    const sendGps = async () => {
      try {
        const perm = await Location.requestForegroundPermissionsAsync();
        if (perm.status !== "granted") return;
        const pos = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
        await trackWorkerLocation(jobId, pos.coords.latitude, pos.coords.longitude);
      } catch {
        // Silent retry next interval
      }
    };
    void sendGps();
    const interval = setInterval(() => void sendGps(), 10_000);
    return () => clearInterval(interval);
  }, [jobId, isEnRoute]);

  if (isLoading || !job) {
    return (
      <SafeAreaView className="flex-1 bg-[#f4f4f2]" edges={["top", "bottom"]}>
        {/* Top Floating Skeleton Pills */}
        <View
          style={{
            flexDirection: "row",
            justifyContent: "space-between",
            paddingHorizontal: 16,
            paddingTop: 12,
          }}
        >
          <View style={{ width: 96, height: 34, borderRadius: 999, backgroundColor: "#c0c8c4" }} />
          <View style={{ width: 38, height: 38, borderRadius: 999, backgroundColor: "#c0c8c4" }} />
        </View>

        {/* Center Skeleton Area */}
        <View style={{ flex: 1, justifyContent: "flex-end" }}>
          <View
            style={{
              backgroundColor: "#FFFFFF",
              borderTopLeftRadius: 24,
              borderTopRightRadius: 24,
              padding: 20,
              gap: 16,
              borderTopWidth: 1,
              borderColor: "#c0c8c4",
            }}
          >
            <View style={{ alignSelf: "center", width: 40, height: 4, borderRadius: 999, backgroundColor: "#c0c8c4" }} />
            <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
              <View style={{ width: 52, height: 52, borderRadius: 999, backgroundColor: "#c0c8c4" }} />
              <View style={{ flex: 1, gap: 8 }}>
                <View style={{ width: "60%", height: 14, borderRadius: 6, backgroundColor: "#c0c8c4" }} />
                <View style={{ width: "42%", height: 11, borderRadius: 6, backgroundColor: "#f4f4f2" }} />
                <View style={{ width: "50%", height: 11, borderRadius: 6, backgroundColor: "#f4f4f2" }} />
              </View>
            </View>
            <View style={{ height: 1, backgroundColor: "#f4f4f2" }} />
            <View style={{ width: "55%", height: 16, borderRadius: 6, backgroundColor: "#c0c8c4" }} />
            <View style={{ width: "100%", height: 50, borderRadius: 14, backgroundColor: "#c0c8c4" }} />
          </View>
        </View>
      </SafeAreaView>
    );
  }

  const visitId = job.visitId || job.id;
  const visitFee =
    job.lockedVisitCharge ?? job.suggestedVisitCharge ?? job.visitCharge ?? 500;
  const voiceUrl = resolveWorkerMediaUrl(job.voiceNoteUrl);
  const jobImages = (job.images || [])
    .map((u) => resolveWorkerMediaUrl(u))
    .filter((u): u is string => Boolean(u));

  const isOpen = ["OPEN", "POSTED", "MATCHING"].includes(statusUpper);
  const isAccepted = statusUpper === "ACCEPTED";
  const isArrived = statusUpper === "ARRIVED";
  const isInspecting = [
    "INSPECTING",
    "INSPECTION_IN_PROGRESS",
    "VISIT_COMPLETED",
  ].includes(statusUpper);
  const isStep3Decision = [
    "INSPECTION_SUBMITTED",
    "INSPECTION_DONE",
    "REPAIR_PROPOSED",
    "REPAIR_NEGOTIATING",
    "REPAIR_APPROVED",
    "REPAIR_IN_PROGRESS",
    "IN_PROGRESS",
    "REPAIR_DECLINED",
  ].includes(statusUpper);
  const isNegotiating = false;
  const isRepairStage = false;
  const isCompleted = ["COMPLETED", "PAID", "REVIEWED"].includes(statusUpper);

  const exitToJobsList = (nextStatus: string) => {
    queryClient.setQueryData<Array<{ id: string; status?: string }>>(
      ["worker", "jobs", "my"],
      (old = []) =>
        Array.isArray(old)
          ? old.map((j) => (j.id === job.id ? { ...j, status: nextStatus } : j))
          : []
    );
    void queryClient.invalidateQueries({ queryKey: ["worker", "jobs", "my"] });
    void queryClient.invalidateQueries({ queryKey: ["worker", "jobs", "history"] });
    void queryClient.invalidateQueries({ queryKey: ["worker", "job", job.id] });
    router.replace("/(worker)/jobs");
  };

  if (isEnRoute) {
    return (
      <>
        <WorkerVisitTrackingView
          job={job}
          onArrived={(otp) => {
            if (otp) setArrivalOtp(otp);
            setOtpModalOpen(true);
            void refetch();
          }}
          onCancelled={() => exitToJobsList("CANCELLED")}
        />
        <WorkerArrivalOtpModal
          visible={otpModalOpen}
          jobId={job.id}
          orderCode={job.orderCode}
          customerName={job.customer?.name || "Customer"}
          otp={arrivalOtp || job.arrivalOtp}
          onVerified={() => {
            setOtpModalOpen(false);
            void refetch();
          }}
          onClose={() => setOtpModalOpen(false)}
        />
      </>
    );
  }

  if (isInspecting) {
    return (
      <WorkerStep2InspectionView
        job={job}
        onSubmitted={() => {
          void refetch();
        }}
        onCancelled={() => exitToJobsList("CANCELLED")}
      />
    );
  }

  if (isStep3Decision) {
    return (
      <WorkerStep3DecisionView
        job={job}
        onRefreshJob={() => void refetch()}
        onCompleted={() => void refetch()}
      />
    );
  }

  if (isCompleted) {
    return (
      <WorkerStep4CompletedView
        job={job}
        onDone={() => exitToJobsList("COMPLETED")}
      />
    );
  }

  const handleOpenMaps = () => {
    const q =
      job.latitude && job.longitude
        ? `${job.latitude},${job.longitude}`
        : encodeURIComponent(job.address || job.area || "Peshawar");
    void Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${q}`);
  };

  const handleSendOffer = async () => {
    setBusy(true);
    setError(null);
    try {
      await submitWorkerOffer({
        jobId: job.id,
        visitCharge: visitFee,
        message: offerMessage.trim() || undefined,
      });
      Alert.alert("Offer Sent", "Your visit offer has been sent to the customer.");
      await refetch();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send offer");
    } finally {
      setBusy(false);
    }
  };

  const handleStartVisit = async () => {
    setBusy(true);
    setError(null);
    try {
      await startWorkerVisit(visitId, !job.visitId);
      await refetch();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to start visit");
    } finally {
      setBusy(false);
    }
  };

  const handleArrive = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await arriveAtDoorstep(visitId);
      setArrivalOtp(res?.otp || res?.arrivalOtp || job.arrivalOtp);
      setOtpModalOpen(true);
      await refetch();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to mark arrived");
    } finally {
      setBusy(false);
    }
  };

  const handlePickInspectionPhoto = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.8,
    });
    if (res.canceled || !res.assets[0]) return;
    setUploadingPhoto(true);
    setError(null);
    try {
      const up = await uploadInspectionPhoto(res.assets[0].uri);
      if (up.url) setInspectionPhotos((prev) => [...prev, up.url!]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Photo upload failed");
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSubmitInspection = async () => {
    const est = Number(repairEstimate);
    if (diagnosis.trim().length < 5) {
      setError("Enter a clear fault diagnosis (min 5 characters).");
      return;
    }
    if (!est || est <= 0) {
      setError("Enter a valid repair estimate amount in PKR.");
      return;
    }
    if (inspectionPhotos.length === 0) {
      setError("Upload at least 1 fault inspection photo.");
      return;
    }

    setBusy(true);
    setError(null);
    try {
      await submitVisitInspection(visitId, {
        diagnosis: diagnosis.trim(),
        repairPlan: repairPlan.trim() || undefined,
        repairEstimate: est,
        inspectionPhotos,
      });
      await submitRepairEstimate(visitId, {
        description: diagnosis.trim(),
        amount: est,
      });
      await refetch();
      router.push(`/(worker)/jobs/${job.id}/negotiation`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to submit inspection");
    } finally {
      setBusy(false);
    }
  };

  const handleCancelJob = async () => {
    if (!cancelReason.trim()) {
      setError("Please provide a cancellation reason.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await cancelWorkerJob(job.id, cancelReason.trim());
      exitToJobsList("CANCELLED");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to cancel visit");
    } finally {
      setBusy(false);
    }
  };

  const handleRateCustomer = async () => {
    setBusy(true);
    setError(null);
    try {
      await submitCustomerReview(job.id, {
        rating,
        comment: reviewComment.trim() || undefined,
      });
      setReviewed(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to submit rating");
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-[#f9f9f7]" edges={["top"]}>
      <ScreenHeader
        title="Job Workspace"
        subtitle={job.category?.name || "Service"}
        showBack
      />

      <ScrollView contentContainerClassName="p-4 gap-4 pb-12">
        {/* Summary Card */}
        <Card className="gap-3">
          <View className="flex-row items-center justify-between">
            <Badge label={statusUpper} tone="teal" dot />
            <Text className="text-xs font-extrabold text-[#00372c]">
              Visit Fee: {formatRs(visitFee)}
            </Text>
          </View>
          <Text className="text-lg font-extrabold text-[#002018]">{job.title}</Text>
          {job.description ? (
            <Text className="text-xs leading-5 text-slate-600">{job.description}</Text>
          ) : null}

          <View className="flex-row items-center justify-between pt-1">
            <View className="flex-row items-center gap-1.5 flex-1">
              <MapPin size={14} color="#00372c" />
              <Text className="flex-1 text-xs font-medium text-slate-700">
                {job.address || job.area || "Peshawar"}
              </Text>
            </View>
            <Pressable
              onPress={handleOpenMaps}
              className="flex-row items-center gap-1 rounded-lg bg-[#00372c]/10 px-2.5 py-1"
            >
              <Navigation size={12} color="#00372c" />
              <Text className="text-[11px] font-bold text-[#00372c]">Maps</Text>
            </Pressable>
          </View>

          {voiceUrl ? (
            <VoiceNotePlayer uri={voiceUrl} durationSeconds={job.voiceNoteDuration} showAvatar={false} />
          ) : null}

          {jobImages.length > 0 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View className="flex-row gap-2">
                {jobImages.map((uri, idx) => (
                  <Image
                    key={idx}
                    source={{ uri }}
                    className="h-24 w-28 rounded-xl border border-slate-200"
                    resizeMode="cover"
                  />
                ))}
              </View>
            </ScrollView>
          ) : null}
        </Card>

        {/* Customer Contact Card */}
        <Card className="flex-row items-center justify-between">
          <View className="flex-row items-center gap-2.5 flex-1">
            <Avatar
              uri={resolveWorkerMediaUrl(job.customer?.avatarUrl)}
              name={job.customer?.name || "Customer"}
              size={40}
            />
            <View className="flex-1">
              <View className="flex-row items-center gap-1">
                <Text className="text-sm font-extrabold text-[#002018]">
                  {job.customer?.name || "Customer"}
                </Text>
                {job.customer?.isVerified ? (
                  <ShieldCheck size={13} color="#00372c" />
                ) : null}
              </View>
              <Text className="text-xs text-slate-500">
                ★ {(job.customer?.rating ?? 5).toFixed(1)} ·{" "}
                {job.customer?.totalOrders ?? 0} orders
              </Text>
            </View>
          </View>
          <View className="flex-row gap-2">
            {job.customer?.phone ? (
              <Pressable
                onPress={() => void Linking.openURL(`tel:${job.customer?.phone}`)}
                className="h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-50"
              >
                <Phone size={16} color="#002018" />
              </Pressable>
            ) : null}
            <Pressable
              onPress={() => router.push(`/(worker)/chat?jobId=${job.id}`)}
              className="h-9 w-9 items-center justify-center rounded-xl border border-[#00372c]/30 bg-[#00372c]/10"
            >
              <MessageSquare size={16} color="#00372c" />
            </Pressable>
          </View>
        </Card>

        {/* Stage Actions */}
        {isOpen ? (
          <Card className="gap-3">
            <Text className="text-sm font-extrabold text-[#002018]">
              Send Visit Offer
            </Text>
            <Input
              label="Message to Customer (Optional)"
              placeholder="Available right now with tools"
              value={offerMessage}
              onChangeText={setOfferMessage}
            />
            <Button size="lg" loading={busy} onPress={handleSendOffer}>
              Send Offer for {formatRs(visitFee)}
            </Button>
          </Card>
        ) : null}

        {isAccepted ? (
          <Card className="gap-3">
            <Text className="text-sm font-extrabold text-[#002018]">
              Step 1/3 · Start Visit & En Route
            </Text>
            <Text className="text-xs text-slate-500">
              Tap below when you leave for the customer&apos;s location. Live GPS
              sharing starts automatically.
            </Text>
            <Button size="lg" loading={busy} onPress={handleStartVisit}>
              Start Visit & En Route
            </Button>
          </Card>
        ) : null}

        {isEnRoute ? (
          <Card className="gap-3">
            <Text className="text-sm font-extrabold text-[#002018]">
              Step 1/3 · En Route to Customer
            </Text>
            <Text className="text-xs text-slate-500">
              Live GPS location is updating. Tap &quot;I&apos;ve Arrived&quot; when you
              reach the doorstep to generate the 4-digit OTP.
            </Text>
            <Button size="lg" loading={busy} onPress={handleArrive}>
              I&apos;ve Arrived at Doorstep
            </Button>
          </Card>
        ) : null}

        {isArrived ? (
          <Card className="gap-3">
            <Text className="text-sm font-extrabold text-[#002018]">
              Waiting for Customer Arrival OTP
            </Text>
            <Button size="lg" onPress={() => setOtpModalOpen(true)}>
              Show Doorstep OTP
            </Button>
          </Card>
        ) : null}

        {isInspecting ? (
          <Card className="gap-3">
            <Text className="text-sm font-extrabold text-[#002018]">
              Step 2/3 · Diagnosis & Repair Estimate
            </Text>
            <Input
              label="Fault Diagnosis *"
              placeholder="Explain what is faulty and what needs repair"
              multiline
              value={diagnosis}
              onChangeText={setDiagnosis}
            />
            <Input
              label="Repair Plan (Optional)"
              placeholder="Parts to replace / labor steps"
              value={repairPlan}
              onChangeText={setRepairPlan}
            />
            <Input
              label="Proposed Repair Estimate (PKR) *"
              placeholder="e.g. 2500"
              keyboardType="number-pad"
              value={repairEstimate}
              onChangeText={setRepairEstimate}
            />
            <Button
              variant="outline"
              loading={uploadingPhoto}
              onPress={handlePickInspectionPhoto}
            >
              <Camera size={16} color="#00372c" />
              <Text className="text-xs font-bold text-teal">
                {inspectionPhotos.length > 0
                  ? `Add Inspection Photo (${inspectionPhotos.length} uploaded)`
                  : "Upload Fault Photo *"}
              </Text>
            </Button>
            <Button size="lg" loading={busy} onPress={handleSubmitInspection}>
              Submit Inspection & Quote
            </Button>
          </Card>
        ) : null}

        {isNegotiating ? (
          <Card className="gap-3">
            <Text className="text-sm font-extrabold text-[#002018]">
              Step 3/3 · Repair Quote Negotiation
            </Text>
            <Button
              size="lg"
              onPress={() => router.push(`/(worker)/jobs/${job.id}/negotiation`)}
            >
              Open Negotiation Timeline
            </Button>
          </Card>
        ) : null}

        {isRepairStage ? (
          <Card className="gap-3">
            <View className="flex-row items-center gap-2">
              <Wrench size={18} color="#00372c" />
              <Text className="text-sm font-extrabold text-[#002018]">
                Step 3/3 · Repair Execution
              </Text>
            </View>
            <Button
              size="lg"
              onPress={() => router.push(`/(worker)/jobs/${job.id}/repair`)}
            >
              Open Repair Execution
            </Button>
          </Card>
        ) : null}

        {isCompleted ? (
          <Card className="gap-3">
            <View className="flex-row items-center gap-2">
              <CheckCircle2 size={20} color="#2a6959" />
              <Text className="text-base font-extrabold text-[#002018]">
                Job Completed & Settled
              </Text>
            </View>
            {!reviewed ? (
              <View className="gap-3 pt-1">
                <Text className="text-xs font-bold text-slate-600">
                  Rate Customer Experience
                </Text>
                <View className="flex-row gap-2">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Pressable key={n} onPress={() => setRating(n)} className="p-1">
                      <Star
                        size={26}
                        color="#fcaa33"
                        fill={n <= rating ? "#fcaa33" : "transparent"}
                      />
                    </Pressable>
                  ))}
                </View>
                <Input
                  label="Comment (Optional)"
                  placeholder="Polite and prompt payment"
                  value={reviewComment}
                  onChangeText={setReviewComment}
                />
                <Button loading={busy} onPress={handleRateCustomer}>
                  Submit Customer Rating
                </Button>
              </View>
            ) : (
              <Text className="text-xs font-semibold text-emerald-700">
                Thank you! Your customer rating has been submitted.
              </Text>
            )}
          </Card>
        ) : null}

        {error ? (
          <View className="flex-row items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3">
            <AlertCircle size={15} color="#ba1a1a" />
            <Text className="flex-1 text-xs font-medium text-rose-700">{error}</Text>
          </View>
        ) : null}

        {(isAccepted || isEnRoute || isArrived || isInspecting) && !showCancelBox ? (
          <Pressable
            onPress={() => setShowCancelBox(true)}
            className="flex-row items-center justify-center gap-1.5 py-2"
          >
            <XCircle size={14} color="#ba1a1a" />
            <Text className="text-xs font-bold text-rose-600">Cancel Visit</Text>
          </Pressable>
        ) : null}

        {showCancelBox ? (
          <Card className="gap-3 border-rose-200">
            <Text className="text-xs font-extrabold text-rose-700">
              Cancel Visit
            </Text>
            <Input
              label="Reason"
              placeholder="Explain why you need to cancel"
              value={cancelReason}
              onChangeText={setCancelReason}
            />
            <View className="flex-row gap-2">
              <Button
                variant="outline"
                className="flex-1"
                onPress={() => setShowCancelBox(false)}
              >
                Keep Visit
              </Button>
              <Button
                variant="destructive"
                className="flex-1"
                loading={busy}
                onPress={handleCancelJob}
              >
                Confirm Cancel
              </Button>
            </View>
          </Card>
        ) : null}
      </ScrollView>

      <WorkerArrivalOtpModal
        visible={otpModalOpen}
        jobId={job.id}
        orderCode={job.orderCode}
        customerName={job.customer?.name || "Customer"}
        otp={arrivalOtp || job.arrivalOtp}
        onVerified={() => {
          setOtpModalOpen(false);
          void refetch();
        }}
        onClose={() => setOtpModalOpen(false)}
      />
    </SafeAreaView>
  );
}
