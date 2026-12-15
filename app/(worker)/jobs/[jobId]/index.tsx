import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { MapPin, Wrench } from "lucide-react-native";
import { ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ScreenHeader } from "@/components/ui/screen-header";
import { LoadingState } from "@/components/ui/states";
import {
  fetchWorkerJobDetail,
  submitWorkerOffer,
} from "@/features/worker/worker-api";

export default function WorkerJobDetailScreen() {
  const { jobId } = useLocalSearchParams<{ jobId: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();

  const [price, setPrice] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const { data: job, isLoading } = useQuery({
    queryKey: ["worker", "job", jobId],
    queryFn: () => fetchWorkerJobDetail(jobId!),
    enabled: Boolean(jobId),
  });

  const handleSubmitOffer = async () => {
    const amount = Number(price);
    if (!jobId || !amount || amount <= 0) {
      setFeedback("Enter a valid visit/offer amount in Rs.");
      return;
    }
    setSubmitting(true);
    setFeedback(null);
    try {
      await submitWorkerOffer({
        jobId,
        proposedPrice: amount,
        message: message.trim() || undefined,
      });
      setFeedback("Offer sent to customer!");
      await queryClient.invalidateQueries({ queryKey: ["worker", "jobs"] });
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "Failed to send offer");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
      <ScreenHeader
        title={job?.title || "Job Details"}
        subtitle={job?.category?.name || "Service Request"}
        showBack
      />

      {isLoading || !job ? (
        <LoadingState label="Loading job..." />
      ) : (
        <ScrollView contentContainerClassName="p-4 gap-4 pb-10">
          <Card className="gap-3">
            <Badge label={job.status.replace(/_/g, " ")} tone="teal" dot />
            <Text className="text-lg font-extrabold text-navy">{job.title}</Text>
            {job.description ? (
              <Text className="text-sm text-foreground">{job.description}</Text>
            ) : null}
            <View className="flex-row items-center gap-1.5">
              <MapPin size={14} color="#64748B" />
              <Text className="text-xs text-muted-foreground">
                {job.area || job.address || "Location"}
              </Text>
            </View>

            <View className="mt-2 flex-row gap-2.5">
              <Button
                variant="navy"
                className="flex-1"
                onPress={() =>
                  router.push(`/(worker)/jobs/${job.id}/negotiation`)
                }
              >
                Negotiation
              </Button>
              <Button
                variant="outline"
                className="flex-1"
                onPress={() => router.push(`/(worker)/jobs/${job.id}/repair`)}
              >
                <Wrench size={14} color="#0F766E" />
                <Text className="text-xs font-bold text-teal">Repair Flow</Text>
              </Button>
            </View>
          </Card>

          <Card className="gap-3">
            <Text className="text-base font-extrabold text-navy">
              Submit Your Offer
            </Text>
            <Input
              label="Visit / Proposed Charge (Rs.)"
              placeholder="e.g. 500"
              keyboardType="numeric"
              value={price}
              onChangeText={setPrice}
            />
            <Input
              label="Message to Customer (optional)"
              placeholder="I can arrive within 30 minutes..."
              value={message}
              onChangeText={setMessage}
            />
            {feedback ? (
              <Text className="text-xs font-semibold text-teal">{feedback}</Text>
            ) : null}
            <Button loading={submitting} onPress={handleSubmitOffer}>
              Send Offer
            </Button>
          </Card>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

