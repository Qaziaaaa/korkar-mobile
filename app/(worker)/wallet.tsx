import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ScreenHeader } from "@/components/ui/screen-header";
import { fetchWorkerWallet } from "@/features/worker/worker-api";
import { http } from "@/lib/api-client";
import { formatRs } from "@/lib/money";

export default function WorkerWalletScreen() {
  const queryClient = useQueryClient();
  const { data: wallet } = useQuery({
    queryKey: ["worker", "wallet"],
    queryFn: fetchWorkerWallet,
  });

  const [amount, setAmount] = useState("");
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const handleWithdraw = async () => {
    const val = Number(amount);
    if (!val || val <= 0) {
      setFeedback("Enter a valid withdrawal amount.");
      return;
    }
    setLoading(true);
    setFeedback(null);
    try {
      await http.post("/wallet/withdraw", { amount: val });
      setAmount("");
      setFeedback("Withdrawal request submitted!");
      await queryClient.invalidateQueries({ queryKey: ["worker", "wallet"] });
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "Withdrawal failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
      <ScreenHeader
        title="Wallet & Escrow"
        subtitle="Available balance & payouts"
        showBack
      />
      <View className="p-4 gap-4">
        <Card className="bg-navy border-0">
          <Text className="text-xs text-slate-300">Available for Payout</Text>
          <Text className="mt-1 text-3xl font-extrabold text-white">
            {formatRs(wallet?.balance ?? 0)}
          </Text>
        </Card>

        <Card className="gap-3">
          <Text className="text-base font-extrabold text-navy">
            Request Withdrawal
          </Text>
          <Input
            label="Amount (Rs.)"
            placeholder="e.g. 2000"
            keyboardType="numeric"
            value={amount}
            onChangeText={setAmount}
          />
          {feedback ? (
            <Text className="text-xs font-semibold text-teal">{feedback}</Text>
          ) : null}
          <Button loading={loading} onPress={handleWithdraw}>
            Submit Withdrawal
          </Button>
        </Card>
      </View>
    </SafeAreaView>
  );
}

