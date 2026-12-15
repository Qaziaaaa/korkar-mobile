import React, { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  MapPin,
  Radio,
  ShieldCheck,
  Star,
  X,
  Zap,
} from "lucide-react-native";
import {
  ActivityIndicator,
  Alert,
  Animated,
  Easing,
  Modal,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  acceptJobOffer,
  cancelCustomerJob,
  fetchCustomerJobDetail,
  rejectJobOffer,
  type CustomerOfferItem,
} from "@/features/customer/customer-api";
import { formatRs } from "@/lib/money";
import { getSocket } from "@/lib/socket";
import { SOCKET_EVENTS } from "@/lib/socket-events";

const URGENT_OFFER_TTL_SECONDS = 50;

function getOfferRemainingSeconds(offer: CustomerOfferItem, nowMs: number): number {
  if (offer.expiresAt) {
    const exp = new Date(offer.expiresAt).getTime();
    if (!Number.isNaN(exp)) {
      return Math.max(0, Math.ceil((exp - nowMs) / 1000));
    }
  }
  if (offer.createdAt) {
    const created = new Date(offer.createdAt).getTime();
    if (!Number.isNaN(created)) {
      return Math.max(
        0,
        URGENT_OFFER_TTL_SECONDS - Math.floor((nowMs - created) / 1000)
      );
    }
  }
  return URGENT_OFFER_TTL_SECONDS;
}

export function ImmediateJobSearchingScreen({
  visible,
  jobId,
  categoryName,
  area,
  onClose,
  onBooked,
}: {
  visible: boolean;
  jobId: string;
  categoryName: string;
  area: string;
  onClose: () => void;
  onBooked: (jobId: string) => void;
}) {
  const [offers, setOffers] = useState<CustomerOfferItem[]>([]);
  const [declinedIds, setDeclinedIds] = useState<Set<string>>(new Set());
  const [acceptingId, setAcceptingId] = useState<string | null>(null);
  const [acceptedPin, setAcceptedPin] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const pulseAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!visible) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 1400,
          easing: Easing.out(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 0,
          duration: 0,
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [visible, pulseAnim]);

  useEffect(() => {
    if (!visible) return;
    const ticker = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(ticker);
  }, [visible]);

  useEffect(() => {
    if (!visible || !jobId) return;
    let active = true;

    const sync = async () => {
      try {
        const job = await fetchCustomerJobDetail(jobId);
        if (!active) return;

        if (
          job.status === "WORKER_ASSIGNED" ||
          job.status === "OFFER_ACCEPTED" ||
          job.status === "VISIT_SCHEDULED" ||
          job.status === "IN_PROGRESS"
        ) {
          setAcceptedPin(job.securityPin || job.arrivalOtp || null);
          setTimeout(() => {
            if (active) onBooked(jobId);
          }, 1200);
          return;
        }

        if (Array.isArray(job.offers)) {
          setOffers(job.offers.filter((o) => o.status === "PENDING"));
        }
      } catch {}
    };

    void sync();
    const interval = setInterval(() => void sync(), 2500);

    const socket = getSocket("CUSTOMER");
    const onOffer = (payload: { jobId?: string }) => {
      if (!payload?.jobId || payload.jobId === jobId) {
        void sync();
      }
    };
    const onWithdraw = (payload: { jobId?: string; offerId?: string }) => {
      if (payload?.offerId) {
        setOffers((prev) => prev.filter((o) => o.id !== payload.offerId));
      } else if (!payload?.jobId || payload.jobId === jobId) {
        void sync();
      }
    };

    socket.on(SOCKET_EVENTS.jobOffer, onOffer);
    socket.on("job:offer:withdrawn", onWithdraw);
    socket.on("job:offerWithdrawn", onWithdraw);
    socket.on("job:offer:rejected", onWithdraw);
    socket.on("job:offerRejected", onWithdraw);
    socket.on("job:offer:declined", onWithdraw);
    socket.on("job:offerDeclined", onWithdraw);

    return () => {
      active = false;
      clearInterval(interval);
      socket.off(SOCKET_EVENTS.jobOffer, onOffer);
      socket.off("job:offer:withdrawn", onWithdraw);
      socket.off("job:offerWithdrawn", onWithdraw);
      socket.off("job:offer:rejected", onWithdraw);
      socket.off("job:offerRejected", onWithdraw);
      socket.off("job:offer:declined", onWithdraw);
      socket.off("job:offerDeclined", onWithdraw);
    };
  }, [visible, jobId, onBooked]);

  const handleAccept = async (offer: CustomerOfferItem) => {
    const remaining = getOfferRemainingSeconds(offer, nowMs);
    if (remaining <= 0) {
      setError("This offer has expired. Please choose another technician.");
      return;
    }
    setAcceptingId(offer.id);
    setError(null);
    try {
      await acceptJobOffer(offer.id, jobId);
      try {
        const updated = await fetchCustomerJobDetail(jobId);
        setAcceptedPin(updated.securityPin || updated.arrivalOtp || null);
      } catch {}
      setTimeout(() => {
        onBooked(jobId);
      }, 1200);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not accept offer.");
    } finally {
      setAcceptingId(null);
    }
  };

  const handleDecline = async (offerId: string) => {
    setDeclinedIds((prev) => new Set(prev).add(offerId));
    try {
      await rejectJobOffer(jobId, offerId);
    } catch {}
  };

  const handleCancelJob = () => {
    Alert.alert(
      "Cancel Urgent Request?",
      "Are you sure you want to cancel searching for nearby technicians?",
      [
        { text: "Keep Searching", style: "cancel" },
        {
          text: "Cancel Job",
          style: "destructive",
          onPress: async () => {
            setCancelling(true);
            try {
              await cancelCustomerJob(jobId, "Customer cancelled search");
            } catch {}
            setCancelling(false);
            onClose();
          },
        },
      ]
    );
  };

  const visibleOffers = offers.filter(
    (o) => !declinedIds.has(o.id) && getOfferRemainingSeconds(o, nowMs) > 0
  );
  const ringScale = pulseAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.85],
  });
  const ringOpacity = pulseAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.45, 0],
  });

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView className="flex-1 bg-[#F8FAFC]" edges={["top", "bottom"]}>
        {/* Top Bar */}
        <View className="flex-row items-center justify-between border-b border-slate-200 bg-white px-4 py-3">
          <View className="flex-row items-center gap-2">
            <View className="h-7 w-7 rounded-lg bg-[#0F8B8D] items-center justify-center">
              <Zap size={15} color="#FFFFFF" />
            </View>
            <Text className="text-base font-extrabold text-[#123B5D]">
              Urgent Dispatch
            </Text>
          </View>
          <Pressable
            onPress={handleCancelJob}
            disabled={cancelling}
            className="flex-row items-center gap-1 rounded-full bg-rose-50 border border-rose-200 px-3 py-1"
          >
            <X size={13} color="#DC2626" />
            <Text className="text-xs font-bold text-rose-600">Cancel</Text>
          </Pressable>
        </View>

        <ScrollView contentContainerClassName="p-4 gap-5 pb-10">
          {acceptedPin ? (
            <View className="bg-emerald-50 border border-emerald-200 rounded-3xl p-6 items-center gap-2">
              <CheckCircle2 size={36} color="#16A34A" />
              <Text className="text-lg font-extrabold text-[#123B5D]">
                Technician Booked!
              </Text>
              <Text className="text-xs font-medium text-slate-600 text-center">
                Share this doorstep PIN upon arrival:
              </Text>
              <View className="px-5 py-2 rounded-2xl bg-white border border-emerald-200 mt-1">
                <Text className="text-2xl font-extrabold tracking-widest text-[#0F8B8D]">
                  {acceptedPin}
                </Text>
              </View>
            </View>
          ) : null}

          {/* Radar Searching Hero */}
          <View className="bg-white rounded-3xl border border-slate-200 p-6 items-center gap-3">
            <View className="h-24 w-24 items-center justify-center">
              <Animated.View
                style={{
                  transform: [{ scale: ringScale }],
                  opacity: ringOpacity,
                }}
                className="absolute h-16 w-16 rounded-full bg-[#0F8B8D]"
              />
              <View className="h-16 w-16 rounded-full bg-[#0F8B8D] items-center justify-center shadow-lg">
                <Radio size={28} color="#FFFFFF" />
              </View>
            </View>

            <View className="flex-row items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 border border-amber-200">
              <Zap size={12} color="#D97706" />
              <Text className="text-[11px] font-bold text-amber-700">
                Searching Nearby Verified Pros
              </Text>
            </View>

            <Text className="text-xl font-extrabold text-[#123B5D] text-center">
              Finding {categoryName || "a Technician"} Now
            </Text>
            <View className="flex-row items-center gap-1">
              <MapPin size={13} color="#0F8B8D" />
              <Text className="text-xs font-semibold text-slate-500">
                Broadcasting in {area || "Peshawar"}
              </Text>
            </View>
          </View>

          {error ? (
            <View className="flex-row items-center gap-2 rounded-xl bg-error/10 p-3">
              <AlertCircle size={15} color="#DC2626" />
              <Text className="flex-1 text-xs font-medium text-error">
                {error}
              </Text>
            </View>
          ) : null}

          {/* Live Incoming Offers */}
          <View className="gap-3">
            <View className="flex-row items-center justify-between">
              <Text className="text-base font-extrabold text-[#123B5D]">
                Live Incoming Offers ({visibleOffers.length})
              </Text>
              <View className="flex-row items-center gap-1.5">
                <ActivityIndicator size="small" color="#0F8B8D" />
                <Text className="text-[11px] font-semibold text-[#0F8B8D]">
                  Live
                </Text>
              </View>
            </View>

            {visibleOffers.length === 0 ? (
              <View className="bg-white rounded-2xl border border-dashed border-slate-300 p-6 items-center gap-2">
                <Clock size={24} color="#94A3B8" />
                <Text className="text-sm font-bold text-[#123B5D]">
                  Waiting for technicians to respond...
                </Text>
                <Text className="text-xs text-slate-500 text-center">
                  Offers from verified pros nearby will pop up here automatically.
                </Text>
              </View>
            ) : (
              visibleOffers.map((offer) => {
                const name = offer.worker?.name || "Technician";
                const fee = offer.visitCharge ?? offer.proposedPrice ?? 500;
                const isAccepting = acceptingId === offer.id;
                const remaining = getOfferRemainingSeconds(offer, nowMs);
                const pct = Math.min(
                  100,
                  Math.max(0, (remaining / URGENT_OFFER_TTL_SECONDS) * 100)
                );

                return (
                  <View
                    key={offer.id}
                    className="bg-white rounded-2xl border border-[#0F8B8D]/30 p-4 gap-3 shadow-sm"
                  >
                    <View className="flex-row items-center justify-between gap-3">
                      <View className="flex-row items-center gap-3 flex-1">
                        <Avatar
                          uri={offer.worker?.avatarUrl}
                          name={name}
                          size={48}
                        />
                        <View className="flex-1">
                          <Text className="text-sm font-bold text-[#123B5D]">
                            {name}
                          </Text>
                          <View className="flex-row items-center gap-2 mt-0.5">
                            <View className="flex-row items-center gap-0.5">
                              <Star size={12} color="#F59E0B" />
                              <Text className="text-xs font-bold text-[#F59E0B]">
                                {offer.worker?.rating
                                  ? offer.worker.rating.toFixed(1)
                                  : "New"}
                              </Text>
                            </View>
                            <View className="flex-row items-center gap-0.5">
                              <ShieldCheck size={12} color="#16A34A" />
                              <Text className="text-[11px] font-semibold text-emerald-700">
                                Verified
                              </Text>
                            </View>
                          </View>
                        </View>
                      </View>

                      <View className="items-end">
                        <View className="px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 mb-1">
                          <Text className="text-[10px] font-bold text-amber-700">
                            {remaining}s left
                          </Text>
                        </View>
                        <Text className="text-lg font-extrabold text-[#0F766E]">
                          {formatRs(fee)}
                        </Text>
                      </View>
                    </View>

                    <View className="h-1 w-full bg-slate-100 rounded-full overflow-hidden">
                      <View
                        className="h-full bg-[#0F8B8D]"
                        style={{ width: `${pct}%` }}
                      />
                    </View>

                    {offer.message ? (
                      <Text className="text-xs text-slate-600 bg-slate-50 p-2.5 rounded-xl">
                        {offer.message}
                      </Text>
                    ) : null}

                    <View className="flex-row gap-2.5">
                      <Button
                        variant="outline"
                        className="flex-1"
                        onPress={() => handleDecline(offer.id)}
                      >
                        Decline
                      </Button>
                      <Button
                        className="flex-1 bg-[#0F766E]"
                        loading={isAccepting}
                        onPress={() => handleAccept(offer)}
                      >
                        <CheckCircle2 size={15} color="#FFFFFF" />
                        <Text className="text-xs font-bold text-white">
                          Accept Now
                        </Text>
                      </Button>
                    </View>
                  </View>
                );
              })
            )}
          </View>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}
