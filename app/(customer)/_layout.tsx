import React, { useEffect, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Tabs, usePathname, useRouter } from "expo-router";
import { Briefcase, Home } from "lucide-react-native";
import { Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  fetchCustomerJobs,
  fetchCustomerVisits,
} from "@/features/customer/customer-api";
import { Shadows } from "@/theme/colors";
import { getAccessToken } from "@/lib/auth-storage";
import { getSocket } from "@/lib/socket";
import { SOCKET_EVENTS } from "@/lib/socket-events";

const HIDE_TAB_BAR_ROUTES = new Set([
  "post-job",
  "chat",
  "jobs/[id]/tracking",
]);

function CustomerBottomBar({
  state,
  navigateToTab,
  navigation,
}: {
  state: { index: number; routes: Array<{ key: string; name: string }> };
  navigateToTab?: (routeKey: string) => void;
  navigation?: { navigate: (name: string) => void };
}) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const currentRoute = state.routes[state.index]?.name;

  if (currentRoute && HIDE_TAB_BAR_ROUTES.has(currentRoute)) {
    return null;
  }

  const tabs = [
    { name: "dashboard", label: "Home", Icon: Home },
    { name: "jobs", label: "Jobs", Icon: Briefcase },
  ];

  return (
    <View
      style={[{ paddingBottom: Math.max(insets.bottom, 8) }, Shadows.bottomNav]}
      className="flex-row items-center justify-around border-t border-[#c0c8c4] bg-white px-6 pt-2"
    >
      {tabs.map((tab) => {
        const isActive = currentRoute === tab.name;
        const Icon = tab.Icon;

        return (
          <Pressable
            key={tab.name}
            onPress={() => {
              const targetRoute = state.routes.find((r) => r.name === tab.name);
              if (navigateToTab && targetRoute) {
                navigateToTab(targetRoute.key);
              } else if (navigation) {
                navigation.navigate(tab.name);
              } else {
                router.navigate(`/(customer)/${tab.name}` as never);
              }
            }}
            className={`flex-1 flex-col items-center justify-center gap-1 py-2 px-3 rounded-2xl ${
              isActive ? "bg-[#bbeddc]/60" : "bg-transparent"
            }`}
          >
            <Icon
              size={20}
              color={isActive ? "#002018" : "#707975"}
              strokeWidth={isActive ? 2.5 : 2}
            />
            <Text
              className={`text-xs leading-none ${
                isActive
                  ? "font-bold text-[#002018]"
                  : "font-medium text-[#404945]"
              }`}
            >
              {tab.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export default function CustomerTabsLayout() {
  const router = useRouter();
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const isSignedIn = Boolean(getAccessToken("CUSTOMER"));
  const didInitialTrackingRedirectRef = useRef(false);

  const { data: jobs = [], isFetched: jobsFetched } = useQuery({
    queryKey: ["customer", "jobs"],
    queryFn: () => fetchCustomerJobs(),
    enabled: isSignedIn,
  });

  const { data: visits = [], isFetched: visitsFetched } = useQuery({
    queryKey: ["customer", "visits"],
    queryFn: fetchCustomerVisits,
    enabled: isSignedIn,
  });

  useEffect(() => {
    if (
      !isSignedIn ||
      !jobsFetched ||
      !visitsFetched ||
      didInitialTrackingRedirectRef.current
    ) {
      return;
    }
    didInitialTrackingRedirectRef.current = true;
    if (pathname.includes("/jobs/") || pathname.includes("/chat")) return;

    const activeJob = (
      jobs as Array<{
        id: string;
        status?: string;
        selectedWorkerId?: string | null;
        worker?: unknown;
      }>
    ).find((j) => {
      const s = (j.status || "").toUpperCase();
      return (
        Boolean(j.selectedWorkerId || j.worker) &&
        !["OPEN", "OFFERS_RECEIVED", "COMPLETED", "PAID", "REVIEWED", "CANCELLED"].includes(
          s
        )
      );
    });

    const activeVisit = (
      visits as Array<{
        id: string;
        jobId?: string;
        status?: string;
        job?: { id?: string };
      }>
    ).find(
      (v) =>
        v.status &&
        !["COMPLETED", "CANCELLED", "PAID", "REVIEWED"].includes(
          v.status.toUpperCase()
        )
    );
    const targetJobId =
      activeJob?.id || activeVisit?.jobId || activeVisit?.job?.id;
    if (targetJobId) {
      router.replace(`/(customer)/jobs/${targetJobId}/tracking`);
    }
  }, [isSignedIn, jobs, jobsFetched, pathname, router, visits, visitsFetched]);

  useEffect(() => {
    if (!isSignedIn) return;
    const socket = getSocket("CUSTOMER");
    const invalidateAll = () => {
      void queryClient.invalidateQueries({ queryKey: ["customer", "jobs"] });
      void queryClient.invalidateQueries({ queryKey: ["customer", "visits"] });
      void queryClient.invalidateQueries({
        queryKey: ["customer", "notifications"],
      });
    };

    const events = [
      SOCKET_EVENTS.jobOffer,
      SOCKET_EVENTS.jobStatusChanged,
      SOCKET_EVENTS.visitArrived,
      SOCKET_EVENTS.repairProposed,
      SOCKET_EVENTS.jobCompleted,
      SOCKET_EVENTS.notificationNew,
      "job:status:changed",
      "visit:otp:verified",
    ];
    events.forEach((ev) => socket.on(ev, invalidateAll));
    return () => {
      events.forEach((ev) => socket.off(ev, invalidateAll));
    };
  }, [isSignedIn, queryClient]);

  return (
    <Tabs
      screenOptions={{ headerShown: false, animation: "shift" }}
      tabBar={(props) => <CustomerBottomBar {...props} />}
    >
      <Tabs.Screen name="dashboard" />
      <Tabs.Screen name="jobs" />
      <Tabs.Screen name="post-job" options={{ href: null }} />
      <Tabs.Screen name="chat" options={{ href: null }} />
      <Tabs.Screen name="profile" options={{ href: null }} />
      <Tabs.Screen name="jobs/[id]/tracking" options={{ href: null }} />
      <Tabs.Screen name="offers" options={{ href: null }} />
      <Tabs.Screen name="visits" options={{ href: null }} />
      <Tabs.Screen name="help" options={{ href: null }} />
    </Tabs>
  );
}
