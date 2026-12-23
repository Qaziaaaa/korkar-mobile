import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Menu, Star } from "lucide-react-native";
import { FlatList, Pressable, RefreshControl, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState, LoadingState } from "@/components/ui/states";
import { WorkerDrawer } from "@/components/worker/worker-drawer";
import {
  fetchWorkerMe,
  fetchWorkerReviewsByWorkerId,
} from "@/features/worker/worker-api";
import { formatOrderCode } from "@/lib/order-code";

export default function WorkerReviewsScreen() {
  const [drawerOpen, setDrawerOpen] = useState(false);

  const { data: me } = useQuery({
    queryKey: ["worker", "me"],
    queryFn: fetchWorkerMe,
  });

  const workerId = me?.workerProfile?.id || me?.id || "";

  const { data, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ["worker", "reviews", workerId],
    queryFn: () => fetchWorkerReviewsByWorkerId(workerId, 1, 30),
    enabled: Boolean(workerId),
  });

  const reviews = data?.reviews ?? [];
  const avg = data?.averageRating ?? me?.workerProfile?.rating ?? 0;
  const total = data?.totalReviews ?? me?.workerProfile?.reviewsCount ?? reviews.length;

  return (
    <SafeAreaView className="flex-1 bg-[#f9f9f7]" edges={["top"]}>
      <View className="flex-row items-center justify-between border-b border-slate-200 bg-white px-4 py-3">
        <View className="flex-row items-center gap-3">
          <Pressable
            onPress={() => setDrawerOpen(true)}
            className="h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-slate-50"
          >
            <Menu size={20} color="#002018" />
          </Pressable>
          <Text className="text-lg font-extrabold text-[#002018]">
            Reviews & Ratings
          </Text>
        </View>
      </View>

      {isLoading ? (
        <LoadingState label="Loading reviews..." />
      ) : (
        <FlatList
          data={reviews}
          keyExtractor={(item) => item.id}
          contentContainerClassName="p-4 gap-3 pb-10"
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={() => void refetch()}
              tintColor="#00372c"
            />
          }
          ListHeaderComponent={
            <Card className="mb-2 gap-3 p-4">
              <View className="flex-row items-center justify-between">
                <View>
                  <Text className="text-3xl font-black text-[#002018]">
                    {avg.toFixed(1)}
                  </Text>
                  <Text className="text-xs text-slate-500">
                    Based on {total} customer review{total === 1 ? "" : "s"}
                  </Text>
                </View>
                <View className="flex-row gap-1">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <Star
                      key={s}
                      size={18}
                      color="#fcaa33"
                      fill={s <= Math.round(avg) ? "#fcaa33" : "transparent"}
                    />
                  ))}
                </View>
              </View>

              {[5, 4, 3, 2, 1].map((star) => {
                const count =
                  data?.breakdown?.[star] ??
                  reviews.filter((r) => Math.round(r.rating) === star).length;
                const pct = total > 0 ? Math.round((count / total) * 100) : 0;
                return (
                  <View key={star} className="flex-row items-center gap-2">
                    <Text className="w-4 text-[11px] font-bold text-slate-600">
                      {star}★
                    </Text>
                    <View className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                      <View
                        className="h-full rounded-full bg-amber-400"
                        style={{ width: `${pct}%` }}
                      />
                    </View>
                    <Text className="w-7 text-right text-[11px] text-slate-400">
                      {count}
                    </Text>
                  </View>
                );
              })}
            </Card>
          }
          renderItem={({ item }) => (
            <Card className="gap-2">
              <View className="flex-row items-center justify-between">
                <Text className="text-xs font-extrabold text-[#002018]">
                  {item.reviewerName || item.customer?.name || "Customer"}
                </Text>
                <Badge label={`★ ${item.rating}/5`} tone="orange" />
              </View>
              {item.job?.title || item.jobId ? (
                <Text className="text-[11px] font-semibold text-[#00372c]">
                  {item.job?.title || formatOrderCode(item.jobId || "")}
                </Text>
              ) : null}
              {item.comment ? (
                <Text className="text-xs leading-5 text-slate-600">
                  {item.comment}
                </Text>
              ) : null}
              {Array.isArray(item.tags) && item.tags.length > 0 ? (
                <View className="flex-row flex-wrap gap-1.5 pt-1">
                  {item.tags.map((tag) => (
                    <Badge key={tag} label={tag} tone="teal" />
                  ))}
                </View>
              ) : null}
              {item.createdAt ? (
                <Text className="text-[10px] text-slate-400">
                  {new Date(item.createdAt).toLocaleDateString()}
                </Text>
              ) : null}
            </Card>
          )}
          ListEmptyComponent={
            <EmptyState
              icon={<Star size={30} color="#fcaa33" />}
              title="No reviews yet"
              description="Completed jobs rated by customers will appear here."
            />
          }
        />
      )}

      <WorkerDrawer visible={drawerOpen} onClose={() => setDrawerOpen(false)} />
    </SafeAreaView>
  );
}
