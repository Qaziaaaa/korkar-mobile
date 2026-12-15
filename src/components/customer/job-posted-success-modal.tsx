import React from "react";
import { CheckCircle2, MapPin, Radio, ShieldCheck } from "lucide-react-native";
import { Modal, Text, View } from "react-native";
import { Button } from "@/components/ui/button";

export function JobPostedSuccessModal({
  visible,
  jobId,
  categoryName,
  area,
  onViewJobs,
  onClose,
}: {
  visible: boolean;
  jobId: string;
  categoryName: string;
  area: string;
  onViewJobs: () => void;
  onClose: () => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View className="flex-1 items-center justify-center bg-black/60 px-5">
        <View className="w-full max-w-sm bg-white rounded-3xl border border-slate-200 p-6 items-center gap-4">
          {/* Radar Icon */}
          <View className="h-16 w-16 rounded-full bg-[#0F8B8D] items-center justify-center shadow-lg">
            <Radio size={28} color="#FFFFFF" />
          </View>

          <View className="items-center gap-1.5">
            <View className="flex-row items-center gap-1.5 px-3 py-1 rounded-full bg-green-50 border border-green-200">
              <CheckCircle2 size={13} color="#15803D" />
              <Text className="text-xs font-bold text-green-700">
                Job Posted Successfully!
              </Text>
            </View>
            <Text className="text-xl font-extrabold text-[#123B5D] text-center mt-1">
              Searching for Nearby Pros
            </Text>
            <Text className="text-xs text-slate-600 text-center leading-relaxed">
              We are alerting verified technicians in{" "}
              <Text className="font-bold text-slate-800">
                {area || "your area"}
              </Text>
              . You will start receiving offers shortly.
            </Text>
          </View>

          {/* Job Details Pill Box */}
          <View className="w-full p-3.5 rounded-2xl bg-slate-50 border border-slate-200 gap-2">
            <View className="flex-row items-center justify-between">
              <Text className="text-xs font-medium text-slate-500">
                Job Reference ID:
              </Text>
              <Text className="text-xs font-bold text-[#123B5D]" numberOfLines={1}>
                #{jobId}
              </Text>
            </View>
            <View className="flex-row items-center justify-between">
              <Text className="text-xs font-medium text-slate-500">
                Category:
              </Text>
              <Text className="text-xs font-bold text-[#123B5D]">
                {categoryName}
              </Text>
            </View>
            <View className="flex-row items-center justify-between">
              <Text className="text-xs font-medium text-slate-500">
                Location:
              </Text>
              <View className="flex-row items-center gap-1">
                <MapPin size={12} color="#0F8B8D" />
                <Text className="text-xs font-bold text-[#123B5D]">
                  {area || "Selected Area"}
                </Text>
              </View>
            </View>
          </View>

          <View className="flex-row items-center gap-1.5">
            <ShieldCheck size={15} color="#16A34A" />
            <Text className="text-[11px] font-medium text-slate-600">
              All technicians are verified for your safety
            </Text>
          </View>

          <Button onPress={onViewJobs} className="w-full bg-[#0F8B8D]">
            View in My Jobs & Live Bids
          </Button>
          <Button variant="outline" onPress={onClose} className="w-full">
            Return to Customer Dashboard
          </Button>
        </View>
      </View>
    </Modal>
  );
}

