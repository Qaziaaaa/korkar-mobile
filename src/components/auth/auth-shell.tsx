import React from "react";
import { useRouter } from "expo-router";
import { ArrowLeft, HelpCircle, Lock, ShieldCheck, Wrench } from "lucide-react-native";
import {
  Image,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { WORKERFIX_CONFIG } from "@/lib/config";

export function AuthShell({
  children,
  hideHelp = false,
  brand = "korkar",
}: {
  children: React.ReactNode;
  hideHelp?: boolean;
  brand?: "korkar" | "workerfix";
}) {
  const router = useRouter();
  const isWorkerfix = brand === "workerfix";

  return (
    <SafeAreaView className="flex-1 bg-white">
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        className="flex-1"
      >
        {/* Top Bar matching AuthTopBar */}
        <View
          className={`flex-row items-center justify-between bg-white px-4 pb-3 pt-3 ${
            isWorkerfix ? "" : "border-b border-slate-100"
          }`}
        >
          <Pressable
            onPress={() => (router.canGoBack() ? router.back() : router.replace("/(auth)/login"))}
            className="h-9 w-9 items-center justify-center rounded-full bg-slate-100"
          >
            <ArrowLeft size={17} color="#334155" />
          </Pressable>

          <View className="flex-row items-center gap-2">
            <Image
              source={require("../../../assets/korkar-logo.png")}
              style={{ width: 32, height: 32, borderRadius: 8 }}
              resizeMode="cover"
            />
            <Text className="text-base font-extrabold tracking-tight text-navy">
              Korkar
            </Text>
          </View>

          <Pressable
            onPress={() => Linking.openURL(`tel:${WORKERFIX_CONFIG.rawSupportPhone}`)}
            className="h-9 w-9 items-center justify-center rounded-full bg-slate-100"
          >
            <HelpCircle size={17} color="#475569" />
          </Pressable>
        </View>

        <ScrollView
          contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 20, paddingVertical: 16 }}
          keyboardShouldPersistTaps="handled"
        >
          <View className="mx-auto w-full max-w-[360px] flex-1 justify-between">
            {children}
          </View>
        </ScrollView>

        {/* AuthTrustFooter */}
        {!hideHelp ? (
          <View className="px-6 pb-5 pt-2 bg-white">
            <View className="border-t border-slate-200/80 pt-3.5">
              <View className="flex-row items-center justify-center gap-3.5">
                <View className="flex-row items-center gap-1.5">
                  <ShieldCheck size={14} color="#0F766E" />
                  <Text className="text-[11px] font-bold text-[#123B5D]">
                    {isWorkerfix ? "Verified" : "CNIC Verified"}
                  </Text>
                </View>
                <View className="h-1 w-1 rounded-full bg-slate-300" />
                <View className="flex-row items-center gap-1.5">
                  <Lock size={14} color="#0F766E" />
                  <Text className="text-[11px] font-bold text-[#123B5D]">
                    {isWorkerfix ? "100% Secure & Encrypted" : "256-bit Secure"}
                  </Text>
                </View>
              </View>
              <Text className="mt-1.5 text-center text-[10px] text-slate-400">
                {isWorkerfix
                  ? "© 2026 WorkerFIX Services Inc. All rights reserved."
                  : `© ${new Date().getFullYear()} Korkar • Verified Home Services`}
              </Text>
            </View>
          </View>
        ) : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
