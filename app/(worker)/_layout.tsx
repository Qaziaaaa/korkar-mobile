import React from "react";
import { Tabs } from "expo-router";
import { Briefcase, LayoutDashboard } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function WorkerTabsLayout() {
  const insets = useSafeAreaInsets();
  const bottomPad = Math.max(insets.bottom, 8);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: "#0F8B8D",
        tabBarInactiveTintColor: "#64748B",
        tabBarActiveBackgroundColor: "rgba(15, 139, 141, 0.1)",
        tabBarItemStyle: {
          borderRadius: 14,
          marginHorizontal: 14,
          marginVertical: 4,
          paddingVertical: 2,
        },
        tabBarStyle: {
          backgroundColor: "#FFFFFF",
          borderTopColor: "#E2E8F0",
          borderTopWidth: 1,
          height: 58 + bottomPad,
          paddingBottom: bottomPad,
          paddingTop: 4,
        },
        tabBarLabelStyle: {
          fontSize: 12,
          fontWeight: "700",
        },
      }}
    >
      <Tabs.Screen
        name="dashboard"
        options={{
          title: "Home",
          tabBarIcon: ({ color, size }) => <LayoutDashboard size={size} color={color} />,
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
      <Tabs.Screen name="jobs/[jobId]/index" options={{ href: null }} />
      <Tabs.Screen name="jobs/[jobId]/negotiation" options={{ href: null }} />
      <Tabs.Screen name="jobs/[jobId]/repair" options={{ href: null }} />
      <Tabs.Screen name="notifications" options={{ href: null }} />
      <Tabs.Screen name="onboarding" options={{ href: null }} />
      <Tabs.Screen name="verification-status" options={{ href: null }} />
      <Tabs.Screen name="reviews" options={{ href: null }} />
      <Tabs.Screen name="settings" options={{ href: null }} />
    </Tabs>
  );
}
