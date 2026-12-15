import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "expo-router";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  MapPin,
  ShieldCheck,
  Star,
  Wallet,
  X,
  Zap,
} from "lucide-react-native";
import { Image, Modal, Pressable, ScrollView, Text, View } from "react-native";
import { VoiceNotePlayer } from "@/components/shared/voice-note";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
  const [message, setMessage] = useState("");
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
      setMessage("");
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
      setError("You already have an active pending offer on another job.");
      return;
    }

    setSubmitting(true);
    try {
      const offer = await submitWorkerOffer({
        jobId: job.id,
        visitCharge,
        message: message.trim() || undefined,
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

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View className="flex-1 justify-end bg-slate-900/65">
        <View className="max-h-[90%] rounded-t-3xl bg-white p-5">
          {acceptedSuccess ? (
            <View className="items-center gap-3 py-8">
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
            <View className="gap-4 py-3">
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
                Your instant offer of <Text className="font-bold">{formatRs(visitCharge)}</Text>{" "}
                has been sent to {job.customer?.name || "the customer"}. If they do
                not respond in {countdownSec}s, your offer expires automatically.
              </Text>

              <Button variant="outline" onPress={handleCancelUrgentOffer}>
                Withdraw Offer
              </Button>
            </View>
          ) : (
            <ScrollView showsVerticalScrollIndicator={false} contentContainerClassName="gap-4 pb-4">
              <View className="flex-row items-start justify-between gap-3">
                <View className="flex-1 gap-1.5">
                  <View className="flex-row flex-wrap items-center gap-2">
                    <Badge label={job.category?.name || "Service"} tone="teal" />
                    {isUrgent ? <Badge label="Immediate" tone="orange" dot /> : null}
                    {typeof job.distanceKm === "number" ? (
                      <View className="rounded-full bg-[#0F8B8D]/10 px-2.5 py-0.5">
                        <Text className="text-[11px] font-bold text-[#0F8B8D]">
                          {job.distanceKm.toFixed(1)} km
                        </Text>
                      </View>
                    ) : null}
                  </View>
                  <Text className="text-lg font-extrabold text-[#123B5D]">
                    {job.title}
                  </Text>
                </View>

                <Pressable
                  onPress={onClose}
                  className="h-8 w-8 items-center justify-center rounded-full bg-slate-100"
                >
                  <X size={16} color="#475569" />
                </Pressable>
              </View>

              {/* Customer Summary */}
              <View className="flex-row items-center justify-between rounded-2xl border border-slate-100 bg-slate-50 p-3">
                <View className="flex-row items-center gap-2.5">
                  <Avatar
                    uri={resolveWorkerMediaUrl(job.customer?.avatarUrl)}
                    name={job.customer?.name || "Customer"}
                    size={38}
                  />
                  <View>
                    <View className="flex-row items-center gap-1">
                      <Text className="text-xs font-extrabold text-[#123B5D]">
                        {job.customer?.name || "Customer"}
                      </Text>
                      {job.customer?.isVerified ? (
                        <ShieldCheck size={13} color="#0F8B8D" />
                      ) : null}
                    </View>
                    <View className="flex-row items-center gap-1.5 mt-0.5">
                      <Star size={11} color="#F59E0B" fill="#F59E0B" />
                      <Text className="text-[11px] font-semibold text-slate-600">
                        {(job.customer?.rating ?? 5).toFixed(1)} ·{" "}
                        {job.customer?.totalOrders ?? 0} orders
                      </Text>
                    </View>
                  </View>
                </View>
                <View className="items-end">
                  <Text className="text-[10px] font-bold uppercase text-slate-400">
                    Visit Fee
                  </Text>
                  <Text className="text-sm font-extrabold text-[#0F8B8D]">
                    {formatRs(visitCharge)}
                  </Text>
                </View>
              </View>

              <View className="flex-row items-center gap-1.5">
                <MapPin size={14} color="#0F8B8D" />
                <Text className="flex-1 text-xs font-medium text-slate-700">
                  {job.area || job.address || "Peshawar"}
                </Text>
                {job.preferredVisitTime ? (
                  <View className="flex-row items-center gap-1">
                    <Clock size={12} color="#64748B" />
                    <Text className="text-[11px] text-slate-500">
                      {job.preferredVisitTime}
                    </Text>
                  </View>
                ) : null}
              </View>

              {job.description ? (
                <Text className="text-xs leading-5 text-slate-600">
                  {job.description}
                </Text>
              ) : null}

              {voiceUrl ? (
                <VoiceNotePlayer
                  uri={voiceUrl}
                  durationSeconds={job.voiceNoteDuration}
                />
              ) : null}

              {images.length > 0 ? (
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  <View className="flex-row gap-2">
                    {images.map((uri, idx) => (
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

              <Input
                label="Quick Note to Customer (Optional)"
                placeholder="e.g. I am 10 mins away with full AC toolkit"
                value={message}
                onChangeText={setMessage}
              />

              {error ? (
                <View className="flex-row items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3">
                  <AlertCircle size={15} color="#DC2626" />
                  <Text className="flex-1 text-xs font-medium text-rose-700">
                    {error}
                  </Text>
                </View>
              ) : null}

              {walletBalance <= 0 ? (
                <Button size="lg" onPress={onOpenTopUp}>
                  <Wallet size={16} color="#FFFFFF" />
                  <Text className="text-xs font-bold text-white">
                    Top Up Wallet to Send Offer
                  </Text>
                </Button>
              ) : (
                <Button size="lg" loading={submitting} onPress={handleSendOffer}>
                  Send Offer for {formatRs(visitCharge)}
                </Button>
              )}
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
}

