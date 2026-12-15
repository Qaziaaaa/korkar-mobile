import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { Bell, Briefcase, MapPin, Menu, SwitchCamera } from "lucide-react-native";
import {
  Pressable,
  RefreshControl,
  ScrollView,
  Switch,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState, LoadingState } from "@/components/ui/states";
import { WorkerDrawer } from "@/components/worker/worker-drawer";
import {
  fetchAvailableJobs,
  fetchMyWorkerJobs,
} from "@/features/worker/worker-api";
import { formatRs } from "@/lib/money";

export default function WorkerDashboardScreen() {
  const router = useRouter();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [isOnline, setIsOnline] = useState(true);

  const { data: available = [], isLoading, refetch, isRefetching } = useQuery({
    queryKey: ["worker", "jobs", "available"],
    queryFn: fetchAvailableJobs,
  });

  const { data: myJobs = [] } = useQuery({
    queryKey: ["worker", "jobs", "my"],
    queryFn: fetchMyWorkerJobs,
  });

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
      <WorkerDrawer visible={drawerOpen} onClose={() => setDrawerOpen(false)} />

      {/* Top Header matching DashboardHeader */}
      <View className="flex-row items-center justify-between border-b border-border bg-white px-4 py-2.5">
        <Pressable
          onPress={() => setDrawerOpen(true)}
          className="h-10 w-10 items-center justify-center rounded-xl bg-background border border-border"
        >
          <Menu size={20} color="#123B5D" />
        </Pressable>

        <View className="flex-row items-center gap-2 rounded-full border border-border bg-background px-3 py-1">
          <View
            className={`h-2 w-2 rounded-full ${
              isOnline ? "bg-success" : "bg-muted-foreground"
            }`}
          />
          <Text className="text-xs font-bold text-navy">
            {isOnline ? "Online" : "Offline"}
          </Text>
          <Switch
            value={isOnline}
            onValueChange={setIsOnline}
            trackColor={{ false: "#CBD5E1", true: "#0F766E" }}
            thumbColor="#FFFFFF"
          />
        </View>

        <Pressable
          onPress={() => router.push("/(worker)/notifications")}
          className="h-10 w-10 items-center justify-center rounded-xl bg-background border border-border"
        >
          <Bell size={18} color="#123B5D" />
        </Pressable>
      </View>

      <ScrollView
        contentContainerClassName="p-4 gap-3.5 pb-8"
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => {
              void refetch();
            }}
          />
        }
      >
        <View className="flex-row items-center justify-between">
          <Text className="text-lg font-extrabold text-navy">
            Nearby Job Requests
          </Text>
          <Badge label={`${myJobs.length} Active`} tone="teal" />
        </View>

        {isLoading ? (
          <LoadingState label="Scanning nearby job requests..." />
        ) : available.length === 0 ? (
          <EmptyState
            title="No job requests nearby"
            description="Stay online and pull down to refresh for incoming customer jobs."
            icon={<Briefcase size={28} color="#64748B" />}
          />
        ) : (
          available.map((job) => (
            <Card key={job.id} className="gap-2.5">
              <View className="flex-row items-start justify-between gap-2">
                <View className="flex-1">
                  <Text className="text-xs font-bold uppercase text-teal">
                    {job.category?.name || "Service Request"}
                  </Text>
                  <Text className="mt-0.5 text-base font-extrabold text-navy">
                    {job.title}
                  </Text>
                </View>
                <Badge
                  label={job.urgency || "NORMAL"}
                  tone={job.urgency === "EMERGENCY" ? "danger" : "orange"}
                />
              </View>

              {job.description ? (
                <Text className="text-xs text-muted-foreground" numberOfLines={2}>
                  {job.description}
                </Text>
              ) : null}

              <View className="flex-row items-center justify-between border-t border-border pt-2.5">
                <View className="flex-row items-center gap-1 flex-1">
                  <MapPin size={13} color="#64748B" />
                  <Text className="text-xs text-muted-foreground" numberOfLines={1}>
                    {job.area || job.address || "Peshawar"}
                  </Text>
                </View>
                {job.estimatedBudget ? (
                  <Text className="text-xs font-extrabold text-navy">
                    Est. {formatRs(job.estimatedBudget)}
                  </Text>
                ) : null}
              </View>

              <Button
                size="sm"
                onPress={() => router.push(`/(worker)/jobs/${job.id}`)}
              >
                View & Send Offer
              </Button>
            </Card>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
