import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { usePathname, useRouter } from "expo-router";
import {
  Briefcase,
  ChevronRight,
  LayoutDashboard,
  LogOut,
  Star,
  TrendingUp,
  Wallet,
  Wrench,
  X,
} from "lucide-react-native";
import { Modal, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Avatar } from "@/components/ui/avatar";
import { logoutUser } from "@/features/auth/auth-api";
import {
  fetchMyWorkerJobs,
  fetchWorkerMe,
  resolveWorkerMediaUrl,
} from "@/features/worker/worker-api";
import { getStoredUser } from "@/lib/auth-storage";
import { disconnectSocket } from "@/lib/socket";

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
  const [loggingOut, setLoggingOut] = useState(false);

  const { data: myJobs = [] } = useQuery({
    queryKey: ["worker", "jobs", "my"],
    queryFn: fetchMyWorkerJobs,
    enabled: visible,
  });

  const { data: profileMe } = useQuery({
    queryKey: ["worker", "me"],
    queryFn: fetchWorkerMe,
    enabled: visible,
  });

  const upcomingJobsCount = myJobs.length;
  const displayName =
    profileMe?.name || user?.name || user?.phone || "Worker Profile";
  const avatarUri = resolveWorkerMediaUrl(
    profileMe?.avatarUrl || user?.avatarUrl
  );
  const rawRating = profileMe?.workerProfile?.rating;
  const ratingValue =
    typeof rawRating === "number" && !Number.isNaN(rawRating) && rawRating > 0
      ? rawRating
      : null;
  const completedCount = profileMe?.workerProfile?.completedJobs ?? 0;

  const go = (path: string) => {
    onClose();
    router.push(path as never);
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      onClose();
      disconnectSocket();
      await logoutUser("WORKER");
      router.replace("/(auth)/worker/sign-in");
    } finally {
      setLoggingOut(false);
    }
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
      <View
        style={{
          flex: 1,
          flexDirection: "row",
          backgroundColor: "rgba(15, 23, 42, 0.6)",
        }}
      >
        <SafeAreaView
          style={{
            width: 264,
            height: "100%",
            backgroundColor: "#FFFFFF",
            borderRightWidth: 1,
            borderRightColor: "#E2E8F0",
            padding: 16,
            justifyContent: "space-between",
          }}
          edges={["top", "bottom"]}
        >
          <View style={{ gap: 20, flex: 1 }}>
            {/* Top Brand Logo (WORKERFIX + Worker Portal + Close X) */}
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                paddingHorizontal: 4,
                paddingBottom: 12,
                borderBottomWidth: 1,
                borderBottomColor: "#F1F5F9",
              }}
            >
              <View style={{ gap: 2 }}>
                <View style={{ flexDirection: "row", alignItems: "center" }}>
                  <Text
                    style={{
                      fontSize: 17,
                      fontWeight: "900",
                      color: "#0F8B8D",
                      letterSpacing: 0.4,
                    }}
                  >
                    WORKER
                  </Text>
                  <Text
                    style={{
                      fontSize: 17,
                      fontWeight: "900",
                      color: "#123B5D",
                      letterSpacing: 0.4,
                    }}
                  >
                    FIX
                  </Text>
                  <View style={{ marginLeft: 3, marginTop: -6 }}>
                    <Wrench size={11} color="#0F8B8D" />
                  </View>
                </View>
                <Text style={{ fontSize: 11, fontWeight: "500", color: "#64748B" }}>
                  Worker Portal
                </Text>
              </View>

              <Pressable
                onPress={onClose}
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 999,
                  backgroundColor: "#F1F5F9",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <X size={16} color="#475569" />
              </Pressable>
            </View>

            {/* Grouped Navigation Links (Exact 2 sections, 4 items) */}
            <ScrollView showsVerticalScrollIndicator={false}>
              <View style={{ gap: 16 }}>
                {navSections.map((section) => (
                  <View key={section.heading} style={{ gap: 4 }}>
                    <Text
                      style={{
                        paddingHorizontal: 12,
                        fontSize: 10,
                        fontWeight: "800",
                        letterSpacing: 0.8,
                        color: "#94A3B8",
                      }}
                    >
                      {section.heading}
                    </Text>
                    <View style={{ gap: 2 }}>
                      {section.items.map((item) => {
                        const Icon = item.icon;
                        return (
                          <Pressable
                            key={item.path}
                            onPress={() => go(item.path)}
                            style={{
                              flexDirection: "row",
                              alignItems: "center",
                              justifyContent: "space-between",
                              borderRadius: 12,
                              paddingHorizontal: 12,
                              paddingVertical: 10,
                              backgroundColor: item.isActive
                                ? "#0F8B8D"
                                : "transparent",
                            }}
                          >
                            <View
                              style={{
                                flexDirection: "row",
                                alignItems: "center",
                                gap: 10,
                              }}
                            >
                              <Icon
                                size={16}
                                color={item.isActive ? "#FFFFFF" : "#94A3B8"}
                              />
                              <Text
                                style={{
                                  fontSize: 12.5,
                                  fontWeight: "700",
                                  color: item.isActive ? "#FFFFFF" : "#334155",
                                }}
                              >
                                {item.label}
                              </Text>
                            </View>

                            {item.badge ? (
                              <View
                                style={{
                                  borderRadius: 999,
                                  paddingHorizontal: 8,
                                  paddingVertical: 2,
                                  backgroundColor: item.isActive
                                    ? "#FFFFFF"
                                    : "#F59E0B",
                                }}
                              >
                                <Text
                                  style={{
                                    fontSize: 10,
                                    fontWeight: "800",
                                    color: item.isActive ? "#0F8B8D" : "#FFFFFF",
                                  }}
                                >
                                  {item.badge}
                                </Text>
                              </View>
                            ) : item.isActive ? (
                              <ChevronRight size={14} color="rgba(255,255,255,0.85)" />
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

          {/* Bottom Worker Profile Card + Logout */}
          <View
            style={{
              borderTopWidth: 1,
              borderTopColor: "#F1F5F9",
              paddingTop: 12,
              flexDirection: "row",
              alignItems: "center",
              gap: 8,
            }}
          >
            <Pressable
              onPress={() => go("/(worker)/profile")}
              style={{
                flex: 1,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 8,
                borderRadius: 12,
                borderWidth: 1,
                padding: 10,
                borderColor: pathname.includes("/profile")
                  ? "rgba(15, 139, 141, 0.3)"
                  : "#F1F5F9",
                backgroundColor: pathname.includes("/profile")
                  ? "rgba(15, 139, 141, 0.1)"
                  : "rgba(248, 250, 252, 0.9)",
              }}
            >
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10, flex: 1 }}>
                <Avatar uri={avatarUri} name={displayName} size={36} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: "700",
                      color: "#123B5D",
                    }}
                    numberOfLines={1}
                  >
                    {displayName}
                  </Text>

                  <View style={{ flexDirection: "row", alignItems: "center", gap: 3 }}>
                    {ratingValue !== null ? (
                      <>
                        {[0, 1, 2, 3, 4].map((i) => (
                          <Star
                            key={i}
                            size={10}
                            color={
                              i < Math.floor(ratingValue) ? "#F59E0B" : "#E2E8F0"
                            }
                            fill={
                              i < Math.floor(ratingValue)
                                ? "#F59E0B"
                                : "transparent"
                            }
                          />
                        ))}
                        <Text
                          style={{
                            fontSize: 10,
                            fontWeight: "700",
                            color: "#123B5D",
                            marginLeft: 2,
                          }}
                        >
                          {ratingValue.toFixed(1)}
                        </Text>
                      </>
                    ) : (
                      <Text
                        style={{
                          fontSize: 10,
                          fontWeight: "700",
                          color: "#94A3B8",
                        }}
                      >
                        New Worker
                      </Text>
                    )}
                  </View>

                  <Text
                    style={{ fontSize: 10, fontWeight: "500", color: "#64748B" }}
                    numberOfLines={1}
                  >
                    {completedCount} Completed Orders
                  </Text>
                </View>
              </View>

              <ChevronRight size={15} color="#94A3B8" />
            </Pressable>

            <Pressable
              onPress={() => void handleLogout()}
              disabled={loggingOut}
              style={{
                width: 40,
                height: 40,
                borderRadius: 12,
                borderWidth: 1,
                borderColor: "#E2E8F0",
                backgroundColor: "rgba(248, 250, 252, 0.9)",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <LogOut size={16} color="#94A3B8" />
            </Pressable>
          </View>
        </SafeAreaView>

        <Pressable style={{ flex: 1 }} onPress={onClose} />
      </View>
    </Modal>
  );
}
