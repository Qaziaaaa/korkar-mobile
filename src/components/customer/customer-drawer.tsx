import React from "react";
import { useQuery } from "@tanstack/react-query";
import { usePathname, useRouter } from "expo-router";
import {
  ChevronRight,
  Globe,
  Grid,
  HelpCircle,
  LogOut,
  MessageSquare,
  Package,
  ShieldCheck,
  X,
} from "lucide-react-native";
import { Alert, Modal, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Avatar } from "@/components/ui/avatar";
import {
  fetchConversations,
  fetchCustomerJobs,
} from "@/features/customer/customer-api";
import { clearTokens, getAccessToken, getStoredUser } from "@/lib/auth-storage";

export function CustomerDrawer({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const user = getStoredUser("CUSTOMER");
  const isSignedIn = Boolean(getAccessToken("CUSTOMER"));

  const { data: jobs = [] } = useQuery({
    queryKey: ["customer", "jobs", "sidebar"],
    queryFn: () => fetchCustomerJobs(),
    enabled: visible && isSignedIn,
  });

  const { data: conversations = [] } = useQuery({
    queryKey: ["customer", "conversations", "sidebar"],
    queryFn: fetchConversations,
    enabled: visible && isSignedIn,
  });

  const totalUnreadMessages = (
    conversations as Array<{ unreadCount?: number }>
  ).reduce((sum, c) => sum + Number(c.unreadCount ?? 0), 0);

  const activeBookingsCount = jobs.filter(
    (j) =>
      j.status === "OFFERS_RECEIVED" ||
      j.status === "VISIT_SCHEDULED" ||
      j.status === "OPEN"
  ).length;

  const firstName = user?.name?.trim().split(/\s+/)[0] || "Customer";

  const go = (path: string) => {
    onClose();
    router.push(path as never);
  };

  const handleLogout = async () => {
    onClose();
    await clearTokens("CUSTOMER");
    router.replace("/(auth)/login");
  };

  const navItems = [
    {
      label: "Dashboard",
      icon: Grid,
      path: "/(customer)/dashboard",
      badge: null,
      isActive: pathname === "/dashboard" || pathname === "/(customer)/dashboard",
    },
    {
      label: "My Bookings",
      icon: Package,
      path: "/(customer)/jobs",
      badge: activeBookingsCount > 0 ? `${activeBookingsCount} Active` : null,
      isActive: pathname.includes("/jobs"),
    },
    {
      label: "Messages",
      icon: MessageSquare,
      path: "/(customer)/chat",
      badge:
        totalUnreadMessages > 0
          ? totalUnreadMessages > 99
            ? "99+"
            : `${totalUnreadMessages}`
          : null,
      isActive: pathname.includes("/chat"),
    },
    {
      label: "Help & Support",
      icon: HelpCircle,
      path: "/(customer)/help",
      badge: null,
      isActive: pathname.includes("/help"),
    },
  ];

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <View className="flex-1 flex-row bg-slate-900/60">
        <SafeAreaView
          className="w-64 bg-white h-full border-r border-slate-200 justify-between"
          edges={["top", "bottom"]}
        >
          {/* Top Section */}
          <View className="p-4 flex-1">
            {/* Brand Logo & Mobile Close */}
            <View className="flex-row items-center justify-between pb-4 border-b border-slate-100 mb-4">
              <View className="gap-1">
                <View className="flex-row items-center gap-2">
                  <View className="h-7 w-7 items-center justify-center rounded-lg bg-[#0F8B8D]">
                    <Text className="text-sm font-black text-white">K</Text>
                  </View>
                  <Text className="text-base font-extrabold text-[#123B5D]">
                    Korkar
                  </Text>
                </View>
                <Text className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider pl-0.5">
                  Customer Portal
                </Text>
              </View>

              <Pressable
                onPress={onClose}
                className="h-8 w-8 rounded-full bg-slate-100 items-center justify-center"
              >
                <X size={16} color="#475569" />
              </Pressable>
            </View>

            {/* Navigation Links */}
            <ScrollView showsVerticalScrollIndicator={false}>
              <View className="gap-1">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <Pressable
                      key={item.path}
                      onPress={() => go(item.path)}
                      className={`flex-row items-center justify-between px-3 py-2.5 rounded-lg ${
                        item.isActive ? "bg-[#0F8B8D]" : "bg-transparent active:bg-slate-50"
                      }`}
                    >
                      <View className="flex-row items-center gap-3">
                        <Icon
                          size={18}
                          color={item.isActive ? "#FFFFFF" : "#475569"}
                        />
                        <Text
                          className={`text-xs font-semibold ${
                            item.isActive ? "text-white" : "text-slate-600"
                          }`}
                        >
                          {item.label}
                        </Text>
                      </View>
                      {item.badge ? (
                        <View
                          className={`px-2 py-0.5 rounded-full ${
                            item.isActive ? "bg-white/20" : "bg-[#0F8B8D]/10"
                          }`}
                        >
                          <Text
                            className={`text-[10px] font-bold ${
                              item.isActive ? "text-white" : "text-[#0F8B8D]"
                            }`}
                          >
                            {item.badge}
                          </Text>
                        </View>
                      ) : null}
                    </Pressable>
                  );
                })}
              </View>
            </ScrollView>
          </View>

          {/* Bottom Trust Card, Language Switcher & User Info */}
          <View className="p-4 border-t border-slate-200 gap-3">
            {/* Navy Verified Badge Card */}
            <View className="bg-[#123B5D] p-3.5 rounded-xl gap-1.5">
              <View className="flex-row items-center gap-2">
                <ShieldCheck size={16} color="#0F8B8D" />
                <Text className="text-[11px] font-bold uppercase tracking-wider text-[#0F8B8D]">
                  Verified Professionals
                </Text>
              </View>
              <Text className="text-[11px] leading-snug text-slate-300">
                All technicians are CNIC verified and background checked for your safety.
              </Text>
            </View>

            {/* Language Switcher */}
            <View className="flex-row items-center justify-between px-3 py-2 rounded-xl bg-slate-50 border border-slate-200">
              <View className="flex-row items-center gap-2">
                <Globe size={15} color="#0F8B8D" />
                <Text className="text-xs font-semibold text-[#123B5D]">
                  Language
                </Text>
              </View>
              <Pressable
                onPress={() =>
                  Alert.alert("Language", "Urdu / RTL support will be enabled in the next phase.")
                }
                className="px-2.5 py-1 rounded-lg bg-white border border-slate-200"
              >
                <Text className="text-xs font-bold text-[#0F8B8D]">
                  اردو (Urdu)
                </Text>
              </Pressable>
            </View>

            {/* Customer Profile + Logout Row (or Guest Sign In) */}
            {isSignedIn ? (
              <View className="flex-row items-center gap-2 pt-1">
                <Pressable
                  onPress={() => go("/(customer)/profile")}
                  className={`flex-1 flex-row items-center justify-between gap-2 p-2 rounded-xl border ${
                    pathname.includes("/profile")
                      ? "border-[#0F8B8D]/40 bg-[#0F8B8D]/10"
                      : "border-slate-100 bg-slate-50"
                  }`}
                >
                  <View className="flex-row items-center gap-2.5 flex-1">
                    <Avatar
                      uri={user?.avatarUrl}
                      name={firstName}
                      size={32}
                    />
                    <View className="flex-1">
                      <Text
                        className="text-xs font-semibold text-slate-900"
                        numberOfLines={1}
                      >
                        {firstName}
                      </Text>
                      <Text
                        className="text-[10px] font-medium text-slate-500"
                        numberOfLines={1}
                      >
                        Customer Profile
                      </Text>
                    </View>
                  </View>
                  <ChevronRight size={15} color="#94A3B8" />
                </Pressable>

                <Pressable
                  onPress={handleLogout}
                  className="h-9 w-9 rounded-xl border border-slate-200 bg-slate-50 items-center justify-center"
                >
                  <LogOut size={15} color="#94A3B8" />
                </Pressable>
              </View>
            ) : (
              <Pressable
                onPress={() => go("/(auth)/customer/sign-in")}
                className="flex-row items-center justify-between gap-2 p-2.5 rounded-xl bg-[#0F8B8D]"
              >
                <View className="flex-row items-center gap-2.5 flex-1">
                  <Avatar name="Guest" size={30} />
                  <View className="flex-1">
                    <Text className="text-xs font-bold text-white">Guest</Text>
                    <Text className="text-[10px] font-medium text-teal-100">
                      Sign In as Customer
                    </Text>
                  </View>
                </View>
                <ChevronRight size={15} color="#FFFFFF" />
              </Pressable>
            )}
          </View>
        </SafeAreaView>
        <Pressable className="flex-1" onPress={onClose} />
      </View>
    </Modal>
  );
}
