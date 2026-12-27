import React, { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, ShieldCheck, X } from "lucide-react-native";
import { Modal, Pressable, Text, TextInput, View } from "react-native";
import Animated, { ZoomIn } from "react-native-reanimated";
import { Button } from "@/components/ui/button";
import { verifyArrivalOtp } from "@/features/customer/customer-api";
import { formatOrderCode } from "@/lib/order-code";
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
  const [focusedIdx, setFocusedIdx] = useState<number | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [verifiedSuccess, setVerifiedSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRefs = useRef<Array<React.ElementRef<typeof TextInput> | null>>([
    null,
    null,
    null,
    null,
  ]);

  useEffect(() => {
    if (!visible) {
      setDigits(["", "", "", ""]);
      setError(null);
      setVerifiedSuccess(false);
      setVerifying(false);
    }
  }, [visible]);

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
      await queryClient.invalidateQueries({ queryKey: ["customer", "job", jobId] });
      setVerifiedSuccess(true);
      onVerified?.();
      setTimeout(() => {
        setDigits(["", "", "", ""]);
        setVerifiedSuccess(false);
        onClose();
      }, 1500);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid arrival OTP.");
    } finally {
      setVerifying(false);
    }
  };

  const handleDigitChange = (idx: number, val: string) => {
    const clean = val.replace(/\D/g, "");
    setError(null);
    if (clean.length >= 4) {
      const next = [clean[0], clean[1], clean[2], clean[3]];
      setDigits(next);
      inputRefs.current[3]?.focus();
      return;
    }
    const char = clean.length > 1 ? clean.slice(-1) : clean;
    const next = [...digits];
    next[idx] = char;
    setDigits(next);
    if (char && idx < 3) {
      inputRefs.current[idx + 1]?.focus();
    }
  };

  const displayJobCode = jobId ? formatOrderCode(jobId) : "";

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View className="flex-1 items-center justify-center bg-slate-900/60 px-5">
        <View
          style={Shadows.modalSheet}
          className="w-full max-w-sm bg-white rounded-3xl p-6 gap-4"
        >
          {/* Header */}
          <View className="flex-row items-start justify-between gap-3">
            <View className="flex-row items-start gap-3 flex-1">
              <View className="h-11 w-11 rounded-full bg-[#e3f5ef] items-center justify-center mt-0.5">
                <ShieldCheck size={20} color="#00372c" />
              </View>
              <View className="flex-1">
                <Text className="text-[17px] font-extrabold text-[#002018]">
                  Doorstep OTP Verification
                </Text>
                <Text className="text-xs text-[#404945] mt-0.5">
                  {workerName} arrived at your doorstep
                </Text>
                {displayJobCode ? (
                  <View className="flex-row items-center gap-1.5 mt-1.5">
                    <Text className="text-xs text-[#707975] font-medium">
                      Job ID:
                    </Text>
                    <View className="px-2 py-0.5 rounded-md bg-[#f4f4f1] border border-[#e2e5e2]">
                      <Text className="text-[11px] font-bold text-[#002018]">
                        {displayJobCode.startsWith("#")
                          ? displayJobCode
                          : `#${displayJobCode}`}
                      </Text>
                    </View>
                  </View>
                ) : null}
              </View>
            </View>
            <Pressable
              onPress={onClose}
              hitSlop={8}
              className="p-1.5 rounded-full"
            >
              <X size={18} color="#707975" />
            </Pressable>
          </View>

          <View className="h-[1px] bg-[#e8ebe9]" />

          {verifiedSuccess ? (
            <Animated.View
              entering={ZoomIn.duration(220)}
              className="items-center justify-center rounded-2xl bg-[#e3f5ef] border border-[#2a6959]/30 py-7 px-4 gap-2"
            >
              <CheckCircle2 size={36} color="#00372c" />
              <Text className="text-base font-extrabold text-[#002018] text-center">
                Doorstep OTP Verified!
              </Text>
              <Text className="text-xs text-[#2a6959] font-medium text-center">
                On-site inspection has started.
              </Text>
            </Animated.View>
          ) : (
            <>
              <Text className="text-[13px] font-bold text-[#002018] text-center leading-5 px-2">
                Ask {workerName} for the 4-digit OTP and enter it below to
                confirm arrival:
              </Text>

              {canVerify ? (
                <View className="rounded-2xl border-[1.5px] border-[#00372c] bg-[#f7fbf9] px-4 py-5 items-center gap-3.5">
                  <Text className="text-[11px] font-extrabold tracking-widest text-[#00372c] uppercase">
                    Doorstep Entry OTP
                  </Text>
                  <View style={{ flexDirection: "row", justifyContent: "center", gap: 10 }}>
                    {digits.map((d, idx) => {
                      const isActive = focusedIdx === idx || Boolean(d);
                      return (
                        <View
                          key={idx}
                          style={[
                            Shadows.subtleCard,
                            { borderRadius: 16, backgroundColor: "#FFFFFF" },
                          ]}
                        >
                          <TextInput
                            ref={(el) => {
                              inputRefs.current[idx] = el;
                            }}
                            style={{
                              width: 54,
                              height: 58,
                              borderRadius: 16,
                              borderColor: isActive ? "#00372c" : "#e2e5e2",
                              borderWidth: 1.5,
                              backgroundColor: "#FFFFFF",
                              textAlign: "center",
                              fontSize: 24,
                              fontWeight: "800",
                              color: "#002018",
                              paddingVertical: 0,
                              includeFontPadding: false,
                            }}
                            keyboardType="number-pad"
                            maxLength={4}
                            value={d}
                            onFocus={() => setFocusedIdx(idx)}
                            onBlur={() =>
                              setFocusedIdx((prev) => (prev === idx ? null : prev))
                            }
                            onChangeText={(t) => handleDigitChange(idx, t)}
                            onKeyPress={(e) => {
                              if (
                                e.nativeEvent.key === "Backspace" &&
                                !d &&
                                idx > 0
                              ) {
                                inputRefs.current[idx - 1]?.focus();
                              }
                            }}
                          />
                        </View>
                      );
                    })}
                  </View>
                  {error ? (
                    <Text className="text-xs font-semibold text-red-600 text-center">
                      {error}
                    </Text>
                  ) : null}
                </View>
              ) : (
                <View className="rounded-2xl border-[1.5px] border-[#00372c] bg-[#f7fbf9] px-4 py-5 items-center gap-3">
                  <Text className="text-[11px] font-extrabold tracking-widest text-[#00372c] uppercase">
                    Doorstep Entry OTP
                  </Text>
                  <Text className="text-3xl font-black tracking-[8px] text-[#002018]">
                    {otp}
                  </Text>
                </View>
              )}

              <View className="rounded-2xl bg-[#fff8e6] border border-[#f5dfa6] px-4 py-3">
                <Text className="text-xs font-medium text-[#855400] leading-4">
                  Do not verify this OTP until {workerName} is physically at
                  your doorstep.
                </Text>
              </View>

              {canVerify ? (
                <Button
                  onPress={() => void handleVerify()}
                  loading={verifying}
                  disabled={enteredOtp.length < 4}
                  className="bg-[#00372c] rounded-2xl"
                >
                  Verify Doorstep OTP
                </Button>
              ) : (
                <Button onPress={onClose} className="bg-[#00372c] rounded-2xl">
                  Got It
                </Button>
              )}
            </>
          )}
        </View>
      </View>
    </Modal>
  );
}
