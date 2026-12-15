import React from "react";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { Wallet } from "lucide-react-native";
import { ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ScreenHeader } from "@/components/ui/screen-header";
import { LoadingState } from "@/components/ui/states";
import { fetchWorkerWallet } from "@/features/worker/worker-api";
import { formatRs } from "@/lib/money";

export default function WorkerEarningsScreen() {
  const router = useRouter();
  const { data: wallet, isLoading } = useQuery({
    queryKey: ["worker", "wallet"],
    queryFn: fetchWorkerWallet,
  });

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
      <ScreenHeader title="Earnings" subtitle="Revenue & payout summary" />
      {isLoading ? (
        <LoadingState label="Loading earnings..." />
      ) : (
        <ScrollView contentContainerClassName="p-4 gap-4 pb-8">
          <View className="rounded-2xl bg-navy p-5">
            <Text className="text-xs font-medium text-slate-300">
              Total Earned
            </Text>
            <Text className="mt-1 text-3xl font-extrabold text-white">
              {formatRs(wallet?.totalEarned ?? 0)}
            </Text>
            <View className="mt-4 flex-row gap-3">
              <View className="flex-1 rounded-xl bg-white/10 p-3">
                <Text className="text-[11px] text-slate-300">Available</Text>
                <Text className="mt-0.5 text-base font-bold text-white">
                  {formatRs(wallet?.balance ?? 0)}
                </Text>
              </View>
              <View className="flex-1 rounded-xl bg-white/10 p-3">
                <Text className="text-[11px] text-slate-300">Pending</Text>
                <Text className="mt-0.5 text-base font-bold text-orange">
                  {formatRs(wallet?.pendingBalance ?? 0)}
                </Text>
              </View>
            </View>
          </View>

          <Button onPress={() => router.push("/(worker)/wallet")}>
            <Wallet size={16} color="#FFFFFF" />
            <Text className="text-sm font-bold text-white">
              Open Wallet & Withdraw
            </Text>
          </Button>

          <Text className="text-base font-extrabold text-navy">
            Recent Transactions
          </Text>
          {(wallet?.transactions ?? []).length === 0 ? (
            <Card>
              <Text className="text-xs text-muted-foreground">
                No transactions recorded yet.
              </Text>
            </Card>
          ) : (
            (wallet?.transactions ?? []).map((tx) => (
              <Card key={tx.id} className="flex-row items-center justify-between">
                <View>
                  <Text className="text-sm font-bold text-navy">{tx.type}</Text>
                  <Text className="text-xs text-muted-foreground">{tx.status}</Text>
                </View>
                <Text className="text-sm font-extrabold text-teal">
                  {formatRs(tx.amount)}
                </Text>
              </Card>
            ))
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

