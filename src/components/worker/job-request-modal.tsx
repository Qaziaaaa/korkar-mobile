import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "expo-router";
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  MapPin,
  Navigation,
  Send,
  Sparkles,
  Star,
  Volume2,
  Wallet,
  Wrench,
  X,
  Zap,
} from "lucide-react-native";
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { VoiceNotePlayer } from "@/components/shared/voice-note";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  fetchWorkerJobDetail,
  resolveWorkerMediaUrl,
  startWorkerVisit,
  submitWorkerOffer,
  withdrawWorkerOffer,
  type WorkerJobItem,
  type WorkerOffer,
} from "@/features/worker/worker-api";
import { formatRs } from "@/lib/money";
import { getSocket } from "@/lib/socket";
import { SOCKET_EVENTS } from "@/lib/socket-events";

const URGENT_OFFER_TTL_SECONDS = 50;

function formatRelativeAgo(iso?: string): string {
  if (!iso) return "Just now";
  const diffMin = Math.max(
    0,
    Math.floor((Date.now() - new Date(iso).getTime()) / 60000)
  );
  if (diffMin < 1) return "Just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  const h = Math.floor(diffMin / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

function formatVisitWindow(job: WorkerJobItem, isUrgent: boolean): string {
  if (isUrgent) return "Immediate / ASAP Dispatch";
  if (job.preferredVisitTime) {
    const d = new Date(job.preferredVisitTime);
    if (!Number.isNaN(d.getTime())) {
      return d.toLocaleDateString("en-US", {
        weekday: "short",
        month: "short",
        day: "numeric",
        year: "numeric",
      });
    }
    return job.preferredVisitTime;
  }
  if (job.preferredDate || job.preferredTimeSlot) {
    return [job.preferredDate, job.preferredTimeSlot].filter(Boolean).join(" · ");
  }
  return "Flexible Schedule";
}

export function JobRequestModal({
  visible,
  job,
  walletBalance,
  hasActivePendingOfferElsewhere,
  onClose,
  onOpenTopUp,
  onOfferOutcome,
}: {
  visible: boolean;
  job: WorkerJobItem | null;
  walletBalance: number;
  hasActivePendingOfferElsewhere: boolean;
  onClose: () => void;
  onOpenTopUp: () => void;
  onOfferOutcome: (outcome: "declined" | "expired" | "closed", jobId: string) => void;
}) {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeOffer, setActiveOffer] = useState<WorkerOffer | null>(null);
  const [countdownSec, setCountdownSec] = useState(URGENT_OFFER_TTL_SECONDS);
  const [remainingProgress, setRemainingProgress] = useState(1);
  const [acceptedSuccess, setAcceptedSuccess] = useState(false);
  const handledOutcomeRef = useRef(false);
  const deadlineMsRef = useRef<number | null>(null);
  const onCloseRef = useRef(onClose);
  const onOfferOutcomeRef = useRef(onOfferOutcome);
  onCloseRef.current = onClose;
  onOfferOutcomeRef.current = onOfferOutcome;

  const isUrgent = Boolean(
    job &&
      (["URGENT", "EMERGENCY", "HIGH", "IMMEDIATE"].includes(
        (job.urgency || "").toUpperCase()
      ) ||
        (job.timing || "").toUpperCase() === "IMMEDIATE")
  );

  const visitCharge =
    job?.suggestedVisitCharge ?? job?.lockedVisitCharge ?? job?.visitCharge ?? 500;

  useEffect(() => {
    if (!visible) {
      setError(null);
      setActiveOffer(null);
      setCountdownSec(URGENT_OFFER_TTL_SECONDS);
      setRemainingProgress(1);
      setAcceptedSuccess(false);
      handledOutcomeRef.current = false;
      deadlineMsRef.current = null;
    }
  }, [visible, job?.id]);

  // Urgent 50s countdown timer + socket + 2.5s polling fallback
  useEffect(() => {
    if (!visible || !activeOffer || !job || !isUrgent || acceptedSuccess) return;

    if (!deadlineMsRef.current) {
      const serverNow = activeOffer.serverTime
        ? new Date(activeOffer.serverTime).getTime()
        : Date.now();
      const skewMs = Number.isFinite(serverNow) ? Date.now() - serverNow : 0;
      const rawExpiry = activeOffer.expiresAt
        ? new Date(activeOffer.expiresAt).getTime()
        : NaN;
      const localExpiry = Number.isFinite(rawExpiry)
        ? rawExpiry + skewMs
        : Date.now() + URGENT_OFFER_TTL_SECONDS * 1000;
      deadlineMsRef.current = Math.min(
        localExpiry,
        Date.now() + URGENT_OFFER_TTL_SECONDS * 1000
      );
    }

    const jobId = job.id;
    const offerId = activeOffer.id;

    const tick = () => {
      const deadline = deadlineMsRef.current ?? Date.now() + URGENT_OFFER_TTL_SECONDS * 1000;
      const remainingMs = Math.max(0, deadline - Date.now());
      const remaining = Math.max(0, Math.ceil(remainingMs / 1000));
      setCountdownSec(remaining);
      setRemainingProgress(
        Math.max(0, Math.min(1, remainingMs / (URGENT_OFFER_TTL_SECONDS * 1000)))
      );
      if (remainingMs <= 0 && !handledOutcomeRef.current) {
        handledOutcomeRef.current = true;
        void withdrawWorkerOffer(offerId).catch(() => {});
        onOfferOutcomeRef.current("expired", jobId);
        onCloseRef.current();
      }
    };
    tick();
    const interval = setInterval(tick, 100);

    const socket = getSocket("WORKER");
    const onAccepted = (payload: { jobId?: string }) => {
      if (payload?.jobId && payload.jobId !== jobId) return;
      if (handledOutcomeRef.current) return;
      handledOutcomeRef.current = true;
      setAcceptedSuccess(true);
      void startWorkerVisit(jobId, true).catch(() => {});
      setTimeout(() => {
        onCloseRef.current();
        router.replace(`/(worker)/jobs/${jobId}`);
      }, 600);
    };
    const onDeclined = (payload: { jobId?: string }) => {
      if (payload?.jobId && payload.jobId !== jobId) return;
      if (handledOutcomeRef.current) return;
      handledOutcomeRef.current = true;
      onOfferOutcomeRef.current("declined", jobId);
      onCloseRef.current();
    };
    const onClosed = (payload: { jobId?: string }) => {
      if (payload?.jobId && payload.jobId !== jobId) return;
      if (handledOutcomeRef.current) return;
      handledOutcomeRef.current = true;
      onOfferOutcomeRef.current("closed", jobId);
      onCloseRef.current();
    };

    socket.on(SOCKET_EVENTS.jobOfferAccepted, onAccepted);
    socket.on(SOCKET_EVENTS.jobOfferRejected, onDeclined);
    socket.on(SOCKET_EVENTS.jobOfferDeclined, onDeclined);
    socket.on(SOCKET_EVENTS.jobClosed, onClosed);
    socket.on(SOCKET_EVENTS.jobCancelled, onClosed);

    const poll = setInterval(() => {
      void fetchWorkerJobDetail(jobId)
        .then((latest) => {
          if (handledOutcomeRef.current) return;
          const st = (latest?.status || "").toUpperCase();
          if (["ACCEPTED", "VISIT_IN_PROGRESS", "ARRIVED"].includes(st)) {
            onAccepted({ jobId });
          } else if (["CANCELLED", "EXPIRED", "COMPLETED"].includes(st)) {
            onClosed({ jobId });
          }
        })
        .catch(() => {});
    }, 2500);

    return () => {
      clearInterval(interval);
      clearInterval(poll);
      socket.off(SOCKET_EVENTS.jobOfferAccepted, onAccepted);
      socket.off(SOCKET_EVENTS.jobOfferRejected, onDeclined);
      socket.off(SOCKET_EVENTS.jobOfferDeclined, onDeclined);
      socket.off(SOCKET_EVENTS.jobClosed, onClosed);
      socket.off(SOCKET_EVENTS.jobCancelled, onClosed);
    };
  }, [visible, activeOffer?.id, job?.id, isUrgent, acceptedSuccess, router]);

  if (!job) return null;

  const handleSendOffer = async () => {
    setError(null);
    if (walletBalance <= 0) {
      onOpenTopUp();
      return;
    }
    if (hasActivePendingOfferElsewhere) {
      setError(
        "You already have an active pending offer. You cannot send offers to more than one customer at the same time."
      );
      return;
    }

    setSubmitting(true);
    try {
      const offer = await submitWorkerOffer({
        jobId: job.id,
        visitCharge,
      });
      if (isUrgent) {
        const serverNow = offer?.serverTime
          ? new Date(offer.serverTime).getTime()
          : Date.now();
        const skewMs = Number.isFinite(serverNow) ? Date.now() - serverNow : 0;
        const rawExpiry = offer?.expiresAt
          ? new Date(offer.expiresAt).getTime()
          : NaN;
        const localExpiry = Number.isFinite(rawExpiry)
          ? rawExpiry + skewMs
          : Date.now() + URGENT_OFFER_TTL_SECONDS * 1000;
        deadlineMsRef.current = Math.min(
          localExpiry,
          Date.now() + URGENT_OFFER_TTL_SECONDS * 1000
        );
        setActiveOffer(offer);
      } else {
        onClose();
        router.replace("/(worker)/jobs");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to submit offer");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelUrgentOffer = async () => {
    if (!activeOffer) return;
    handledOutcomeRef.current = true;
    await withdrawWorkerOffer(activeOffer.id).catch(() => {});
    onClose();
  };

  const voiceUrl = resolveWorkerMediaUrl(job.voiceNoteUrl);
  const images = (job.images || [])
    .map((u) => resolveWorkerMediaUrl(u))
    .filter((u): u is string => Boolean(u));
  const custName = job.customer?.name || "Customer";
  const custFirstName = custName.trim().split(/\s+/)[0] || "Customer";
  const custInitials = custName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("") || "C";
  const custAvatar = resolveWorkerMediaUrl(job.customer?.avatarUrl);
  const custRating =
    typeof job.customer?.rating === "number"
      ? job.customer.rating.toFixed(1)
      : "5.0";
  const custOrders = job.customer?.totalOrders ?? 0;
  const catNameRaw = job.category?.name || job.categoryName || "Service";
  const catLabel = catNameRaw.toUpperCase();
  const distanceLabel =
    typeof job.distanceKm === "number" ? `${job.distanceKm.toFixed(1)} KM` : "NEARBY";
  const distanceLower =
    typeof job.distanceKm === "number" ? `${job.distanceKm.toFixed(1)} km` : "Nearby";
  const isWaitingOverlay = Boolean(acceptedSuccess || (activeOffer && isUrgent));

  return (
    <Modal
      visible={visible}
      transparent
      animationType={isWaitingOverlay ? "fade" : "slide"}
      statusBarTranslucent
      onRequestClose={() => {
        if (!isWaitingOverlay) onClose();
      }}
    >
      <View
        style={{
          flex: 1,
          justifyContent: "flex-end",
          backgroundColor: isWaitingOverlay
            ? "rgba(0, 0, 0, 0.65)"
            : "rgba(18, 59, 93, 0.6)",
        }}
      >
        {isWaitingOverlay ? (
          <View style={{ flex: 1, justifyContent: "space-between" }}>
            {/* Center Offer Status Message */}
            <View
              style={{
                flex: 1,
                alignItems: "center",
                justifyContent: "center",
                paddingHorizontal: 16,
                paddingBottom: 24,
              }}
            >
              {acceptedSuccess ? (
                <View style={{ alignItems: "center", gap: 8 }}>
                  <View
                    style={{
                      width: 64,
                      height: 64,
                      borderRadius: 999,
                      backgroundColor: "#38675a",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <CheckCircle2 size={38} color="#FFFFFF" />
                  </View>
                  <Text
                    style={{
                      fontSize: 24,
                      fontWeight: "900",
                      color: "#FFFFFF",
                      textAlign: "center",
                    }}
                  >
                    Offer Accepted!
                  </Text>
                  <Text
                    style={{
                      fontSize: 22,
                      fontWeight: "900",
                      color: "#34D399",
                      textAlign: "center",
                    }}
                  >
                    PKR {visitCharge}
                  </Text>
                  <Text
                    style={{
                      fontSize: 13,
                      fontWeight: "600",
                      color: "rgba(255, 255, 255, 0.9)",
                      textAlign: "center",
                    }}
                  >
                    Taking you to visit screen...
                  </Text>
                </View>
              ) : (
                <View style={{ alignItems: "center" }}>
                  <Text
                    style={{
                      fontSize: 21,
                      fontWeight: "900",
                      color: "#FFFFFF",
                      textAlign: "center",
                      textShadowColor: "rgba(0,0,0,0.75)",
                      textShadowOffset: { width: 0, height: 2 },
                      textShadowRadius: 10,
                    }}
                  >
                    Visit Offer Submitted
                  </Text>
                  <Text
                    style={{
                      fontSize: 32,
                      fontWeight: "900",
                      color: "#FFFFFF",
                      textAlign: "center",
                      marginTop: 2,
                      textShadowColor: "rgba(0,0,0,0.75)",
                      textShadowOffset: { width: 0, height: 2 },
                      textShadowRadius: 10,
                    }}
                  >
                    PKR {visitCharge}
                  </Text>
                  <Text
                    style={{
                      fontSize: 13,
                      fontWeight: "600",
                      color: "rgba(255, 255, 255, 0.9)",
                      textAlign: "center",
                      marginTop: 4,
                      textShadowColor: "rgba(0,0,0,0.75)",
                      textShadowOffset: { width: 0, height: 1 },
                      textShadowRadius: 8,
                    }}
                  >
                    Waiting for customer response...
                  </Text>
                </View>
              )}
            </View>

            {/* Bottom Sheet Card */}
            <SafeAreaView
              edges={["bottom"]}
              style={{
                backgroundColor: "#FFFFFF",
                borderTopLeftRadius: 24,
                borderTopRightRadius: 24,
                overflow: "hidden",
              }}
            >
              {/* Navy-Blue Time Progress Line */}
              <View
                style={{
                  width: "100%",
                  height: 4,
                  backgroundColor: "#f4f4f2",
                  overflow: "hidden",
                }}
              >
                <View
                  style={{
                    height: "100%",
                    width: `${Math.max(0, Math.min(100, remainingProgress * 100))}%`,
                    backgroundColor: acceptedSuccess ? "#38675a" : "#002018",
                  }}
                />
              </View>

              {/* Drag Handle */}
              <View style={{ paddingTop: 12, paddingBottom: 4, alignItems: "center" }}>
                <View
                  style={{
                    width: 40,
                    height: 4,
                    borderRadius: 999,
                    backgroundColor: "#c0c8c4",
                  }}
                />
              </View>

              <View style={{ paddingHorizontal: 20, paddingTop: 4, paddingBottom: 16 }}>
                {/* Main Info Row */}
                <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 14 }}>
                  {/* Left: Avatar + Name + Rating */}
                  <View style={{ width: 56, alignItems: "center" }}>
                    <View
                      style={{
                        width: 48,
                        height: 48,
                        borderRadius: 999,
                        backgroundColor: "#f4f4f2",
                        borderWidth: 1,
                        borderColor: "#c0c8c4",
                        alignItems: "center",
                        justifyContent: "center",
                        overflow: "hidden",
                      }}
                    >
                      {custAvatar ? (
                        <Image
                          source={{ uri: custAvatar }}
                          style={{ width: 48, height: 48 }}
                          resizeMode="cover"
                        />
                      ) : (
                        <Text
                          style={{
                            fontSize: 14,
                            fontWeight: "900",
                            color: "#002018",
                          }}
                        >
                          {custInitials}
                        </Text>
                      )}
                    </View>
                    <Text
                      numberOfLines={1}
                      style={{
                        fontSize: 12,
                        fontWeight: "800",
                        color: "#1a1c1b",
                        marginTop: 4,
                        textAlign: "center",
                      }}
                    >
                      {custFirstName}
                    </Text>
                    <View
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 2,
                        marginTop: 2,
                      }}
                    >
                      <Star size={10} color="#fcaa33" fill="#fcaa33" />
                      <Text
                        style={{
                          fontSize: 10,
                          fontWeight: "700",
                          color: "#855400",
                        }}
                      >
                        {custRating}
                      </Text>
                      <Text style={{ fontSize: 10, color: "#707975" }}>
                        ({custOrders})
                      </Text>
                    </View>
                  </View>

                  {/* Right: Area, Title & Distance/Category */}
                  <View style={{ flex: 1, gap: 4 }}>
                    <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 8 }}>
                      <View
                        style={{
                          width: 24,
                          height: 24,
                          borderRadius: 8,
                          backgroundColor: "#bbeddc",
                          borderWidth: 1,
                          borderColor: "#9fd1c1",
                          alignItems: "center",
                          justifyContent: "center",
                          marginTop: 2,
                        }}
                      >
                        <MapPin size={14} color="#00372c" />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text
                          numberOfLines={1}
                          style={{
                            fontSize: 13.5,
                            fontWeight: "800",
                            color: "#1a1c1b",
                          }}
                        >
                          {job.area || job.address || "Peshawar"}
                        </Text>
                        <Text
                          numberOfLines={1}
                          style={{
                            fontSize: 11,
                            fontWeight: "500",
                            color: "#404945",
                            marginTop: 2,
                          }}
                        >
                          {job.title || job.description || "Service Request"}
                        </Text>
                      </View>
                    </View>

                    <View
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 6,
                        paddingLeft: 32,
                        marginTop: 2,
                      }}
                    >
                      <Navigation
                        size={11}
                        color="#00372c"
                        fill="#00372c"
                        style={{ transform: [{ rotate: "45deg" }] }}
                      />
                      <Text
                        style={{
                          fontSize: 11,
                          fontWeight: "700",
                          color: "#00372c",
                        }}
                      >
                        {distanceLower}
                      </Text>
                      <Text style={{ fontSize: 11, color: "#404945" }}>·</Text>
                      <Text
                        numberOfLines={1}
                        style={{
                          fontSize: 11,
                          fontWeight: "500",
                          color: "#404945",
                          flex: 1,
                        }}
                      >
                        {catNameRaw}
                      </Text>
                    </View>
                  </View>
                </View>

                {/* Offered Fee Row */}
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 8,
                    paddingTop: 10,
                    marginTop: 12,
                    borderTopWidth: 1,
                    borderTopColor: "#f4f4f2",
                  }}
                >
                  <View
                    style={{
                      width: 24,
                      height: 24,
                      borderRadius: 999,
                      backgroundColor: "#bbeddc",
                      borderWidth: 1,
                      borderColor: "#9fd1c1",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 10,
                        fontWeight: "900",
                        color: "#00372c",
                      }}
                    >
                      Rs
                    </Text>
                  </View>
                  <Text
                    style={{
                      fontSize: 15,
                      fontWeight: "900",
                      color: "#002018",
                    }}
                  >
                    PKR {visitCharge}{" "}
                    <Text
                      style={{
                        fontSize: 12,
                        fontWeight: "500",
                        color: "#707975",
                      }}
                    >
                      · Offered Visit Fee
                    </Text>
                  </Text>
                </View>
              </View>
            </SafeAreaView>
          </View>
        ) : (
        <SafeAreaView
          edges={["bottom"]}
          style={{
            maxHeight: "90%",
            borderTopLeftRadius: 24,
            borderTopRightRadius: 24,
            backgroundColor: "#FFFFFF",
            overflow: "hidden",
          }}
        >
          <>
              {/* MODAL TOP HEADER */}
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  paddingHorizontal: 18,
                  paddingVertical: 14,
                  backgroundColor: "#FFFFFF",
                }}
              >
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flex: 1 }}>
                  <View
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: 8,
                      backgroundColor: "rgba(15, 139, 141, 0.1)",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Wrench size={14} color="#00372c" />
                  </View>
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: "800",
                      color: "#002018",
                      letterSpacing: 0.6,
                    }}
                  >
                    {catLabel} REQUEST
                  </Text>
                  {isUrgent ? (
                    <View
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 3,
                        borderRadius: 999,
                        backgroundColor: "rgba(245, 158, 11, 0.1)",
                        borderWidth: 1,
                        borderColor: "rgba(253, 230, 138, 0.8)",
                        paddingHorizontal: 8,
                        paddingVertical: 2,
                      }}
                    >
                      <Sparkles size={11} color="#6b4200" />
                      <Text style={{ fontSize: 10.5, fontWeight: "700", color: "#6b4200" }}>
                        Urgent
                      </Text>
                    </View>
                  ) : null}
                </View>

                <Pressable
                  onPress={onClose}
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 999,
                    backgroundColor: "#f4f4f2",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <X size={16} color="#404945" />
                </Pressable>
              </View>

              {/* SCROLLABLE BODY */}
              <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 16, gap: 18 }}
              >
                {/* SECTION 1: Customer Profile Header Card */}
                <View
                  style={{
                    borderRadius: 16,
                    backgroundColor: "rgba(248, 250, 252, 0.85)",
                    padding: 14,
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 10,
                  }}
                >
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 12, flex: 1 }}>
                    <View
                      style={{
                        width: 52,
                        height: 52,
                        borderRadius: 999,
                        borderWidth: 1,
                        borderColor: "rgba(18, 59, 93, 0.2)",
                        backgroundColor: "rgba(18, 59, 93, 0.1)",
                        alignItems: "center",
                        justifyContent: "center",
                        overflow: "hidden",
                      }}
                    >
                      {job.customer?.avatarUrl ? (
                        <Avatar
                          uri={resolveWorkerMediaUrl(job.customer.avatarUrl)}
                          name={custName}
                          size={52}
                        />
                      ) : (
                        <Text style={{ fontSize: 18, fontWeight: "900", color: "#002018" }}>
                          {custName.trim().charAt(0).toUpperCase() || "C"}
                        </Text>
                      )}
                    </View>

                    <View style={{ flex: 1, gap: 3 }}>
                      <Text
                        style={{ fontSize: 15, fontWeight: "800", color: "#002018" }}
                        numberOfLines={1}
                      >
                        {custName}
                      </Text>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 5, flexWrap: "wrap" }}>
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 3 }}>
                          <Star size={12} color="#fcaa33" fill="#fcaa33" />
                          <Text style={{ fontSize: 11.5, fontWeight: "800", color: "#fcaa33" }}>
                            {(job.customer?.rating ?? 5).toFixed(1)}
                          </Text>
                        </View>
                        <Text style={{ color: "#c0c8c4", fontWeight: "700" }}>·</Text>
                        <Text style={{ fontSize: 11.5, fontWeight: "700", color: "#002018" }}>
                          {custOrders} {custOrders === 1 ? "Order" : "Orders"} Completed
                        </Text>
                      </View>
                    </View>
                  </View>

                  <View
                    style={{
                      borderRadius: 999,
                      backgroundColor: "rgba(226, 232, 240, 0.7)",
                      paddingHorizontal: 10,
                      paddingVertical: 4,
                    }}
                  >
                    <Text style={{ fontSize: 11, fontWeight: "600", color: "#404945" }}>
                      {formatRelativeAgo(job.createdAt || job.postedTime)}
                    </Text>
                  </View>
                </View>

                {/* SECTION 2: Title + Area/Sector + Preferred Visit Window */}
                <View style={{ gap: 14 }}>
                  <Text style={{ fontSize: 20, fontWeight: "900", color: "#002018" }}>
                    {job.title}
                  </Text>

                  <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 12 }}>
                    <View
                      style={{
                        width: 36,
                        height: 36,
                        borderRadius: 12,
                        backgroundColor: "rgba(15, 139, 141, 0.14)",
                        alignItems: "center",
                        justifyContent: "center",
                        marginTop: 2,
                      }}
                    >
                      <MapPin size={17} color="#00372c" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text
                        style={{
                          fontSize: 11,
                          fontWeight: "800",
                          color: "#404945",
                          letterSpacing: 0.4,
                        }}
                      >
                        AREA / SECTOR ({distanceLabel})
                      </Text>
                      <Text
                        style={{
                          fontSize: 14.5,
                          fontWeight: "800",
                          color: "#002018",
                          marginTop: 2,
                        }}
                      >
                        {job.area || job.address || "Peshawar"}
                      </Text>
                    </View>
                  </View>

                  <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 12 }}>
                    <View
                      style={{
                        width: 36,
                        height: 36,
                        borderRadius: 12,
                        backgroundColor: isUrgent
                          ? "#ffddb7"
                          : "rgba(245, 158, 11, 0.14)",
                        alignItems: "center",
                        justifyContent: "center",
                        marginTop: 2,
                      }}
                    >
                      {isUrgent ? (
                        <Zap size={17} color="#855400" fill="#855400" />
                      ) : (
                        <Calendar size={17} color="#fcaa33" />
                      )}
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text
                        style={{
                          fontSize: 11,
                          fontWeight: "800",
                          color: "#404945",
                          letterSpacing: 0.4,
                        }}
                      >
                        PREFERRED VISIT WINDOW
                      </Text>
                      <Text
                        style={{
                          fontSize: 14.5,
                          fontWeight: "800",
                          color: isUrgent ? "#653e00" : "#002018",
                          marginTop: 2,
                          lineHeight: 20,
                        }}
                      >
                        {formatVisitWindow(job, isUrgent)}
                      </Text>
                    </View>
                  </View>
                </View>

                {/* SECTION 3: Detailed Description */}
                {job.description ? (
                  <View style={{ gap: 6 }}>
                    <Text style={{ fontSize: 14, fontWeight: "800", color: "#002018" }}>
                      Detailed Description
                    </Text>
                    <Text
                      style={{
                        fontSize: 14,
                        color: "#1a1c1b",
                        lineHeight: 21,
                      }}
                    >
                      {job.description}
                    </Text>
                  </View>
                ) : null}

                {/* SECTION 4: Attached Media & Voice Note */}
                {(images.length > 0 || voiceUrl) ? (
                  <View style={{ gap: 10 }}>
                    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                      <Text style={{ fontSize: 14, fontWeight: "800", color: "#002018" }}>
                        Attached Media & Voice Note
                      </Text>
                      {voiceUrl ? (
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                          <Volume2 size={13} color="#00372c" />
                          <Text style={{ fontSize: 11.5, fontWeight: "700", color: "#00372c" }}>
                            Voice Note
                          </Text>
                        </View>
                      ) : null}
                    </View>

                    {images.length > 0 ? (
                      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                        <View style={{ flexDirection: "row", gap: 8 }}>
                          {images.map((uri, idx) => (
                            <Image
                              key={idx}
                              source={{ uri }}
                              style={{
                                width: 116,
                                height: 96,
                                borderRadius: 12,
                                borderWidth: 1,
                                borderColor: "#c0c8c4",
                              }}
                              resizeMode="cover"
                            />
                          ))}
                        </View>
                      </ScrollView>
                    ) : null}

                    {voiceUrl ? (
                      <VoiceNotePlayer
                        uri={voiceUrl}
                        durationSeconds={job.voiceNoteDuration}
                        showAvatar={false}
                      />
                    ) : null}
                  </View>
                ) : null}
              </ScrollView>

              {/* MODAL BOTTOM ACTION / FOOTER */}
              <View
                style={{
                  backgroundColor: "rgba(255, 255, 255, 0.96)",
                  paddingHorizontal: 18,
                  paddingVertical: 14,
                  gap: 10,
                }}
              >
                {error ? (
                  <View className="flex-row items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2">
                    <AlertCircle size={15} color="#ba1a1a" />
                    <Text className="flex-1 text-xs font-bold text-rose-700">{error}</Text>
                  </View>
                ) : null}

                {hasActivePendingOfferElsewhere ? (
                  <View className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2">
                    <Text className="text-center text-xs font-semibold text-amber-800">
                      You already have an active pending offer. You cannot send offers
                      to more than one customer at the same time.
                    </Text>
                  </View>
                ) : null}

                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 12,
                  }}
                >
                  <Pressable
                    onPress={onClose}
                    style={{
                      borderRadius: 999,
                      backgroundColor: "#f4f4f2",
                      paddingHorizontal: 20,
                      height: 40,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Text style={{ fontSize: 12.5, fontWeight: "700", color: "#404945" }}>
                      Close
                    </Text>
                  </Pressable>

                  {walletBalance <= 0 ? (
                    <Pressable
                      onPress={onOpenTopUp}
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 6,
                        borderRadius: 999,
                        backgroundColor: "#00372c",
                        paddingHorizontal: 22,
                        height: 40,
                      }}
                    >
                      <Wallet size={14} color="#FFFFFF" />
                      <Text style={{ fontSize: 13, fontWeight: "700", color: "#FFFFFF" }}>
                        Top Up Wallet
                      </Text>
                    </Pressable>
                  ) : (
                    <Pressable
                      disabled={submitting || hasActivePendingOfferElsewhere}
                      onPress={() => void handleSendOffer()}
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 6,
                        borderRadius: 999,
                        backgroundColor: "#00372c",
                        paddingHorizontal: 22,
                        height: 40,
                        opacity: submitting || hasActivePendingOfferElsewhere ? 0.6 : 1,
                      }}
                    >
                      {submitting ? (
                        <ActivityIndicator size="small" color="#FFFFFF" />
                      ) : (
                        <Send size={14} color="#FFFFFF" />
                      )}
                      <Text style={{ fontSize: 13, fontWeight: "700", color: "#FFFFFF" }}>
                        {submitting
                          ? "Sending Offer..."
                          : `Send Offer for ${formatRs(visitCharge)}`}
                      </Text>
                    </Pressable>
                  )}
                </View>
              </View>
            </>
        </SafeAreaView>
        )}
      </View>
    </Modal>
  );
}
