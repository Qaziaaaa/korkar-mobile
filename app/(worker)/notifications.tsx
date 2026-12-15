import React from "react";
import { useQuery } from "@tanstack/react-query";
import { Bell } from "lucide-react-native";
import { FlatList, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Card } from "@/components/ui/card";
import { ScreenHeader } from "@/components/ui/screen-header";
import { EmptyState, LoadingState } from "@/components/ui/states";
import { fetchWorkerNotifications } from "@/features/worker/worker-api";

export default function WorkerNotificationsScreen() {
  const { data: items = [], isLoading } = useQuery({
    queryKey: ["worker", "notifications"],
    queryFn: fetchWorkerNotifications,
  });

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
      <ScreenHeader title="Notifications" showBack />
      {isLoading ? (
        <LoadingState label="Loading notifications..." />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => item.id}
          contentContainerClassName="p-4 gap-3"
          ListEmptyComponent={
            <EmptyState
              title="All caught up"
              description="New job alerts and updates will appear here."
              icon={<Bell size={28} color="#64748B" />}
            />
          }
          renderItem={({ item }) => (
            <Card>
              <Text className="text-sm font-bold text-navy">{item.title}</Text>
              {item.body ? (
                <Text className="mt-1 text-xs text-muted-foreground">
                  {item.body}
                </Text>
              ) : null}
            </Card>
          )}
        />
      )}
    </SafeAreaView>
  );
}

