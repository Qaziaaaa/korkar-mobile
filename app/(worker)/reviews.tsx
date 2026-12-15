import React from "react";
import { useQuery } from "@tanstack/react-query";
import { Star } from "lucide-react-native";
import { FlatList, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Card } from "@/components/ui/card";
import { ScreenHeader } from "@/components/ui/screen-header";
import { EmptyState, LoadingState } from "@/components/ui/states";
import { fetchWorkerReviews } from "@/features/worker/worker-api";

export default function WorkerReviewsScreen() {
  const { data: reviews = [], isLoading } = useQuery({
    queryKey: ["worker", "reviews"],
    queryFn: fetchWorkerReviews,
  });

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
      <ScreenHeader title="Customer Reviews" showBack />
      {isLoading ? (
        <LoadingState label="Loading reviews..." />
      ) : (
        <FlatList
          data={reviews}
          keyExtractor={(item) => item.id}
          contentContainerClassName="p-4 gap-3"
          ListEmptyComponent={
            <EmptyState
              title="No reviews yet"
              description="Completed jobs with customer feedback will appear here."
              icon={<Star size={28} color="#F59E0B" />}
            />
          }
          renderItem={({ item }) => (
            <Card className="gap-1.5">
              <View className="flex-row items-center justify-between">
                <Text className="text-sm font-bold text-navy">
                  {item.customer?.name || "Customer"}
                </Text>
                <View className="flex-row items-center gap-1">
                  <Star size={14} color="#F59E0B" />
                  <Text className="text-xs font-bold text-navy">{item.rating}/5</Text>
                </View>
              </View>
              {item.comment ? (
                <Text className="text-xs text-muted-foreground">
                  {item.comment}
                </Text>
              ) : null}
            </Card>
          )}
        />
      )}
    </SafeAreaView>
  );
}

