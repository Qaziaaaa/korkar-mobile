import React, { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { AlertCircle, CheckCircle2, Lock, XCircle } from "lucide-react-native";
import { ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ScreenHeader } from "@/components/ui/screen-header";
import { LoadingState } from "@/components/ui/states";
import {
  acceptRepairOffer,
  counterRepairOffer,
  fetchMyRepairs,
  fetchWorkerJobDetail,
  rejectRepairOffer,
  requestRepairRevision,
  submitRepairEstimate,
} from "@/features/worker/worker-api";
import { formatRs } from "@/lib/money";
import { getSocket } from "@/lib/socket";
import { SOCKET_EVENTS } from "@/lib/socket-events";

export default function WorkerNegotiationScreen() {
  const { jobId } = useLocalSearchParams<{ jobId: string }>();
  const router = useRouter();
  const [quote, setQuote] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { data: job } = useQuery({
    queryKey: ["worker", "job", jobId],
    queryFn: () => fetchWorkerJobDetail(jobId!),
    enabled: Boolean(jobId),
  });

  const {
    data: repairs = [],
    isLoading,
    refetch,
  } = useQuery({
    queryKey: ["worker", "repairs", "my"],
    queryFn: fetchMyRepairs,
  });

  const repair = useMemo(
    () => repairs.find((r) => r.jobId === jobId) || null,
    [repairs, jobId]
  );

  useEffect(() => {
    const socket = getSocket("WORKER");
    const refresh = () => void refetch();
    socket.on(SOCKET_EVENTS.negotiationUpdated, refresh);
    socket.on(SOCKET_EVENTS.repairUpdated, refresh);
    socket.on(SOCKET_EVENTS.offerCounter, refresh);
    socket.on(SOCKET_EVENTS.repairApproved, refresh);
    socket.on(SOCKET_EVENTS.repairRejected, refresh);
    return () => {
      socket.off(SOCKET_EVENTS.negotiationUpdated, refresh);
      socket.off(SOCKET_EVENTS.repairUpdated, refresh);
      socket.off(SOCKET_EVENTS.offerCounter, refresh);
      socket.off(SOCKET_EVENTS.repairApproved, refresh);
      socket.off(SOCKET_EVENTS.repairRejected, refresh);
    };
  }, [refetch]);

  const handleAction = async (
    action: "propose" | "accept" | "reject" | "counter" | "revision"
  ) => {
    setError(null);
    const amount = Number(quote);
    if ((action === "propose" || action === "counter" || action === "revision") && (!amount || amount <= 0)) {
      setError("Enter a valid repair amount in PKR.");
      return;
    }

    setBusy(true);
    try {
      if (action === "propose") {
        await submitRepairEstimate(job?.visitId || jobId!, {
          description: notes.trim() || "Repair & parts estimate",
          amount,
        });
      } else if (repair) {
        if (action === "accept") {
          await acceptRepairOffer(repair.id);
          router.replace(`/(worker)/jobs/${jobId}/repair`);
          return;
        }
        if (action === "reject") {
          await rejectRepairOffer(repair.id, notes.trim() || undefined);
        } else if (action === "counter") {
          await counterRepairOffer(repair.id, {
            amount,
            note: notes.trim() || undefined,
          });
        } else if (action === "revision") {
          await requestRepairRevision(repair.id, {
            amount,
            reason: notes.trim() || "Updated repair scope",
          });
        }
      }
      setQuote("");
      setNotes("");
      await refetch();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update negotiation");
    } finally {
      setBusy(false);
    }
  };

  if (isLoading) {
    return (
      <SafeAreaView className="flex-1 bg-[#F8FAFC]" edges={["top"]}>
        <ScreenHeader title="Repair Negotiation" showBack />
        <LoadingState label="Loading negotiation history..." />
      </SafeAreaView>
    );
  }

  const currentAmount =
    repair?.lockedAmount ?? repair?.proposedAmount ?? repair?.repairCharge ?? 0;
  const st = (repair?.status || "").toUpperCase();
  const isLocked = st === "APPROVED" || st === "LOCKED" || st === "IN_PROGRESS";

  return (
    <SafeAreaView className="flex-1 bg-[#F8FAFC]" edges={["top"]}>
      <ScreenHeader
        title="Repair Negotiation"
        subtitle={
          repair
            ? `Round ${repair.currentRound ?? 1} of ${repair.maxRounds ?? 5}`
            : "Send Estimate"
        }
        showBack
      />
      <ScrollView contentContainerClassName="p-4 gap-4 pb-10">
        {repair ? (
          <Card className="gap-3">
            <View className="flex-row items-center justify-between">
              <Badge
                label={st || "NEGOTIATING"}
                tone={isLocked ? "success" : st === "REJECTED" ? "danger" : "orange"}
                dot
              />
              {isLocked ? (
                <View className="flex-row items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5">
                  <Lock size={11} color="#16A34A" />
                  <Text className="text-[10px] font-bold text-emerald-800">
                    Price Locked
                  </Text>
                </View>
              ) : null}
            </View>

            <Text className="text-xs text-slate-500">Current Repair Quote</Text>
            <Text className="text-2xl font-extrabold text-[#123B5D]">
              {formatRs(currentAmount)}
            </Text>
            {repair.description ? (
              <Text className="text-xs text-slate-600">{repair.description}</Text>
            ) : null}

            {isLocked ? (
              <Button
                size="lg"
                onPress={() => router.replace(`/(worker)/jobs/${jobId}/repair`)}
              >
                Proceed to Repair Execution
              </Button>
            ) : (
              <View className="flex-row gap-2 pt-1">
                <Button
                  size="sm"
                  className="flex-1"
                  loading={busy}
                  onPress={() => void handleAction("accept")}
                >
                  <CheckCircle2 size={14} color="#FFFFFF" />
                  <Text className="text-xs font-bold text-white">Accept</Text>
                </Button>
                <Button
                  size="sm"
                  variant="destructive"
                  className="flex-1"
                  loading={busy}
                  onPress={() => void handleAction("reject")}
                >
                  <XCircle size={14} color="#FFFFFF" />
                  <Text className="text-xs font-bold text-white">Reject</Text>
                </Button>
              </View>
            )}
          </Card>
        ) : null}

        {Array.isArray(repair?.history) && repair.history.length > 0 ? (
          <Card className="gap-2.5">
            <Text className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
              Negotiation Timeline
            </Text>
            {repair.history.map((h, idx) => (
              <View
                key={h.id || idx}
                className="flex-row items-center justify-between rounded-xl bg-slate-50 p-2.5"
              >
                <View className="flex-1">
                  <Text className="text-xs font-bold text-[#123B5D]">
                    {h.actor || "Update"} · {h.action || "Quote"}
                  </Text>
                  {h.note ? (
                    <Text className="text-[11px] text-slate-500">{h.note}</Text>
                  ) : null}
                </View>
                {typeof h.amount === "number" ? (
                  <Text className="text-xs font-extrabold text-[#0F8B8D]">
                    {formatRs(h.amount)}
                  </Text>
                ) : null}
              </View>
            ))}
          </Card>
        ) : null}

        <Card className="gap-4">
          <Text className="text-sm font-extrabold text-[#123B5D]">
            {repair
              ? isLocked
                ? "Request Post-Lock Scope Revision"
                : "Send Counter-Offer"
              : "Submit Repair Quote"}
          </Text>
          <Input
            label="Repair Amount (PKR)"
            placeholder="e.g. 2500"
            keyboardType="number-pad"
            value={quote}
            onChangeText={setQuote}
          />
          <Input
            label="Scope / Notes"
            placeholder="Parts replacement & labor details"
            multiline
            value={notes}
            onChangeText={setNotes}
          />
          {error ? (
            <View className="flex-row items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3">
              <AlertCircle size={15} color="#DC2626" />
              <Text className="flex-1 text-xs font-medium text-rose-700">
                {error}
              </Text>
            </View>
          ) : null}
          <Button
            size="lg"
            loading={busy}
            onPress={() =>
              void handleAction(
                !repair ? "propose" : isLocked ? "revision" : "counter"
              )
            }
          >
            {!repair
              ? "Send Repair Estimate"
              : isLocked
              ? "Request Scope Revision"
              : "Send Counter-Offer"}
          </Button>
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}
