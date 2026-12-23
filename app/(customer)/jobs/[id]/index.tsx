import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  MapPin,
  MessageSquare,
  Navigation,
  ShieldCheck,
  Star,
  User,
  Wrench,
} from "lucide-react-native";
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { CustomerRepairQuoteModal } from "@/components/customer/customer-repair-quote-modal";
import { CustomerReviewModal } from "@/components/customer/customer-review-modal";
import { WorkerProfileModal } from "@/components/customer/worker-profile-modal";
import { VoiceNotePlayer } from "@/components/shared/voice-note";
import { Avatar } from "@/components/ui/avatar";
import { EmptyState, LoadingState } from "@/components/ui/states";
import {
  acceptJobOffer,
  cancelCustomerJob,
  fetchCustomerJobDetail,
  rejectJobOffer,
  type CustomerOfferItem,
} from "@/features/customer/customer-api";
import { getSocket } from "@/lib/socket";
import { SOCKET_EVENTS } from "@/lib/socket-events";
import { formatRs } from "@/lib/money";
import { Shadows } from "@/theme/colors";

export default function CustomerJobDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [profileOffer, setProfileOffer] = useState<CustomerOfferItem | null>(null);
  const [reviewModalOpen, setReviewModalOpen] = useState(false);
  const [quoteModalOpen, setQuoteModalOpen] = useState(false);

  const { data: job, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ["customer", "job", id],
    queryFn: () => fetchCustomerJobDetail(id!),
    enabled: Boolean(id),
  });

  React.useEffect(() => {
    if (!id) return;
    const socket = getSocket("CUSTOMER");
    const onRefresh = (payload?: { jobId?: string }) => {
      if (!payload?.jobId || payload.jobId === id) {
        void queryClient.invalidateQueries({ queryKey: ["customer", "job", id] });
        void queryClient.invalidateQueries({ queryKey: ["customer", "jobs"] });
      }
    };
    socket.on(SOCKET_EVENTS.jobOffer, onRefresh);
    socket.on(SOCKET_EVENTS.jobStatusChanged, onRefresh);
    socket.on(SOCKET_EVENTS.repairProposed, onRefresh);
    socket.on(SOCKET_EVENTS.jobCompleted, onRefresh);
    socket.on("job:status:changed", onRefresh);
    return () => {
      socket.off(SOCKET_EVENTS.jobOffer, onRefresh);
      socket.off(SOCKET_EVENTS.jobStatusChanged, onRefresh);
      socket.off(SOCKET_EVENTS.repairProposed, onRefresh);
      socket.off(SOCKET_EVENTS.jobCompleted, onRefresh);
      socket.off("job:status:changed", onRefresh);
    };
  }, [id, queryClient]);

  const handleConfirmBooking = async (offerId: string, workerName?: string) => {
    setConfirmingId(offerId);
    try {
      await acceptJobOffer(offerId, id);
      await queryClient.invalidateQueries({ queryKey: ["customer", "job", id] });
      await queryClient.invalidateQueries({ queryKey: ["customer", "jobs"] });
      Alert.alert(
        "Booking Confirmed",
        `Successfully booked ${workerName || "technician"}! Security PIN activated.`
      );
    } catch (err) {
      Alert.alert(
        "Booking Failed",
        err instanceof Error ? err.message : "Could not confirm booking."
      );
    } finally {
      setConfirmingId(null);
    }
  };

  if (isLoading || !job) {
    return (
      <SafeAreaView className="flex-1 bg-[#f9f9f7]" edges={["top"]}>
        <LoadingState label="Loading job details..." />
      </SafeAreaView>
    );
  }

  const refCode = job.orderCode || job.id.slice(-8).toUpperCase();
  const offers = job.offers ?? [];
  const rawStatus = job.status.toUpperCase();
  const isReceivingOffers = rawStatus === "OPEN" || rawStatus === "OFFERS_RECEIVED";
  const isCompleted = rawStatus === "COMPLETED" || rawStatus === "PAID" || rawStatus === "REVIEWED";
  const isInProgress = rawStatus === "IN_PROGRESS" || rawStatus === "REPAIR_IN_PROGRESS";
  const pendingRepair = job.repairs?.find(
    (r) => r.status === "PROPOSED" || r.status === "COUNTERED"
  );

  const handleCancelJob = () => {
    Alert.alert("Cancel Job?", "Are you sure you want to cancel this job?", [
      { text: "Keep", style: "cancel" },
      {
        text: "Cancel Job",
        style: "destructive",
        onPress: async () => {
          try {
            await cancelCustomerJob(job.id);
            await queryClient.invalidateQueries({ queryKey: ["customer", "job", id] });
            await queryClient.invalidateQueries({ queryKey: ["customer", "jobs"] });
            router.back();
          } catch (err) {
            Alert.alert("Error", err instanceof Error ? err.message : "Could not cancel.");
          }
        },
      },
    ]);
  };

  return (
    <SafeAreaView className="flex-1 bg-[#f9f9f7]" edges={["top"]}>
      <ScrollView
        contentContainerClassName="p-4 gap-4 pb-12"
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => {
              void refetch();
            }}
          />
        }
      >
        {/* Top Breadcrumb / Back Bar */}
        <View className="flex-row items-center justify-between">
          <Pressable
            onPress={() => router.back()}
            className="flex-row items-center gap-1.5 py-1"
          >
            <ArrowLeft size={16} color="#404945" />
            <Text className="text-xs font-semibold text-slate-500">
              Back to Bookings
            </Text>
          </Pressable>
          <Text className="text-xs font-bold text-slate-400">
            Ref: #{refCode}
          </Text>
        </View>

        {/* Main Title & Status Hero */}
        <View className="bg-white rounded-3xl p-5 border border-slate-200/60 gap-3">
          <View className="flex-row flex-wrap items-center gap-2">
            <View className="flex-row items-center gap-1 px-3 py-1 rounded-full bg-[#00372c]/10">
              <Wrench size={12} color="#00372c" />
              <Text className="text-xs font-bold text-[#00372c]">
                {job.category?.name || "Service Request"}
              </Text>
            </View>

            <View className="flex-row items-center gap-1 px-3 py-1 rounded-full bg-slate-100">
              <MapPin size={12} color="#00372c" />
              <Text className="text-xs font-medium text-slate-600">
                {job.area || "On Location"}
              </Text>
            </View>

            <View
              className={`flex-row items-center gap-1.5 px-3 py-1 rounded-full ${
                isReceivingOffers || isInProgress || isCompleted
                  ? "bg-emerald-50"
                  : "bg-[#fcaa33]/10"
              }`}
            >
              <View
                className={`h-2 w-2 rounded-full ${
                  isReceivingOffers || isInProgress || isCompleted
                    ? "bg-emerald-500"
                    : "bg-[#fcaa33]"
                }`}
              />
              <Text
                className={`text-xs font-bold ${
                  isReceivingOffers || isInProgress || isCompleted
                    ? "text-emerald-700"
                    : "text-[#fcaa33]"
                }`}
              >
                {isReceivingOffers
                  ? `Receiving Offers (${offers.length} pros)`
                  : isCompleted
                  ? "Completed & Verified"
                  : isInProgress
                  ? "Service In Progress"
                  : "Visit Scheduled & PIN Active"}
              </Text>
            </View>
          </View>

          <Text className="text-xl font-extrabold text-[#002018]">
            {job.title}
          </Text>

          {job.description ? (
            <Text className="text-xs text-slate-600 leading-relaxed">
              {job.description}
            </Text>
          ) : null}

          {job.images && job.images.length > 0 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View className="flex-row gap-2">
                {job.images.map((uri) => (
                  <Image
                    key={uri}
                    source={{ uri }}
                    className="h-20 w-20 rounded-xl border border-slate-200"
                  />
                ))}
              </View>
            </ScrollView>
          ) : null}

          {job.voiceNoteUrl ? (
            <View style={Shadows.innerCard} className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-2">
              <VoiceNotePlayer uri={job.voiceNoteUrl} showAvatar={false} />
            </View>
          ) : null}

          {pendingRepair ? (
            <Pressable
              onPress={() => setQuoteModalOpen(true)}
              className="flex-row items-center justify-between rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5"
            >
              <View>
                <Text className="text-xs font-extrabold text-amber-800">
                  Repair Quote Proposed: {formatRs(pendingRepair.proposedAmount)}
                </Text>
                <Text className="text-[11px] text-amber-700">
                  Tap to approve, counter, or decline
                </Text>
              </View>
              <Text className="text-xs font-bold text-[#00372c]">Review →</Text>
            </Pressable>
          ) : null}

          <View className="flex-row items-center gap-1.5 pt-2 border-t border-slate-100">
            <MapPin size={13} color="#404945" />
            <Text className="flex-1 text-xs text-slate-500">
              {job.address || job.area || "Address on file"}
            </Text>
          </View>

          {isCompleted && !job.hasReviewed ? (
            <Pressable
              onPress={() => setReviewModalOpen(true)}
              className="flex-row items-center justify-center gap-1.5 rounded-xl bg-[#fcaa33] py-2.5"
            >
              <Star size={14} color="#FFFFFF" />
              <Text className="text-xs font-bold text-white">Rate & Review Technician</Text>
            </Pressable>
          ) : null}

          {!isCompleted && rawStatus !== "CANCELLED" ? (
            <Pressable
              onPress={handleCancelJob}
              className="flex-row items-center justify-center rounded-xl border border-rose-200 bg-rose-50 py-2"
            >
              <Text className="text-xs font-bold text-rose-600">Cancel Job</Text>
            </Pressable>
          ) : null}

          {!isReceivingOffers ? (
            <View className="flex-row gap-2.5 pt-1">
              <Pressable
                onPress={() => router.push(`/(customer)/jobs/${job.id}/tracking`)}
                className="flex-1 flex-row items-center justify-center gap-1.5 rounded-xl bg-[#002018] py-2.5"
              >
                <Navigation size={14} color="#FFFFFF" />
                <Text className="text-xs font-bold text-white">Track Worker</Text>
              </Pressable>
              <Pressable
                onPress={() =>
                  router.push({
                    pathname: "/(customer)/chat",
                    params: { jobId: job.id },
                  })
                }
                className="flex-1 flex-row items-center justify-center gap-1.5 rounded-xl border border-[#00372c]/30 bg-[#00372c]/10 py-2.5"
              >
                <MessageSquare size={14} color="#00372c" />
                <Text className="text-xs font-bold text-[#00372c]">Open Chat</Text>
              </Pressable>
            </View>
          ) : null}
        </View>

        {/* Job Status Timeline Card */}
        <View style={Shadows.subtleCard} className="bg-white rounded-3xl p-5 border border-slate-200/60 gap-4">
          <Text className="text-xs uppercase font-bold tracking-wider text-slate-400">
            Job Status Timeline
          </Text>

          <View className="pl-5 border-l-2 border-[#00372c] gap-4">
            <View className="relative">
              <View className="absolute -left-[27px] top-0.5 h-3.5 w-3.5 rounded-full bg-[#00372c] border-2 border-white" />
              <Text className="text-xs font-bold text-[#002018]">
                Job Published
              </Text>
              <Text className="text-[11px] text-slate-400">
                Posted & visible to nearby verified pros
              </Text>
            </View>

            <View className="relative">
              <View className="absolute -left-[27px] top-0.5 h-3.5 w-3.5 rounded-full bg-[#00372c] border-2 border-white" />
              <Text className="text-xs font-bold text-[#00372c]">
                Receiving Verified Pro Offers
              </Text>
              <Text className="text-[11px] text-slate-400">
                {offers.length} technicians interested nearby
              </Text>
            </View>

            <View className={`relative ${isReceivingOffers ? "opacity-40" : ""}`}>
              <View
                className={`absolute -left-[27px] top-0.5 h-3.5 w-3.5 rounded-full border-2 border-white ${
                  isReceivingOffers ? "bg-slate-300" : "bg-[#00372c]"
                }`}
              />
              <Text className="text-xs font-bold text-[#002018]">
                Technician Confirmed
              </Text>
              <Text className="text-[11px] text-slate-400">
                {job.worker?.name
                  ? `${job.worker.name} booked`
                  : "Waiting for selection"}
              </Text>
            </View>
          </View>
        </View>

        {/* Worker Offers Section */}
        <View className="gap-3">
          <Text className="text-base font-extrabold text-[#002018]">
            Verified Pro Offers ({offers.length})
          </Text>

          {offers.length === 0 ? (
            <EmptyState
              title="Waiting for technician offers"
              description="Verified pros nearby have been notified and will send their visit quotes shortly."
            />
          ) : (
            offers.map((offer) => {
              const workerName = offer.worker?.name || "Technician";
              const isConfirming = confirmingId === offer.id;
              const fee = offer.visitCharge ?? offer.proposedPrice ?? 500;

              return (
                <View
                  key={offer.id}
                  className="bg-white rounded-2xl border border-slate-200/70 p-4 gap-3.5"
                >
                  {/* Top Header: Portrait + Identity + Fee */}
                  <View className="flex-row items-start justify-between gap-3">
                    <View className="flex-row items-start gap-3 flex-1">
                      <View className="relative">
                        <Avatar
                          uri={offer.worker?.avatarUrl}
                          name={workerName}
                          size={52}
                        />
                        <View className="absolute -bottom-0.5 -right-0.5 h-4 w-4 rounded-full bg-[#2a6959] items-center justify-center border-2 border-white">
                          <CheckCircle2 size={10} color="#FFFFFF" />
                        </View>
                      </View>

                      <View className="flex-1 gap-1">
                        <Text className="text-sm font-bold text-[#002018]">
                          {workerName}
                        </Text>
                        <View className="flex-row items-center gap-1 self-start px-2 py-0.5 rounded-full bg-[#00372c]/10">
                          <ShieldCheck size={11} color="#00372c" />
                          <Text className="text-[10px] font-bold text-[#00372c]">
                            Verified Pro
                          </Text>
                        </View>
                        <View className="flex-row items-center gap-1.5 mt-0.5 flex-wrap">
                          <Star size={12} color="#fcaa33" />
                          <Text className="text-xs font-bold text-[#fcaa33]">
                            {offer.worker?.rating
                              ? offer.worker.rating.toFixed(1)
                              : "New"}
                          </Text>
                          <Text className="text-slate-300">•</Text>
                          <Text className="text-[11px] font-medium text-slate-500">
                            ({offer.worker?.completedJobsCount ?? 0} jobs completed)
                          </Text>
                          {Number(offer.distanceKm) > 0 ? (
                            <View className="flex-row items-center gap-0.5 px-1.5 py-0.5 rounded bg-slate-100">
                              <MapPin size={10} color="#00372c" />
                              <Text className="text-[10px] font-semibold text-slate-600">
                                {offer.distanceKm} km
                              </Text>
                            </View>
                          ) : null}
                        </View>
                      </View>
                    </View>

                    <View className="items-end">
                      <Text className="text-[10px] font-medium text-slate-400">
                        Visit & Diagnostic Fee
                      </Text>
                      <Text className="text-lg font-extrabold text-[#00372c]">
                        {formatRs(fee)}
                      </Text>
                    </View>
                  </View>

                  {offer.message ? (
                    <View className="p-2.5 rounded-xl bg-slate-50">
                      <Text className="text-xs text-slate-600">
                        <Text className="font-semibold text-[#002018]">
                          Pro Note:{" "}
                        </Text>
                        {offer.message}
                      </Text>
                    </View>
                  ) : null}

                  {/* Action Buttons */}
                  {offer.status === "PENDING" ? (
                    <View className="flex-row items-center gap-2 pt-1">
                      <Pressable
                        onPress={() => setProfileOffer(offer)}
                        className="py-2.5 px-3 rounded-xl bg-slate-50 border border-slate-200 flex-row items-center justify-center gap-1"
                      >
                        <User size={14} color="#404945" />
                        <Text className="text-xs font-semibold text-slate-700">
                          Profile
                        </Text>
                      </Pressable>

                      <Pressable
                        onPress={async () => {
                          if (!id) return;
                          try {
                            await rejectJobOffer(id, offer.id);
                            await queryClient.invalidateQueries({
                              queryKey: ["customer", "job", id],
                            });
                          } catch {}
                        }}
                        className="py-2.5 px-3 rounded-xl bg-rose-50 border border-rose-200 flex-row items-center justify-center"
                      >
                        <Text className="text-xs font-bold text-rose-600">
                          Decline
                        </Text>
                      </Pressable>

                      <Pressable
                        disabled={isConfirming}
                        onPress={() =>
                          handleConfirmBooking(offer.id, workerName)
                        }
                        className="flex-1 py-2.5 px-3 rounded-xl bg-[#00372c] flex-row items-center justify-center gap-1.5"
                      >
                        {isConfirming ? (
                          <ActivityIndicator size="small" color="#FFFFFF" />
                        ) : (
                          <CheckCircle2 size={14} color="#FFFFFF" />
                        )}
                        <Text className="text-xs font-bold text-white">
                          {isConfirming ? "Confirming..." : "Confirm Booking"}
                        </Text>
                      </Pressable>
                    </View>
                  ) : null}
                </View>
              );
            })
          )}
        </View>
      </ScrollView>

      <WorkerProfileModal
        visible={Boolean(profileOffer)}
        onClose={() => setProfileOffer(null)}
        worker={profileOffer?.worker}
        visitCharge={profileOffer?.visitCharge ?? profileOffer?.proposedPrice ?? 500}
        note={profileOffer?.message}
        isConfirming={Boolean(profileOffer && confirmingId === profileOffer.id)}
        onConfirmBooking={() => {
          if (profileOffer) {
            void handleConfirmBooking(profileOffer.id, profileOffer.worker?.name).then(
              () => setProfileOffer(null)
            );
          }
        }}
      />

      <CustomerReviewModal
        visible={reviewModalOpen}
        onClose={() => setReviewModalOpen(false)}
        jobId={job.id}
        workerName={job.worker?.name}
        onSubmitted={() => {
          void queryClient.invalidateQueries({ queryKey: ["customer", "job", id] });
        }}
      />

      {pendingRepair ? (
        <CustomerRepairQuoteModal
          visible={quoteModalOpen}
          onClose={() => setQuoteModalOpen(false)}
          repairId={pendingRepair.id}
          proposedAmount={pendingRepair.proposedAmount}
          visitCharge={job.visitCharge ?? 500}
          description={pendingRepair.description}
          workerName={job.worker?.name}
          workerPhone={job.worker?.phone}
          onUpdated={() => {
            void queryClient.invalidateQueries({ queryKey: ["customer", "job", id] });
          }}
        />
      ) : null}
    </SafeAreaView>
  );
}
