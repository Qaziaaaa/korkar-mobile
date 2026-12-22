import React, { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { LockKeyhole, ShieldCheck, X } from "lucide-react-native";
import { Modal, Pressable, Text, TextInput, View } from "react-native";
import { Button } from "@/components/ui/button";
import { verifyArrivalOtp } from "@/features/customer/customer-api";
import { Shadows } from "@/theme/colors";

export function CustomerArrivalOtpModal({
  visible,
  onClose,
  otp,
  visitId,
  jobId,
  workerName = "Technician",
  jobTitle = "Service Visit",
  onVerified,
}: {
  visible: boolean;
  onClose: () => void;
  otp: string;
  visitId?: string;
  jobId?: string;
  workerName?: string;
  jobTitle?: string;
  onVerified?: () => void;
}) {
  const queryClient = useQueryClient();
  const [digits, setDigits] = useState(["", "", "", ""]);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRefs = useRef<Array<React.ElementRef<typeof TextInput> | null>>([
    null,
    null,
    null,
    null,
  ]);

  const canVerify = Boolean(!otp && jobId);
  const enteredOtp = digits.join("");

  const handleVerify = async (codeOverride?: string) => {
    const code = codeOverride ?? enteredOtp;
    if (!jobId) return;
    if (code.trim().length < 4) {
      setError("Please enter the 4-digit OTP code.");
      return;
    }
    setVerifying(true);
    setError(null);
    try {
      await verifyArrivalOtp(visitId, jobId, code.trim());
      await queryClient.invalidateQueries({ queryKey: ["customer", "visits"] });
      await queryClient.invalidateQueries({ queryKey: ["customer", "jobs"] });
      setDigits(["", "", "", ""]);
      onVerified?.();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid arrival OTP.");
    } finally {
      setVerifying(false);
    }
  };

  const handleDigitChange = (idx: number, val: string) => {
    const clean = val.replace(/\D/g, "");
    setError(null);
    if (clean.length > 1) {
      const next = [
        clean[0] || "",
        clean[1] || "",
        clean[2] || "",
        clean[3] || "",
      ];
      setDigits(next);
      if (clean.length >= 4) void handleVerify(next.join(""));
      return;
    }
    const next = [...digits];
    next[idx] = clean;
    setDigits(next);
    if (clean && idx < 3) {
      inputRefs.current[idx + 1]?.focus();
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View className="flex-1 items-center justify-center bg-slate-900/60 px-5">
        <View style={Shadows.modalSheet} className="w-full max-w-sm bg-white rounded-3xl p-6 gap-4">
          <View className="flex-row items-center justify-between">
            <View className="flex-row items-center gap-2">
              <View className="h-9 w-9 rounded-xl bg-[#00372c]/10 items-center justify-center">
                <LockKeyhole size={18} color="#00372c" />
              </View>
              <View>
                <Text className="text-base font-extrabold text-[#002018]">
                  {canVerify ? "Verify Arrival OTP" : "Doorstep Arrival PIN"}
                </Text>
                {jobId ? (
                  <Text className="text-[10px] font-bold text-slate-400">
                    Job #{jobId.slice(-8).toUpperCase()}
                  </Text>
                ) : null}
              </View>
            </View>
            <Pressable
              onPress={onClose}
              className="h-8 w-8 rounded-full bg-slate-100 items-center justify-center"
            >
              <X size={15} color="#404945" />
            </Pressable>
          </View>

          <Text className="text-xs text-slate-600 leading-relaxed">
            <Text className="font-bold text-[#002018]">{workerName}</Text> has
            arrived for <Text className="font-bold">{jobTitle}</Text>.{" "}
            {canVerify
              ? "Enter the 4-digit arrival OTP to confirm technician arrival:"
              : "Share this security PIN only at your doorstep to start the inspection:"}
          </Text>

          {canVerify ? (
            <View className="gap-2">
              <View className="flex-row justify-center gap-3">
                {digits.map((d, idx) => (
                  <TextInput
                    key={idx}
                    ref={(el) => {
                      inputRefs.current[idx] = el;
                    }}
                    className="h-14 w-13 rounded-2xl bg-slate-50 border border-slate-200 text-center text-2xl font-black text-[#00372c]"
                    keyboardType="number-pad"
                    maxLength={4}
                    value={d}
                    onChangeText={(t) => handleDigitChange(idx, t)}
                    onKeyPress={(e) => {
                      if (e.nativeEvent.key === "Backspace" && !d && idx > 0) {
                        inputRefs.current[idx - 1]?.focus();
                      }
                    }}
                  />
                ))}
              </View>
              {error ? (
                <Text className="text-xs font-semibold text-red-600 text-center">
                  {error}
                </Text>
              ) : null}
            </View>
          ) : (
            <View className="items-center justify-center rounded-2xl bg-[#00372c]/10 border border-[#00372c]/25 py-5">
              <Text className="text-3xl font-black tracking-[8px] text-[#00372c]">
                {otp}
              </Text>
            </View>
          )}

          <View className="flex-row items-center gap-2 rounded-xl bg-amber-50 border border-amber-200 p-3">
            <ShieldCheck size={16} color="#855400" />
            <Text className="flex-1 text-[11px] text-amber-800 font-medium">
              Do not share or verify this PIN before the technician physically arrives.
            </Text>
          </View>

          {canVerify ? (
            <Button
              onPress={() => void handleVerify()}
              loading={verifying}
              className="bg-[#00372c]"
            >
              Verify Arrival
            </Button>
          ) : (
            <Button onPress={onClose} className="bg-[#00372c]">
              Got It
            </Button>
          )}
        </View>
      </View>
    </Modal>
  );
}
