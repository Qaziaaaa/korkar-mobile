import React, { useEffect, useState } from "react";
import { Tabs, useRouter } from "expo-router";
import { Briefcase, LayoutGrid } from "lucide-react-native";
import { ActivityIndicator, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { getAccessToken, getStoredUser } from "@/lib/auth-storage";
import { disconnectSocket, getSocket } from "@/lib/socket";

export default function WorkerTabsLayout() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const bottomPad = Math.max(insets.bottom, 8);
  const [authChecked, setAuthChecked] = useState(false);
  const [authorized, setAuthorized] = useState(false);

  useEffect(() => {
    const token = getAccessToken("WORKER");
    const user = getStoredUser("WORKER");
    if (!token || !user) {
      setAuthorized(false);
      setAuthChecked(true);
      router.replace("/(auth)/worker/sign-in");
      return;
    }

    setAuthorized(true);
    setAuthChecked(true);
    getSocket("WORKER");

    return () => {
      disconnectSocket();
    };
  }, [router]);

  if (!authChecked || !authorized) {
    return (
      <View className="flex-1 items-center justify-center bg-[#F8FAFC]">
        <ActivityIndicator size="large" color="#0F8B8D" />
      </View>
    );
  }

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: "#0F8B8D",
        tabBarInactiveTintColor: "#64748B",
        tabBarActiveBackgroundColor: "transparent",
        tabBarItemStyle: {
          paddingVertical: 4,
        },
        tabBarStyle: {
          backgroundColor: "#FFFFFF",
          borderTopColor: "#E2E8F0",
          borderTopWidth: 1,
          height: 54 + bottomPad,
          paddingBottom: bottomPad,
          paddingTop: 4,
          elevation: 0,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: "700",
        },
      }}
    >
      <Tabs.Screen
        name="dashboard"
        options={{
          title: "Home",
          tabBarIcon: ({ color, size }) => <LayoutGrid size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="jobs"
        options={{
          title: "Jobs",
          tabBarIcon: ({ color, size }) => <Briefcase size={size} color={color} />,
        }}
      />

      {/* Stack / Drawer routes hidden from bottom bar (matches web MobileNavBar) */}
      <Tabs.Screen name="earnings" options={{ href: null }} />
      <Tabs.Screen name="wallet" options={{ href: null }} />
      <Tabs.Screen
        name="chat"
        options={{ href: null, tabBarStyle: { display: "none" } }}
      />
      <Tabs.Screen name="profile" options={{ href: null }} />
      <Tabs.Screen
        name="jobs/[jobId]/index"
        options={{ href: null, tabBarStyle: { display: "none" } }}
      />
      <Tabs.Screen
        name="jobs/[jobId]/negotiation"
        options={{ href: null, tabBarStyle: { display: "none" } }}
      />
      <Tabs.Screen
        name="jobs/[jobId]/repair"
        options={{ href: null, tabBarStyle: { display: "none" } }}
      />
      <Tabs.Screen name="notifications" options={{ href: null }} />
      <Tabs.Screen
        name="onboarding"
        options={{ href: null, tabBarStyle: { display: "none" } }}
      />
      <Tabs.Screen
        name="verification-status"
        options={{ href: null, tabBarStyle: { display: "none" } }}
      />
      <Tabs.Screen name="reviews" options={{ href: null }} />
      <Tabs.Screen name="settings" options={{ href: null }} />
    </Tabs>
  );
}
