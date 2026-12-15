import React from "react";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { ShieldCheck } from "lucide-react-native";
import { Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ScreenHeader } from "@/components/ui/screen-header";
import { fetchWorkerOnboarding } from "@/features/worker/worker-api";

export default function WorkerVerificationStatusScreen() {
  const router = useRouter();
  const { data } = useQuery({
    queryKey: ["worker", "onboarding"],
    queryFn: fetchWorkerOnboarding,
  });

  const status = data?.workerProfile?.verificationStatus || "PENDING";

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
      <ScreenHeader title="Verification Status" showBack />
      <View className="p-4 gap-4">
        <Card className="items-center gap-3 py-8">
          <ShieldCheck size={40} color="#0F766E" />
          <Text className="text-lg font-extrabold text-navy">
            Account Verification
          </Text>
          <Badge
            label={status}
            tone={status === "APPROVED" ? "success" : "orange"}
            dot
          />
          <Text className="text-center text-xs text-muted-foreground px-4">
            Our operations team reviews CNIC and skill documents to keep Korkar trusted.
          </Text>
          <Button
            variant="outline"
            onPress={() => router.replace("/(worker)/dashboard")}
          >
            Go to Dashboard
          </Button>
        </Card>
      </View>
    </SafeAreaView>
  );
}

