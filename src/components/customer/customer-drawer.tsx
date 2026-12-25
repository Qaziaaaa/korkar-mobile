import React, { useEffect, useMemo, useRef, useState } from "react";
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
import { Alert, Image, Modal, PanResponder, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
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
  const DRAWER_WIDTH = 264;
  const [modalVisible, setModalVisible] = useState(visible);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const drawerX = useSharedValue(-DRAWER_WIDTH);
  const backdropOpacity = useSharedValue(0);

  const runOpenAnimation = () => {
    drawerX.value = -DRAWER_WIDTH;
    backdropOpacity.value = 0;
    drawerX.value = withTiming(0, {
      duration: 260,
      easing: Easing.out(Easing.cubic),
    });
    backdropOpacity.value = withTiming(1, { duration: 240 });
  };

  useEffect(() => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    if (visible) {
      drawerX.value = -DRAWER_WIDTH;
      backdropOpacity.value = 0;
      setModalVisible(true);
    } else {
      drawerX.value = withTiming(-DRAWER_WIDTH, {
        duration: 220,
        easing: Easing.in(Easing.cubic),
      });
      backdropOpacity.value = withTiming(0, { duration: 220 });
      closeTimerRef.current = setTimeout(() => {
        setModalVisible(false);
      }, 230);
    }
    return () => {
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    };
  }, [visible, drawerX, backdropOpacity]);

  const drawerAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: drawerX.value }],
  }));

  const backdropAnimatedStyle = useAnimatedStyle(() => ({
    opacity: backdropOpacity.value,
  }));

  const drawerPanResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) =>
          g.dx < -8 && Math.abs(g.dx) > Math.abs(g.dy),
        onPanResponderMove: (_, g) => {
          const next = Math.max(-DRAWER_WIDTH, Math.min(0, g.dx));
          drawerX.value = next;
          backdropOpacity.value = 1 + next / DRAWER_WIDTH;
        },
        onPanResponderRelease: (_, g) => {
          if (g.dx < -70 || g.vx < -0.35) {
            onClose();
          } else {
            drawerX.value = withTiming(0, {
              duration: 180,
              easing: Easing.out(Easing.cubic),
            });
            backdropOpacity.value = withTiming(1, { duration: 180 });
          }
        },
      }),
    [onClose, drawerX, backdropOpacity]
  );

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

  if (!modalVisible) return null;

  return (
    <Modal
      visible={modalVisible}
      animationType="none"
      transparent
      onShow={runOpenAnimation}
      onRequestClose={onClose}
    >
      <View {...drawerPanResponder.panHandlers} className="flex-1 flex-row">
        <Animated.View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: "rgba(15, 23, 42, 0.55)" },
            backdropAnimatedStyle,
          ]}
        />
        <Animated.View style={[{ height: "100%" }, drawerAnimatedStyle]}>
        <SafeAreaView
          className="w-64 bg-white h-full border-r border-slate-200 justify-between"
          edges={["top", "bottom"]}
        >
          {/* Top Section */}
          <View className="p-4 flex-1">
            {/* Brand Logo & Mobile Close */}
            <View className="flex-row items-center justify-between pb-2 mb-4">
              <View className="gap-1">
                <View className="flex-row items-center gap-2">
                  <Image
                    source={require("../../../assets/korkar-logo.png")}
                    style={{ width: 30, height: 30, borderRadius: 8 }}
                    resizeMode="cover"
                  />
                  <Text className="text-base font-extrabold text-[#002018]">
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
                <X size={16} color="#404945" />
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
                        item.isActive ? "bg-[#00372c]" : "bg-transparent active:bg-slate-50"
                      }`}
                    >
                      <View className="flex-row items-center gap-3">
                        <Icon
                          size={18}
                          color={item.isActive ? "#FFFFFF" : "#404945"}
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
                            item.isActive ? "bg-white/20" : "bg-[#00372c]/10"
                          }`}
                        >
                          <Text
                            className={`text-[10px] font-bold ${
                              item.isActive ? "text-white" : "text-[#00372c]"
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
          <View className="p-4 border-t border-slate-100 gap-2.5">
            {/* Navy Verified Badge Card */}
            <View className="bg-[#002018] p-3.5 rounded-xl gap-1.5">
              <View className="flex-row items-center gap-2">
                <ShieldCheck size={15} color="#00372c" />
                <Text className="text-[11px] font-extrabold uppercase tracking-wider text-[#00372c]">
                  KORKAR VERIFIED
                </Text>
              </View>
              <Text className="text-[11px] leading-snug text-slate-200">
                100% Verified Pros with doorstep security PIN protection.
              </Text>
            </View>

            {/* Language Switcher */}
            <View className="flex-row items-center justify-between px-3 py-2 rounded-xl bg-white border border-slate-200">
              <View className="flex-row items-center gap-2">
                <Globe size={15} color="#00372c" />
                <Text className="text-xs font-bold text-[#002018]">
                  Language
                </Text>
              </View>
              <Pressable
                onPress={() =>
                  Alert.alert("Language", "Urdu / RTL support will be enabled in the next phase.")
                }
                className="px-2.5 py-1 rounded-lg bg-white border border-slate-200"
              >
                <Text className="text-xs font-bold text-[#00372c]">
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
                      ? "border-[#00372c]/40 bg-[#00372c]/10"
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
                  <ChevronRight size={15} color="#707975" />
                </Pressable>

                <Pressable
                  onPress={handleLogout}
                  className="h-9 w-9 rounded-xl border border-slate-200 bg-slate-50 items-center justify-center"
                >
                  <LogOut size={15} color="#707975" />
                </Pressable>
              </View>
            ) : (
              <Pressable
                onPress={() => go("/(auth)/customer/sign-in")}
                className="flex-row items-center justify-between gap-2 p-2.5 rounded-xl bg-white border border-slate-200"
              >
                <View className="flex-row items-center gap-2.5 flex-1">
                  <View
                    style={{
                      width: 34,
                      height: 34,
                      borderRadius: 999,
                      backgroundColor: "#002018",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Text style={{ fontSize: 13, fontWeight: "800", color: "#FFFFFF" }}>
                      G
                    </Text>
                  </View>
                  <View className="flex-1">
                    <Text className="text-xs font-extrabold text-[#002018]">Guest</Text>
                    <Text className="text-[11px] font-medium text-slate-500">
                      Sign In
                    </Text>
                  </View>
                </View>
                <ChevronRight size={15} color="#707975" />
              </Pressable>
            )}
          </View>
        </SafeAreaView>
        </Animated.View>
        <Pressable className="flex-1" onPress={onClose} />
      </View>
    </Modal>
  );
}
