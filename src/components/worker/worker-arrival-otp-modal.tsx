import React, { useEffect, useState } from "react";
import * as Linking from "expo-linking";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Copy,
  Phone,
  ShieldCheck,
  X,
} from "lucide-react-native";
import { Modal, Pressable, Share, Text, View } from "react-native";
import { fetchWorkerJobDetail } from "@/features/worker/worker-api";
import { WORKERFIX_CONFIG } from "@/lib/config";
import { formatOrderCode } from "@/lib/order-code";
import { getSocket } from "@/lib/socket";
import { SOCKET_EVENTS } from "@/lib/socket-events";
import { Shadows } from "@/theme/colors";

export function WorkerArrivalOtpModal({
  visible,
  jobId,
  orderCode,
  customerName = "Customer",
  otp,
  arrivedAt,
  onVerified,
  onClose,
}: {
  visible: boolean;
  jobId: string;
  orderCode?: string;
  customerName?: string;
  otp?: string;
  arrivedAt?: number;
  onVerified: () => void;
  onClose: () => void;
}) {
  const [mountArrivedAt, setMountArrivedAt] = useState<number>(
    () => arrivedAt || Date.now()
  );
  const [secondsRemaining, setSecondsRemaining] = useState(300);
  const [copied, setCopied] = useState(false);
  const [showSupportPrompt, setShowSupportPrompt] = useState(false);

  useEffect(() => {
    if (!visible) {
      setShowSupportPrompt(false);
      setCopied(false);
      return;
    }
    const base = arrivedAt || Date.now();
    setMountArrivedAt(base);
    const elapsed = Math.floor((Date.now() - base) / 1000);
    setSecondsRemaining(Math.max(0, 300 - elapsed));
  }, [visible, arrivedAt]);

  useEffect(() => {
    if (!visible) return;

    const timer = setInterval(() => {
      const elapsed = Math.floor((Date.now() - mountArrivedAt) / 1000);
      setSecondsRemaining(Math.max(0, 300 - elapsed));
    }, 1000);

    const socket = getSocket("WORKER");
    const handleVerified = (payload: { jobId?: string }) => {
      if (payload?.jobId && payload.jobId !== jobId) return;
      onVerified();
    };
    const handleStatus = (payload: { jobId?: string; status?: string }) => {
      if (payload?.jobId && payload.jobId !== jobId) return;
      const st = (payload?.status || "").toUpperCase();
      if (["INSPECTING", "VISIT_COMPLETED", "INSPECTION_SUBMITTED"].includes(st)) {
        onVerified();
      }
    };

    socket.on(SOCKET_EVENTS.visitOtpVerified, handleVerified);
    socket.on(SOCKET_EVENTS.jobStatusChanged, handleStatus);

    const poll = setInterval(() => {
      void fetchWorkerJobDetail(jobId)
        .then((job) => {
          const st = (job?.status || "").toUpperCase();
          if (["INSPECTING", "VISIT_COMPLETED", "INSPECTION_SUBMITTED"].includes(st)) {
            onVerified();
          }
        })
        .catch(() => {});
    }, 2500);

    return () => {
      clearInterval(timer);
      clearInterval(poll);
      socket.off(SOCKET_EVENTS.visitOtpVerified, handleVerified);
      socket.off(SOCKET_EVENTS.jobStatusChanged, handleStatus);
    };
  }, [visible, jobId, mountArrivedAt, onVerified]);

  const formatCountdown = (totalSec: number) => {
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${mins}:${String(secs).padStart(2, "0")}`;
  };

  const handleCopyOtp = async () => {
    if (!otp) return;
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    try {
      await Share.share({ message: `Doorstep Entry OTP: ${otp}` });
    } catch {
      // Ignore user dismiss
    }
  };

  const isFiveMinutesPassed = secondsRemaining === 0;
  const rawCode = formatOrderCode(orderCode || jobId);
  const formattedJobId = rawCode.startsWith("#") ? rawCode : `#${rawCode}`;
  const digits = (otp || "----").slice(0, 4).split("");

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "rgba(15, 23, 42, 0.6)",
          padding: 16,
        }}
      >
        <View
          style={[
            {
              width: "100%",
              maxWidth: 400,
              borderRadius: 24,
              backgroundColor: "#FFFFFF",
              borderWidth: 1,
              borderColor: "#f4f4f2",
              padding: 20,
              gap: 16,
            },
            Shadows.modalSheet,
          ]}
        >
          {/* Header */}
          <View
            style={{
              flexDirection: "row",
              alignItems: "flex-start",
              justifyContent: "space-between",
              borderBottomWidth: 1,
              borderBottomColor: "#f4f4f2",
              paddingBottom: 12,
              gap: 8,
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10, flex: 1 }}>
              <View
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 14,
                  backgroundColor: "rgba(15, 139, 141, 0.1)",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <ShieldCheck size={20} color="#00372c" />
              </View>

              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 16, fontWeight: "800", color: "#002018" }}>
                  Doorstep OTP Verification
                </Text>
                <Text style={{ fontSize: 11, fontWeight: "500", color: "#404945", marginTop: 1 }}>
                  Arrived at {customerName}&apos;s doorstep
                </Text>
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 4,
                    marginTop: 4,
                  }}
                >
                  <Text style={{ fontSize: 11, fontWeight: "600", color: "#707975" }}>
                    Job ID:
                  </Text>
                  <View
                    style={{
                      backgroundColor: "#f4f4f2",
                      borderWidth: 1,
                      borderColor: "rgba(226, 232, 240, 0.8)",
                      borderRadius: 4,
                      paddingHorizontal: 6,
                      paddingVertical: 1,
                    }}
                  >
                    <Text style={{ fontSize: 11, fontWeight: "800", color: "#002018" }}>
                      {formattedJobId}
                    </Text>
                  </View>
                </View>
              </View>
            </View>

            <Pressable
              onPress={onClose}
              style={{
                width: 32,
                height: 32,
                borderRadius: 999,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <X size={16} color="#707975" />
            </Pressable>
          </View>

          {/* Instructions */}
          <Text
            style={{
              textAlign: "center",
              fontSize: 12.5,
              fontWeight: "600",
              color: "#404945",
              lineHeight: 18,
            }}
          >
            Share this 4-digit OTP with the customer to enter on their screen:
          </Text>

          {/* Big Bold OTP Display Box */}
          <View
            style={{
              borderRadius: 16,
              backgroundColor: "#f9f9f7",
              borderWidth: 2,
              borderColor: "#00372c",
              padding: 18,
              alignItems: "center",
              gap: 10,
            }}
          >
            <Text
              style={{
                fontSize: 11,
                fontWeight: "800",
                color: "#00372c",
                letterSpacing: 0.8,
              }}
            >
              DOORSTEP ENTRY OTP
            </Text>

            <View style={{ flexDirection: "row", justifyContent: "center", gap: 10 }}>
              {digits.map((d, idx) => (
                <View
                  key={idx}
                  style={{
                    width: 48,
                    height: 50,
                    borderRadius: 12,
                    backgroundColor: "#FFFFFF",
                    borderWidth: 1,
                    borderColor: "rgba(226, 232, 240, 0.9)",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Text style={{ fontSize: 24, fontWeight: "900", color: "#002018" }}>
                    {d}
                  </Text>
                </View>
              ))}
            </View>

            <Pressable
              onPress={() => void handleCopyOtp()}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 6,
                backgroundColor: "#FFFFFF",
                borderWidth: 1,
                borderColor: "#c0c8c4",
                borderRadius: 8,
                paddingHorizontal: 12,
                paddingVertical: 6,
                marginTop: 2,
              }}
            >
              {copied ? (
                <>
                  <CheckCircle2 size={14} color="#059669" />
                  <Text style={{ fontSize: 12, fontWeight: "700", color: "#047857" }}>
                    Copied
                  </Text>
                </>
              ) : (
                <>
                  <Copy size={14} color="#707975" />
                  <Text style={{ fontSize: 12, fontWeight: "700", color: "#404945" }}>
                    Copy OTP
                  </Text>
                </>
              )}
            </Pressable>
          </View>

          {/* Amber Real-time Status Notice */}
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 8,
              borderRadius: 12,
              backgroundColor: "#ffddb7",
              borderWidth: 1,
              borderColor: "rgba(253, 230, 138, 0.9)",
              paddingHorizontal: 12,
              paddingVertical: 10,
            }}
          >
            <View
              style={{
                width: 8,
                height: 8,
                borderRadius: 999,
                backgroundColor: "#fcaa33",
              }}
            />
            <Text
              style={{
                flex: 1,
                fontSize: 11.5,
                fontWeight: "600",
                color: "#78350F",
                lineHeight: 16,
              }}
            >
              Waiting for customer to verify... Do not enter premises until verified.
            </Text>
          </View>

          {/* Support Alert Prompt if 5 minutes passed */}
          {showSupportPrompt ? (
            <View
              style={{
                borderRadius: 12,
                backgroundColor: "#f9f9f7",
                borderWidth: 1,
                borderColor: "#c0c8c4",
                padding: 12,
                gap: 8,
              }}
            >
              <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 8 }}>
                <AlertCircle size={15} color="#855400" />
                <Text style={{ flex: 1, fontSize: 11.5, color: "#404945", lineHeight: 16 }}>
                  5 minutes elapsed. If the customer isn&apos;t responding, you may
                  contact support or call the customer directly.
                </Text>
              </View>
              <Pressable
                onPress={() =>
                  void Linking.openURL(`tel:${WORKERFIX_CONFIG.rawSupportPhone}`)
                }
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 6,
                  borderRadius: 8,
                  backgroundColor: "#002018",
                  paddingVertical: 8,
                }}
              >
                <Phone size={13} color="#FFFFFF" />
                <Text style={{ fontSize: 11.5, fontWeight: "700", color: "#FFFFFF" }}>
                  Call Support ({WORKERFIX_CONFIG.supportPhone})
                </Text>
              </Pressable>
            </View>
          ) : null}

          {/* Action Button: Customer is not entering the OTP */}
          <View style={{ gap: 6 }}>
            <Pressable
              disabled={!isFiveMinutesPassed}
              onPress={() => setShowSupportPrompt(true)}
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                gap: 8,
                paddingVertical: 12,
                paddingHorizontal: 14,
                borderRadius: 12,
                borderWidth: 1,
                backgroundColor: isFiveMinutesPassed ? "#ffddb7" : "#f4f4f2",
                borderColor: isFiveMinutesPassed ? "#FCD34D" : "#c0c8c4",
              }}
            >
              <Clock size={15} color={isFiveMinutesPassed ? "#78350F" : "#707975"} />
              <Text
                style={{
                  fontSize: 12.5,
                  fontWeight: "700",
                  color: isFiveMinutesPassed ? "#78350F" : "#707975",
                }}
              >
                Customer is not entering the OTP
              </Text>
              {!isFiveMinutesPassed ? (
                <View
                  style={{
                    backgroundColor: "rgba(255,255,255,0.8)",
                    borderWidth: 1,
                    borderColor: "#c0c8c4",
                    borderRadius: 4,
                    paddingHorizontal: 6,
                    paddingVertical: 2,
                  }}
                >
                  <Text style={{ fontSize: 11, fontWeight: "700", color: "#404945" }}>
                    ({formatCountdown(secondsRemaining)})
                  </Text>
                </View>
              ) : null}
            </Pressable>

            {!isFiveMinutesPassed ? (
              <Text
                style={{
                  fontSize: 10.5,
                  fontWeight: "500",
                  color: "#404945",
                  textAlign: "center",
                }}
              >
                Enables 5 minutes after arrival ({formatCountdown(secondsRemaining)}{" "}
                remaining)
              </Text>
            ) : null}
          </View>
        </View>
      </View>
    </Modal>
  );
}
