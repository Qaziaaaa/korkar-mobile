import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { Briefcase, MapPin } from "lucide-react-native";
import { FlatList, Pressable, RefreshControl, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { ScreenHeader } from "@/components/ui/screen-header";
import { EmptyState, LoadingState } from "@/components/ui/states";
import {
  fetchAvailableJobs,
  fetchMyWorkerJobs,
} from "@/features/worker/worker-api";
import { formatRs } from "@/lib/money";

export default function WorkerJobsScreen() {
  const router = useRouter();
  const [tab, setTab] = useState<"available" | "my">("available");

  const availableQuery = useQuery({
    queryKey: ["worker", "jobs", "available"],
    queryFn: fetchAvailableJobs,
    enabled: tab === "available",
  });

  const myQuery = useQuery({
    queryKey: ["worker", "jobs", "my"],
    queryFn: fetchMyWorkerJobs,
    enabled: tab === "my",
  });

  const activeQuery = tab === "available" ? availableQuery : myQuery;
  const jobs = activeQuery.data ?? [];

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
      <ScreenHeader title="Jobs" subtitle="Find work & manage active jobs" />

      <View className="flex-row gap-2 bg-white px-4 py-3 border-b border-border">
        <Pressable
          onPress={() => setTab("available")}
          className={`rounded-full px-4 py-1.5 ${
            tab === "available" ? "bg-teal" : "bg-muted"
          }`}
        >
          <Text
            className={`text-xs font-bold ${
              tab === "available" ? "text-white" : "text-muted-foreground"
            }`}
          >
            Available
          </Text>
        </Pressable>
        <Pressable
          onPress={() => setTab("my")}
          className={`rounded-full px-4 py-1.5 ${
            tab === "my" ? "bg-teal" : "bg-muted"
          }`}
        >
          <Text
            className={`text-xs font-bold ${
              tab === "my" ? "text-white" : "text-muted-foreground"
            }`}
          >
            My Active Jobs
          </Text>
        </Pressable>
      </View>

      {activeQuery.isLoading ? (
        <LoadingState label="Loading jobs..." />
      ) : (
        <FlatList
          data={jobs}
          keyExtractor={(item) => item.id}
          contentContainerClassName="p-4 gap-3 pb-8"
          refreshControl={
            <RefreshControl
              refreshing={activeQuery.isRefetching}
              onRefresh={() => {
                void activeQuery.refetch();
              }}
            />
          }
          ListEmptyComponent={
            <EmptyState
              title="No jobs in this list"
              description="Check back soon for new service requests."
              icon={<Briefcase size={28} color="#64748B" />}
            />
          }
          renderItem={({ item }) => (
            <Pressable onPress={() => router.push(`/(worker)/jobs/${item.id}`)}>
              <Card>
                <View className="flex-row items-start justify-between gap-2">
                  <View className="flex-1">
                    <Text className="text-sm font-bold text-navy">{item.title}</Text>
                    <Text className="mt-0.5 text-xs text-muted-foreground">
                      {item.category?.name || "Service"}
                    </Text>
                  </View>
                  <Badge label={item.status.replace(/_/g, " ")} tone="teal" dot />
                </View>
                <View className="mt-3 flex-row items-center justify-between border-t border-border pt-2.5">
                  <View className="flex-row items-center gap-1 flex-1">
                    <MapPin size={13} color="#64748B" />
                    <Text className="text-xs text-muted-foreground" numberOfLines={1}>
                      {item.area || item.address || "Location"}
                    </Text>
                  </View>
                  {item.estimatedBudget ? (
                    <Text className="text-xs font-bold text-teal">
                      {formatRs(item.estimatedBudget)}
                    </Text>
                  ) : null}
                </View>
              </Card>
            </Pressable>
          )}
        />
      )}
    </SafeAreaView>
  );
}

