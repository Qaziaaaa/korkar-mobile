import React, { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  ArrowRight,
  Bell,
  CheckCircle2,
  Clock,
  Layers,
  MapPin,
  Menu,
  MessageSquare,
  Navigation,
  Phone,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  Star,
  Tag,
  Wrench,
  X,
  XCircle,
  Zap,
} from "lucide-react-native";
import {
  Alert,
  FlatList,
  Linking,
  Pressable,
  RefreshControl,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { CustomerDrawer } from "@/components/customer/customer-drawer";
import { CustomerJobDetailsModal } from "@/components/customer/customer-job-details-modal";
import { CustomerReviewModal } from "@/components/customer/customer-review-modal";
import { GuestSignInCard } from "@/components/customer/guest-sign-in-card";
import { NotificationsModal } from "@/components/customer/notifications-modal";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { LoadingState } from "@/components/ui/states";
import { Shadows } from "@/theme/colors";
import {
  cancelCustomerJob,
  fetchCustomerJobsWithMeta,
  fetchCustomerNotifications,
  type CustomerJobItem,
} from "@/features/customer/customer-api";
import { getAccessToken } from "@/lib/auth-storage";
import { formatRs } from "@/lib/money";
import { savePostJobDraft } from "@/lib/post-job-draft";

type BookingTab = "scheduled" | "offers" | "completed";
type StatusTab = BookingTab | "archive";

function formatPostedAgo(iso?: string) {
  if (!iso) return "";
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60000);
  const hours = Math.floor(diffMs / 3600000);
  const days = Math.floor(diffMs / 86400000);
  if (mins < 1) return "Posted just now";
  if (mins < 60) return `Posted ${mins}m ago`;
  if (hours < 24) return `Posted ${hours}h ago`;
  return `Posted ${days}d ago`;
}

function getStatusInfo(job: CustomerJobItem) {
  const s = job.status.toUpperCase();
  if (s === "OPEN" || s === "OFFERS_RECEIVED" || s === "RECEIVING_OFFERS") {
    const count = job.offerCount ?? job.offers?.length ?? 0;
    return {
      label: `${count} Offers Received`,
      bg: "bg-[#00372c]/10 border-[#00372c]/20",
      text: "text-[#00372c]",
      dot: "bg-[#00372c]",
      tab: "offers" as BookingTab,
      canCancel: true,
    };
  }
  if (
    s === "VISIT_SCHEDULED" ||
    s === "OFFER_ACCEPTED" ||
    s === "WORKER_ASSIGNED" ||
    s === "DISPATCHED" ||
    s === "ARRIVED"
  ) {
    return {
      label: s === "ARRIVED" ? "Technician Arrived" : "Visit Scheduled & PIN Active",
      bg: "bg-[#fcaa33]/10 border-[#fcaa33]/20",
      text: "text-[#fcaa33]",
      dot: "bg-[#fcaa33]",
      tab: "scheduled" as BookingTab,
      canCancel: s !== "ARRIVED",
    };
  }
  if (
    s === "IN_PROGRESS" ||
    s === "VISIT_IN_PROGRESS" ||
    s === "INSPECTION_IN_PROGRESS" ||
    s === "INSPECTION_DONE" ||
    s === "REPAIR_PROPOSED" ||
    s === "REPAIR_IN_PROGRESS" ||
    s === "REPAIR_APPROVED" ||
    s === "REPAIR_NEGOTIATING"
  ) {
    return {
      label:
        s === "REPAIR_PROPOSED"
          ? "Repair Quote Proposed"
          : s === "INSPECTION_IN_PROGRESS"
          ? "Inspection In Progress"
          : "Service In Progress",
      bg: "bg-emerald-500/10 border-emerald-500/20",
      text: "text-emerald-700",
      dot: "bg-emerald-600",
      tab: "scheduled" as BookingTab,
      canCancel: false,
    };
  }
  if (s === "COMPLETED" || s === "PAID" || s === "REVIEWED") {
    return {
      label: "Completed & Verified",
      bg: "bg-emerald-50 border-emerald-200",
      text: "text-emerald-700",
      dot: "bg-emerald-600",
      tab: "completed" as BookingTab,
      canCancel: false,
    };
  }
  if (
    s === "EXPIRED" ||
    s === "NO_SHOW" ||
    job.cancelReason === "EXPIRED_NO_WORKER_ACCEPTED"
  ) {
    return {
      label: s === "NO_SHOW" ? "No Show" : "Expired",
      bg: "bg-amber-50 border-amber-200",
      text: "text-amber-700",
      dot: "bg-amber-500",
      tab: "archive" as StatusTab,
      canCancel: false,
    };
  }
  return {
    label: "Cancelled",
    bg: "bg-slate-100 border-slate-200",
    text: "text-slate-700",
    dot: "bg-slate-500",
    tab: "archive" as StatusTab,
    canCancel: false,
  };
}

export default function CustomerMyBookingsScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ tab?: string }>();
  const queryClient = useQueryClient();
  const isSignedIn = Boolean(getAccessToken("CUSTOMER"));
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const initialTab: BookingTab =
    params.tab === "offers" || params.tab === "completed" || params.tab === "scheduled"
      ? params.tab
      : "scheduled";
  const [selectedFilter, setSelectedFilter] = useState<BookingTab>(initialTab);
  const [searchQuery, setSearchQuery] = useState("");
  const [reviewJob, setReviewJob] = useState<CustomerJobItem | null>(null);
  const [detailsJob, setDetailsJob] = useState<CustomerJobItem | null>(null);
  const [autoTabApplied, setAutoTabApplied] = useState(false);
  const [pageLimit, setPageLimit] = useState(20);

  const handleCancel = (job: CustomerJobItem) => {
    Alert.alert("Cancel Booking?", `Cancel "${job.title}"?`, [
      { text: "Keep", style: "cancel" },
      {
        text: "Cancel Job",
        style: "destructive",
        onPress: async () => {
          try {
            await cancelCustomerJob(job.id);
            await queryClient.invalidateQueries({ queryKey: ["customer", "jobs"] });
          } catch (err) {
            Alert.alert("Failed", err instanceof Error ? err.message : "Could not cancel.");
          }
        },
      },
    ]);
  };

  const {
    data: jobsResult,
    isLoading,
    refetch,
    isRefetching,
  } = useQuery({
    queryKey: ["customer", "jobs", selectedFilter, pageLimit],
    queryFn: () => fetchCustomerJobsWithMeta(selectedFilter, 1, pageLimit),
    enabled: isSignedIn,
  });
  const jobs = jobsResult?.rows ?? [];

  const { data: notifications = [] } = useQuery({
    queryKey: ["customer", "notifications"],
    queryFn: fetchCustomerNotifications,
    enabled: isSignedIn,
  });
  const unreadCount = notifications.filter((n) => !(n.isRead ?? n.read)).length;

  useEffect(() => {
    if (autoTabApplied || params.tab || jobs.length === 0) return;
    let hasSched = false;
    let hasOff = false;
    for (const j of jobs) {
      const t = getStatusInfo(j).tab;
      if (t === "scheduled") hasSched = true;
      if (t === "offers") hasOff = true;
    }
    if (!hasSched && hasOff) {
      setSelectedFilter("offers");
    }
    setAutoTabApplied(true);
  }, [jobs, autoTabApplied, params.tab]);

  const counts = useMemo(() => {
    if (jobsResult?.counts) {
      return {
        scheduled: jobsResult.counts.scheduled ?? 0,
        offers: jobsResult.counts.offers ?? 0,
        completed: jobsResult.counts.completed ?? 0,
      };
    }
    let scheduled = 0;
    let offers = 0;
    let completed = 0;
    for (const j of jobs) {
      const info = getStatusInfo(j);
      if (info.tab === "scheduled") scheduled++;
      else if (info.tab === "offers") offers++;
      else if (info.tab === "completed") completed++;
    }
    return { scheduled, offers, completed };
  }, [jobs, jobsResult?.counts]);

  const filteredJobs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return jobs.filter((job) => {
      if (!q) return true;
      return (
        job.title?.toLowerCase().includes(q) ||
        job.area?.toLowerCase().includes(q) ||
        job.category?.name?.toLowerCase().includes(q) ||
        job.id?.toLowerCase().includes(q) ||
        job.orderCode?.toLowerCase().includes(q)
      );
    });
  }, [jobs, searchQuery]);

  return (
    <SafeAreaView className="flex-1 bg-white" edges={["top"]}>
      <CustomerDrawer visible={drawerOpen} onClose={() => setDrawerOpen(false)} />
      <NotificationsModal visible={notifOpen} onClose={() => setNotifOpen(false)} />
      <CustomerJobDetailsModal
        visible={Boolean(detailsJob)}
        onClose={() => setDetailsJob(null)}
        job={detailsJob}
      />
      {reviewJob ? (
        <CustomerReviewModal
          visible={Boolean(reviewJob)}
          onClose={() => setReviewJob(null)}
          jobId={reviewJob.id}
          workerName={reviewJob.worker?.name}
          onSubmitted={() => {
            void queryClient.invalidateQueries({ queryKey: ["customer", "jobs"] });
          }}
        />
      ) : null}

      {/* Top Bar matching CustomerHeader */}
      <View className="flex-row items-center justify-between px-4 py-2.5 bg-white">
        <Pressable
          onPress={() => setDrawerOpen(true)}
          className="h-10 w-10 items-center justify-center rounded-xl"
        >
          <Menu size={22} color="#002018" />
        </Pressable>

        <Pressable
          onPress={() => setNotifOpen(true)}
          className="relative h-10 w-10 items-center justify-center rounded-xl bg-white border border-slate-200"
        >
          <Bell size={18} color="#002018" />
          {unreadCount > 0 ? (
            <View className="absolute -top-1 -right-1 h-4 min-w-[16px] px-1 rounded-full bg-rose-500 items-center justify-center">
              <Text className="text-[9px] font-extrabold text-white">
                {unreadCount > 9 ? "9+" : unreadCount}
              </Text>
            </View>
          ) : null}
        </Pressable>
      </View>

      {/* 3 Segmented Tabs Bar */}
      <View className="px-4 pt-1 pb-3 gap-3">
        <View className="bg-slate-100 rounded-2xl flex-row items-center border border-slate-200/80 overflow-hidden">
          {/* Tab 1: Scheduled */}
          <Pressable
            onPress={() => setSelectedFilter("scheduled")}
            className={`flex-1 py-2.5 px-2 flex-row items-center justify-center gap-1.5 ${
              selectedFilter === "scheduled" ? "bg-white" : ""
            }`}
          >
            <Clock
              size={14}
              color={selectedFilter === "scheduled" ? "#00372c" : "#707975"}
            />
            <Text
              className={`text-xs font-bold ${
                selectedFilter === "scheduled"
                  ? "text-[#002018]"
                  : "text-slate-600"
              }`}
            >
              Scheduled
            </Text>
            <View
              className={`px-1.5 py-0.5 rounded-full ${
                selectedFilter === "scheduled" ? "bg-[#00372c]" : "bg-slate-200"
              }`}
            >
              <Text
                className={`text-[10px] font-extrabold ${
                  selectedFilter === "scheduled" ? "text-white" : "text-slate-600"
                }`}
              >
                {counts.scheduled}
              </Text>
            </View>
          </Pressable>

          {/* Tab 2: Offers */}
          <Pressable
            onPress={() => setSelectedFilter("offers")}
            className={`flex-1 py-2.5 px-2 flex-row items-center justify-center gap-1.5 ${
              selectedFilter === "offers" ? "bg-white" : ""
            }`}
          >
            <Tag
              size={14}
              color={selectedFilter === "offers" ? "#00372c" : "#707975"}
            />
            <Text
              className={`text-xs font-bold ${
                selectedFilter === "offers" ? "text-[#002018]" : "text-slate-600"
              }`}
            >
              Offers
            </Text>
            <View
              className={`px-1.5 py-0.5 rounded-full ${
                selectedFilter === "offers" ? "bg-[#00372c]" : "bg-slate-200"
              }`}
            >
              <Text
                className={`text-[10px] font-extrabold ${
                  selectedFilter === "offers" ? "text-white" : "text-slate-600"
                }`}
              >
                {counts.offers}
              </Text>
            </View>
          </Pressable>

          {/* Tab 3: Completed */}
          <Pressable
            onPress={() => setSelectedFilter("completed")}
            className={`flex-1 py-2.5 px-2 flex-row items-center justify-center gap-1.5 ${
              selectedFilter === "completed" ? "bg-white" : ""
            }`}
          >
            <CheckCircle2
              size={14}
              color={selectedFilter === "completed" ? "#00372c" : "#707975"}
            />
            <Text
              className={`text-xs font-bold ${
                selectedFilter === "completed"
                  ? "text-[#002018]"
                  : "text-slate-600"
              }`}
            >
              Completed
            </Text>
            <View
              className={`px-1.5 py-0.5 rounded-full ${
                selectedFilter === "completed" ? "bg-[#00372c]" : "bg-slate-200"
              }`}
            >
              <Text
                className={`text-[10px] font-extrabold ${
                  selectedFilter === "completed" ? "text-white" : "text-slate-600"
                }`}
              >
                {counts.completed}
              </Text>
            </View>
          </Pressable>
        </View>

        {/* Search Box */}
        <View className="flex-row items-center h-10 rounded-xl border border-slate-200 bg-white px-3">
          <Search size={15} color="#707975" />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search title, ref ID or area..."
            placeholderTextColor="#707975"
            className="flex-1 ml-2 text-xs font-medium text-[#002018]"
          />
          {searchQuery ? (
            <Pressable onPress={() => setSearchQuery("")}>
              <X size={14} color="#707975" />
            </Pressable>
          ) : null}
        </View>
      </View>

      {/* Work Orders List */}
      {!isSignedIn ? (
        <GuestSignInCard
          title="Sign in to view your bookings"
          description="Track scheduled visits, review incoming technician offers, and manage past jobs."
          returnTo="/(customer)/jobs"
        />
      ) : isLoading ? (
        <LoadingState label="Loading bookings..." />
      ) : (
        <FlatList
          data={filteredJobs}
          keyExtractor={(item) => item.id}
          contentContainerClassName="px-4 gap-3.5 pb-8"
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={() => {
                void refetch();
              }}
            />
          }
          ListEmptyComponent={
            <View style={Shadows.subtleCard} className="bg-white rounded-2xl border border-slate-200 p-8 items-center gap-3 mt-1">
              <View className="h-12 w-12 rounded-2xl bg-[#00372c]/10 items-center justify-center">
                <Layers size={24} color="#00372c" />
              </View>
              <Text className="text-base font-extrabold text-[#002018] text-center">
                No service requests found
              </Text>
              <Text className="text-xs text-slate-500 text-center px-2">
                There are no jobs matching your active filter or search terms.
              </Text>
              <Pressable
                onPress={() => router.push("/(customer)/post-job")}
                className="mt-1 flex-row items-center gap-1.5 rounded-full bg-[#00372c] px-6 py-3"
              >
                <Plus size={15} color="#FFFFFF" />
                <Text className="text-xs font-bold text-white">
                  Post a New Job in 2 Mins
                </Text>
              </Pressable>
            </View>
          }
          renderItem={({ item }) => {
            const statusInfo = getStatusInfo(item);
            const refId = item.orderCode || item.id.slice(-6).toUpperCase();
            const categoryLabel =
              item.categoryName || item.category?.name || "General Service";
            const assignedWorker = item.selectedWorker || item.worker;
            const workerRatingNum =
              typeof assignedWorker?.rating === "object" &&
              assignedWorker?.rating !== null
                ? Number(assignedWorker.rating.average ?? 0)
                : Number(assignedWorker?.rating ?? 0);
            const visitFee = Number(
              item.lockedVisitCharge ?? item.visitCharge ?? 500
            );
            const approvedRepair = item.repairs?.find(
              (r) =>
                r.status === "APPROVED" ||
                r.status === "ACCEPTED" ||
                r.status === "COMPLETED"
            );
            const repairFee = Number(
              item.repairCharge ?? approvedRepair?.proposedAmount ?? 0
            );
            const totalPaid = Number(
              item.totalAmount && item.totalAmount > 0
                ? item.totalAmount
                : repairFee > 0
                ? visitFee + repairFee
                : item.estimatedBudget ?? visitFee
            );
            const isCompletedItem =
              item.status === "COMPLETED" ||
              item.status === "PAID" ||
              item.status === "REVIEWED";
            const reviewRating = item.customerReview?.rating ?? 5;

            return (
              <View
                style={Shadows.subtleCard}
                className="bg-white rounded-2xl border border-[#c0c8c4] p-5 gap-3"
              >
                {/* Top Row: Ref + Status Pill */}
                <View className="flex-row items-center flex-wrap gap-2">
                  <View className="bg-[#f9f9f7] border border-[#c0c8c4] px-2.5 py-0.5 rounded">
                    <Text className="text-xs font-semibold text-[#1A1A2E]">
                      #{refId}
                    </Text>
                  </View>
                  <View
                    className={`flex-row items-center gap-1.5 px-2.5 py-0.5 rounded-full border ${statusInfo.bg}`}
                  >
                    {isCompletedItem ? (
                      <CheckCircle2 size={13} color="#1f4f43" />
                    ) : (
                      <View className={`h-1.5 w-1.5 rounded-full ${statusInfo.dot}`} />
                    )}
                    <Text className={`text-xs font-semibold ${statusInfo.text}`}>
                      {statusInfo.label}
                    </Text>
                  </View>
                </View>

                {item.createdAt ? (
                  <Text className="text-xs text-[#404945]">
                    {formatPostedAgo(item.createdAt)}
                  </Text>
                ) : null}

                {/* Title & Category */}
                <View>
                  <Text className="text-lg font-extrabold text-[#002018]">
                    {item.title}
                  </Text>
                  <View className="flex-row items-center gap-1.5 mt-0.5">
                    <Wrench size={13} color="#00372c" />
                    <Text className="text-xs font-semibold text-[#00372c]">
                      {categoryLabel}
                    </Text>
                  </View>
                </View>

                {/* Completed Visit Charges Card */}
                {isCompletedItem ? (
                  <View
                    style={Shadows.innerCard}
                    className="flex-row items-center justify-between rounded-xl bg-white border border-[#c0c8c4] px-3.5 py-3 gap-2"
                  >
                    <View className="flex-row items-center gap-2">
                      <ShieldCheck size={18} color="#00372c" />
                      <Text className="text-xs font-semibold text-[#404945]">
                        Visit Charges
                      </Text>
                    </View>
                    <Text className="text-lg font-extrabold text-[#1A1A2E]">
                      {formatRs(visitFee)}
                    </Text>
                  </View>
                ) : null}

                {/* Pro Info & Location Block (Single white inner card matching Web) */}
                <View
                  style={Shadows.innerCard}
                  className="bg-white border border-[#c0c8c4] rounded-xl p-3.5 gap-2.5"
                >
                  {assignedWorker ? (
                    <View className="flex-row items-center justify-between gap-2">
                      <View className="flex-row items-center gap-2.5 flex-1">
                        <Avatar
                          uri={assignedWorker.avatarUrl}
                          name={assignedWorker.name || "T"}
                          size={36}
                        />
                        <View className="flex-1">
                          <View className="flex-row items-center gap-1.5">
                            <Text className="text-sm font-bold text-[#1A1A2E]" numberOfLines={1}>
                              {assignedWorker.name || "Assigned Technician"}
                            </Text>
                            <Star size={12} color="#fcaa33" />
                            <Text className="text-xs font-bold text-amber-600">
                              {workerRatingNum > 0 ? workerRatingNum.toFixed(1) : "New"}
                            </Text>
                          </View>
                          <Text className="text-[11px] text-[#404945]">
                            Certified Pro
                          </Text>
                        </View>
                      </View>
                      {!isCompletedItem ? (
                        <View className="flex-row items-center gap-2">
                          {assignedWorker.phone ? (
                            <Pressable
                              onPress={() => Linking.openURL(`tel:${assignedWorker.phone}`)}
                              className="h-7 w-7 rounded-full bg-[#00372c]/10 items-center justify-center"
                            >
                              <Phone size={12} color="#00372c" />
                            </Pressable>
                          ) : null}
                          <Pressable
                            onPress={() =>
                              router.push({
                                pathname: "/(customer)/chat",
                                params: { jobId: item.id },
                              })
                            }
                            className="h-7 w-7 rounded-full bg-slate-50 border border-slate-200 items-center justify-center"
                          >
                            <MessageSquare size={12} color="#002018" />
                          </Pressable>
                        </View>
                      ) : null}
                    </View>
                  ) : null}

                  <View className="gap-1">
                    <View className="flex-row items-center gap-1.5">
                      <MapPin size={13} color="#00372c" />
                      <Text className="text-xs text-[#404945] flex-1" numberOfLines={1}>
                        {item.address || item.area || "Peshawar"}
                      </Text>
                    </View>
                    {item.urgency === "EMERGENCY" || item.urgency === "HIGH" ? (
                      <View className="flex-row items-center gap-1">
                        <Zap size={12} color="#855400" />
                        <Text className="text-xs font-bold text-amber-700">
                          Immediate
                        </Text>
                      </View>
                    ) : null}
                  </View>
                </View>

                {/* Bottom Actions */}
                <View className="flex-row items-center justify-end gap-2 pt-1 flex-wrap">
                  {statusInfo.canCancel ? (
                    <Pressable
                      onPress={() => handleCancel(item)}
                      className="mr-auto flex-row items-center gap-1 rounded-xl bg-rose-50 px-3 py-2"
                    >
                      <XCircle size={12} color="#ba1a1a" />
                      <Text className="text-xs font-bold text-rose-600">
                        Cancel
                      </Text>
                    </Pressable>
                  ) : null}

                  {statusInfo.tab === "scheduled" && assignedWorker ? (
                    <Pressable
                      onPress={() =>
                        router.push(`/(customer)/jobs/${item.id}/tracking`)
                      }
                      className="flex-row items-center gap-1 rounded-xl bg-[#002018] px-3.5 py-2"
                    >
                      <Navigation size={11} color="#FFFFFF" />
                      <Text className="text-xs font-bold text-white">
                        Track Live
                      </Text>
                    </Pressable>
                  ) : null}

                  {!isCompletedItem && statusInfo.tab === "completed" ? (
                    <Pressable
                      onPress={() => {
                        void savePostJobDraft({
                          categoryId: item.category?.id || "",
                          categoryName: item.category?.name || "",
                          title: item.title || "",
                          description: item.description || "",
                          photos: item.images || [],
                          voiceDuration: 0,
                          area: item.area || "Hayatabad Phase 1-3",
                          address: item.address || "",
                          landmark: "",
                          coords: {
                            latitude: item.latitude || 34.0045,
                            longitude: item.longitude || 71.477,
                          },
                          scheduleType: "asap",
                          preferredDate: new Date().toISOString().split("T")[0],
                          preferredTimeSlot: "8:00 AM – 12:00 PM",
                          specificTime: "10:00 AM",
                        }).then(() => {
                          router.push({
                            pathname: "/(customer)/post-job",
                            params: { resumeStep: "2" },
                          });
                        });
                      }}
                      className="flex-row items-center gap-1 rounded-xl bg-slate-100 px-3.5 py-2"
                    >
                      <RotateCcw size={12} color="#002018" />
                      <Text className="text-xs font-bold text-[#002018]">
                        Repost
                      </Text>
                    </Pressable>
                  ) : null}

                  <Pressable
                    onPress={() => {
                      if (statusInfo.tab === "offers") {
                        router.push("/(customer)/offers");
                      } else if (!isCompletedItem && assignedWorker) {
                        router.push(`/(customer)/jobs/${item.id}/tracking`);
                      } else {
                        setDetailsJob(item);
                      }
                    }}
                    className={`flex-row items-center gap-1 rounded-xl px-4 py-2 ${
                      isCompletedItem
                        ? "bg-white border border-[#c0c8c4]"
                        : "bg-[#00372c]/10"
                    }`}
                  >
                    <Text
                      className={`text-xs font-semibold ${
                        isCompletedItem ? "text-[#1A1A2E]" : "text-[#00372c] font-bold"
                      }`}
                    >
                      {statusInfo.tab === "offers"
                        ? "Review Offers"
                        : "View Details"}
                    </Text>
                    {!isCompletedItem ? (
                      <ArrowRight size={13} color="#00372c" />
                    ) : null}
                  </Pressable>

                  {isCompletedItem && item.hasReviewed ? (
                    <View className="flex-row items-center gap-1 rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2">
                      <Star size={12} color="#2a6959" />
                      <Text className="text-xs font-bold text-emerald-700">
                        {reviewRating}/5 Reviewed
                      </Text>
                    </View>
                  ) : (item.status === "COMPLETED" || item.status === "PAID") &&
                    !item.hasReviewed ? (
                    <Pressable
                      onPress={() => setReviewJob(item)}
                      className="flex-row items-center gap-1 rounded-xl bg-[#fcaa33] px-3.5 py-2"
                    >
                      <Star size={12} color="#FFFFFF" />
                      <Text className="text-xs font-bold text-white">
                        Leave Review
                      </Text>
                    </Pressable>
                  ) : null}
                </View>
              </View>
            );
          }}
          ListFooterComponent={
            jobs.length >= pageLimit ? (
              <Button
                variant="outline"
                onPress={() => setPageLimit((prev) => prev + 20)}
                className="mt-1"
              >
                Load More Bookings
              </Button>
            ) : undefined
          }
        />
      )}
    </SafeAreaView>
  );
}
