import React from "react";
import { useRouter } from "expo-router";
import { ArrowLeft, HelpCircle, Lock, ShieldCheck } from "lucide-react-native";
import {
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
}: {
  children: React.ReactNode;
  hideHelp?: boolean;
}) {
  const router = useRouter();

  return (
    <SafeAreaView className="flex-1 bg-white">
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        className="flex-1"
      >
        {/* Top Bar matching AuthTopBar */}
        <View className="flex-row items-center justify-between border-b border-slate-100 bg-white px-4 pb-3 pt-3">
          <Pressable
            onPress={() => (router.canGoBack() ? router.back() : router.replace("/(auth)/login"))}
            className="h-9 w-9 items-center justify-center rounded-full bg-slate-100"
          >
            <ArrowLeft size={17} color="#334155" />
          </Pressable>

          <View className="flex-row items-center gap-2">
            <View className="h-8 w-8 items-center justify-center rounded-xl bg-teal">
              <Text className="text-sm font-black text-white">K</Text>
            </View>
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
          contentContainerClassName="flex-grow justify-center px-5 py-6"
          keyboardShouldPersistTaps="handled"
        >
          <View className="mx-auto w-full max-w-[360px] flex-1 justify-center">
            {children}
          </View>
        </ScrollView>

        {/* AuthTrustFooter */}
        {!hideHelp ? (
          <View className="px-6 pb-5 pt-3 bg-white">
            <View className="border-t border-slate-200/80 pt-3.5">
              <View className="flex-row items-center justify-center gap-3.5">
                <View className="flex-row items-center gap-1.5">
                  <ShieldCheck size={14} color="#0F766E" />
                  <Text className="text-[11px] font-semibold text-navy">
                    CNIC Verified
                  </Text>
                </View>
                <View className="h-1 w-1 rounded-full bg-slate-300" />
                <View className="flex-row items-center gap-1.5">
                  <Lock size={14} color="#0F766E" />
                  <Text className="text-[11px] font-semibold text-navy">
                    256-bit Secure
                  </Text>
                </View>
              </View>
              <Text className="mt-1.5 text-center text-[10px] text-muted-foreground">
                © {new Date().getFullYear()} Korkar • Verified Home Services
              </Text>
            </View>
          </View>
        ) : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
