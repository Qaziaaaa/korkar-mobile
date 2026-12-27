import React, { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Tabs, usePathname, useRouter } from "expo-router";
import { Briefcase, LayoutGrid } from "lucide-react-native";
import { ActivityIndicator, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fetchMyWorkerJobs } from "@/features/worker/worker-api";
import { getAccessToken, getStoredUser } from "@/lib/auth-storage";
import { disconnectSocket, getSocket } from "@/lib/socket";

const LIVE_JOURNEY_STATUSES = new Set([
  "VISIT_IN_PROGRESS",
  "EN_ROUTE",
  "ARRIVED",
  "VISIT_COMPLETED",
  "INSPECTION_DONE",
  "REPAIR_NEGOTIATING",
  "REPAIR_APPROVED",
  "REPAIR_DECLINED",
  "IN_PROGRESS",
]);

export default function WorkerTabsLayout() {
  const router = useRouter();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const bottomPad = Math.max(insets.bottom, 8);
  const [authChecked, setAuthChecked] = useState(false);
  const [authorized, setAuthorized] = useState(false);
  const didInitialLiveRedirectRef = useRef(false);

  const { data: myJobs = [], isFetched: myJobsFetched } = useQuery({
    queryKey: ["worker", "jobs", "my"],
    queryFn: fetchMyWorkerJobs,
    enabled: authorized,
  });

  useEffect(() => {
    if (!authorized || !myJobsFetched || didInitialLiveRedirectRef.current) return;
    didInitialLiveRedirectRef.current = true;
    if (myJobs.length === 0) return;
    const isOnJobScreen = pathname.includes("/jobs/");
    const isOnChat = pathname.includes("/chat");
    if (isOnJobScreen || isOnChat) return;

    const activeLiveJob = myJobs.find((j) =>
      LIVE_JOURNEY_STATUSES.has((j.status || "").toUpperCase())
    );
    if (activeLiveJob) {
      router.replace(`/(worker)/jobs/${activeLiveJob.id}`);
    }
  }, [authorized, myJobs, myJobsFetched, pathname, router]);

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
      <View className="flex-1 items-center justify-center bg-[#f9f9f7]">
        <ActivityIndicator size="large" color="#00372c" />
      </View>
    );
  }

  return (
    <Tabs
      backBehavior="history"
      screenOptions={{
        headerShown: false,
        animation: "shift",
        tabBarActiveTintColor: "#002018",
        tabBarInactiveTintColor: "#707975",
        tabBarActiveBackgroundColor: "transparent",
        tabBarItemStyle: {
          paddingVertical: 4,
        },
        tabBarStyle: {
          backgroundColor: "#FFFFFF",
          borderTopColor: "#c0c8c4",
          borderTopWidth: 1,
          height: 54 + bottomPad,
          paddingBottom: bottomPad,
          paddingTop: 4,
          shadowColor: "#002018",
          shadowOffset: { width: 0, height: -4 },
          shadowOpacity: 0.06,
          shadowRadius: 12,
          elevation: 8,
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
