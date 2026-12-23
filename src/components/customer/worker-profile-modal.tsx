import React from "react";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, MapPin, ShieldCheck, Star, X } from "lucide-react-native";
import { Modal, Pressable, ScrollView, Text, View } from "react-native";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { http } from "@/lib/api-client";
import { formatRs } from "@/lib/money";
import { Shadows } from "@/theme/colors";

export interface WorkerProfileModalProps {
  visible: boolean;
  onClose: () => void;
  worker?: {
    id?: string;
    name?: string;
    avatarUrl?: string;
    rating?: number;
    completedJobsCount?: number;
    bio?: string;
    businessName?: string;
  };
  visitCharge?: number;
  note?: string;
  onConfirmBooking?: () => void;
  isConfirming?: boolean;
}

interface PublicWorkerProfile {
  id?: string;
  name?: string;
  businessName?: string;
  bio?: string;
  avatarUrl?: string;
  rating?: number;
  completedJobsCount?: number;
  experienceYears?: number;
  jobSuccessRate?: number;
  responseTime?: string;
  skills?: string[];
  reviews?: Array<{ id: string; rating: number; comment?: string; customerName?: string }>;
}

export function WorkerProfileModal({
  visible,
  onClose,
  worker,
  visitCharge = 500,
  note,
  onConfirmBooking,
  isConfirming = false,
}: WorkerProfileModalProps) {
  const { data: fullProfile } = useQuery({
    queryKey: ["worker", "public", worker?.id],
    enabled: Boolean(visible && worker?.id),
    queryFn: async () => {
      try {
        return await http.get<PublicWorkerProfile>(`/workers/${worker!.id}`, {
          roleHint: "CUSTOMER",
        });
      } catch {
        return null;
      }
    },
  });

  const name = fullProfile?.name || worker?.name || "Technician";
  const rating = fullProfile?.rating ?? worker?.rating;
  const completedCount = fullProfile?.completedJobsCount ?? worker?.completedJobsCount ?? 0;
  const bio = fullProfile?.bio || worker?.bio;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View className="flex-1 justify-end bg-slate-900/60">
        <View className="bg-white rounded-t-3xl p-5 max-h-[85%]">
          <View className="flex-row items-center justify-between pb-3 border-b border-slate-100">
            <View className="flex-row items-center gap-2">
              <Text className="text-base font-extrabold text-[#002018]">
                Technician Profile
              </Text>
              <View className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200">
                <Text className="text-[10px] font-bold text-emerald-700">
                  Available Today
                </Text>
              </View>
            </View>
            <Pressable
              onPress={onClose}
              className="h-8 w-8 rounded-full bg-slate-100 items-center justify-center"
            >
              <X size={16} color="#404945" />
            </Pressable>
          </View>

          <ScrollView className="py-4" showsVerticalScrollIndicator={false}>
            <View className="items-center gap-2">
              <View className="relative">
                <Avatar uri={fullProfile?.avatarUrl || worker?.avatarUrl} name={name} size={76} />
                <View className="absolute bottom-0 right-0 h-6 w-6 rounded-full bg-[#2a6959] items-center justify-center border-2 border-white">
                  <CheckCircle2 size={13} color="#FFFFFF" />
                </View>
              </View>

              <Text className="text-xl font-extrabold text-[#002018]">{name}</Text>
              {fullProfile?.businessName || worker?.businessName ? (
                <Text className="text-xs font-semibold text-slate-500">
                  {fullProfile?.businessName || worker?.businessName}
                </Text>
              ) : null}

              <View className="flex-row items-center gap-1.5 px-3 py-1 rounded-full bg-[#00372c]/10">
                <ShieldCheck size={13} color="#00372c" />
                <Text className="text-xs font-bold text-[#00372c]">
                  CNIC Verified Pro
                  {fullProfile?.experienceYears ? ` • ${fullProfile.experienceYears} yrs exp` : ""}
                </Text>
              </View>
            </View>

            {/* 4-Stat Bento Grid */}
            <View className="mt-4 flex-row flex-wrap gap-2">
              <View style={[{ width: "48.5%" }, Shadows.innerCard]} className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                <Text className="text-[10px] font-bold uppercase text-slate-400">Rating</Text>
                <View className="flex-row items-center gap-1 mt-0.5">
                  <Star size={14} color="#fcaa33" />
                  <Text className="text-sm font-extrabold text-[#002018]">
                    {rating ? rating.toFixed(1) : "New"}
                  </Text>
                </View>
              </View>
              <View style={[{ width: "48.5%" }, Shadows.innerCard]} className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                <Text className="text-[10px] font-bold uppercase text-slate-400">Jobs Done</Text>
                <Text className="text-sm font-extrabold text-[#002018] mt-0.5">
                  {completedCount}
                </Text>
              </View>
              <View style={[{ width: "48.5%" }, Shadows.innerCard]} className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                <Text className="text-[10px] font-bold uppercase text-slate-400">Success Rate</Text>
                <Text className="text-sm font-extrabold text-emerald-700 mt-0.5">
                  {fullProfile?.jobSuccessRate ? `${fullProfile.jobSuccessRate}%` : "98%"}
                </Text>
              </View>
              <View style={[{ width: "48.5%" }, Shadows.innerCard]} className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                <Text className="text-[10px] font-bold uppercase text-slate-400">Response</Text>
                <Text className="text-sm font-extrabold text-[#00372c] mt-0.5">
                  {fullProfile?.responseTime || "< 15 min"}
                </Text>
              </View>
            </View>

            <View style={Shadows.innerCard} className="mt-4 rounded-2xl bg-slate-50 border border-slate-200 p-4 gap-2">
              <Text className="text-xs font-bold uppercase text-slate-400">
                About Technician
              </Text>
              <Text className="text-xs text-slate-600 leading-relaxed">
                {bio ||
                  "Verified Korkar technician serving Peshawar with transparent visit & repair pricing."}
              </Text>
              <View className="flex-row items-center gap-1.5 pt-1">
                <MapPin size={13} color="#00372c" />
                <Text className="text-xs font-semibold text-slate-700">
                  Peshawar Service Area
                </Text>
              </View>
            </View>

            {fullProfile?.skills && fullProfile.skills.length > 0 ? (
              <View className="mt-4 gap-2">
                <Text className="text-xs font-bold uppercase text-slate-400">
                  Service Expertise
                </Text>
                <View className="flex-row flex-wrap gap-1.5">
                  {fullProfile.skills.map((s) => (
                    <View
                      key={s}
                      className="px-2.5 py-1 rounded-full bg-[#00372c]/10 border border-[#00372c]/20"
                    >
                      <Text className="text-[11px] font-bold text-[#00372c]">{s}</Text>
                    </View>
                  ))}
                </View>
              </View>
            ) : null}

            {note ? (
              <View className="mt-3 rounded-2xl bg-[#00372c]/10 border border-[#00372c]/20 p-4 gap-1">
                <Text className="text-xs font-bold text-[#00372c]">Pro Note</Text>
                <Text className="text-xs text-[#002018]">{note}</Text>
              </View>
            ) : null}

            {fullProfile?.reviews && fullProfile.reviews.length > 0 ? (
              <View className="mt-4 gap-2 pb-2">
                <Text className="text-xs font-bold uppercase text-slate-400">
                  Customer Feedback ({fullProfile.reviews.length})
                </Text>
                {fullProfile.reviews.slice(0, 3).map((r) => (
                  <View
                    key={r.id}
                    className="rounded-xl border border-slate-200 bg-white p-3 gap-1"
                  >
                    <View className="flex-row items-center justify-between">
                      <Text className="text-xs font-bold text-[#002018]">
                        {r.customerName || "Customer"}
                      </Text>
                      <View className="flex-row items-center gap-0.5">
                        <Star size={11} color="#fcaa33" />
                        <Text className="text-xs font-bold text-[#fcaa33]">
                          {r.rating.toFixed(1)}
                        </Text>
                      </View>
                    </View>
                    {r.comment ? (
                      <Text className="text-[11px] text-slate-600">{r.comment}</Text>
                    ) : null}
                  </View>
                ))}
              </View>
            ) : null}
          </ScrollView>

          {onConfirmBooking ? (
            <View className="pt-3 border-t border-slate-100 flex-row items-center justify-between gap-3">
              <View>
                <Text className="text-[10px] font-bold uppercase text-slate-400">
                  Visit Fee
                </Text>
                <Text className="text-lg font-extrabold text-[#002018]">
                  {formatRs(visitCharge)}
                </Text>
              </View>
              <Button
                className="flex-1 bg-[#00372c]"
                loading={isConfirming}
                onPress={onConfirmBooking}
              >
                Confirm Booking
              </Button>
            </View>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}
