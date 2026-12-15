import React from "react";
import {
  Calendar,
  CheckCircle2,
  MapPin,
  ShieldCheck,
  Wrench,
  X,
  Zap,
} from "lucide-react-native";
import { Image, Modal, Pressable, ScrollView, Text, View } from "react-native";
import { VoiceNotePlayer } from "@/components/shared/voice-note";
import { Avatar } from "@/components/ui/avatar";
import type { CustomerJobItem } from "@/features/customer/customer-api";
import { formatRs } from "@/lib/money";

function formatPostedAgo(iso?: string) {
  if (!iso) return "";
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60000);
  const hours = Math.floor(diffMs / 3600000);
  const days = Math.floor(diffMs / 86400000);
  if (mins < 1) return "Posted just now";
  if (mins < 60) return `Posted ${mins}m ago`;
  if (hours < 24) return `Posted ${hours}h ago`;
  return `Posted ${days}d ago`;
}

export function CustomerJobDetailsModal({
  visible,
  onClose,
  job,
  onOpenFullPage,
}: {
  visible: boolean;
  onClose: () => void;
  job: CustomerJobItem | null;
  onOpenFullPage?: (jobId: string) => void;
}) {
  if (!job) return null;

  const refId = job.orderCode || job.id.slice(-6).toUpperCase();
  const categoryLabel =
    job.categoryName || job.category?.name || "General Service";
  const assignedWorker = job.selectedWorker || job.worker;
  const visitFee = Number(job.lockedVisitCharge ?? job.visitCharge ?? 500);
  const approvedRepair = job.repairs?.find(
    (r) =>
      r.status === "APPROVED" ||
      r.status === "ACCEPTED" ||
      r.status === "COMPLETED"
  );
  const repairFee = Number(
    job.repairCharge ?? approvedRepair?.proposedAmount ?? 0
  );
  const totalPaid = Number(
    job.totalAmount && job.totalAmount > 0
      ? job.totalAmount
      : repairFee > 0
      ? visitFee + repairFee
      : job.estimatedBudget ?? visitFee
  );
  const isAsap =
    job.urgency === "EMERGENCY" ||
    job.urgency === "HIGH" ||
    !job.preferredVisitTime;
  const rawStatus = (job.status || "").toUpperCase();
  const isCompleted =
    rawStatus === "COMPLETED" || rawStatus === "PAID" || rawStatus === "REVIEWED";

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View className="flex-1 items-center justify-center bg-slate-900/60 px-4 py-8">
        <View className="w-full max-w-md max-h-[88%] bg-white rounded-3xl border border-slate-200 overflow-hidden">
          <ScrollView
            contentContainerClassName="p-5 gap-3.5"
            showsVerticalScrollIndicator={false}
          >
            {/* Top Row: Ref + Category + Close */}
            <View className="flex-row items-start justify-between gap-2">
              <View className="flex-row items-center flex-wrap gap-1.5 flex-1">
                <View className="bg-[#F8FAFC] border border-[#E2E8F0] px-2.5 py-1 rounded-md">
                  <Text className="text-xs font-bold text-[#123B5D]">
                    #{refId}
                  </Text>
                </View>
                <View className="flex-row items-center gap-1 bg-teal-50 border border-teal-200 px-2.5 py-1 rounded-full">
                  <Wrench size={11} color="#0F766E" />
                  <Text className="text-xs font-bold text-[#0F766E]">
                    {categoryLabel}
                  </Text>
                </View>
                {isCompleted ? (
                  <View className="flex-row items-center gap-1 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full">
                    <CheckCircle2 size={12} color="#15803D" />
                    <Text className="text-xs font-bold text-emerald-700">
                      Completed & Verified
                    </Text>
                  </View>
                ) : null}
              </View>

              <Pressable
                onPress={onClose}
                className="h-8 w-8 rounded-full bg-slate-100 items-center justify-center"
              >
                <X size={16} color="#475569" />
              </Pressable>
            </View>

            {/* Title & Posted Ago */}
            <View>
              <Text className="text-xl font-extrabold text-[#123B5D]">
                {job.title}
              </Text>
              {job.createdAt ? (
                <Text className="text-xs text-slate-500 mt-0.5">
                  {formatPostedAgo(job.createdAt)}
                </Text>
              ) : null}
            </View>

            {/* Problem Description */}
            <View className="gap-1.5">
              <Text className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Problem Description
              </Text>
              <View className="rounded-2xl bg-[#F8FAFC] border border-slate-200/80 p-3.5 gap-2">
                <Text className="text-xs font-medium text-[#123B5D] leading-relaxed">
                  {job.description || "No description provided."}
                </Text>
                {job.images && job.images.length > 0 ? (
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={{ gap: 8 }}
                  >
                    {job.images.map((img) => (
                      <Image
                        key={img}
                        source={{ uri: img }}
                        className="h-14 w-14 rounded-xl border border-slate-200"
                        resizeMode="cover"
                      />
                    ))}
                  </ScrollView>
                ) : null}
                {job.voiceNoteUrl ? (
                  <VoiceNotePlayer uri={job.voiceNoteUrl} />
                ) : null}
              </View>
            </View>

            {/* Service Location */}
            <View className="rounded-2xl bg-[#F8FAFC] border border-slate-200/80 p-3.5 gap-1">
              <View className="flex-row items-center gap-1.5">
                <MapPin size={14} color="#0F766E" />
                <Text className="text-xs font-bold text-[#123B5D]">
                  Service Location
                </Text>
              </View>
              <Text className="text-xs font-extrabold text-[#123B5D] mt-0.5">
                {job.address || "Address on file"}
              </Text>
              <Text className="text-[11px] text-slate-500">
                {[job.area, job.city || "Peshawar"].filter(Boolean).join(", ")}
              </Text>
            </View>

            {/* Preferred Schedule */}
            <View className="rounded-2xl bg-[#F8FAFC] border border-slate-200/80 p-3.5 gap-1">
              <View className="flex-row items-center gap-1.5">
                <Calendar size={14} color="#0F766E" />
                <Text className="text-xs font-bold text-[#123B5D]">
                  Preferred Schedule
                </Text>
              </View>
              <Text className="text-xs font-extrabold text-[#123B5D] mt-0.5">
                {isAsap
                  ? "Today (Immediate)"
                  : job.preferredVisitTime
                  ? new Date(job.preferredVisitTime).toLocaleString()
                  : "Scheduled Visit"}
              </Text>
              {isAsap ? (
                <View className="flex-row items-center gap-1 mt-0.5">
                  <Zap size={12} color="#D97706" />
                  <Text className="text-[11px] font-bold text-amber-700">
                    Urgent / ASAP dispatch
                  </Text>
                </View>
              ) : null}
            </View>

            {/* Assigned Technician & Fee Breakdown */}
            <View className="rounded-2xl bg-[#F8FAFC] border border-slate-200/80 p-3.5 gap-3">
              <View className="flex-row items-center justify-between gap-2">
                {assignedWorker ? (
                  <View className="flex-row items-center gap-2.5 flex-1">
                    <Avatar
                      uri={assignedWorker.avatarUrl}
                      name={assignedWorker.name || "T"}
                      size={36}
                    />
                    <View className="flex-1">
                      <View className="flex-row items-center gap-1">
                        <Text
                          className="text-xs font-extrabold text-[#123B5D]"
                          numberOfLines={1}
                        >
                          {assignedWorker.name || "Technician"}
                        </Text>
                        <CheckCircle2 size={12} color="#0F766E" />
                      </View>
                      <Text className="text-[11px] text-slate-500">
                        Certified Technician
                      </Text>
                    </View>
                  </View>
                ) : (
                  <Text className="text-xs font-bold text-slate-500 flex-1">
                    Estimated Visit Fee
                  </Text>
                )}

                <View className="items-end">
                  <Text className="text-[10px] font-medium text-slate-500">
                    {isCompleted ? "Total Paid" : "Visit Fee"}
                  </Text>
                  <Text className="text-base font-extrabold text-[#0F766E]">
                    {formatRs(totalPaid)}
                  </Text>
                </View>
              </View>

              <View className="pt-2.5 border-t border-slate-200/80 gap-1">
                <Text className="text-[11px] font-bold text-slate-500">
                  Fee Breakdown:
                </Text>
                <View className="flex-row items-center gap-4">
                  <Text className="text-xs font-semibold text-[#123B5D]">
                    Visit Fee: {formatRs(visitFee)}
                  </Text>
                  {repairFee > 0 ? (
                    <Text className="text-xs font-semibold text-[#123B5D]">
                      Repair: {formatRs(repairFee)}
                    </Text>
                  ) : null}
                </View>
              </View>
            </View>

            {/* Completed Banner */}
            {isCompleted ? (
              <View className="flex-row items-center gap-2 rounded-2xl bg-emerald-50 border border-emerald-200 p-3.5">
                <ShieldCheck size={16} color="#15803D" />
                <Text className="flex-1 text-xs font-bold text-emerald-800">
                  This service has been successfully completed & verified.
                </Text>
              </View>
            ) : null}
          </ScrollView>

          {/* Footer */}
          <View className="px-5 py-3.5 border-t border-slate-100 flex-row items-center justify-between gap-3">
            <Pressable
              onPress={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 bg-white"
            >
              <Text className="text-xs font-bold text-[#123B5D]">Close</Text>
            </Pressable>

            {onOpenFullPage && !isCompleted ? (
              <Pressable
                onPress={() => {
                  onClose();
                  onOpenFullPage(job.id);
                }}
                className="px-4 py-2 rounded-xl bg-[#0F766E]"
              >
                <Text className="text-xs font-bold text-white">
                  Open Full Job Page
                </Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      </View>
    </Modal>
  );
}

