import React, { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Brush,
  Bug,
  CheckCircle2,
  Clock,
  Droplets,
  Flame,
  Hammer,
  MapPin,
  PaintRoller,
  Plug,
  ShieldCheck,
  Snowflake,
  Sprout,
  Star,
  Sun,
  Thermometer,
  Truck,
  Wrench,
  X,
  Zap,
} from "lucide-react-native";
import {
  ActivityIndicator,
  Alert,
  Animated,
  Easing,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  Text,
  ToastAndroid,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Reanimated, { FadeInDown } from "react-native-reanimated";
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
import { Shadows } from "@/theme/colors";

const URGENT_OFFER_TTL_SECONDS = 50;

function getServiceIcon(categoryName?: string) {
  const n = (categoryName || "").toLowerCase();
  if (n.includes("plumb")) return Wrench;
  if (n.includes("electr")) return Plug;
  if (n.includes("ac") || n.includes("refrig") || n.includes("cool")) return Snowflake;
  if (n.includes("clean")) return Brush;
  if (n.includes("paint")) return PaintRoller;
  if (n.includes("carpent") || n.includes("wood")) return Hammer;
  if (n.includes("pest")) return Bug;
  if (n.includes("solar") || n.includes("ups")) return Sun;
  if (n.includes("appliance") || n.includes("fridge") || n.includes("washer")) return Thermometer;
  if (n.includes("weld") || n.includes("metal")) return Flame;
  if (n.includes("water") || n.includes("tank")) return Droplets;
  if (n.includes("garden") || n.includes("lawn")) return Sprout;
  if (n.includes("move") || n.includes("shift")) return Truck;
  return Wrench;
}

function computeInitialOfferDeadlineMs(
  offer: CustomerOfferItem,
  serverTime?: string
): number {
  const now = Date.now();
  const maxDeadline = now + URGENT_OFFER_TTL_SECONDS * 1000;
  if (offer.expiresAt) {
    const exp = new Date(offer.expiresAt).getTime();
    if (!Number.isNaN(exp)) {
      if (serverTime) {
        const srv = new Date(serverTime).getTime();
        if (!Number.isNaN(srv)) {
          const skewMs = now - srv;
          return Math.min(maxDeadline, Math.max(now + 1000, exp + skewMs));
        }
      }
      if (offer.createdAt) {
        const created = new Date(offer.createdAt).getTime();
        if (!Number.isNaN(created) && exp > created) {
          const ttlMs = Math.min(URGENT_OFFER_TTL_SECONDS * 1000, exp - created);
          return now + ttlMs;
        }
      }
    }
  }
  return maxDeadline;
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
  const [declinedStamps, setDeclinedStamps] = useState<Map<string, string>>(
    () => new Map()
  );
  const [acceptingId, setAcceptingId] = useState<string | null>(null);
  const [acceptedPin, setAcceptedPin] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [searchStartMs, setSearchStartMs] = useState(() => Date.now());
  const pulseAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim2 = useRef(new Animated.Value(0)).current;
  const pulseAnim3 = useRef(new Animated.Value(0)).current;
  const iconBreath = useRef(new Animated.Value(0)).current;
  const offerDeadlinesRef = useRef<Map<string, number>>(new Map());
  const offerCreatedAtRef = useRef<Map<string, string>>(new Map());
  const lastBackPressRef = useRef(0);

  const handleRequestClose = () => {
    const now = Date.now();
    if (now - lastBackPressRef.current < 2000) {
      onClose();
      return;
    }
    lastBackPressRef.current = now;
    if (Platform.OS === "android") {
      ToastAndroid.show(
        "Press back again to leave search, or tap Cancel to stop",
        ToastAndroid.SHORT
      );
    }
  };

  useEffect(() => {
    if (!visible) {
      setOffers([]);
      setDeclinedStamps(new Map());
      setAcceptedPin(null);
      setError(null);
      offerDeadlinesRef.current.clear();
      offerCreatedAtRef.current.clear();
    } else {
      const now = Date.now();
      setSearchStartMs(now);
      setNowMs(now);
    }
  }, [visible, jobId]);

  useEffect(() => {
    if (!visible) return;
    const makeWave = (val: Animated.Value, delayMs: number) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(delayMs),
          Animated.timing(val, {
            toValue: 1,
            duration: 1950,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.timing(val, {
            toValue: 0,
            duration: 0,
            useNativeDriver: true,
          }),
        ])
      );

    pulseAnim.setValue(0);
    pulseAnim2.setValue(0);
    pulseAnim3.setValue(0);
    iconBreath.setValue(0);

    const w1 = makeWave(pulseAnim, 0);
    const w2 = makeWave(pulseAnim2, 650);
    const w3 = makeWave(pulseAnim3, 1300);
    const breath = Animated.loop(
      Animated.sequence([
        Animated.timing(iconBreath, {
          toValue: 1,
          duration: 950,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(iconBreath, {
          toValue: 0,
          duration: 950,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );

    w1.start();
    w2.start();
    w3.start();
    breath.start();
    return () => {
      w1.stop();
      w2.stop();
      w3.stop();
      breath.stop();
    };
  }, [visible, pulseAnim, pulseAnim2, pulseAnim3, iconBreath]);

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
          job.status === "CANCELLED" ||
          job.status === "COMPLETED" ||
          job.status === "EXPIRED"
        ) {
          onClose();
          return;
        }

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
          const activeOffers = job.offers.filter((o) =>
            ["PENDING", "VIEWING", "COUNTERED"].includes(
              (o.status || "PENDING").toUpperCase()
            )
          );
          const jobSrvTime = (job as { serverTime?: string }).serverTime;
          const activeIds = new Set(activeOffers.map((o) => o.id));
          for (const id of Array.from(offerDeadlinesRef.current.keys())) {
            if (!activeIds.has(id)) {
              offerDeadlinesRef.current.delete(id);
              offerCreatedAtRef.current.delete(id);
            }
          }
          for (const o of activeOffers) {
            const stamp = `${o.createdAt || ""}|${o.expiresAt || ""}`;
            const prevStamp = offerCreatedAtRef.current.get(o.id);
            if (!offerDeadlinesRef.current.has(o.id) || (stamp !== "|" && prevStamp !== stamp)) {
              const offerSrvTime =
                (o as { serverTime?: string }).serverTime ?? jobSrvTime;
              offerCreatedAtRef.current.set(o.id, stamp);
              offerDeadlinesRef.current.set(
                o.id,
                computeInitialOfferDeadlineMs(o, offerSrvTime)
              );
            }
          }
          setOffers(activeOffers);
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

  const getRemainingSeconds = (offerId: string, curNowMs: number): number => {
    const deadline = offerDeadlinesRef.current.get(offerId);
    if (!deadline) return URGENT_OFFER_TTL_SECONDS;
    return Math.max(0, Math.ceil((deadline - curNowMs) / 1000));
  };

  const handleAccept = async (offer: CustomerOfferItem) => {
    const remaining = getRemainingSeconds(offer.id, nowMs);
    if (remaining <= 0) {
      setError("This offer has expired. Please choose another technician.");
      return;
    }
    setAcceptingId(offer.id);
    setError(null);
    try {
      await acceptJobOffer(offer.id, jobId);
      onBooked(jobId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not accept offer.");
    } finally {
      setAcceptingId(null);
    }
  };

  const handleDecline = async (offer: CustomerOfferItem) => {
    const stamp = `${offer.createdAt || ""}|${offer.expiresAt || ""}`;
    setDeclinedStamps((prev) => {
      const next = new Map(prev);
      next.set(offer.id, stamp);
      return next;
    });
    try {
      await rejectJobOffer(jobId, offer.id);
    } catch (err) {
      // Revert optimistic decline so the customer doesn't lose a live offer on network failure.
      setDeclinedStamps((prev) => {
        const next = new Map(prev);
        if (next.get(offer.id) === stamp) next.delete(offer.id);
        return next;
      });
      setError(
        err instanceof Error
          ? err.message
          : "Could not decline offer. Please try again."
      );
    }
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
            setError(null);
            try {
              await cancelCustomerJob(jobId, "Customer cancelled search");
              onClose();
            } catch (err) {
              setError(
                err instanceof Error
                  ? err.message
                  : "Could not cancel request. Please check your connection and try again."
              );
            } finally {
              setCancelling(false);
            }
          },
        },
      ]
    );
  };

  const visibleOffers = offers.filter((o) => {
    const stamp = `${o.createdAt || ""}|${o.expiresAt || ""}`;
    const declinedStamp = declinedStamps.get(o.id);
    if (declinedStamp !== undefined && declinedStamp === stamp) return false;
    return getRemainingSeconds(o.id, nowMs) > 0;
  });
  const ringWaves = [pulseAnim, pulseAnim2, pulseAnim3].map((anim) => ({
    scale: anim.interpolate({
      inputRange: [0, 1],
      outputRange: [1, 2.25],
    }),
    opacity: anim.interpolate({
      inputRange: [0, 0.2, 1],
      outputRange: [0.65, 0.45, 0],
    }),
  }));
  const iconScale = iconBreath.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.07],
  });
  const elapsedSec = Math.max(0, Math.floor((nowMs - searchStartMs) / 1000));
  const elapsedLabel = `${Math.floor(elapsedSec / 60)}:${String(elapsedSec % 60).padStart(2, "0")}`;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      statusBarTranslucent
      onRequestClose={handleRequestClose}
    >
      <StatusBar barStyle="dark-content" />
      <SafeAreaView className="flex-1 bg-white" edges={["top", "bottom"]}>
        <View className="flex-1 bg-[#f9f9f7]">
        {/* Top Bar */}
        <View className="flex-row items-center justify-between border-b border-slate-200 bg-white px-4 py-3">
          <View className="flex-row items-center gap-2">
            <View className="h-7 w-7 rounded-lg bg-[#00372c] items-center justify-center">
              <Zap size={15} color="#FFFFFF" />
            </View>
            <Text className="text-base font-extrabold text-[#002018]">
              Urgent Dispatch
            </Text>
          </View>
          <Pressable
            onPress={handleCancelJob}
            disabled={cancelling}
            className="flex-row items-center gap-1 rounded-full bg-rose-50 border border-rose-200 px-3 py-1"
          >
            <X size={13} color="#ba1a1a" />
            <Text className="text-xs font-bold text-rose-600">Cancel</Text>
          </Pressable>
        </View>

        <ScrollView contentContainerClassName="p-4 gap-5 pb-10">
          {acceptedPin ? (
            <View className="bg-emerald-50 border border-emerald-200 rounded-3xl p-6 items-center gap-2">
              <CheckCircle2 size={36} color="#2a6959" />
              <Text className="text-lg font-extrabold text-[#002018]">
                Technician Booked!
              </Text>
              <Text className="text-xs font-medium text-slate-600 text-center">
                Share this doorstep PIN upon arrival:
              </Text>
              <View className="px-5 py-2 rounded-2xl bg-white border border-emerald-200 mt-1">
                <Text className="text-2xl font-extrabold tracking-widest text-[#00372c]">
                  {acceptedPin}
                </Text>
              </View>
            </View>
          ) : null}

          {/* Radar Searching Hero */}
          <View style={Shadows.subtleCard} className="bg-white rounded-3xl border border-slate-200 p-6 items-center gap-3">
            <View className="h-36 w-36 items-center justify-center">
              {ringWaves.map((wave, idx) => (
                <Animated.View
                  key={idx}
                  style={{
                    transform: [{ scale: wave.scale }],
                    opacity: wave.opacity,
                    borderWidth: 1.5,
                    borderColor: "#0f766e",
                    backgroundColor: "rgba(187, 237, 220, 0.35)",
                  }}
                  className="absolute h-16 w-16 rounded-full"
                />
              ))}
              <Animated.View
                style={[
                  Shadows.radarGlow,
                  { transform: [{ scale: iconScale }] },
                ]}
                className="h-16 w-16 rounded-full bg-[#00372c] items-center justify-center"
              >
                {(() => {
                  const ServiceIcon = getServiceIcon(categoryName);
                  return <ServiceIcon size={28} color="#FFFFFF" />;
                })()}
              </Animated.View>
            </View>

            <View className="flex-row items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 border border-amber-200">
              <Zap size={12} color="#855400" />
              <Text className="text-[11px] font-bold text-amber-700">
                Searching Nearby Verified Pros
              </Text>
            </View>

            <Text className="text-xl font-extrabold text-[#002018] text-center">
              Finding {categoryName || "a Technician"} Now
            </Text>

            <View className="flex-row items-center gap-1.5 px-3 py-1 rounded-full bg-[#f4f4f2] border border-slate-200">
              <Clock size={12} color="#00372c" />
              <Text className="text-[11px] font-semibold text-[#404945]">
                {area ? `${area} • ` : ""}Scanning {elapsedLabel}
              </Text>
            </View>
          </View>

          {error ? (
            <View className="flex-row items-center gap-2 rounded-xl bg-error/10 p-3">
              <AlertCircle size={15} color="#ba1a1a" />
              <Text className="flex-1 text-xs font-medium text-error">
                {error}
              </Text>
            </View>
          ) : null}

          {/* Live Incoming Offers */}
          <View className="gap-3">
            <View className="flex-row items-center justify-between">
              <Text className="text-base font-extrabold text-[#002018]">
                Live Incoming Offers ({visibleOffers.length})
              </Text>
              <View className="flex-row items-center gap-1.5">
                <ActivityIndicator size="small" color="#00372c" />
                <Text className="text-[11px] font-semibold text-[#00372c]">
                  Live
                </Text>
              </View>
            </View>

            {visibleOffers.length === 0 ? (
              <View className="bg-white rounded-2xl border border-dashed border-slate-300 p-6 items-center gap-2">
                <Clock size={24} color="#707975" />
                <Text className="text-sm font-bold text-[#002018]">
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
                const remaining = getRemainingSeconds(offer.id, nowMs);
                const pct = Math.min(
                  100,
                  Math.max(0, (remaining / URGENT_OFFER_TTL_SECONDS) * 100)
                );

                return (
                  <Reanimated.View
                    key={offer.id}
                    entering={FadeInDown.duration(260)}
                    style={Shadows.elevatedCard}
                    className="bg-white rounded-2xl border border-[#00372c]/30 p-4 gap-3"
                  >
                    <View className="flex-row items-center justify-between gap-3">
                      <View className="flex-row items-center gap-3 flex-1">
                        <Avatar
                          uri={offer.worker?.avatarUrl}
                          name={name}
                          size={48}
                        />
                        <View className="flex-1">
                          <Text className="text-sm font-bold text-[#002018]">
                            {name}
                          </Text>
                          <View className="flex-row items-center gap-2 mt-0.5">
                            <View className="flex-row items-center gap-0.5">
                              <Star size={12} color="#fcaa33" />
                              <Text className="text-xs font-bold text-[#fcaa33]">
                                {offer.worker?.rating
                                  ? offer.worker.rating.toFixed(1)
                                  : "New"}
                              </Text>
                            </View>
                            <View className="flex-row items-center gap-0.5">
                              <ShieldCheck size={12} color="#2a6959" />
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
                        <Text className="text-lg font-extrabold text-[#00372c]">
                          {formatRs(fee)}
                        </Text>
                      </View>
                    </View>

                    <View className="h-1 w-full bg-slate-100 rounded-full overflow-hidden">
                      <View
                        className="h-full bg-[#00372c]"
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
                        onPress={() => handleDecline(offer)}
                      >
                        Decline
                      </Button>
                      <Button
                        className="flex-1 bg-[#00372c]"
                        loading={isAccepting}
                        onPress={() => handleAccept(offer)}
                      >
                        <CheckCircle2 size={15} color="#FFFFFF" />
                        <Text className="text-xs font-bold text-white">
                          Accept Now
                        </Text>
                      </Button>
                    </View>
                  </Reanimated.View>
                );
              })
            )}
          </View>
        </ScrollView>
        </View>
      </SafeAreaView>
    </Modal>
  );
}
