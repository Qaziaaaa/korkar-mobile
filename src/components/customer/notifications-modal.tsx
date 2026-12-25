import React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { Bell, CheckCheck, Clock, X } from "lucide-react-native";
import { FlatList, Modal, Pressable, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  fetchCustomerNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "@/features/customer/customer-api";
import { getAccessToken } from "@/lib/auth-storage";

function formatTimeAgo(dateString?: string) {
  if (!dateString) return "";
  const diffMs = Date.now() - new Date(dateString).getTime();
  const mins = Math.floor(diffMs / 60000);
  const hours = Math.floor(diffMs / 3600000);
  const days = Math.floor(diffMs / 86400000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  if (hours < 24) return `${hours}h ago`;
  return `${days}d ago`;
}

export function NotificationsModal({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const isSignedIn = Boolean(getAccessToken("CUSTOMER"));

  const { data: notifications = [], isLoading } = useQuery({
    queryKey: ["customer", "notifications"],
    queryFn: fetchCustomerNotifications,
    enabled: visible && isSignedIn,
  });

  const markAll = useMutation({
    mutationFn: markAllNotificationsRead,
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["customer", "notifications"],
      });
    },
  });

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView className="flex-1 bg-[#f9f9f7]" edges={["top", "bottom"]}>
        <View className="flex-row items-center justify-between border-b border-slate-200 bg-white px-4 py-3">
          <View className="flex-row items-center gap-2">
            <Bell size={18} color="#00372c" />
            <Text className="text-base font-extrabold text-[#002018]">
              Notifications
            </Text>
          </View>
          <View className="flex-row items-center gap-2">
            <Pressable
              onPress={() => markAll.mutate()}
              className="flex-row items-center gap-1 rounded-lg bg-[#00372c]/10 px-2.5 py-1.5"
            >
              <CheckCheck size={14} color="#00372c" />
              <Text className="text-xs font-bold text-[#00372c]">
                Mark all read
              </Text>
            </Pressable>
            <Pressable
              onPress={onClose}
              className="h-8 w-8 rounded-full bg-slate-100 items-center justify-center"
            >
              <X size={16} color="#404945" />
            </Pressable>
          </View>
        </View>

        {!isSignedIn ? (
          <View className="flex-1 items-center justify-center p-6 gap-3">
            <Bell size={34} color="#c0c8c4" />
            <Text className="text-base font-extrabold text-[#002018]">
              Sign in to view notifications
            </Text>
            <Text className="text-xs text-slate-500 text-center">
              Get real-time alerts for technician offers, arrivals, and quotes.
            </Text>
            <Pressable
              onPress={() => {
                onClose();
                router.push("/(auth)/customer/sign-in");
              }}
              className="mt-1 px-6 py-3 rounded-full bg-[#00372c]"
            >
              <Text className="text-xs font-bold text-white">Sign In</Text>
            </Pressable>
          </View>
        ) : (
        <FlatList
          data={notifications}
          keyExtractor={(item) => item.id}
          contentContainerClassName="p-4 gap-2.5"
          ListEmptyComponent={
            <View className="items-center justify-center py-16">
              <Bell size={32} color="#c0c8c4" />
              <Text className="mt-2 text-sm font-bold text-slate-500">
                {isLoading ? "Loading notifications..." : "No notifications yet"}
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            const unread = !(item.isRead ?? item.read);
            return (
              <Pressable
                onPress={() => {
                  if (unread) {
                    void markNotificationRead(item.id).then(() => {
                      void queryClient.invalidateQueries({
                        queryKey: ["customer", "notifications"],
                      });
                    });
                  }
                  onClose();
                  if (item.jobId) {
                    router.push(`/(customer)/jobs/${item.jobId}/tracking`);
                  } else {
                    router.push("/(customer)/jobs");
                  }
                }}
                className={`rounded-2xl border p-3.5 gap-1 ${
                  unread
                    ? "bg-[#00372c]/5 border-[#00372c]/25"
                    : "bg-white border-slate-200"
                }`}
              >
                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-sm font-bold text-[#002018] flex-1">
                    {item.title}
                  </Text>
                  {item.createdAt ? (
                    <View className="flex-row items-center gap-1">
                      <Clock size={11} color="#707975" />
                      <Text className="text-[10px] text-slate-400">
                        {formatTimeAgo(item.createdAt)}
                      </Text>
                    </View>
                  ) : null}
                </View>
                {item.body ? (
                  <Text className="text-xs text-slate-600">{item.body}</Text>
                ) : null}
              </Pressable>
            );
          }}
        />
        )}
      </SafeAreaView>
    </Modal>
  );
}

