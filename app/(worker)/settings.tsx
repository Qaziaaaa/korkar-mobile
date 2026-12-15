import React from "react";
import { useRouter } from "expo-router";
import { Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ScreenHeader } from "@/components/ui/screen-header";

export default function WorkerSettingsScreen() {
  const router = useRouter();

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
      <ScreenHeader title="Settings" showBack />
      <View className="p-4 gap-4">
        <Card className="gap-3">
          <Text className="text-base font-extrabold text-navy">
            Account & Preferences
          </Text>
          <Button
            variant="outline"
            onPress={() => router.push("/(worker)/onboarding")}
          >
            Update Onboarding Profile
          </Button>
          <Button
            variant="outline"
            onPress={() => router.push("/(worker)/verification-status")}
          >
            View Verification Status
          </Button>
        </Card>
      </View>
    </SafeAreaView>
  );
}

