import React, { useEffect, useState } from "react";
import * as Linking from "expo-linking";
import { CheckCircle2, Clock, Headphones, ShieldCheck, X } from "lucide-react-native";
import { Modal, Pressable, Text, View } from "react-native";
import { Button } from "@/components/ui/button";
import { fetchWorkerJobDetail } from "@/features/worker/worker-api";
import { WORKERFIX_CONFIG } from "@/lib/config";
import { getSocket } from "@/lib/socket";
import { SOCKET_EVENTS } from "@/lib/socket-events";

export function WorkerArrivalOtpModal({
  visible,
  jobId,
  otp,
  onVerified,
  onClose,
}: {
  visible: boolean;
  jobId: string;
  otp?: string;
  onVerified: () => void;
  onClose: () => void;
}) {
  const [secondsLeft, setSecondsLeft] = useState(300);

  useEffect(() => {
    if (!visible) return;
    setSecondsLeft(300);

    const timer = setInterval(() => {
      setSecondsLeft((s) => (s > 0 ? s - 1 : 0));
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
  }, [visible, jobId, onVerified]);

  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;
  const digits = (otp || "----").slice(0, 4).split("");

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View className="flex-1 items-center justify-center bg-slate-900/65 p-5">
        <View className="w-full max-w-md rounded-3xl bg-white p-5 gap-4">
          <View className="flex-row items-center justify-between">
            <View className="flex-row items-center gap-2">
              <ShieldCheck size={20} color="#0F8B8D" />
              <Text className="text-base font-extrabold text-[#123B5D]">
                Doorstep Arrival OTP
              </Text>
            </View>
            <Pressable
              onPress={onClose}
              className="h-8 w-8 items-center justify-center rounded-full bg-slate-100"
            >
              <X size={16} color="#475569" />
            </Pressable>
          </View>

          <Text className="text-xs leading-5 text-slate-600">
            Share this 4-digit arrival code with the customer at the doorstep. Once
            they enter it in their app, inspection unlocks automatically.
          </Text>

          <View className="flex-row justify-center gap-3 py-2">
            {digits.map((d, idx) => (
              <View
                key={idx}
                className="h-14 w-12 items-center justify-center rounded-2xl border-2 border-[#0F8B8D] bg-[#0F8B8D]/10"
              >
                <Text className="text-2xl font-black text-[#123B5D]">{d}</Text>
              </View>
            ))}
          </View>

          <View className="flex-row items-center justify-center gap-1.5">
            <Clock size={14} color="#F59E0B" />
            <Text className="text-xs font-bold text-slate-600">
              Waiting for customer confirmation · {mins}:{String(secs).padStart(2, "0")}
            </Text>
          </View>

          <View className="flex-row gap-2">
            <Button
              variant="outline"
              className="flex-1"
              onPress={() =>
                void Linking.openURL(`https://wa.me/${WORKERFIX_CONFIG.rawWhatsapp}`)
              }
            >
              <Headphones size={14} color="#123B5D" />
              <Text className="text-xs font-bold text-[#123B5D]">
                Customer Not Entering?
              </Text>
            </Button>
            <Button className="flex-1" onPress={onVerified}>
              <CheckCircle2 size={14} color="#FFFFFF" />
              <Text className="text-xs font-bold text-white">Refresh</Text>
            </Button>
          </View>
        </View>
      </View>
    </Modal>
  );
}

