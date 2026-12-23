import React, { useState } from "react";
import { AlertCircle, CheckCircle2, Phone, ShieldCheck, Wrench } from "lucide-react-native";
import {
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  Text,
  TextInput,
  View,
} from "react-native";
import { Button } from "@/components/ui/button";
import {
  acceptRepairQuote,
  counterRepairQuote,
  rejectRepairQuote,
} from "@/features/customer/customer-api";
import { formatRs } from "@/lib/money";
import { Shadows } from "@/theme/colors";

export function CustomerRepairQuoteModal({
  visible,
  onClose,
  repairId,
  proposedAmount,
  visitCharge = 500,
  description,
  workerName,
  workerPhone,
  onUpdated,
}: {
  visible: boolean;
  onClose: () => void;
  repairId: string;
  proposedAmount: number;
  visitCharge?: number;
  description?: string;
  workerName?: string;
  workerPhone?: string;
  onUpdated?: () => void;
}) {
  const [counterMode, setCounterMode] = useState(false);
  const [counterAmount, setCounterAmount] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleAction = async (
    action: "accept" | "reject" | "counter",
    amount?: number
  ) => {
    setLoading(true);
    setError(null);
    try {
      if (action === "accept") {
        await acceptRepairQuote(repairId, "CASH");
      } else if (action === "reject") {
        await rejectRepairQuote(repairId);
      } else {
        await counterRepairQuote(repairId, amount ?? 0);
      }
      onUpdated?.();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={() => {}}>
      <KeyboardAvoidingView
        className="flex-1 items-center justify-center bg-slate-900/70 px-4"
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View style={Shadows.modalSheet} className="w-full max-w-sm bg-white rounded-3xl p-5 gap-3.5">
          <View className="flex-row items-center justify-between border-b border-slate-100 pb-3">
            <View className="flex-row items-center gap-2">
              <Wrench size={18} color="#00372c" />
              <Text className="text-base font-extrabold text-[#002018]">
                Repair Quote Proposed
              </Text>
            </View>
            <View className="px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200">
              <Text className="text-[10px] font-bold text-amber-700">
                Action Required
              </Text>
            </View>
          </View>

          {workerName || workerPhone ? (
            <View className="flex-row items-center justify-between rounded-xl bg-slate-50 border border-slate-200 px-3 py-2.5">
              <Text className="text-xs font-bold text-[#002018]">
                {workerName || "Assigned Technician"}
              </Text>
              {workerPhone ? (
                <Pressable
                  onPress={() => Linking.openURL(`tel:${workerPhone}`)}
                  className="flex-row items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1"
                >
                  <Phone size={11} color="#FFFFFF" />
                  <Text className="text-[11px] font-bold text-white">Call</Text>
                </Pressable>
              ) : null}
            </View>
          ) : null}

          <View className="rounded-2xl bg-[#f9f9f7] border border-slate-200 p-4 gap-2">
            <Text className="text-xs font-bold uppercase text-slate-400">
              Quoted Repair Charge
            </Text>
            <Text className="text-3xl font-black text-[#00372c]">
              {formatRs(proposedAmount)}
            </Text>
            {description ? (
              <Text className="text-xs text-slate-600 mt-1">{description}</Text>
            ) : null}
            <View className="mt-2 pt-2 border-t border-slate-200 gap-1">
              <View className="flex-row justify-between">
                <Text className="text-[11px] text-slate-500">Diagnostic Visit Fee</Text>
                <Text className="text-[11px] font-bold text-slate-700">
                  {formatRs(visitCharge)}
                </Text>
              </View>
              <View className="flex-row justify-between">
                <Text className="text-[11px] text-slate-500">Repair Charge</Text>
                <Text className="text-[11px] font-bold text-slate-700">
                  {formatRs(proposedAmount)}
                </Text>
              </View>
              <View className="flex-row justify-between pt-1 border-t border-slate-200/70">
                <Text className="text-xs font-bold text-[#002018]">Total Payable</Text>
                <Text className="text-xs font-extrabold text-[#00372c]">
                  {formatRs(visitCharge + proposedAmount)}
                </Text>
              </View>
            </View>
          </View>

          {counterMode ? (
            <View className="gap-2">
              <Text className="text-xs font-bold text-[#002018]">
                Your Counter Offer (Rs.)
              </Text>
              <TextInput
                value={counterAmount}
                onChangeText={setCounterAmount}
                keyboardType="numeric"
                placeholder="Enter counter amount"
                className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-bold text-[#002018]"
              />
            </View>
          ) : null}

          {error ? (
            <View className="flex-row items-center gap-2 rounded-xl bg-error/10 p-3">
              <AlertCircle size={15} color="#ba1a1a" />
              <Text className="flex-1 text-xs font-medium text-error">{error}</Text>
            </View>
          ) : null}

          <View className="flex-row items-center gap-2 rounded-xl bg-amber-50 border border-amber-200 p-2.5">
            <ShieldCheck size={14} color="#855400" />
            <Text className="text-[11px] text-amber-800 flex-1">
              Declining this repair quote only charges the diagnostic visit fee ({formatRs(visitCharge)}).
            </Text>
          </View>

          {counterMode ? (
            <View className="flex-row gap-2.5">
              <Button
                variant="outline"
                className="flex-1"
                onPress={() => setCounterMode(false)}
              >
                Cancel
              </Button>
              <Button
                className="flex-1 bg-[#00372c]"
                loading={loading}
                onPress={() => handleAction("counter", Number(counterAmount))}
              >
                Send Counter
              </Button>
            </View>
          ) : (
            <View className="gap-2.5">
              <Button
                className="bg-[#00372c]"
                loading={loading}
                onPress={() => handleAction("accept")}
              >
                <CheckCircle2 size={16} color="#FFFFFF" />
                <Text className="text-sm font-bold text-white">
                  Approve & Start Repair
                </Text>
              </Button>
              <View className="flex-row gap-2.5">
                <Button
                  variant="outline"
                  className="flex-1"
                  onPress={() => setCounterMode(true)}
                >
                  Counter Price
                </Button>
                <Button
                  variant="destructive"
                  className="flex-1"
                  loading={loading}
                  onPress={() => handleAction("reject")}
                >
                  Decline
                </Button>
              </View>
            </View>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

