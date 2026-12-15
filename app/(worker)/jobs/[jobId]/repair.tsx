import React, { useState } from "react";
import { useLocalSearchParams } from "expo-router";
import { CheckCircle2 } from "lucide-react-native";
import { Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ScreenHeader } from "@/components/ui/screen-header";
import { http } from "@/lib/api-client";

export default function WorkerRepairScreen() {
  const { jobId } = useLocalSearchParams<{ jobId: string }>();
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const handleComplete = async () => {
    if (!jobId) return;
    setLoading(true);
    setMessage(null);
    try {
      await http.post(`/repairs/job/${jobId}/complete`, {});
      setMessage("Repair marked as completed! Customer notified.");
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Failed to complete repair");
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
      <ScreenHeader
        title="Active Repair"
        subtitle="Execution & completion"
        showBack
      />
      <View className="p-4 gap-4">
        <Card className="gap-4">
          <Text className="text-base font-extrabold text-navy">
            Repair Execution
          </Text>
          <Text className="text-xs text-muted-foreground">
            Once you have finished the repair work and verified it with the customer, mark the job complete below.
          </Text>
          {message ? (
            <View className="flex-row items-center gap-2 rounded-xl bg-teal/10 p-3">
              <CheckCircle2 size={16} color="#0F766E" />
              <Text className="flex-1 text-xs font-semibold text-teal">
                {message}
              </Text>
            </View>
          ) : null}
          <Button loading={loading} onPress={handleComplete}>
            Mark Repair Complete
          </Button>
        </Card>
      </View>
    </SafeAreaView>
  );
}

