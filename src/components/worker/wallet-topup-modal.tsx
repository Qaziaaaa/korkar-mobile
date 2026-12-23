import React from "react";
import * as Linking from "expo-linking";
import { AlertCircle, MessageCircle, Wallet, X } from "lucide-react-native";
import { Modal, Pressable, Text, View } from "react-native";
import { Button } from "@/components/ui/button";
import { WORKERFIX_CONFIG } from "@/lib/config";
import { formatRs } from "@/lib/money";
import { Shadows } from "@/theme/colors";

export function WalletTopUpModal({
  visible,
  balance,
  onClose,
}: {
  visible: boolean;
  balance: number;
  onClose: () => void;
}) {
  const openWhatsApp = () => {
    const text = encodeURIComponent(
      "Assalam-o-Alaikum, I want to top up my Korkar Worker wallet."
    );
    void Linking.openURL(
      `https://wa.me/${WORKERFIX_CONFIG.rawWhatsapp}?text=${text}`
    );
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View className="flex-1 items-center justify-center bg-slate-900/60 p-5">
        <View style={Shadows.modalSheet} className="w-full max-w-md rounded-3xl bg-white p-5 gap-4">
          <View className="flex-row items-center justify-between">
            <View className="flex-row items-center gap-2">
              <View className="h-9 w-9 items-center justify-center rounded-xl bg-amber-100">
                <Wallet size={18} color="#855400" />
              </View>
              <Text className="text-base font-extrabold text-[#002018]">
                Top Up Worker Wallet
              </Text>
            </View>
            <Pressable
              onPress={onClose}
              className="h-8 w-8 items-center justify-center rounded-full bg-slate-100"
            >
              <X size={16} color="#404945" />
            </Pressable>
          </View>

          <View className="flex-row items-center gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3">
            <AlertCircle size={18} color="#855400" />
            <Text className="flex-1 text-xs leading-4 text-amber-900">
              Current balance is{" "}
              <Text className="font-extrabold">{formatRs(balance)}</Text>. A
              positive wallet balance is required to stay online and send job
              offers.
            </Text>
          </View>

          <View style={Shadows.innerCard} className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 gap-1">
            <Text className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              {WORKERFIX_CONFIG.platformAccountLabel}
            </Text>
            <Text className="text-xs font-semibold text-[#002018]">
              WhatsApp Support: {WORKERFIX_CONFIG.whatsappNumber}
            </Text>
            <Text className="text-xs text-slate-500">
              Share your registered phone number and payment screenshot with
              operations to credit your wallet immediately.
            </Text>
          </View>

          <Button size="lg" onPress={openWhatsApp}>
            <MessageCircle size={16} color="#FFFFFF" />
            <Text className="text-xs font-bold text-white">
              Contact Admin on WhatsApp
            </Text>
          </Button>
        </View>
      </View>
    </Modal>
  );
}

