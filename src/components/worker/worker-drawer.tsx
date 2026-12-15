import React from "react";
import { useQuery } from "@tanstack/react-query";
import { usePathname, useRouter } from "expo-router";
import {
  Briefcase,
  ChevronRight,
  LayoutDashboard,
  LogOut,
  TrendingUp,
  Wallet,
  X,
} from "lucide-react-native";
import { Modal, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Avatar } from "@/components/ui/avatar";
import { fetchMyWorkerJobs } from "@/features/worker/worker-api";
import { clearTokens, getStoredUser } from "@/lib/auth-storage";

export function WorkerDrawer({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const user = getStoredUser("WORKER");

  const { data: myJobs = [] } = useQuery({
    queryKey: ["worker", "jobs", "my"],
    queryFn: fetchMyWorkerJobs,
    enabled: visible,
  });

  const upcomingJobsCount = myJobs.length;
  const displayName = user?.name || user?.phone || "Worker Profile";

  const go = (path: string) => {
    onClose();
    router.push(path as never);
  };

  const handleLogout = async () => {
    onClose();
    await clearTokens("WORKER");
    router.replace("/(auth)/login");
  };

  const navSections = [
    {
      heading: "WORK & JOBS",
      items: [
        {
          label: "Dashboard",
          icon: LayoutDashboard,
          path: "/(worker)/dashboard",
          isActive: pathname === "/dashboard" || pathname === "/(worker)/dashboard",
          badge: undefined,
        },
        {
          label: "All Jobs",
          icon: Briefcase,
          path: "/(worker)/jobs",
          isActive: pathname.includes("/jobs"),
          badge: upcomingJobsCount > 0 ? upcomingJobsCount : undefined,
        },
      ],
    },
    {
      heading: "FINANCES & EARNINGS",
      items: [
        {
          label: "Wallet",
          icon: Wallet,
          path: "/(worker)/wallet",
          isActive: pathname.includes("/wallet"),
          badge: undefined,
        },
        {
          label: "Earnings",
          icon: TrendingUp,
          path: "/(worker)/earnings",
          isActive: pathname.includes("/earnings"),
          badge: undefined,
        },
      ],
    },
  ];

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <View className="flex-1 flex-row bg-slate-900/60">
        <SafeAreaView
          className="w-64 bg-white h-full border-r border-slate-200 p-4 justify-between"
          edges={["top", "bottom"]}
        >
          <View className="gap-6 flex-1">
            {/* Brand Logo & Portal Tag + Mobile Close button */}
            <View className="flex-row items-center justify-between px-1 border-b border-slate-100 pb-3">
              <View className="gap-0.5">
                <View className="flex-row items-center gap-2">
                  <View className="h-7 w-7 items-center justify-center rounded-lg bg-[#0F8B8D]">
                    <Text className="text-sm font-black text-white">K</Text>
                  </View>
                  <Text className="text-base font-extrabold text-[#123B5D]">
                    Korkar
                  </Text>
                </View>
                <Text className="text-[11px] font-medium text-slate-500 pl-0.5">
                  Worker Portal
                </Text>
              </View>

              <Pressable
                onPress={onClose}
                className="h-8 w-8 rounded-full bg-slate-100 items-center justify-center"
              >
                <X size={16} color="#475569" />
              </Pressable>
            </View>

            {/* Grouped Navigation Links */}
            <ScrollView showsVerticalScrollIndicator={false}>
              <View className="gap-4">
                {navSections.map((section) => (
                  <View key={section.heading} className="gap-1">
                    <Text className="px-3 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                      {section.heading}
                    </Text>
                    <View className="gap-0.5">
                      {section.items.map((item) => {
                        const Icon = item.icon;
                        return (
                          <Pressable
                            key={item.path}
                            onPress={() => go(item.path)}
                            className={`flex-row items-center justify-between rounded-xl px-3 py-2.5 ${
                              item.isActive
                                ? "bg-[#0F8B8D]"
                                : "bg-transparent active:bg-slate-100"
                            }`}
                          >
                            <View className="flex-row items-center gap-2.5">
                              <Icon
                                size={16}
                                color={item.isActive ? "#FFFFFF" : "#94A3B8"}
                              />
                              <Text
                                className={`text-xs font-bold ${
                                  item.isActive ? "text-white" : "text-slate-700"
                                }`}
                              >
                                {item.label}
                              </Text>
                            </View>

                            {item.badge ? (
                              <View
                                className={`rounded-full px-2 py-0.5 ${
                                  item.isActive ? "bg-white" : "bg-[#F59E0B]"
                                }`}
                              >
                                <Text
                                  className={`text-[10px] font-extrabold ${
                                    item.isActive ? "text-[#0F8B8D]" : "text-white"
                                  }`}
                                >
                                  {item.badge}
                                </Text>
                              </View>
                            ) : item.isActive ? (
                              <ChevronRight size={14} color="#FFFFFF" />
                            ) : null}
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>
                ))}
              </View>
            </ScrollView>
          </View>

          {/* Worker Profile Section at Very Bottom with Logout */}
          <View className="border-t border-slate-100 pt-3 flex-row items-center gap-2">
            <Pressable
              onPress={() => go("/(worker)/profile")}
              className={`flex-1 flex-row items-center justify-between gap-2 rounded-xl border p-2.5 ${
                pathname.includes("/profile")
                  ? "border-[#0F8B8D]/30 bg-[#0F8B8D]/10"
                  : "border-slate-100 bg-slate-50"
              }`}
            >
              <View className="flex-row items-center gap-2.5 flex-1">
                <Avatar uri={user?.avatarUrl} name={displayName} size={34} />
                <View className="flex-1">
                  <Text
                    className="text-xs font-bold text-[#123B5D]"
                    numberOfLines={1}
                  >
                    {displayName}
                  </Text>
                  <Text
                    className="text-[10px] font-medium text-slate-500"
                    numberOfLines={1}
                  >
                    Worker Profile
                  </Text>
                </View>
              </View>
              <ChevronRight size={14} color="#94A3B8" />
            </Pressable>

            <Pressable
              onPress={handleLogout}
              className="h-10 w-10 rounded-xl border border-slate-200 bg-slate-50 items-center justify-center"
            >
              <LogOut size={16} color="#94A3B8" />
            </Pressable>
          </View>
        </SafeAreaView>
        <Pressable className="flex-1" onPress={onClose} />
      </View>
    </Modal>
  );
}
