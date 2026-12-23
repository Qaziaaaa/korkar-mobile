import React, { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import * as Linking from "expo-linking";
import { useRouter } from "expo-router";
import {
  Calendar,
  CheckCircle2,
  Clock,
  FileText,
  Menu,
  Navigation,
  Settings,
  Star,
  Zap,
} from "lucide-react-native";
import { ActivityIndicator, FlatList, Pressable, RefreshControl, Text, View } from "react-native";
import { ArrowRight } from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { LoadingState } from "@/components/ui/states";
import { WorkerDrawer } from "@/components/worker/worker-drawer";
import { WorkerInvoiceModal } from "@/components/worker/worker-invoice-modal";
import {
  fetchMyWorkerJobs,
  fetchWorkerHistoryJobs,
  fetchWorkerMe,
  resolveWorkerMediaUrl,
  setWorkerAvailability,
  startWorkerVisit,
  type WorkerJobItem,
} from "@/features/worker/worker-api";
import { formatRs } from "@/lib/money";
import { formatOrderCode } from "@/lib/order-code";
import { getSocket } from "@/lib/socket";
import { SOCKET_EVENTS } from "@/lib/socket-events";
import { Shadows } from "@/theme/colors";

type HubTab = "upcoming" | "past";

const JOURNEY_STEPS = ["Confirmed", "En Route", "Arrived", "Inspect", "Repair"];

function getProgressStepIndex(status?: string): number {
  const s = (status || "").toUpperCase();
  if (s.includes("REPAIR")) return 4;
  if (s.includes("INSPECT") || s === "VISIT_COMPLETED") return 3;
  if (s === "ARRIVED") return 2;
  if (s === "VISIT_IN_PROGRESS" || s === "EN_ROUTE") return 1;
  return 0;
}

export default function WorkerJobsScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<HubTab>("upcoming");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [invoiceJob, setInvoiceJob] = useState<WorkerJobItem | null>(null);
  const [startingId, setStartingId] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState(true);

  const { data: workerMe } = useQuery({
    queryKey: ["worker", "me"],
    queryFn: fetchWorkerMe,
  });

  useEffect(() => {
    if (typeof workerMe?.workerProfile?.isAvailable === "boolean") {
      setIsOnline(workerMe.workerProfile.isAvailable);
    }
  }, [workerMe]);

  const handleToggleOnline = async (next: boolean) => {
    setIsOnline(next);
    try {
      await setWorkerAvailability(next);
    } catch {
      setIsOnline(!next);
    }
  };

  const {
    data: activeJobs = [],
    isLoading: loadingActive,
    refetch: refetchActive,
    isRefetching: refetchingActive,
  } = useQuery({
    queryKey: ["worker", "jobs", "my"],
    queryFn: fetchMyWorkerJobs,
  });

  const {
    data: historyJobs = [],
    isLoading: loadingHistory,
    refetch: refetchHistory,
    isRefetching: refetchingHistory,
  } = useQuery({
    queryKey: ["worker", "jobs", "history"],
    queryFn: () => fetchWorkerHistoryJobs(1, 50),
  });

  useEffect(() => {
    const socket = getSocket("WORKER");
    const refresh = () => {
      void queryClient.invalidateQueries({ queryKey: ["worker", "jobs", "my"] });
      void queryClient.invalidateQueries({ queryKey: ["worker", "jobs", "history"] });
    };
    socket.on(SOCKET_EVENTS.jobStatusChanged, refresh);
    socket.on(SOCKET_EVENTS.jobOfferAccepted, refresh);
    socket.on(SOCKET_EVENTS.jobCompleted, refresh);
    socket.on(SOCKET_EVENTS.jobCancelled, refresh);
    return () => {
      socket.off(SOCKET_EVENTS.jobStatusChanged, refresh);
      socket.off(SOCKET_EVENTS.jobOfferAccepted, refresh);
      socket.off(SOCKET_EVENTS.jobCompleted, refresh);
      socket.off(SOCKET_EVENTS.jobCancelled, refresh);
    };
  }, [queryClient]);

  const rows = useMemo(
    () => (tab === "upcoming" ? activeJobs : historyJobs),
    [tab, activeJobs, historyJobs]
  );

  const handleStartVisit = async (job: WorkerJobItem) => {
    setStartingId(job.id);
    try {
      await startWorkerVisit(job.visitId || job.id, !job.visitId);
      await refetchActive();
    } catch {
      // Navigate to detail view regardless
    } finally {
      setStartingId(null);
      router.push(`/(worker)/jobs/${job.id}`);
    }
  };

const CATEGORY_DISPLAY: Record<string, string> = {
  Plumbing: "Plumber",
  Electrical: "Electrician",
  "AC & Refrigeration": "AC Technician",
  Carpentry: "Carpenter",
  Painting: "Painter",
  Mechanics: "Mechanic",
  "Cleaning & Sanitary": "Home Cleaner",
  Cleaning: "Home Cleaner",
  Masonry: "Mason (Mistri)",
  "Pest Control": "Pest Control",
  "General Handyman": "Handyman",
  "Solar & UPS": "Solar & UPS",
  "CCTV & Security": "CCTV & Security",
  "Gardener (Mali)": "Gardener",
  Welder: "Welder",
  "Movers & Packers": "Movers & Packers",
};

function extractSlotLabel(iso?: string, fallback?: string): string {
  if (fallback) return fallback;
  if (!iso) return "Flexible Window";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "Flexible Window";
  const h = d.getHours();
  if (h < 12) return "Morning (8:00 AM - 12:00 PM)";
  if (h < 16) return "Afternoon (12:00 PM - 4:00 PM)";
  return "Evening (4:00 PM - 8:00 PM)";
}

  const renderUpcomingCard = (item: WorkerJobItem) => {
    const visitFee =
      item.lockedVisitCharge ??
      item.visitCharge ??
      item.suggestedVisitCharge ??
      item.estimatedBudget ??
      500;
    const isUrgent =
      ["URGENT", "EMERGENCY", "HIGH", "IMMEDIATE"].includes(
        (item.urgency || "").toUpperCase()
      ) || (item.timing || "").toUpperCase() === "IMMEDIATE";
    const statusUpper = (item.status || "").toUpperCase();
    const isEnRoute = statusUpper === "VISIT_IN_PROGRESS" || statusUpper === "EN_ROUTE";
    const isAcceptedOnly = [
      "ACCEPTED",
      "OFFER_ACCEPTED",
      "WORKER_ASSIGNED",
      "VISIT_SCHEDULED",
    ].includes(statusUpper);
    const code = formatOrderCode(item.orderCode || item.id);
    const rawCat = item.category?.name || item.categoryName || "Service";
    const catLabel = (CATEGORY_DISPLAY[rawCat] || rawCat).toUpperCase();

    const dateLabel = item.preferredDate
      ? item.preferredDate
      : item.preferredVisitTime
      ? new Date(item.preferredVisitTime).toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
          year: "numeric",
        })
      : "Today";
    const isToday = dateLabel.toLowerCase().includes("today");
    const slotLabel = isUrgent
      ? "Immediate Dispatch"
      : extractSlotLabel(item.preferredVisitTime, item.preferredTimeSlot);

    const custName = item.customer?.name || "Customer";
    const custRating = Number(item.customer?.rating ?? 0).toFixed(1);

    return (
      <Pressable
        onPress={() => router.push(`/(worker)/jobs/${item.id}`)}
        style={[
          {
            marginBottom: 14,
            borderRadius: 20,
            borderWidth: 1,
            borderColor: "rgba(226, 232, 240, 0.9)",
            backgroundColor: "#FFFFFF",
            padding: 16,
            gap: 12,
          },
          Shadows.subtleCard,
        ]}
      >
        {/* Top Badges Row */}
        <View style={{ gap: 6 }}>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 6,
            }}
          >
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 4,
                paddingHorizontal: 10,
                paddingVertical: 3,
                borderRadius: 999,
                backgroundColor: isToday ? "#ffddb7" : "#EFF6FF",
                borderWidth: 1,
                borderColor: isToday ? "#ffb95d" : "#BFDBFE",
              }}
            >
              <Calendar size={12} color={isToday ? "#6b4200" : "#1D4ED8"} />
              <Text
                style={{
                  fontSize: 11,
                  fontWeight: "800",
                  color: isToday ? "#6b4200" : "#1D4ED8",
                }}
              >
                {dateLabel}
              </Text>
            </View>

            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 4,
                paddingHorizontal: 9,
                paddingVertical: 3,
                borderRadius: 999,
                backgroundColor: isUrgent ? "#ffddb7" : "#f4f4f2",
                borderWidth: isUrgent ? 1 : 0,
                borderColor: "#ffb95d",
                maxWidth: 180,
              }}
            >
              {isUrgent ? (
                <Zap size={11} color="#855400" fill="#855400" />
              ) : (
                <Clock size={11} color="#404945" />
              )}
              <Text
                style={{
                  fontSize: 10.5,
                  fontWeight: "700",
                  color: isUrgent ? "#6b4200" : "#404945",
                }}
                numberOfLines={1}
              >
                {slotLabel}
              </Text>
            </View>
          </View>

          <Text style={{ fontSize: 11, fontWeight: "700", color: "#707975" }}>
            {code.startsWith("#") ? code : `#${code}`}
          </Text>
        </View>

        {/* Category Pill + Job Title */}
        <View style={{ gap: 6 }}>
          <View
            style={{
              alignSelf: "flex-start",
              paddingHorizontal: 8,
              paddingVertical: 3,
              borderRadius: 8,
              backgroundColor: "rgba(15, 139, 141, 0.1)",
              borderWidth: 1,
              borderColor: "rgba(15, 139, 141, 0.2)",
            }}
          >
            <Text
              style={{
                fontSize: 10,
                fontWeight: "800",
                color: "#00372c",
                letterSpacing: 0.5,
              }}
            >
              {catLabel}
            </Text>
          </View>

          <Text
            style={{ fontSize: 15, fontWeight: "800", color: "#1a1c1b" }}
            numberOfLines={2}
          >
            {item.title}
          </Text>
        </View>

        {/* Customer Mini Bar + Agreed Fee */}
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 10,
            paddingTop: 2,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10, flex: 1 }}>
            <View
              style={{
                width: 34,
                height: 34,
                borderRadius: 999,
                backgroundColor: "#f4f4f2",
                borderWidth: 1,
                borderColor: "#c0c8c4",
                alignItems: "center",
                justifyContent: "center",
                overflow: "hidden",
              }}
            >
              {item.customer?.avatarUrl ? (
                <Avatar
                  uri={resolveWorkerMediaUrl(item.customer.avatarUrl)}
                  name={custName}
                  size={34}
                />
              ) : (
                <Text style={{ fontSize: 11.5, fontWeight: "800", color: "#404945" }}>
                  {custName.slice(0, 2).toUpperCase()}
                </Text>
              )}
            </View>
            <View style={{ flex: 1 }}>
              <Text
                style={{ fontSize: 12.5, fontWeight: "700", color: "#1a1c1b" }}
                numberOfLines={1}
              >
                {custName}
              </Text>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 3 }}>
                <Star size={10.5} color="#fcaa33" fill="#fcaa33" />
                <Text style={{ fontSize: 10.5, fontWeight: "600", color: "#404945" }}>
                  {custRating}
                </Text>
              </View>
            </View>
          </View>

          <View style={{ alignItems: "flex-end" }}>
            <Text style={{ fontSize: 9, fontWeight: "700", color: "#707975" }}>
              AGREED FEE
            </Text>
            <Text style={{ fontSize: 14, fontWeight: "800", color: "#002018" }}>
              {formatRs(visitFee)}
            </Text>
          </View>
        </View>

        {/* Action Button Footer */}
        <View
          style={{
            borderTopWidth: 1,
            borderTopColor: "#f4f4f2",
            paddingTop: 12,
          }}
        >
          <Pressable
            disabled={startingId === item.id}
            onPress={() => {
              if (isAcceptedOnly) {
                void handleStartVisit(item);
              } else {
                router.push(`/(worker)/jobs/${item.id}`);
              }
            }}
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
              height: 40,
              borderRadius: 999,
              backgroundColor: "#00372c",
              opacity: startingId === item.id ? 0.75 : 1,
            }}
          >
            {startingId === item.id ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <View style={{ transform: [{ rotate: "45deg" }] }}>
                <Navigation size={14} color="#FFFFFF" />
              </View>
            )}
            <Text style={{ fontSize: 12.5, fontWeight: "800", color: "#FFFFFF" }}>
              {isEnRoute
                ? "Continue Live Visit"
                : isAcceptedOnly
                ? "Start Visit & En Route"
                : "Open Live Workspace"}
            </Text>
          </Pressable>
        </View>
      </Pressable>
    );
  };

  const renderPastCard = (item: WorkerJobItem) => {
    const visitFee = item.lockedVisitCharge ?? item.visitCharge ?? 0;
    const repairFee = item.repairCharge ?? 0;
    const hasRepair = repairFee > 0;
    const grossTotal = item.totalAmount ?? (hasRepair ? visitFee + repairFee : visitFee);
    const code = formatOrderCode(item.orderCode || item.id);
    const catLabel = (item.category?.name || item.categoryName || "Service").toUpperCase();
    const dateRaw = item.completedAt || item.updatedAt || item.createdAt;
    const dateLabel = dateRaw
      ? new Date(dateRaw).toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
          year: "numeric",
        })
      : "Completed";
    const reviewRating = item.customerReview?.rating ?? 5;

    return (
      <Pressable
        onPress={() => router.push(`/(worker)/jobs/${item.id}`)}
        style={[
          {
            marginBottom: 14,
            borderRadius: 20,
            borderWidth: 1,
            borderColor: "rgba(226, 232, 240, 0.9)",
            backgroundColor: "#FFFFFF",
            padding: 16,
            gap: 12,
          },
          Shadows.subtleCard,
        ]}
      >
        {/* Row 1: Completed Pill + #OrderCode | Date */}
        <View className="flex-row items-center justify-between gap-2">
          <View className="flex-row items-center gap-2">
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 4,
                paddingHorizontal: 10,
                paddingVertical: 3,
                borderRadius: 999,
                backgroundColor: "#bbeddc",
                borderWidth: 1,
                borderColor: "#A7F3D0",
              }}
            >
              <CheckCircle2 size={12} color="#059669" />
              <Text style={{ fontSize: 11, fontWeight: "800", color: "#047857" }}>
                Completed
              </Text>
            </View>
            <View
              style={{
                backgroundColor: "#f4f4f2",
                paddingHorizontal: 8,
                paddingVertical: 3,
                borderRadius: 6,
              }}
            >
              <Text
                style={{
                  fontSize: 11,
                  fontWeight: "700",
                  color: "#404945",
                }}
              >
                {code.startsWith("#") ? code : `#${code}`}
              </Text>
            </View>
          </View>

          <View className="flex-row items-center gap-1">
            <Calendar size={12} color="#707975" />
            <Text style={{ fontSize: 11, color: "#707975" }}>{dateLabel}</Text>
          </View>
        </View>

        {/* Row 2: Category Pill + Job Title */}
        <View style={{ gap: 6 }}>
          <View
            style={{
              alignSelf: "flex-start",
              paddingHorizontal: 8,
              paddingVertical: 3,
              borderRadius: 8,
              backgroundColor: "rgba(15, 139, 141, 0.1)",
              borderWidth: 1,
              borderColor: "rgba(15, 139, 141, 0.2)",
            }}
          >
            <Text
              style={{
                fontSize: 10,
                fontWeight: "800",
                color: "#00372c",
                letterSpacing: 0.5,
              }}
            >
              {catLabel}
            </Text>
          </View>
          <Text
            style={{ fontSize: 15, fontWeight: "800", color: "#1a1c1b" }}
            numberOfLines={2}
          >
            {item.title}
          </Text>
        </View>

        {/* Row 3: Emerald Earnings Highlight Box */}
        <View
          style={[
            {
              backgroundColor: "#eefaf4",
              borderRadius: 14,
              borderWidth: 1,
              borderColor: "#a7f3d0",
              padding: 12,
              gap: 4,
            },
            Shadows.innerCard,
          ]}
        >
          <View className="flex-row items-center gap-2">
            <Text
              style={{
                fontSize: 10,
                fontWeight: "800",
                color: "#065F46",
                letterSpacing: 0.5,
              }}
            >
              {hasRepair ? "VISIT + REPAIR" : "VISIT CHARGE"}
            </Text>
            <View
              style={{
                paddingHorizontal: 6,
                paddingVertical: 2,
                borderRadius: 5,
                backgroundColor: hasRepair ? "#D1FAE5" : "#f4f4f2",
                borderWidth: 1,
                borderColor: hasRepair ? "#A7F3D0" : "#c0c8c4",
              }}
            >
              <Text
                style={{
                  fontSize: 9,
                  fontWeight: "800",
                  color: hasRepair ? "#065F46" : "#404945",
                }}
              >
                {hasRepair ? "REPAIR DONE" : "VISIT ONLY"}
              </Text>
            </View>
          </View>
          <Text style={{ fontSize: 19, fontWeight: "900", color: "#064E3B" }}>
            {formatRs(grossTotal)}
          </Text>
        </View>

        {/* Row 4: Customer Rating Bar */}
        <View
          style={[
            {
              backgroundColor: "#f9f9f7",
              borderRadius: 12,
              borderWidth: 1,
              borderColor: "#f4f4f2",
              padding: 10,
              gap: 6,
            },
            Shadows.innerCard,
          ]}
        >
          <View className="flex-row items-center justify-between">
            <View className="flex-row items-center gap-0.5">
              {[0, 1, 2, 3, 4].map((i) => (
                <Star
                  key={i}
                  size={12}
                  color={i < Math.floor(reviewRating) ? "#fcaa33" : "#c0c8c4"}
                  fill={i < Math.floor(reviewRating) ? "#fcaa33" : "transparent"}
                />
              ))}
              <Text
                style={{
                  fontSize: 11,
                  fontWeight: "700",
                  color: "#404945",
                  marginLeft: 4,
                }}
              >
                {reviewRating.toFixed(1)}
              </Text>
            </View>
            <Text style={{ fontSize: 11, color: "#707975" }} numberOfLines={1}>
              {item.customer?.name || "Customer"}
            </Text>
          </View>
          {item.customerReview?.comment ? (
            <Text style={{ fontSize: 11, color: "#404945", fontStyle: "italic" }}>
              &quot;{item.customerReview.comment}&quot;
            </Text>
          ) : null}
        </View>

        {/* Row 5: Footer View Receipt */}
        <View
          style={{
            borderTopWidth: 1,
            borderTopColor: "#f4f4f2",
            paddingTop: 10,
            flexDirection: "row",
            justifyContent: "flex-end",
          }}
        >
          <Pressable
            onPress={() => setInvoiceJob(item)}
            style={[
              {
                flexDirection: "row",
                alignItems: "center",
                gap: 6,
                backgroundColor: "#f4f4f2",
                paddingHorizontal: 14,
                paddingVertical: 8,
                borderRadius: 12,
              },
              Shadows.innerCard,
            ]}
          >
            <FileText size={14} color="#00372c" />
            <Text style={{ fontSize: 12, fontWeight: "700", color: "#1a1c1b" }}>
              View Receipt
            </Text>
          </Pressable>
        </View>
      </Pressable>
    );
  };

  return (
    <SafeAreaView className="flex-1 bg-white" edges={["top"]}>
      {/* Shared DashboardHeader matching Reference Image pixel-by-pixel */}
      <View className="flex-row items-center justify-between px-4 py-2">
        <Pressable
          onPress={() => setDrawerOpen(true)}
          hitSlop={8}
          className="h-9 w-9 items-center justify-center rounded-xl"
        >
          <Menu size={20} color="#404945" />
        </Pressable>
        <Text className="flex-1 text-center text-xl font-extrabold text-[#002018]">
          My Jobs
        </Text>
        <View className="h-9 w-9" />
      </View>

      {/* Tabs: Upcoming Jobs | Past Jobs matching Reference Image */}
      <View
        style={{
          marginHorizontal: 16,
          marginTop: 4,
          padding: 0,
          backgroundColor: "#f4f4f2",
          borderRadius: 16,
          borderWidth: 1,
          borderColor: "rgba(226, 232, 240, 0.8)",
          flexDirection: "row",
          overflow: "hidden",
        }}
      >
        {(
          [
            { key: "upcoming", label: "Upcoming Jobs", count: activeJobs.length },
            { key: "past", label: "Past Jobs", count: historyJobs.length },
          ] as const
        ).map((t) => {
          const active = tab === t.key;
          return (
            <Pressable
              key={t.key}
              onPress={() => setTab(t.key)}
              style={{
                flex: 1,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                gap: 6,
                paddingVertical: 12,
                paddingHorizontal: 10,
                backgroundColor: active ? "#002018" : "transparent",
              }}
            >
              {t.key === "upcoming" ? (
                <Calendar size={16} color={active ? "#FFFFFF" : "#404945"} />
              ) : (
                <CheckCircle2 size={16} color={active ? "#FFFFFF" : "#404945"} />
              )}
              <Text
                style={{
                  fontSize: 13,
                  fontWeight: "800",
                  color: active ? "#FFFFFF" : "#404945",
                }}
                numberOfLines={1}
              >
                {t.label}
              </Text>
              <View
                style={{
                  paddingHorizontal: 7,
                  paddingVertical: 2,
                  borderRadius: 999,
                  backgroundColor: active
                    ? "rgba(45, 212, 191, 0.25)"
                    : "#c0c8c4",
                }}
              >
                <Text
                  style={{
                    fontSize: 10.5,
                    fontWeight: "900",
                    color: active ? "#9fd1c1" : "#404945",
                  }}
                >
                  {t.count}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>

      {(tab === "upcoming" ? loadingActive : loadingHistory) ? (
        <LoadingState label="Loading jobs..." />
      ) : (
        <FlatList
          data={rows}
          keyExtractor={(item, idx) => `${item.id}-${idx}`}
          contentContainerClassName="p-4 pb-10"
          renderItem={({ item }) =>
            tab === "upcoming" ? renderUpcomingCard(item) : renderPastCard(item)
          }
          refreshControl={
            <RefreshControl
              refreshing={tab === "upcoming" ? refetchingActive : refetchingHistory}
              onRefresh={() => {
                if (tab === "upcoming") void refetchActive();
                else void refetchHistory();
              }}
              tintColor="#00372c"
            />
          }
          ListEmptyComponent={
            <View
              style={[
                {
                  backgroundColor: "#FFFFFF",
                  borderRadius: 24,
                  borderWidth: 1,
                  borderColor: "rgba(226, 232, 240, 0.8)",
                  paddingVertical: 40,
                  paddingHorizontal: 24,
                  alignItems: "center",
                  gap: 8,
                },
                Shadows.subtleCard,
              ]}
            >
              {tab === "upcoming" ? (
                <Calendar size={32} color="#c0c8c4" />
              ) : (
                <CheckCircle2 size={32} color="#c0c8c4" />
              )}
              <Text
                style={{
                  fontSize: 14,
                  fontWeight: "700",
                  color: "#404945",
                  marginTop: 4,
                }}
              >
                {tab === "upcoming" ? "No Upcoming Visits" : "No Completed Jobs Yet"}
              </Text>
              <Text
                style={{
                  fontSize: 12,
                  color: "#404945",
                  textAlign: "center",
                  lineHeight: 18,
                  maxWidth: 280,
                }}
              >
                {tab === "upcoming"
                  ? "You do not have any upcoming scheduled visits. Submit visit offers on available jobs to schedule new appointments."
                  : "Your past completed jobs, earnings breakdown, and customer ratings will be displayed here."}
              </Text>
            </View>
          }
        />
      )}

      <WorkerInvoiceModal
        visible={Boolean(invoiceJob)}
        job={invoiceJob}
        onClose={() => setInvoiceJob(null)}
      />

      <WorkerDrawer visible={drawerOpen} onClose={() => setDrawerOpen(false)} />
    </SafeAreaView>
  );
}
