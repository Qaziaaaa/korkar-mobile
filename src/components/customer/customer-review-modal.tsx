import React, { useState } from "react";
import { AlertCircle, Star, X } from "lucide-react-native";
import { Modal, Pressable, Text, TextInput, View } from "react-native";
import { Button } from "@/components/ui/button";
import { submitJobReview } from "@/features/customer/customer-api";
import { Shadows } from "@/theme/colors";

const QUICK_TAGS = [
  "On Time",
  "Polite & Respectful",
  "Clean Work",
  "Fair Pricing",
  "Expert Diagnosis",
  "Fast Resolution",
];

export function CustomerReviewModal({
  visible,
  onClose,
  jobId,
  workerName = "Technician",
  onSubmitted,
}: {
  visible: boolean;
  onClose: () => void;
  jobId: string;
  workerName?: string;
  onSubmitted?: () => void;
}) {
  const [rating, setRating] = useState(5);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [comment, setComment] = useState("");
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const RATING_LABELS: Record<number, string> = {
    1: "Poor Service (1/5)",
    2: "Below Average (2/5)",
    3: "Average Service (3/5)",
    4: "Good & Reliable (4/5)",
    5: "Exceptional & Recommended (5/5)",
  };

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleSubmit = async () => {
    if (comment.trim().length > 0 && comment.trim().length < 10) {
      setError("Please enter at least 10 characters if leaving a comment.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await submitJobReview(jobId, {
        rating,
        ...(comment.trim() ? { comment: comment.trim() } : {}),
        ...(selectedTags.length > 0 ? { tags: selectedTags } : {}),
      });
      setSubmitted(true);
      onSubmitted?.();
      setTimeout(() => {
        setSubmitted(false);
        onClose();
      }, 1200);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit review.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View className="flex-1 items-center justify-center bg-slate-900/60 px-5">
        <View style={Shadows.modalSheet} className="w-full max-w-sm bg-white rounded-3xl p-6 gap-4">
          <View className="flex-row items-center justify-between">
            <Text className="text-lg font-extrabold text-[#002018]">
              Rate Your Experience
            </Text>
            <Pressable
              onPress={onClose}
              className="h-8 w-8 rounded-full bg-slate-100 items-center justify-center"
            >
              <X size={15} color="#404945" />
            </Pressable>
          </View>

          <Text className="text-xs text-slate-500">
            How was your service with{" "}
            <Text className="font-bold text-[#002018]">{workerName}</Text>?
          </Text>

          <View className="items-center gap-1 py-1">
            <View className="flex-row items-center justify-center gap-3 py-1">
              {[1, 2, 3, 4, 5].map((star) => (
                <Pressable key={star} onPress={() => setRating(star)} hitSlop={6}>
                  <Star
                    size={32}
                    color={star <= rating ? "#fcaa33" : "#c0c8c4"}
                    fill={star <= rating ? "#fcaa33" : "transparent"}
                  />
                </Pressable>
              ))}
            </View>
            <Text className="text-xs font-bold text-[#00372c]">
              {submitted ? "Thank you! Review Submitted" : RATING_LABELS[rating]}
            </Text>
          </View>

          <View className="flex-row flex-wrap gap-1.5">
            {QUICK_TAGS.map((tag) => {
              const active = selectedTags.includes(tag);
              return (
                <Pressable
                  key={tag}
                  onPress={() => toggleTag(tag)}
                  className={`px-2.5 py-1 rounded-full border ${
                    active
                      ? "bg-[#00372c] border-[#00372c]"
                      : "bg-slate-50 border-slate-200"
                  }`}
                >
                  <Text
                    className={`text-[11px] font-bold ${
                      active ? "text-white" : "text-slate-600"
                    }`}
                  >
                    {tag}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <TextInput
            value={comment}
            onChangeText={(t) => {
              setComment(t);
              setError(null);
            }}
            placeholder="Share feedback (min 10 characters)..."
            placeholderTextColor="#707975"
            multiline
            numberOfLines={3}
            textAlignVertical="top"
            className="h-24 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-[#002018]"
          />

          {error ? (
            <View className="flex-row items-center gap-2 rounded-xl bg-error/10 p-2.5">
              <AlertCircle size={14} color="#ba1a1a" />
              <Text className="flex-1 text-xs text-error">{error}</Text>
            </View>
          ) : null}

          <View className="flex-row gap-2.5">
            <Button variant="outline" onPress={onClose} className="flex-1">
              Skip / Later
            </Button>
            <Button loading={loading} onPress={handleSubmit} className="flex-1 bg-[#00372c]">
              Submit Review
            </Button>
          </View>
        </View>
      </View>
    </Modal>
  );
}

