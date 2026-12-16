import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "expo-router";
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  MapPin,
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
  const [acceptedSuccess, setAcceptedSuccess] = useState(false);
  const handledOutcomeRef = useRef(false);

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
      setAcceptedSuccess(false);
      handledOutcomeRef.current = false;
    }
  }, [visible, job?.id]);

  // Urgent 50s countdown timer + socket + 2.5s polling fallback
  useEffect(() => {
    if (!visible || !activeOffer || !job || !isUrgent || acceptedSuccess) return;

    const serverNow = activeOffer.serverTime
      ? new Date(activeOffer.serverTime).getTime()
      : Date.now();
    const skewMs = Date.now() - serverNow;
    const expiresAtMs = activeOffer.expiresAt
      ? new Date(activeOffer.expiresAt).getTime()
      : serverNow + URGENT_OFFER_TTL_SECONDS * 1000;

    const tick = () => {
      const remaining = Math.max(
        0,
        Math.ceil((expiresAtMs - (Date.now() - skewMs)) / 1000)
      );
      setCountdownSec(remaining);
      if (remaining <= 0 && !handledOutcomeRef.current) {
        handledOutcomeRef.current = true;
        void withdrawWorkerOffer(activeOffer.id).catch(() => {});
        onOfferOutcome("expired", job.id);
        onClose();
      }
    };
    tick();
    const interval = setInterval(tick, 500);

    const socket = getSocket("WORKER");
    const onAccepted = (payload: { jobId?: string }) => {
      if (payload?.jobId && payload.jobId !== job.id) return;
      if (handledOutcomeRef.current) return;
      handledOutcomeRef.current = true;
      setAcceptedSuccess(true);
      setTimeout(() => {
        onClose();
        router.push(`/(worker)/jobs/${job.id}`);
      }, 800);
    };
    const onDeclined = (payload: { jobId?: string }) => {
      if (payload?.jobId && payload.jobId !== job.id) return;
      if (handledOutcomeRef.current) return;
      handledOutcomeRef.current = true;
      onOfferOutcome("declined", job.id);
      onClose();
    };
    const onClosed = (payload: { jobId?: string }) => {
      if (payload?.jobId && payload.jobId !== job.id) return;
      if (handledOutcomeRef.current) return;
      handledOutcomeRef.current = true;
      onOfferOutcome("closed", job.id);
      onClose();
    };

    socket.on(SOCKET_EVENTS.jobOfferAccepted, onAccepted);
    socket.on(SOCKET_EVENTS.jobOfferRejected, onDeclined);
    socket.on(SOCKET_EVENTS.jobOfferDeclined, onDeclined);
    socket.on(SOCKET_EVENTS.jobClosed, onClosed);
    socket.on(SOCKET_EVENTS.jobCancelled, onClosed);

    const poll = setInterval(() => {
      void fetchWorkerJobDetail(job.id)
        .then((latest) => {
          if (handledOutcomeRef.current) return;
          const st = (latest?.status || "").toUpperCase();
          if (["ACCEPTED", "VISIT_IN_PROGRESS", "ARRIVED"].includes(st)) {
            onAccepted({ jobId: job.id });
          } else if (["CANCELLED", "EXPIRED", "COMPLETED"].includes(st)) {
            onClosed({ jobId: job.id });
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
  }, [visible, activeOffer, job, isUrgent, acceptedSuccess, onClose, onOfferOutcome, router]);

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
        setActiveOffer(offer);
      } else {
        onClose();
        router.push(`/(worker)/jobs/${job.id}`);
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
  const custOrders = job.customer?.totalOrders ?? 0;
  const catLabel = (job.category?.name || job.categoryName || "Service").toUpperCase();
  const distanceLabel =
    typeof job.distanceKm === "number" ? `${job.distanceKm.toFixed(1)} KM` : "NEARBY";

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View
        style={{
          flex: 1,
          justifyContent: "flex-end",
          backgroundColor: "rgba(18, 59, 93, 0.6)",
        }}
      >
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
          {acceptedSuccess ? (
            <View className="items-center gap-3 py-10 px-6">
              <View className="h-16 w-16 items-center justify-center rounded-full bg-emerald-100">
                <CheckCircle2 size={36} color="#16A34A" />
              </View>
              <Text className="text-xl font-extrabold text-[#123B5D]">
                Offer Accepted!
              </Text>
              <Text className="text-xs text-slate-500">
                Opening job workspace...
              </Text>
            </View>
          ) : activeOffer && isUrgent ? (
            <View className="gap-4 p-6">
              <View className="flex-row items-center justify-between">
                <View className="flex-row items-center gap-2">
                  <Zap size={18} color="#F59E0B" />
                  <Text className="text-base font-extrabold text-[#123B5D]">
                    Waiting for Customer ({countdownSec}s)
                  </Text>
                </View>
                <Badge label={formatRs(visitCharge)} tone="teal" />
              </View>

              <View className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                <View
                  className="h-full rounded-full bg-[#123B5D]"
                  style={{
                    width: `${Math.max(
                      0,
                      Math.min(100, (countdownSec / URGENT_OFFER_TTL_SECONDS) * 100)
                    )}%`,
                  }}
                />
              </View>

              <Text className="text-xs leading-5 text-slate-600">
                Your instant offer of{" "}
                <Text className="font-bold">{formatRs(visitCharge)}</Text> has been
                sent to {custName}. If they do not respond in {countdownSec}s, your
                offer expires automatically.
              </Text>

              <Button variant="outline" onPress={handleCancelUrgentOffer}>
                Withdraw Offer
              </Button>
            </View>
          ) : (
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
                    <Wrench size={14} color="#0F8B8D" />
                  </View>
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: "800",
                      color: "#123B5D",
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
                      <Sparkles size={11} color="#B45309" />
                      <Text style={{ fontSize: 10.5, fontWeight: "700", color: "#B45309" }}>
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
                    backgroundColor: "#F1F5F9",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <X size={16} color="#64748B" />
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
                        <Text style={{ fontSize: 18, fontWeight: "900", color: "#123B5D" }}>
                          {custName.trim().charAt(0).toUpperCase() || "C"}
                        </Text>
                      )}
                    </View>

                    <View style={{ flex: 1, gap: 3 }}>
                      <Text
                        style={{ fontSize: 15, fontWeight: "800", color: "#123B5D" }}
                        numberOfLines={1}
                      >
                        {custName}
                      </Text>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 5, flexWrap: "wrap" }}>
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 3 }}>
                          <Star size={12} color="#F59E0B" fill="#F59E0B" />
                          <Text style={{ fontSize: 11.5, fontWeight: "800", color: "#F59E0B" }}>
                            {(job.customer?.rating ?? 5).toFixed(1)}
                          </Text>
                        </View>
                        <Text style={{ color: "#CBD5E1", fontWeight: "700" }}>·</Text>
                        <Text style={{ fontSize: 11.5, fontWeight: "700", color: "#123B5D" }}>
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
                    <Text style={{ fontSize: 11, fontWeight: "600", color: "#475569" }}>
                      {formatRelativeAgo(job.createdAt)}
                    </Text>
                  </View>
                </View>

                {/* SECTION 2: Title + Area/Sector + Preferred Visit Window */}
                <View style={{ gap: 14 }}>
                  <Text style={{ fontSize: 20, fontWeight: "900", color: "#123B5D" }}>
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
                      <MapPin size={17} color="#0F8B8D" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text
                        style={{
                          fontSize: 11,
                          fontWeight: "800",
                          color: "#475569",
                          letterSpacing: 0.4,
                        }}
                      >
                        AREA / SECTOR ({distanceLabel})
                      </Text>
                      <Text
                        style={{
                          fontSize: 14.5,
                          fontWeight: "800",
                          color: "#123B5D",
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
                          ? "#FEF3C7"
                          : "rgba(245, 158, 11, 0.14)",
                        alignItems: "center",
                        justifyContent: "center",
                        marginTop: 2,
                      }}
                    >
                      {isUrgent ? (
                        <Zap size={17} color="#D97706" fill="#D97706" />
                      ) : (
                        <Calendar size={17} color="#F59E0B" />
                      )}
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text
                        style={{
                          fontSize: 11,
                          fontWeight: "800",
                          color: "#475569",
                          letterSpacing: 0.4,
                        }}
                      >
                        PREFERRED VISIT WINDOW
                      </Text>
                      <Text
                        style={{
                          fontSize: 14.5,
                          fontWeight: "800",
                          color: isUrgent ? "#92400E" : "#123B5D",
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
                    <Text style={{ fontSize: 14, fontWeight: "800", color: "#123B5D" }}>
                      Detailed Description
                    </Text>
                    <Text
                      style={{
                        fontSize: 14,
                        color: "#0F172A",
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
                      <Text style={{ fontSize: 14, fontWeight: "800", color: "#123B5D" }}>
                        Attached Media & Voice Note
                      </Text>
                      {voiceUrl ? (
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                          <Volume2 size={13} color="#0F8B8D" />
                          <Text style={{ fontSize: 11.5, fontWeight: "700", color: "#0F8B8D" }}>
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
                                borderColor: "#E2E8F0",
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
                    <AlertCircle size={15} color="#DC2626" />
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
                      backgroundColor: "#F1F5F9",
                      paddingHorizontal: 20,
                      height: 40,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Text style={{ fontSize: 12.5, fontWeight: "700", color: "#475569" }}>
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
                        backgroundColor: "#0F8B8D",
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
                        backgroundColor: "#0F8B8D",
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
          )}
        </SafeAreaView>
      </View>
    </Modal>
  );
}
