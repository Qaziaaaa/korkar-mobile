import React, { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import {
  Briefcase,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Menu,
  Settings,
  TrendingUp,
} from "lucide-react-native";
import { Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { LoadingState } from "@/components/ui/states";
import { WorkerDrawer } from "@/components/worker/worker-drawer";
import {
  fetchWorkerEarnings,
  fetchWorkerMe,
  setWorkerAvailability,
} from "@/features/worker/worker-api";
import { formatRs } from "@/lib/money";
import { formatOrderCode } from "@/lib/order-code";
import { getSocket } from "@/lib/socket";
import { SOCKET_EVENTS } from "@/lib/socket-events";

type PeriodType = "day" | "week" | "month";

function getPeriodDetails(period: PeriodType, offset: number) {
  const now = new Date();
  const baseDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  if (period === "day") {
    const targetDate = new Date(baseDate);
    targetDate.setDate(baseDate.getDate() + offset);
    const isToday = offset === 0;
    const dateStr = targetDate.toLocaleDateString("en-GB", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
    const label = isToday ? `${dateStr} (Today)` : dateStr;

    const start = new Date(targetDate);
    start.setHours(0, 0, 0, 0);
    const end = new Date(targetDate);
    end.setHours(23, 59, 59, 999);
    return { label, start, end };
  }

  if (period === "week") {
    const endDate = new Date(baseDate);
    endDate.setDate(baseDate.getDate() + offset * 7);
    const startDate = new Date(endDate);
    startDate.setDate(endDate.getDate() - 6);

    const startStr = startDate.toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
    });
    const endStr = endDate.toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
    const label = `${startStr} – ${endStr}`;

    const start = new Date(startDate);
    start.setHours(0, 0, 0, 0);
    const end = new Date(endDate);
    end.setHours(23, 59, 59, 999);
    return { label, start, end };
  }

  const targetDate = new Date(baseDate.getFullYear(), baseDate.getMonth() + offset, 1);
  const label = targetDate.toLocaleDateString("en-GB", {
    month: "long",
    year: "numeric",
  });
  const start = new Date(targetDate.getFullYear(), targetDate.getMonth(), 1);
  start.setHours(0, 0, 0, 0);
  const end = new Date(
    targetDate.getFullYear(),
    targetDate.getMonth() + 1,
    0,
    23,
    59,
    59,
    999
  );
  return { label, start, end };
}

export default function WorkerEarningsScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [period, setPeriod] = useState<PeriodType>("day");
  const [offset, setOffset] = useState<number>(0);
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

  const { data, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ["worker", "earnings"],
    queryFn: fetchWorkerEarnings,
  });

  useEffect(() => {
    const socket = getSocket("WORKER");
    const refresh = () => {
      void queryClient.invalidateQueries({ queryKey: ["worker", "earnings"] });
    };
    socket.on(SOCKET_EVENTS.walletEarningsRecorded, refresh);
    socket.on(SOCKET_EVENTS.jobStatusChanged, refresh);
    return () => {
      socket.off(SOCKET_EVENTS.walletEarningsRecorded, refresh);
      socket.off(SOCKET_EVENTS.jobStatusChanged, refresh);
    };
  }, [queryClient]);

  const { label: periodLabel, start, end } = useMemo(
    () => getPeriodDetails(period, offset),
    [period, offset]
  );

  const filteredRecords = useMemo(() => {
    const raw = data?.records ?? [];
    return raw
      .map((r) => ({
        id: r.id || r.jobId,
        jobId: formatOrderCode(r.orderCode || r.jobId),
        jobTitle: r.jobTitle || "Completed Service",
        category: r.category || "Service",
        amount: r.grossAmount ?? r.amount ?? 0,
        dateObj: r.date ? new Date(r.date) : new Date(),
      }))
      .filter((rec) => {
        const t = rec.dateObj.getTime();
        return t >= start.getTime() && t <= end.getTime();
      });
  }, [data?.records, start, end]);

  const totalIncome = useMemo(
    () => filteredRecords.reduce((sum, item) => sum + item.amount, 0),
    [filteredRecords]
  );

  const handlePeriodChange = (next: PeriodType) => {
    setPeriod(next);
    setOffset(0);
  };

  const handlePrev = () => setOffset((p) => p - 1);
  const handleNext = () => {
    if (offset < 0) setOffset((p) => p + 1);
  };

  return (
    <SafeAreaView className="flex-1 bg-white" edges={["top"]}>
      {/* Shared DashboardHeader */}
      <View className="flex-row items-center justify-between border-b border-slate-200 bg-white px-4 py-2.5">
        <Pressable
          onPress={() => setDrawerOpen(true)}
          hitSlop={8}
          className="p-2 rounded-xl"
        >
          <Menu size={20} color="#334155" />
        </Pressable>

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

      {isLoading ? (
        <LoadingState label="Loading earnings statement..." />
      ) : (
        <ScrollView
          contentContainerStyle={{ padding: 16, gap: 20, paddingBottom: 36 }}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={() => void refetch()}
              tintColor="#0F8B8D"
            />
          }
        >
          {/* Hero Total Income Card (Exact Navy -> Teal gradient) */}
          <View
            style={{
              borderRadius: 20,
              overflow: "hidden",
              borderWidth: 1,
              borderColor: "rgba(15, 139, 141, 0.25)",
              backgroundColor: "#123B5D",
              position: "relative",
            }}
          >
            <Svg
              width="100%"
              height="100%"
              style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
            >
              <Defs>
                <LinearGradient id="earningsHeroGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                  <Stop offset="0%" stopColor="#123B5D" />
                  <Stop offset="55%" stopColor="#0F6C79" />
                  <Stop offset="100%" stopColor="#0F8B8D" />
                </LinearGradient>
              </Defs>
              <Rect x="0" y="0" width="100%" height="100%" fill="url(#earningsHeroGrad)" />
            </Svg>

            <View style={{ padding: 20, gap: 18, alignItems: "center" }}>
              {/* Row 1: Period Selector Chips + Calendar Reset Button */}
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <View
                  style={{
                    flexDirection: "row",
                    backgroundColor: "rgba(255, 255, 255, 0.15)",
                    borderRadius: 12,
                    borderWidth: 1,
                    borderColor: "rgba(255, 255, 255, 0.2)",
                    padding: 4,
                  }}
                >
                  {(["day", "week", "month"] as PeriodType[]).map((p) => {
                    const active = period === p;
                    return (
                      <Pressable
                        key={p}
                        onPress={() => handlePeriodChange(p)}
                        style={{
                          paddingHorizontal: 14,
                          paddingVertical: 6,
                          borderRadius: 8,
                          backgroundColor: active ? "#FFFFFF" : "transparent",
                        }}
                      >
                        <Text
                          style={{
                            fontSize: 12,
                            fontWeight: active ? "700" : "600",
                            color: active ? "#123B5D" : "#FFFFFF",
                            textTransform: "capitalize",
                          }}
                        >
                          {p}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <Pressable
                  onPress={() => {
                    setPeriod("day");
                    setOffset(0);
                  }}
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: 12,
                    backgroundColor: "rgba(255, 255, 255, 0.15)",
                    borderWidth: 1,
                    borderColor: "rgba(255, 255, 255, 0.2)",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Calendar size={16} color="#FFFFFF" />
                </Pressable>
              </View>

              {/* Row 2: Period Date Navigator */}
              <View
                style={{
                  width: "100%",
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  backgroundColor: "rgba(255, 255, 255, 0.15)",
                  borderRadius: 12,
                  borderWidth: 1,
                  borderColor: "rgba(255, 255, 255, 0.2)",
                  paddingHorizontal: 10,
                  paddingVertical: 8,
                }}
              >
                <Pressable onPress={handlePrev} style={{ padding: 4 }}>
                  <ChevronLeft size={18} color="#FFFFFF" />
                </Pressable>
                <Text
                  style={{ fontSize: 12.5, fontWeight: "700", color: "#FFFFFF" }}
                  numberOfLines={1}
                >
                  {periodLabel}
                </Text>
                <Pressable
                  onPress={handleNext}
                  disabled={offset >= 0}
                  style={{ padding: 4, opacity: offset >= 0 ? 0.3 : 1 }}
                >
                  <ChevronRight size={18} color="#FFFFFF" />
                </Pressable>
              </View>

              {/* Row 3: Total Income Display */}
              <View style={{ alignItems: "center", paddingTop: 2 }}>
                <Text
                  style={{
                    fontSize: 11,
                    fontWeight: "700",
                    color: "#E2E8F0",
                    letterSpacing: 0.8,
                  }}
                >
                  TOTAL INCOME
                </Text>
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "baseline",
                    gap: 6,
                    marginTop: 4,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 36,
                      fontWeight: "900",
                      color: "#FFFFFF",
                      letterSpacing: -0.5,
                    }}
                  >
                    {formatRs(totalIncome)}
                  </Text>
                  <Text style={{ fontSize: 12, fontWeight: "600", color: "#E2E8F0" }}>
                    PKR
                  </Text>
                </View>
              </View>
            </View>
          </View>

          {/* Bottom Section: Earnings by Job */}
          <View style={{ gap: 12 }}>
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                paddingHorizontal: 4,
              }}
            >
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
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
                  <TrendingUp size={15} color="#0F8B8D" />
                </View>
                <Text style={{ fontSize: 14, fontWeight: "700", color: "#123B5D" }}>
                  Earnings by Job
                </Text>
              </View>

              <View
                style={{
                  borderRadius: 999,
                  borderWidth: 1,
                  borderColor: "#E2E8F0",
                  backgroundColor: "#FFFFFF",
                  paddingHorizontal: 10,
                  paddingVertical: 3,
                }}
              >
                <Text style={{ fontSize: 11.5, fontWeight: "600", color: "#475569" }}>
                  {filteredRecords.length}{" "}
                  {filteredRecords.length === 1 ? "Job" : "Jobs"}
                </Text>
              </View>
            </View>

            {filteredRecords.length === 0 ? (
              <View
                style={{
                  borderRadius: 16,
                  borderWidth: 1,
                  borderColor: "#E2E8F0",
                  backgroundColor: "#FFFFFF",
                  paddingVertical: 34,
                  paddingHorizontal: 24,
                  alignItems: "center",
                  gap: 6,
                }}
              >
                <Briefcase size={36} color="#CBD5E1" />
                <Text
                  style={{
                    fontSize: 14,
                    fontWeight: "700",
                    color: "#123B5D",
                    marginTop: 4,
                  }}
                >
                  No Earnings for this Period
                </Text>
                <Text
                  style={{
                    fontSize: 12,
                    color: "#64748B",
                    textAlign: "center",
                    lineHeight: 18,
                  }}
                >
                  Use the arrows above to view earnings for other dates.
                </Text>
              </View>
            ) : (
              <View style={{ gap: 10 }}>
                {filteredRecords.map((item) => (
                  <View
                    key={item.id}
                    style={{
                      borderRadius: 14,
                      borderWidth: 1,
                      borderColor: "rgba(226, 232, 240, 0.85)",
                      backgroundColor: "#FFFFFF",
                      padding: 14,
                      flexDirection: "row",
                      alignItems: "flex-start",
                      justifyContent: "space-between",
                      gap: 12,
                    }}
                  >
                    <View style={{ flex: 1, gap: 4 }}>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                        <View
                          style={{
                            backgroundColor: "#123B5D",
                            borderRadius: 6,
                            paddingHorizontal: 8,
                            paddingVertical: 2,
                          }}
                        >
                          <Text
                            style={{
                              fontSize: 10.5,
                              fontWeight: "700",
                              color: "#FFFFFF",
                            }}
                          >
                            {item.jobId}
                          </Text>
                        </View>
                        <Text style={{ fontSize: 12, fontWeight: "500", color: "#64748B" }}>
                          {item.category}
                        </Text>
                      </View>
                      <Text
                        style={{ fontSize: 14, fontWeight: "700", color: "#123B5D" }}
                        numberOfLines={1}
                      >
                        {item.jobTitle}
                      </Text>
                      <Text style={{ fontSize: 11, color: "#94A3B8" }}>
                        {item.dateObj.toLocaleDateString("en-GB", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </Text>
                    </View>

                    <Text style={{ fontSize: 16, fontWeight: "900", color: "#059669" }}>
                      + {formatRs(item.amount)}
                    </Text>
                  </View>
                ))}
              </View>
            )}
          </View>
        </ScrollView>
      )}

      <WorkerDrawer visible={drawerOpen} onClose={() => setDrawerOpen(false)} />
    </SafeAreaView>
  );
}
