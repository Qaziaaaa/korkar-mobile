import React from "react";
import { useRouter } from "expo-router";
import {
  Bell,
  LogOut,
  Phone,
  Settings,
  ShieldCheck,
  Star,
  User,
} from "lucide-react-native";
import { ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ScreenHeader } from "@/components/ui/screen-header";
import { clearTokens, getStoredUser } from "@/lib/auth-storage";

export default function WorkerProfileScreen() {
  const router = useRouter();
  const user = getStoredUser("WORKER");

  const handleLogout = async () => {
    await clearTokens("WORKER");
    router.replace("/(auth)/login");
  };

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
      <ScreenHeader title="Profile" subtitle="Worker Pro account" />
      <ScrollView contentContainerClassName="p-4 gap-3 pb-10">
        <Card className="flex-row items-center gap-4 mb-1">
          <Avatar uri={user?.avatarUrl} name={user?.name || "Worker"} size={56} />
          <View className="flex-1">
            <Text className="text-lg font-extrabold text-navy">
              {user?.name || "Technician"}
            </Text>
            <View className="mt-1 flex-row items-center gap-1.5">
              <Phone size={13} color="#64748B" />
              <Text className="text-xs text-muted-foreground">
                {user?.phone || "No phone"}
              </Text>
            </View>
          </View>
        </Card>

        <Button
          variant="outline"
          onPress={() => router.push("/(worker)/verification-status")}
        >
          <ShieldCheck size={16} color="#0F766E" />
          <Text className="text-sm font-semibold text-navy">
            Verification Status
          </Text>
        </Button>

        <Button
          variant="outline"
          onPress={() => router.push("/(worker)/reviews")}
        >
          <Star size={16} color="#F59E0B" />
          <Text className="text-sm font-semibold text-navy">My Reviews</Text>
        </Button>

        <Button
          variant="outline"
          onPress={() => router.push("/(worker)/notifications")}
        >
          <Bell size={16} color="#123B5D" />
          <Text className="text-sm font-semibold text-navy">Notifications</Text>
        </Button>

        <Button
          variant="outline"
          onPress={() => router.push("/(worker)/settings")}
        >
          <Settings size={16} color="#64748B" />
          <Text className="text-sm font-semibold text-navy">Settings</Text>
        </Button>

        <Button
          variant="outline"
          onPress={() => router.replace("/(auth)/customer/sign-in")}
        >
          <User size={16} color="#0F766E" />
          <Text className="text-sm font-semibold text-teal">
            Switch to Customer Portal
          </Text>
        </Button>

        <Button variant="destructive" onPress={handleLogout} className="mt-2">
          <LogOut size={16} color="#FFFFFF" />
          <Text className="text-sm font-semibold text-white">Sign Out</Text>
        </Button>
      </ScrollView>
    </SafeAreaView>
  );
}

