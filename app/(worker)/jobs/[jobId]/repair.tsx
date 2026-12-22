import React, { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { AlertCircle, CheckCircle2, Play, Wrench } from "lucide-react-native";
import { ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ScreenHeader } from "@/components/ui/screen-header";
import { LoadingState } from "@/components/ui/states";
import {
  completeRepairWork,
  completeWorkerJob,
  fetchMyRepairs,
  fetchWorkerJobDetail,
  startRepairWork,
} from "@/features/worker/worker-api";
import { formatRs } from "@/lib/money";

export default function WorkerRepairScreen() {
  const { jobId } = useLocalSearchParams<{ jobId: string }>();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { data: job, isLoading: loadingJob, refetch: refetchJob } = useQuery({
    queryKey: ["worker", "job", jobId],
    queryFn: () => fetchWorkerJobDetail(jobId!),
    enabled: Boolean(jobId),
  });

  const { data: repairs = [], refetch: refetchRepairs } = useQuery({
    queryKey: ["worker", "repairs", "my"],
    queryFn: fetchMyRepairs,
  });

  const repair = useMemo(
    () => repairs.find((r) => r.jobId === jobId) || null,
    [repairs, jobId]
  );

  if (loadingJob || !job) {
    return (
      <SafeAreaView className="flex-1 bg-[#f9f9f7]" edges={["top"]}>
        <ScreenHeader title="Repair Execution" showBack />
        <LoadingState label="Loading repair workspace..." />
      </SafeAreaView>
    );
  }

  const jobStatus = (job.status || "").toUpperCase();
  const repairStatus = (repair?.status || "").toUpperCase();
  const isDeclined =
    jobStatus === "REPAIR_DECLINED" || repairStatus === "REJECTED" || repairStatus === "DECLINED";
  const isApproved =
    jobStatus === "REPAIR_APPROVED" || repairStatus === "APPROVED" || repairStatus === "LOCKED";
  const isInProgress =
    jobStatus === "REPAIR_IN_PROGRESS" || repairStatus === "IN_PROGRESS";

  const visitFee = job.lockedVisitCharge ?? job.visitCharge ?? 500;
  const repairFee = repair?.lockedAmount ?? repair?.proposedAmount ?? job.repairCharge ?? 0;

  const handleStartRepair = async () => {
    if (!repair) return;
    setBusy(true);
    setError(null);
    try {
      await startRepairWork(repair.id);
      await Promise.all([refetchJob(), refetchRepairs()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start repair");
    } finally {
      setBusy(false);
    }
  };

  const handleComplete = async () => {
    setBusy(true);
    setError(null);
    try {
      if (!isDeclined && repair) {
        await completeRepairWork(repair.id);
      }
      await completeWorkerJob(job.id);
      router.replace(`/(worker)/jobs/${job.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to complete job");
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-[#f9f9f7]" edges={["top"]}>
      <ScreenHeader title="Repair Execution" showBack />
      <ScrollView contentContainerClassName="p-4 gap-4 pb-10">
        <Card className="gap-4 py-5">
          <View className="items-center gap-2">
            <View className="h-14 w-14 items-center justify-center rounded-full bg-teal/10">
              <Wrench size={26} color="#00372c" />
            </View>
            <Badge label={jobStatus} tone={isDeclined ? "orange" : "teal"} dot />
            <Text className="text-center text-lg font-extrabold text-[#002018]">
              {isDeclined
                ? "Repair Declined · Visit-Only Settlement"
                : isInProgress
                ? "Repair Work In Progress"
                : "Ready to Start Repair"}
            </Text>
          </View>

          <View className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 gap-2">
            <View className="flex-row items-center justify-between">
              <Text className="text-xs text-slate-600">Diagnostic Visit Fee</Text>
              <Text className="text-xs font-bold text-[#002018]">
                {formatRs(visitFee)}
              </Text>
            </View>
            {!isDeclined ? (
              <View className="flex-row items-center justify-between">
                <Text className="text-xs text-slate-600">Agreed Repair Amount</Text>
                <Text className="text-xs font-bold text-[#002018]">
                  {formatRs(repairFee)}
                </Text>
              </View>
            ) : null}
            <View className="my-1 h-px bg-slate-200" />
            <View className="flex-row items-center justify-between">
              <Text className="text-xs font-extrabold text-[#002018]">
                Total Settlement
              </Text>
              <Text className="text-base font-extrabold text-[#00372c]">
                {formatRs(isDeclined ? visitFee : visitFee + repairFee)}
              </Text>
            </View>
          </View>

          {error ? (
            <View className="flex-row items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3">
              <AlertCircle size={15} color="#ba1a1a" />
              <Text className="flex-1 text-xs font-medium text-rose-700">
                {error}
              </Text>
            </View>
          ) : null}

          {isApproved && !isInProgress && repair ? (
            <Button size="lg" loading={busy} onPress={handleStartRepair}>
              <Play size={16} color="#FFFFFF" />
              <Text className="text-xs font-bold text-white">Start Repair Work</Text>
            </Button>
          ) : (
            <Button size="lg" loading={busy} onPress={handleComplete}>
              <CheckCircle2 size={16} color="#FFFFFF" />
              <Text className="text-xs font-bold text-white">
                {isDeclined
                  ? "Settle Visit Fee & Close Job"
                  : "Complete Repair & Settle Invoice"}
              </Text>
            </Button>
          )}
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}
