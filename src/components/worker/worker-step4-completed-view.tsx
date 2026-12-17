import React, { useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ShieldCheck,
  Star,
} from "lucide-react-native";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { Avatar } from "@/components/ui/avatar";
import {
  resolveWorkerMediaUrl,
  submitCustomerReview,
  type WorkerJobItem,
} from "@/features/worker/worker-api";
import { formatRs } from "@/lib/money";

const REVIEW_TAGS = [
  "Polite & Cooperative",
  "Fast Payment",
  "Clear Directions",
  "Safe Environment",
];

export function WorkerStep4CompletedView({
  job,
  onDone,
}: {
  job: WorkerJobItem;
  onDone: () => void;
}) {
  const [rating, setRating] = useState(5);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const visitFee =
    Number(
      job.lockedVisitCharge ?? job.suggestedVisitCharge ?? job.visitCharge ?? 500
    ) || 0;
  const repairFee = Number(job.repairCharge ?? 0) || 0;
  const totalEarning = Number(job.totalAmount ?? visitFee + repairFee) || 0;
  const customerName = job.customer?.name || "Customer";
  const areaCity = [job.area || "Location", job.city || "Peshawar"].join(" · ");

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleSubmitAndReturn = async () => {
    setSubmitting(true);
    setError(null);
    try {
      await submitCustomerReview(job.id, {
        rating,
        tags: selectedTags.length > 0 ? selectedTags : undefined,
        comment: comment.trim() || undefined,
      });
      onDone();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not submit rating. Try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-[#F8FAFC]" edges={["top", "bottom"]}>
      {/* Top Customer Mini Bar */}
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          backgroundColor: "#FFFFFF",
          borderBottomWidth: 1,
          borderBottomColor: "#E2E8F0",
          paddingHorizontal: 16,
          paddingVertical: 12,
          gap: 10,
        }}
      >
        <View
          style={{
            width: 38,
            height: 38,
            borderRadius: 999,
            backgroundColor: "#F1F5F9",
            borderWidth: 1,
            borderColor: "#E2E8F0",
            alignItems: "center",
            justifyContent: "center",
            overflow: "hidden",
          }}
        >
          {job.customer?.avatarUrl ? (
            <Avatar
              uri={resolveWorkerMediaUrl(job.customer.avatarUrl)}
              name={customerName}
              size={38}
            />
          ) : (
            <Text style={{ fontSize: 12, fontWeight: "800", color: "#123B5D" }}>
              {customerName.slice(0, 2).toUpperCase()}
            </Text>
          )}
        </View>
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
            <Text
              style={{ fontSize: 13, fontWeight: "800", color: "#123B5D" }}
              numberOfLines={1}
            >
              {customerName}
            </Text>
            <ShieldCheck size={14} color="#16A34A" />
          </View>
          <Text style={{ fontSize: 11, color: "#64748B" }} numberOfLines={1}>
            {areaCity}
          </Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 36 }}>
        {/* Card 1: Job Completed & Settled Summary */}
        <View
          style={{
            borderRadius: 24,
            borderWidth: 1,
            borderColor: "#E2E8F0",
            backgroundColor: "#FFFFFF",
            padding: 22,
            alignItems: "center",
            gap: 10,
          }}
        >
          <View
            style={{
              width: 64,
              height: 64,
              borderRadius: 999,
              backgroundColor: "#ECFDF5",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <CheckCircle2 size={32} color="#059669" />
          </View>

          <Text
            style={{
              fontSize: 18,
              fontWeight: "900",
              color: "#0F172A",
              textAlign: "center",
              marginTop: 2,
            }}
          >
            Job Completed & Settled! 🎉
          </Text>
          <Text style={{ fontSize: 12, color: "#64748B", textAlign: "center" }}>
            Payment collected directly from customer.
          </Text>

          <View
            style={{
              width: "100%",
              marginTop: 6,
              borderRadius: 16,
              backgroundColor: "rgba(236, 253, 245, 0.8)",
              borderWidth: 1,
              borderColor: "#A7F3D0",
              padding: 14,
              gap: 8,
            }}
          >
            <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
              <Text style={{ fontSize: 12, color: "#065F46" }}>
                Diagnostic Visit Fee:
              </Text>
              <Text style={{ fontSize: 12.5, fontWeight: "700", color: "#064E3B" }}>
                {formatRs(visitFee)}
              </Text>
            </View>

            {repairFee > 0 ? (
              <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                <Text style={{ fontSize: 12, color: "#065F46" }}>
                  Completed Repair Amount:
                </Text>
                <Text style={{ fontSize: 12.5, fontWeight: "700", color: "#064E3B" }}>
                  {formatRs(repairFee)}
                </Text>
              </View>
            ) : null}

            <View
              style={{
                borderTopWidth: 1,
                borderTopColor: "rgba(167, 243, 208, 0.9)",
                paddingTop: 8,
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <Text style={{ fontSize: 13.5, fontWeight: "900", color: "#064E3B" }}>
                Total Earning:
              </Text>
              <Text style={{ fontSize: 17, fontWeight: "900", color: "#059669" }}>
                +{formatRs(totalEarning)}
              </Text>
            </View>
          </View>
        </View>

        {/* Card 2: Rate Your Experience */}
        <View
          style={{
            borderRadius: 24,
            borderWidth: 1,
            borderColor: "#E2E8F0",
            backgroundColor: "#FFFFFF",
            padding: 18,
            gap: 14,
          }}
        >
          <Text
            style={{
              fontSize: 13.5,
              fontWeight: "800",
              color: "#0F172A",
              textAlign: "center",
            }}
          >
            Rate your experience with {customerName}
          </Text>

          <View style={{ flexDirection: "row", justifyContent: "center", gap: 10 }}>
            {[1, 2, 3, 4, 5].map((star) => (
              <Pressable key={star} onPress={() => setRating(star)} style={{ padding: 2 }}>
                <Star
                  size={30}
                  color={star <= rating ? "#FBBF24" : "#CBD5E1"}
                  fill={star <= rating ? "#FBBF24" : "transparent"}
                />
              </Pressable>
            ))}
          </View>

          <View
            style={{
              flexDirection: "row",
              flexWrap: "wrap",
              justifyContent: "center",
              gap: 8,
            }}
          >
            {REVIEW_TAGS.map((tag) => {
              const active = selectedTags.includes(tag);
              return (
                <Pressable
                  key={tag}
                  onPress={() => toggleTag(tag)}
                  style={{
                    paddingHorizontal: 12,
                    paddingVertical: 7,
                    borderRadius: 999,
                    borderWidth: 1,
                    backgroundColor: active ? "#123B5D" : "#FFFFFF",
                    borderColor: active ? "#123B5D" : "#E2E8F0",
                  }}
                >
                  <Text
                    style={{
                      fontSize: 11,
                      fontWeight: "700",
                      color: active ? "#FFFFFF" : "#475569",
                    }}
                  >
                    {tag}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <TextInput
            value={comment}
            onChangeText={setComment}
            multiline
            numberOfLines={2}
            textAlignVertical="top"
            placeholder="Write a note or comment (optional)..."
            placeholderTextColor="#94A3B8"
            style={{
              minHeight: 72,
              borderRadius: 12,
              borderWidth: 1,
              borderColor: "#E2E8F0",
              backgroundColor: "#F8FAFC",
              padding: 12,
              fontSize: 12.5,
              color: "#1E293B",
            }}
          />
        </View>

        {error ? (
          <View className="flex-row items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3">
            <AlertCircle size={15} color="#DC2626" />
            <Text className="flex-1 text-xs font-medium text-rose-700">{error}</Text>
          </View>
        ) : null}

        {/* Submit Rating & Return CTA */}
        <Pressable
          disabled={submitting}
          onPress={() => void handleSubmitAndReturn()}
          style={{
            borderRadius: 16,
            overflow: "hidden",
            height: 54,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: "#123B5D",
            opacity: submitting ? 0.8 : 1,
          }}
        >
          <Svg
            width="100%"
            height="100%"
            style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
          >
            <Defs>
              <LinearGradient id="completedGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <Stop offset="0%" stopColor="#123B5D" />
                <Stop offset="100%" stopColor="#0F8B8D" />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="100%" height="100%" fill="url(#completedGrad)" />
          </Svg>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            {submitting ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : null}
            <Text style={{ fontSize: 15, fontWeight: "800", color: "#FFFFFF" }}>
              {submitting ? "Saving Feedback..." : "Submit Rating & Return"}
            </Text>
            {!submitting ? <ArrowRight size={16} color="#FFFFFF" /> : null}
          </View>
        </Pressable>

        <Pressable onPress={onDone} style={{ paddingVertical: 4 }}>
          <Text
            style={{
              textAlign: "center",
              fontSize: 12,
              fontWeight: "600",
              color: "#94A3B8",
            }}
          >
            Skip review and return
          </Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

