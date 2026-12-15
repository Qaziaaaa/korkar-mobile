import React, { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import * as Linking from "expo-linking";
import { useRouter } from "expo-router";
import {
  Calendar,
  CheckCircle2,
  FileText,
  MapPin,
  Menu,
  MessageSquare,
  Phone,
  Settings,
  ShieldCheck,
  Star,
  Zap,
} from "lucide-react-native";
import { FlatList, Pressable, RefreshControl, Text, View } from "react-native";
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

  const renderUpcomingCard = (item: WorkerJobItem) => {
    const stepIdx = getProgressStepIndex(item.status);
    const visitFee = item.lockedVisitCharge ?? item.visitCharge ?? item.estimatedBudget ?? 500;
    const isUrgent =
      ["URGENT", "EMERGENCY", "HIGH", "IMMEDIATE"].includes(
        (item.urgency || "").toUpperCase()
      ) || (item.timing || "").toUpperCase() === "IMMEDIATE";
    const isAcceptedOnly = (item.status || "").toUpperCase() === "ACCEPTED";

    return (
      <Pressable
        onPress={() => router.push(`/(worker)/jobs/${item.id}`)}
        className="mb-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm gap-3"
      >
        <View className="flex-row items-center justify-between">
          <View className="flex-row items-center gap-1.5">
            <Badge label={formatOrderCode(item.orderCode || item.id)} tone="neutral" />
            <Badge label={item.category?.name || "Service"} tone="teal" />
            {isUrgent ? (
              <View className="flex-row items-center gap-0.5 rounded-full bg-amber-100 px-2 py-0.5">
                <Zap size={10} color="#D97706" />
                <Text className="text-[10px] font-bold text-amber-800">Immediate</Text>
              </View>
            ) : null}
          </View>
          <Text className="text-xs font-extrabold text-[#0F8B8D]">
            Visit {formatRs(visitFee)}
          </Text>
        </View>

        <Text className="text-base font-extrabold text-[#123B5D]" numberOfLines={2}>
          {item.title}
        </Text>

        <View className="gap-1.5">
          <View className="flex-row gap-1">
            {JOURNEY_STEPS.map((label, idx) => (
              <View key={label} className="flex-1 gap-1">
                <View
                  className={`h-1.5 rounded-full ${
                    idx <= stepIdx ? "bg-[#0F8B8D]" : "bg-slate-200"
                  }`}
                />
                <Text
                  numberOfLines={1}
                  className={`text-center text-[9px] font-bold ${
                    idx <= stepIdx ? "text-[#0F8B8D]" : "text-slate-400"
                  }`}
                >
                  {label}
                </Text>
              </View>
            ))}
          </View>
        </View>

        <View className="flex-row items-center justify-between rounded-xl border border-slate-100 bg-slate-50 p-2.5">
          <View className="flex-row items-center gap-2 flex-1">
            <Avatar
              uri={resolveWorkerMediaUrl(item.customer?.avatarUrl)}
              name={item.customer?.name || "Customer"}
              size={32}
            />
            <View className="flex-1">
              <View className="flex-row items-center gap-1">
                <Text className="text-xs font-bold text-[#123B5D]" numberOfLines={1}>
                  {item.customer?.name || "Customer"}
                </Text>
                {item.customer?.isVerified ? (
                  <ShieldCheck size={12} color="#0F8B8D" />
                ) : null}
              </View>
              <View className="flex-row items-center gap-1">
                <MapPin size={10} color="#64748B" />
                <Text className="text-[10px] text-slate-500" numberOfLines={1}>
                  {item.area || item.address || "Peshawar"}
                </Text>
              </View>
            </View>
          </View>

          <View className="flex-row items-center gap-1.5">
            {item.customer?.phone ? (
              <Pressable
                onPress={() => void Linking.openURL(`tel:${item.customer?.phone}`)}
                className="h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white"
              >
                <Phone size={14} color="#123B5D" />
              </Pressable>
            ) : null}
            <Pressable
              onPress={() => router.push(`/(worker)/chat?jobId=${item.id}`)}
              className="h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white"
            >
              <MessageSquare size={14} color="#0F8B8D" />
            </Pressable>
          </View>
        </View>

        {isAcceptedOnly ? (
          <Button
            size="sm"
            loading={startingId === item.id}
            onPress={() => void handleStartVisit(item)}
          >
            <Text className="text-xs font-bold text-white">
              Start Visit & En Route
            </Text>
            <ArrowRight size={14} color="#FFFFFF" />
          </Button>
        ) : (
          <Button
            size="sm"
            variant="outline"
            onPress={() => router.push(`/(worker)/jobs/${item.id}`)}
          >
            <Text className="text-xs font-bold text-[#123B5D]">
              Open Full Inspection Flow
            </Text>
            <ArrowRight size={14} color="#123B5D" />
          </Button>
        )}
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
        style={{
          marginBottom: 14,
          borderRadius: 20,
          borderWidth: 1,
          borderColor: "rgba(226, 232, 240, 0.9)",
          backgroundColor: "#FFFFFF",
          padding: 16,
          gap: 12,
        }}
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
                backgroundColor: "#ECFDF5",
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
                backgroundColor: "#F1F5F9",
                paddingHorizontal: 8,
                paddingVertical: 3,
                borderRadius: 6,
              }}
            >
              <Text
                style={{
                  fontSize: 11,
                  fontWeight: "700",
                  color: "#64748B",
                }}
              >
                {code.startsWith("#") ? code : `#${code}`}
              </Text>
            </View>
          </View>

          <View className="flex-row items-center gap-1">
            <Calendar size={12} color="#94A3B8" />
            <Text style={{ fontSize: 11, color: "#94A3B8" }}>{dateLabel}</Text>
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
                color: "#0F8B8D",
                letterSpacing: 0.5,
              }}
            >
              {catLabel}
            </Text>
          </View>
          <Text
            style={{ fontSize: 15, fontWeight: "800", color: "#0F172A" }}
            numberOfLines={2}
          >
            {item.title}
          </Text>
        </View>

        {/* Row 3: Emerald Earnings Highlight Box */}
        <View
          style={{
            backgroundColor: "rgba(236, 253, 245, 0.7)",
            borderRadius: 14,
            borderWidth: 1,
            borderColor: "rgba(167, 243, 208, 0.65)",
            padding: 12,
            gap: 4,
          }}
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
                backgroundColor: hasRepair ? "#D1FAE5" : "#F1F5F9",
                borderWidth: 1,
                borderColor: hasRepair ? "#A7F3D0" : "#E2E8F0",
              }}
            >
              <Text
                style={{
                  fontSize: 9,
                  fontWeight: "800",
                  color: hasRepair ? "#065F46" : "#334155",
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
          style={{
            backgroundColor: "#F8FAFC",
            borderRadius: 12,
            borderWidth: 1,
            borderColor: "#F1F5F9",
            padding: 10,
            gap: 6,
          }}
        >
          <View className="flex-row items-center justify-between">
            <View className="flex-row items-center gap-0.5">
              {[0, 1, 2, 3, 4].map((i) => (
                <Star
                  key={i}
                  size={12}
                  color={i < Math.floor(reviewRating) ? "#F59E0B" : "#E2E8F0"}
                  fill={i < Math.floor(reviewRating) ? "#F59E0B" : "transparent"}
                />
              ))}
              <Text
                style={{
                  fontSize: 11,
                  fontWeight: "700",
                  color: "#334155",
                  marginLeft: 4,
                }}
              >
                {reviewRating.toFixed(1)}
              </Text>
            </View>
            <Text style={{ fontSize: 11, color: "#94A3B8" }} numberOfLines={1}>
              {item.customer?.name || "Customer"}
            </Text>
          </View>
          {item.customerReview?.comment ? (
            <Text style={{ fontSize: 11, color: "#475569", fontStyle: "italic" }}>
              &quot;{item.customerReview.comment}&quot;
            </Text>
          ) : null}
        </View>

        {/* Row 5: Footer View Receipt */}
        <View
          style={{
            borderTopWidth: 1,
            borderTopColor: "#F1F5F9",
            paddingTop: 10,
            flexDirection: "row",
            justifyContent: "flex-end",
          }}
        >
          <Pressable
            onPress={() => setInvoiceJob(item)}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 6,
              backgroundColor: "#F1F5F9",
              paddingHorizontal: 14,
              paddingVertical: 8,
              borderRadius: 12,
            }}
          >
            <FileText size={14} color="#0F8B8D" />
            <Text style={{ fontSize: 12, fontWeight: "700", color: "#1E293B" }}>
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
      <View className="flex-row items-center justify-between border-b border-slate-200 bg-white px-4 py-2.5">
        <Pressable
          onPress={() => setDrawerOpen(true)}
          hitSlop={8}
          className="p-2 rounded-xl"
        >
          <Menu size={20} color="#334155" />
        </Pressable>

        {/* Center: Offline (left) | Online (right) Segmented Pill */}
        <View
          style={{
            flexDirection: "row",
            height: 36,
            width: 148,
            alignItems: "center",
            borderRadius: 999,
            backgroundColor: "#E2E8F0",
            overflow: "hidden",
          }}
        >
          <Pressable
            onPress={() => void handleToggleOnline(false)}
            style={{
              flex: 1,
              height: 36,
              alignItems: "center",
              justifyContent: "center",
              borderRadius: 999,
              backgroundColor: !isOnline ? "#EF4444" : "transparent",
            }}
          >
            <Text
              style={{
                fontSize: 12,
                fontWeight: "800",
                color: !isOnline ? "#FFFFFF" : "#64748B",
              }}
            >
              Offline
            </Text>
          </Pressable>
          <Pressable
            onPress={() => void handleToggleOnline(true)}
            style={{
              flex: 1,
              height: 36,
              alignItems: "center",
              justifyContent: "center",
              borderRadius: 999,
              backgroundColor: isOnline ? "#16A34A" : "transparent",
            }}
          >
            <Text
              style={{
                fontSize: 12,
                fontWeight: "800",
                color: isOnline ? "#FFFFFF" : "#64748B",
              }}
            >
              Online
            </Text>
          </Pressable>
        </View>

        <Pressable
          onPress={() => router.push("/(worker)/settings")}
          hitSlop={8}
          className="p-2 rounded-xl"
        >
          <Settings size={20} color="#334155" />
        </Pressable>
      </View>

      {/* Tabs: Upcoming Jobs | Past Jobs matching Reference Image */}
      <View
        style={{
          marginHorizontal: 16,
          marginTop: 14,
          padding: 4,
          backgroundColor: "#F1F5F9",
          borderRadius: 16,
          borderWidth: 1,
          borderColor: "rgba(226, 232, 240, 0.8)",
          flexDirection: "row",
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
                paddingVertical: 10,
                paddingHorizontal: 12,
                borderRadius: 12,
                backgroundColor: active ? "#123B5D" : "transparent",
              }}
            >
              {t.key === "upcoming" ? (
                <Calendar size={15} color={active ? "#FFFFFF" : "#475569"} />
              ) : (
                <CheckCircle2 size={15} color={active ? "#FFFFFF" : "#475569"} />
              )}
              <Text
                style={{
                  fontSize: 12,
                  fontWeight: "800",
                  color: active ? "#FFFFFF" : "#475569",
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
                    : "#E2E8F0",
                }}
              >
                <Text
                  style={{
                    fontSize: 10.5,
                    fontWeight: "900",
                    color: active ? "#99F6E4" : "#334155",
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
          keyExtractor={(item) => item.id}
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
              tintColor="#0F8B8D"
            />
          }
          ListEmptyComponent={
            <View
              style={{
                backgroundColor: "#FFFFFF",
                borderRadius: 24,
                borderWidth: 1,
                borderColor: "rgba(226, 232, 240, 0.8)",
                paddingVertical: 40,
                paddingHorizontal: 24,
                alignItems: "center",
                gap: 8,
              }}
            >
              {tab === "upcoming" ? (
                <Calendar size={32} color="#CBD5E1" />
              ) : (
                <CheckCircle2 size={32} color="#CBD5E1" />
              )}
              <Text
                style={{
                  fontSize: 14,
                  fontWeight: "700",
                  color: "#334155",
                  marginTop: 4,
                }}
              >
                {tab === "upcoming" ? "No Upcoming Visits" : "No Completed Jobs Yet"}
              </Text>
              <Text
                style={{
                  fontSize: 12,
                  color: "#64748B",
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
