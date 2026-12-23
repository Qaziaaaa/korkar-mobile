import React, { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import {
  CheckCircle2,
  Clock,
  MapPin,
  Menu,
  Search,
  ShieldCheck,
  Star,
  Tag,
  User,
  X,
} from "lucide-react-native";
import {
  Alert,
  FlatList,
  Pressable,
  RefreshControl,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { CustomerDrawer } from "@/components/customer/customer-drawer";
import { GuestSignInCard } from "@/components/customer/guest-sign-in-card";
import { WorkerProfileModal } from "@/components/customer/worker-profile-modal";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { EmptyState, LoadingState } from "@/components/ui/states";
import {
  acceptJobOffer,
  fetchCustomerJobs,
  rejectJobOffer,
  type CustomerJobItem,
  type CustomerOfferItem,
} from "@/features/customer/customer-api";
import { getAccessToken } from "@/lib/auth-storage";
import { formatRs } from "@/lib/money";
import { Shadows } from "@/theme/colors";

interface FlatOfferRow {
  offer: CustomerOfferItem;
  job: CustomerJobItem;
}

export default function CustomerOffersScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const isSignedIn = Boolean(getAccessToken("CUSTOMER"));
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"pending" | "all">("pending");
  const [sortBy, setSortBy] = useState<
    "newest" | "lowest_fee" | "highest_rating" | "fastest_arrival"
  >("newest");
  const [profileOffer, setProfileOffer] = useState<CustomerOfferItem | null>(null);
  const [acceptingId, setAcceptingId] = useState<string | null>(null);

  const { data: jobs = [], isLoading, refetch, isRefetching } = useQuery({
    queryKey: ["customer", "jobs", "offers"],
    queryFn: () => fetchCustomerJobs("offers"),
    enabled: isSignedIn,
  });

  const offerRows = useMemo<FlatOfferRow[]>(() => {
    const q = searchQuery.trim().toLowerCase();
    const rows: FlatOfferRow[] = [];
    for (const job of jobs) {
      for (const offer of job.offers || []) {
        if (statusFilter === "pending" && offer.status !== "PENDING") continue;
        if (q) {
          const matches =
            job.title?.toLowerCase().includes(q) ||
            job.area?.toLowerCase().includes(q) ||
            job.category?.name?.toLowerCase().includes(q) ||
            offer.worker?.name?.toLowerCase().includes(q);
          if (!matches) continue;
        }
        rows.push({ offer, job });
      }
    }
    if (sortBy === "lowest_fee") {
      rows.sort(
        (a, b) =>
          (a.offer.visitCharge ?? a.offer.proposedPrice ?? 500) -
          (b.offer.visitCharge ?? b.offer.proposedPrice ?? 500)
      );
    } else if (sortBy === "highest_rating") {
      rows.sort(
        (a, b) => (b.offer.worker?.rating ?? 0) - (a.offer.worker?.rating ?? 0)
      );
    } else if (sortBy === "fastest_arrival") {
      rows.sort(
        (a, b) =>
          (a.offer.estimatedArrivalMinutes ?? 999) -
          (b.offer.estimatedArrivalMinutes ?? 999)
      );
    }
    return rows;
  }, [jobs, searchQuery, statusFilter, sortBy]);

  const handleConfirm = async (offer: CustomerOfferItem, jobId: string) => {
    setAcceptingId(offer.id);
    try {
      await acceptJobOffer(offer.id, jobId);
      await queryClient.invalidateQueries({ queryKey: ["customer", "jobs"] });
      Alert.alert("Booking Confirmed", "Technician booked! Security PIN activated.");
      router.push(`/(customer)/jobs/${jobId}`);
    } catch (err) {
      Alert.alert(
        "Booking Failed",
        err instanceof Error ? err.message : "Could not confirm booking."
      );
    } finally {
      setAcceptingId(null);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-[#f9f9f7]" edges={["top"]}>
      <CustomerDrawer visible={drawerOpen} onClose={() => setDrawerOpen(false)} />
      <WorkerProfileModal
        visible={Boolean(profileOffer)}
        onClose={() => setProfileOffer(null)}
        worker={profileOffer?.worker}
        visitCharge={profileOffer?.visitCharge ?? profileOffer?.proposedPrice ?? 500}
        note={profileOffer?.message}
        isConfirming={Boolean(profileOffer && acceptingId === profileOffer.id)}
        onConfirmBooking={() => {
          if (profileOffer) {
            void handleConfirm(profileOffer, profileOffer.jobId).then(() =>
              setProfileOffer(null)
            );
          }
        }}
      />

      <View className="flex-row items-center justify-between px-4 py-2.5 bg-[#f9f9f7]">
        <View className="flex-row items-center gap-3">
          <Pressable
            onPress={() => setDrawerOpen(true)}
            className="h-10 w-10 items-center justify-center rounded-xl bg-white border border-slate-200"
          >
            <Menu size={20} color="#002018" />
          </Pressable>
          <View>
            <Text className="text-lg font-extrabold text-[#002018]">
              Offers Hub
            </Text>
            <Text className="text-[11px] font-medium text-slate-500">
              Compare verified technician quotes
            </Text>
          </View>
        </View>
      </View>

      {!isSignedIn ? (
        <GuestSignInCard
          title="Sign in to view technician offers"
          description="Compare verified quotes, ratings, and arrival times for your job requests."
          returnTo="/(customer)/offers"
        />
      ) : (
        <>
          <View className="px-4 pb-3 gap-2">
            <View className="flex-row items-center h-10 rounded-xl border border-slate-200 bg-white px-3">
              <Search size={15} color="#707975" />
              <TextInput
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder="Search offers, technicians, or jobs..."
                placeholderTextColor="#707975"
                className="flex-1 ml-2 text-xs font-medium text-[#002018]"
              />
              {searchQuery ? (
                <Pressable onPress={() => setSearchQuery("")}>
                  <X size={14} color="#707975" />
                </Pressable>
              ) : null}
            </View>

            <View className="flex-row gap-2">
              {(
                [
                  { id: "pending", label: "Pending Action" },
                  { id: "all", label: "All Offers" },
                ] as const
              ).map((tab) => (
                <Pressable
                  key={tab.id}
                  onPress={() => setStatusFilter(tab.id)}
                  className={`px-3 py-1 rounded-full border ${
                    statusFilter === tab.id
                      ? "bg-[#002018] border-[#002018]"
                      : "bg-white border-slate-200"
                  }`}
                >
                  <Text
                    className={`text-[11px] font-bold ${
                      statusFilter === tab.id ? "text-white" : "text-slate-600"
                    }`}
                  >
                    {tab.label}
                  </Text>
                </Pressable>
              ))}
            </View>

            <View className="flex-row flex-wrap gap-1.5">
              {(
                [
                  { id: "newest", label: "Newest" },
                  { id: "lowest_fee", label: "Lowest Fee" },
                  { id: "highest_rating", label: "Top Rated" },
                  { id: "fastest_arrival", label: "Fastest" },
                ] as const
              ).map((s) => (
                <Pressable
                  key={s.id}
                  onPress={() => setSortBy(s.id)}
                  className={`px-3 py-1 rounded-full border ${
                    sortBy === s.id
                      ? "bg-[#00372c] border-[#00372c]"
                      : "bg-white border-slate-200"
                  }`}
                >
                  <Text
                    className={`text-[11px] font-bold ${
                      sortBy === s.id ? "text-white" : "text-slate-600"
                    }`}
                  >
                    {s.label}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>

          {isLoading ? (
            <LoadingState label="Loading offers..." />
          ) : (
            <FlatList
              data={offerRows}
              keyExtractor={(item) => item.offer.id}
              contentContainerClassName="px-4 gap-3.5 pb-10"
              refreshControl={
                <RefreshControl
                  refreshing={isRefetching}
                  onRefresh={() => {
                    void refetch();
                  }}
                />
              }
              ListEmptyComponent={
                <EmptyState
                  title="No pending offers"
                  description="Post a service request to receive quotes from verified pros."
                  icon={<Tag size={28} color="#404945" />}
                  action={
                    <Button onPress={() => router.push("/(customer)/post-job")}>
                      Post a Job
                    </Button>
                  }
                />
              }
              renderItem={({ item: { offer, job } }) => {
                const workerName = offer.worker?.name || "Verified Technician";
                const fee = offer.visitCharge ?? offer.proposedPrice ?? 500;
                const isAccepting = acceptingId === offer.id;

                return (
                  <View style={Shadows.subtleCard} className="rounded-3xl border border-slate-200 bg-white p-4 gap-3">
                    <Pressable
                      onPress={() => router.push(`/(customer)/jobs/${job.id}`)}
                      className="flex-row items-center justify-between border-b border-slate-100 pb-2"
                    >
                      <Text
                        className="text-xs font-bold text-[#00372c] flex-1 pr-2"
                        numberOfLines={1}
                      >
                        {job.title}
                      </Text>
                      <View className="flex-row items-center gap-1">
                        <MapPin size={11} color="#404945" />
                        <Text className="text-[11px] text-slate-500">
                          {job.area || "Peshawar"}
                        </Text>
                      </View>
                    </Pressable>

                    <View className="flex-row items-center justify-between gap-3">
                      <View className="flex-row items-center gap-3 flex-1">
                        <Avatar
                          uri={offer.worker?.avatarUrl}
                          name={workerName}
                          size={44}
                        />
                        <View className="flex-1">
                          <Text className="text-sm font-bold text-[#002018]">
                            {workerName}
                          </Text>
                          <View className="flex-row items-center gap-2 mt-0.5 flex-wrap">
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
                            {offer.estimatedArrivalMinutes ? (
                              <View className="flex-row items-center gap-0.5">
                                <Clock size={11} color="#404945" />
                                <Text className="text-[11px] text-slate-500">
                                  ~{offer.estimatedArrivalMinutes}m
                                </Text>
                              </View>
                            ) : null}
                          </View>
                        </View>
                      </View>

                      <View className="items-end">
                        <Text className="text-[10px] text-slate-400">Visit Fee</Text>
                        <Text className="text-base font-extrabold text-[#00372c]">
                          {formatRs(fee)}
                        </Text>
                      </View>
                    </View>

                    {offer.message ? (
                      <Text className="text-xs text-slate-600 bg-slate-50 p-2.5 rounded-xl">
                        {offer.message}
                      </Text>
                    ) : null}

                    {offer.status === "PENDING" ? (
                      <View className="flex-row items-center gap-2 pt-1">
                        <Pressable
                          onPress={() => setProfileOffer(offer)}
                          className="py-2.5 px-3 rounded-xl bg-slate-50 border border-slate-200 flex-row items-center gap-1"
                        >
                          <User size={13} color="#404945" />
                          <Text className="text-xs font-semibold text-slate-700">
                            Profile
                          </Text>
                        </Pressable>
                        <Pressable
                          onPress={async () => {
                            try {
                              await rejectJobOffer(job.id, offer.id);
                              await queryClient.invalidateQueries({
                                queryKey: ["customer", "jobs"],
                              });
                            } catch {}
                          }}
                          className="py-2.5 px-3 rounded-xl bg-rose-50 border border-rose-200"
                        >
                          <Text className="text-xs font-bold text-rose-600">
                            Decline
                          </Text>
                        </Pressable>
                        <Pressable
                          disabled={isAccepting}
                          onPress={() => handleConfirm(offer, job.id)}
                          className="flex-1 py-2.5 px-3 rounded-xl bg-[#00372c] flex-row items-center justify-center gap-1.5"
                        >
                          <CheckCircle2 size={14} color="#FFFFFF" />
                          <Text className="text-xs font-bold text-white">
                            {isAccepting ? "Booking..." : "Confirm Booking"}
                          </Text>
                        </Pressable>
                      </View>
                    ) : null}
                  </View>
                );
              }}
            />
          )}
        </>
      )}
    </SafeAreaView>
  );
}
