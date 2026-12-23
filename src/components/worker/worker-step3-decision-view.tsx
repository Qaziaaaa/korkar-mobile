import React, { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import * as Linking from "expo-linking";
import { useRouter } from "expo-router";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Headphones,
  MessageCircle,
  Phone,
  ShieldCheck,
  Wrench,
  XCircle,
} from "lucide-react-native";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { Avatar } from "@/components/ui/avatar";
import {
  completeRepairWork,
  completeWorkerJob,
  fetchMyRepairs,
  resolveWorkerMediaUrl,
  startRepairWork,
  type WorkerJobItem,
} from "@/features/worker/worker-api";
import { WORKERFIX_CONFIG } from "@/lib/config";
import { Shadows } from "@/theme/colors";
import { formatRs } from "@/lib/money";
import { getSocket } from "@/lib/socket";
import { SOCKET_EVENTS } from "@/lib/socket-events";

export function WorkerStep3DecisionView({
  job,
  onRefreshJob,
  onCompleted,
}: {
  job: WorkerJobItem;
  onRefreshJob: () => void;
  onCompleted: () => void;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { data: repairs = [], refetch: refetchRepairs } = useQuery({
    queryKey: ["worker", "repairs", "my"],
    queryFn: fetchMyRepairs,
    refetchInterval: 3000,
  });

  const repair = useMemo(
    () => repairs.find((r) => r.jobId === job.id) || null,
    [repairs, job.id]
  );

  // Real-time Socket.IO sync for customer Accept / Decline
  useEffect(() => {
    const socket = getSocket("WORKER");
    const sync = (payload?: { jobId?: string }) => {
      if (payload?.jobId && payload.jobId !== job.id) return;
      void refetchRepairs();
      onRefreshJob();
    };
    socket.on(SOCKET_EVENTS.repairApproved, sync);
    socket.on(SOCKET_EVENTS.repairRejected, sync);
    socket.on(SOCKET_EVENTS.repairUpdated, sync);
    socket.on(SOCKET_EVENTS.negotiationUpdated, sync);
    socket.on(SOCKET_EVENTS.jobStatusChanged, sync);
    return () => {
      socket.off(SOCKET_EVENTS.repairApproved, sync);
      socket.off(SOCKET_EVENTS.repairRejected, sync);
      socket.off(SOCKET_EVENTS.repairUpdated, sync);
      socket.off(SOCKET_EVENTS.negotiationUpdated, sync);
      socket.off(SOCKET_EVENTS.jobStatusChanged, sync);
    };
  }, [job.id, onRefreshJob, refetchRepairs]);

  const jobStatus = (job.status || "").toUpperCase();
  const repairStatus = (repair?.status || "").toUpperCase();

  const isDeclined =
    jobStatus === "REPAIR_DECLINED" ||
    repairStatus === "REJECTED" ||
    repairStatus === "DECLINED";
  const isInRepair =
    jobStatus === "REPAIR_IN_PROGRESS" ||
    jobStatus === "IN_PROGRESS" ||
    repairStatus === "IN_PROGRESS";
  const isApproved =
    !isInRepair &&
    !isDeclined &&
    (jobStatus === "REPAIR_APPROVED" ||
      repairStatus === "APPROVED" ||
      repairStatus === "LOCKED");
  const isAwaitingDecision = !isDeclined && !isApproved && !isInRepair;

  const agreedVisitFee =
    Number(
      job.lockedVisitCharge ?? job.suggestedVisitCharge ?? job.visitCharge ?? 500
    ) || 0;
  const repairCost =
    Number(
      repair?.lockedAmount ??
        repair?.proposedAmount ??
        repair?.repairCharge ??
        job.repairCharge ??
        0
    ) || 0;
  const totalEarning = isDeclined ? agreedVisitFee : agreedVisitFee + repairCost;

  const customerName = job.customer?.name || "Customer";
  const areaCity = [job.area || "Location", job.city || "Peshawar"].join(" · ");

  const handleStartRepair = async () => {
    if (!repair) return;
    setBusy(true);
    setError(null);
    try {
      await startRepairWork(repair.id);
      await refetchRepairs();
      onRefreshJob();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to start repair");
    } finally {
      setBusy(false);
    }
  };

  const handleCompleteJob = async () => {
    setBusy(true);
    setError(null);
    try {
      if (!isDeclined && repair) {
        await completeRepairWork(repair.id);
      }
      await completeWorkerJob(job.id);
      onCompleted();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to complete job");
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-[#f9f9f7]" edges={["top", "bottom"]}>
      {/* 1. TOP HEADER (Spacer | ● 3/3 Decision & Execution | Headphones) */}
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          backgroundColor: "#FFFFFF",
          borderBottomWidth: 1,
          borderBottomColor: "#c0c8c4",
          paddingHorizontal: 14,
          paddingVertical: 10,
        }}
      >
        <View style={{ width: 36 }} />

        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 6,
            backgroundColor: "#f4f4f2",
            borderWidth: 1,
            borderColor: "rgba(226, 232, 240, 0.85)",
            borderRadius: 999,
            paddingHorizontal: 12,
            paddingVertical: 6,
          }}
        >
          <View
            style={{
              width: 8,
              height: 8,
              borderRadius: 999,
              backgroundColor: "#00372c",
            }}
          />
          <Text style={{ fontSize: 11.5, fontWeight: "800", color: "#002018" }}>
            3/3 Decision & Execution
          </Text>
        </View>

        <Pressable
          onPress={() =>
            void Linking.openURL(`https://wa.me/${WORKERFIX_CONFIG.rawWhatsapp}`)
          }
          style={{
            width: 36,
            height: 36,
            borderRadius: 999,
            backgroundColor: "#f9f9f7",
            borderWidth: 1,
            borderColor: "#c0c8c4",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Headphones size={17} color="#002018" />
        </Pressable>
      </View>

      {/* Customer Mini Bar */}
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          backgroundColor: "#FFFFFF",
          borderBottomWidth: 1,
          borderBottomColor: "#f4f4f2",
          paddingHorizontal: 14,
          paddingVertical: 10,
          gap: 10,
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10, flex: 1 }}>
          <View
            style={{
              width: 38,
              height: 38,
              borderRadius: 999,
              backgroundColor: "#f4f4f2",
              borderWidth: 1,
              borderColor: "#c0c8c4",
              alignItems: "center",
              justifyContent: "center",
              overflow: "hidden",
            }}
          >
            {job.customer?.avatarUrl ? (
              <Avatar
                uri={resolveWorkerMediaUrl(job.customer.avatarUrl)}
                name={customerName}
                size={38}
              />
            ) : (
              <Text style={{ fontSize: 12, fontWeight: "800", color: "#002018" }}>
                {customerName.slice(0, 2).toUpperCase()}
              </Text>
            )}
          </View>
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
              <Text
                style={{ fontSize: 13, fontWeight: "800", color: "#002018" }}
                numberOfLines={1}
              >
                {customerName}
              </Text>
              <ShieldCheck size={14} color="#2a6959" />
            </View>
            <Text style={{ fontSize: 11, color: "#404945" }} numberOfLines={1}>
              {areaCity}
            </Text>
          </View>
        </View>

        <View style={{ flexDirection: "row", gap: 8 }}>
          <Pressable
            onPress={() => {
              if (job.customer?.phone) void Linking.openURL(`tel:${job.customer.phone}`);
            }}
            style={{
              width: 34,
              height: 34,
              borderRadius: 999,
              backgroundColor: "#bbeddc",
              borderWidth: 1,
              borderColor: "#A7F3D0",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Phone size={15} color="#2a6959" />
          </Pressable>
          <Pressable
            onPress={() => router.push(`/(worker)/chat?jobId=${job.id}`)}
            style={{
              width: 34,
              height: 34,
              borderRadius: 999,
              backgroundColor: "#bbeddc",
              borderWidth: 1,
              borderColor: "#9fd1c1",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <MessageCircle size={15} color="#00372c" />
          </Pressable>
        </View>
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 36 }}>
        {/* Status & Decision Card */}
        <View
          style={[
            {
              borderRadius: 24,
              borderWidth: 1,
              borderColor: "#c0c8c4",
              backgroundColor: "#FFFFFF",
              padding: 18,
              gap: 16,
            },
            Shadows.subtleCard,
          ]}
        >
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              borderBottomWidth: 1,
              borderBottomColor: "#f4f4f2",
              paddingBottom: 12,
              gap: 8,
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flex: 1 }}>
              {isAwaitingDecision ? (
                <Clock size={18} color="#fcaa33" />
              ) : isDeclined ? (
                <XCircle size={18} color="#ba1a1a" />
              ) : (
                <CheckCircle2 size={18} color="#059669" />
              )}
              <Text
                style={{ flex: 1, fontSize: 13.5, fontWeight: "800", color: "#1a1c1b" }}
                numberOfLines={1}
              >
                {isAwaitingDecision
                  ? "Quotation Sent — Awaiting Customer"
                  : isDeclined
                  ? "Customer Declined Repair"
                  : isInRepair
                  ? "Repair Work In Progress"
                  : "Quotation Approved"}
              </Text>
            </View>

            <View
              style={{
                paddingHorizontal: 10,
                paddingVertical: 4,
                borderRadius: 999,
                borderWidth: 1,
                backgroundColor: isAwaitingDecision
                  ? "#ffddb7"
                  : isDeclined
                  ? "#ffdad6"
                  : "#bbeddc",
                borderColor: isAwaitingDecision
                  ? "#ffb95d"
                  : isDeclined
                  ? "#ffdad6"
                  : "#A7F3D0",
              }}
            >
              <Text
                style={{
                  fontSize: 10.5,
                  fontWeight: "900",
                  color: isAwaitingDecision
                    ? "#6b4200"
                    : isDeclined
                    ? "#93000a"
                    : "#047857",
                }}
              >
                {isAwaitingDecision
                  ? "PENDING"
                  : isDeclined
                  ? "VISIT ONLY"
                  : "APPROVED"}
              </Text>
            </View>
          </View>

          {isAwaitingDecision ? (
            <View
              style={{
                borderRadius: 16,
                backgroundColor: "rgba(255, 251, 235, 0.85)",
                borderWidth: 1,
                borderColor: "rgba(253, 230, 138, 0.9)",
                padding: 14,
                flexDirection: "row",
                alignItems: "flex-start",
                gap: 10,
              }}
            >
              <Clock size={18} color="#855400" />
              <View style={{ flex: 1, gap: 4 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                  <Text style={{ fontSize: 13.5, fontWeight: "800", color: "#451A03" }}>
                    Awaiting Customer Approval
                  </Text>
                  <View
                    style={{
                      borderRadius: 999,
                      backgroundColor: "rgba(253, 230, 138, 0.7)",
                      paddingHorizontal: 8,
                      paddingVertical: 2,
                    }}
                  >
                    <Text style={{ fontSize: 9.5, fontWeight: "900", color: "#78350F" }}>
                      PENDING
                    </Text>
                  </View>
                </View>
                <Text style={{ fontSize: 12, color: "#78350F", lineHeight: 18 }}>
                  The repair quote has been dispatched in real-time to the
                  customer&apos;s portal. The customer alone must choose to Accept or
                  Decline before work can begin.
                </Text>
              </View>
            </View>
          ) : isApproved || isInRepair ? (
            <View
              style={{
                borderRadius: 16,
                backgroundColor: "rgba(236, 253, 245, 0.85)",
                borderWidth: 1,
                borderColor: "rgba(167, 243, 208, 0.9)",
                padding: 14,
                flexDirection: "row",
                alignItems: "flex-start",
                gap: 10,
              }}
            >
              <CheckCircle2 size={18} color="#059669" />
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={{ fontSize: 13.5, fontWeight: "800", color: "#064E3B" }}>
                  Customer Approved the Repair
                </Text>
                <Text style={{ fontSize: 12, color: "#065F46", lineHeight: 18 }}>
                  {isInRepair
                    ? "Repair work is in progress. Once completed, proceed with job completion below."
                    : "The customer has accepted the quotation. You may now start the repair work."}
                </Text>
              </View>
            </View>
          ) : null}
        </View>

        {/* FINANCIAL SUMMARY Card */}
        <View
          style={[
            {
              borderRadius: 24,
              backgroundColor: "#f9f9f7",
              borderWidth: 1,
              borderColor: "rgba(226, 232, 240, 0.85)",
              padding: 18,
              gap: 10,
            },
            Shadows.subtleCard,
          ]}
        >
          <Text
            style={{
              fontSize: 11.5,
              fontWeight: "900",
              color: "#1a1c1b",
              letterSpacing: 0.6,
            }}
          >
            FINANCIAL SUMMARY
          </Text>

          <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
            <Text style={{ fontSize: 12.5, color: "#404945" }}>
              Diagnostic Visit Fee
            </Text>
            <Text style={{ fontSize: 12.5, fontWeight: "800", color: "#1a1c1b" }}>
              {formatRs(agreedVisitFee)}
            </Text>
          </View>

          <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
            <Text style={{ fontSize: 12.5, color: "#404945" }}>Repair Cost</Text>
            <Text
              style={{
                fontSize: 12.5,
                fontWeight: "800",
                color: isDeclined ? "#707975" : "#1a1c1b",
                textDecorationLine: isDeclined ? "line-through" : "none",
              }}
            >
              {formatRs(repairCost)}
              {isDeclined ? " (Declined)" : ""}
            </Text>
          </View>

          <View
            style={{
              borderTopWidth: 1,
              borderTopColor: "#c0c8c4",
              paddingTop: 10,
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <Text style={{ fontSize: 14, fontWeight: "900", color: "#002018" }}>
              Total Earning
            </Text>
            <Text style={{ fontSize: 17, fontWeight: "900", color: "#00372c" }}>
              {formatRs(totalEarning)}
            </Text>
          </View>
        </View>

        {isDeclined ? (
          <View
            style={[
              {
                borderRadius: 16,
                backgroundColor: "#ffddb7",
                borderWidth: 1,
                borderColor: "#ffb95d",
                padding: 14,
                gap: 4,
              },
              Shadows.innerCard,
            ]}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <AlertTriangle size={15} color="#6b4200" />
              <Text style={{ fontSize: 12.5, fontWeight: "800", color: "#78350F" }}>
                Customer chose not to proceed with repair.
              </Text>
            </View>
            <Text style={{ fontSize: 12, color: "#653e00" }}>
              You will receive the full agreed diagnostic visit fee of{" "}
              {formatRs(agreedVisitFee)}.
            </Text>
          </View>
        ) : null}

        {error ? (
          <View className="flex-row items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3">
            <AlertCircle size={15} color="#ba1a1a" />
            <Text className="flex-1 text-xs font-medium text-rose-700">{error}</Text>
          </View>
        ) : null}

        {/* ACTION CTA */}
        {isAwaitingDecision ? (
          <View
            style={{
              borderRadius: 16,
              backgroundColor: "#c0c8c4",
              height: 52,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
            }}
          >
            <Clock size={16} color="#707975" />
            <Text style={{ fontSize: 14, fontWeight: "800", color: "#707975" }}>
              Waiting for Customer Approval...
            </Text>
          </View>
        ) : (
          <View style={[{ borderRadius: 16 }, Shadows.primaryButton]}>
            <Pressable
              disabled={busy}
              onPress={() =>
                void (isApproved ? handleStartRepair() : handleCompleteJob())
              }
              style={{
                borderRadius: 16,
                overflow: "hidden",
                height: 54,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: isInRepair ? "#059669" : "#002018",
                opacity: busy ? 0.8 : 1,
              }}
            >
              <Svg
                width="100%"
                height="100%"
                style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
              >
                <Defs>
                  <LinearGradient id="step3Grad" x1="0%" y1="0%" x2="100%" y2="0%">
                    <Stop
                      offset="0%"
                      stopColor={isInRepair ? "#059669" : "#002018"}
                    />
                    <Stop
                      offset="100%"
                      stopColor={isInRepair ? "#38675a" : "#00372c"}
                    />
                  </LinearGradient>
                </Defs>
                <Rect x="0" y="0" width="100%" height="100%" fill="url(#step3Grad)" />
              </Svg>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                {busy ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : isApproved ? (
                  <Wrench size={16} color="#9fd1c1" />
                ) : (
                  <CheckCircle2 size={18} color="#9fd1c1" />
                )}
                <Text style={{ fontSize: 15, fontWeight: "800", color: "#FFFFFF" }}>
                  {isDeclined
                    ? `Settle Visit Fee (${formatRs(agreedVisitFee)}) & Close Job`
                    : isApproved
                    ? "Start Repair Work"
                    : "Complete Repair & Settle Invoice"}
                </Text>
              </View>
            </Pressable>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

