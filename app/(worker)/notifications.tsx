import React, { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { Bell, CheckCheck, Menu } from "lucide-react-native";
import { FlatList, Pressable, RefreshControl, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Badge } from "@/components/ui/badge";
import { EmptyState, LoadingState } from "@/components/ui/states";
import { WorkerDrawer } from "@/components/worker/worker-drawer";
import {
  fetchWorkerNotifications,
  markAllWorkerNotificationsRead,
  markWorkerNotificationRead,
  type WorkerNotificationItem,
} from "@/features/worker/worker-api";
import { getSocket } from "@/lib/socket";
import { SOCKET_EVENTS } from "@/lib/socket-events";

export default function WorkerNotificationsScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [filter, setFilter] = useState<"all" | "unread">("all");

  const { data = [], isLoading, refetch, isRefetching } = useQuery({
    queryKey: ["worker", "notifications"],
    queryFn: fetchWorkerNotifications,
  });

  useEffect(() => {
    const socket = getSocket("WORKER");
    const refresh = () => {
      void queryClient.invalidateQueries({ queryKey: ["worker", "notifications"] });
    };
    socket.on(SOCKET_EVENTS.notificationNew, refresh);
    return () => {
      socket.off(SOCKET_EVENTS.notificationNew, refresh);
    };
  }, [queryClient]);

  const rows = useMemo(
    () => (filter === "unread" ? data.filter((n) => !n.isRead) : data),
    [data, filter]
  );

  const handlePressItem = async (item: WorkerNotificationItem) => {
    if (!item.isRead) {
      await markWorkerNotificationRead(item.id).catch(() => {});
      void queryClient.invalidateQueries({ queryKey: ["worker", "notifications"] });
    }
    if (item.resourceId && (item.type || "").toUpperCase().includes("JOB")) {
      router.push(`/(worker)/jobs/${item.resourceId}`);
    }
  };

  const handleMarkAll = async () => {
    await markAllWorkerNotificationsRead().catch(() => {});
    void queryClient.invalidateQueries({ queryKey: ["worker", "notifications"] });
  };

  return (
    <SafeAreaView className="flex-1 bg-[#F8FAFC]" edges={["top"]}>
      <View className="flex-row items-center justify-between border-b border-slate-200 bg-white px-4 py-3">
        <View className="flex-row items-center gap-3">
          <Pressable
            onPress={() => setDrawerOpen(true)}
            className="h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-slate-50"
          >
            <Menu size={20} color="#123B5D" />
          </Pressable>
          <Text className="text-lg font-extrabold text-[#123B5D]">
            Notifications
          </Text>
        </View>
        <Pressable
          onPress={handleMarkAll}
          className="flex-row items-center gap-1 rounded-full bg-[#0F8B8D]/10 px-3 py-1.5"
        >
          <CheckCheck size={14} color="#0F8B8D" />
          <Text className="text-xs font-bold text-[#0F8B8D]">Mark all read</Text>
        </Pressable>
      </View>

      <View className="mx-4 mt-3 flex-row rounded-2xl border border-slate-200 bg-slate-200/70 overflow-hidden">
        {(["all", "unread"] as const).map((t) => {
          const active = filter === t;
          return (
            <Pressable
              key={t}
              onPress={() => setFilter(t)}
              className={`flex-1 py-2.5 ${active ? "bg-white" : ""}`}
            >
              <Text
                className={`text-center text-xs font-extrabold capitalize ${
                  active ? "text-[#123B5D]" : "text-slate-600"
                }`}
              >
                {t}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {isLoading ? (
        <LoadingState label="Loading notifications..." />
      ) : (
        <FlatList
          data={rows}
          keyExtractor={(item) => item.id}
          contentContainerClassName="p-4 gap-2.5 pb-10"
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={() => void refetch()}
              tintColor="#0F8B8D"
            />
          }
          renderItem={({ item }) => (
            <Pressable
              onPress={() => void handlePressItem(item)}
              className={`rounded-2xl border p-3.5 gap-1 ${
                item.isRead
                  ? "border-slate-200 bg-white"
                  : "border-[#0F8B8D]/30 bg-[#0F8B8D]/5"
              }`}
            >
              <View className="flex-row items-center justify-between">
                <Text className="flex-1 text-sm font-extrabold text-[#123B5D]">
                  {item.title}
                </Text>
                {!item.isRead ? <Badge label="New" tone="teal" dot /> : null}
              </View>
              <Text className="text-xs leading-5 text-slate-600">
                {item.body || item.message}
              </Text>
              {item.createdAt ? (
                <Text className="text-[10px] text-slate-400">
                  {new Date(item.createdAt).toLocaleString()}
                </Text>
              ) : null}
            </Pressable>
          )}
          ListEmptyComponent={
            <EmptyState
              icon={<Bell size={30} color="#0F8B8D" />}
              title="No notifications"
              description="Job alerts, offer updates, and wallet settlements will appear here."
            />
          }
        />
      )}

      <WorkerDrawer visible={drawerOpen} onClose={() => setDrawerOpen(false)} />
    </SafeAreaView>
  );
}
