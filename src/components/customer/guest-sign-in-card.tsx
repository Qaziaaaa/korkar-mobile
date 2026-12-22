import React from "react";
import { useRouter } from "expo-router";
import { LogIn, ShieldCheck } from "lucide-react-native";
import { Pressable, Text, View } from "react-native";
import { Shadows } from "@/theme/colors";

export function GuestSignInCard({
  title = "Sign in to continue",
  description = "Sign in to your Korkar customer account to view and manage your bookings, messages, and profile.",
  returnTo,
}: {
  title?: string;
  description?: string;
  returnTo?: string;
}) {
  const router = useRouter();

  return (
    <View className="flex-1 items-center justify-center px-6 py-12">
      <View style={Shadows.elevatedCard} className="w-full max-w-sm bg-white rounded-3xl border border-slate-200 p-6 items-center gap-4">
        <View className="h-14 w-14 rounded-2xl bg-[#00372c]/10 items-center justify-center">
          <ShieldCheck size={28} color="#00372c" />
        </View>
        <View className="items-center gap-1.5">
          <Text className="text-lg font-extrabold text-[#002018] text-center">
            {title}
          </Text>
          <Text className="text-xs font-medium text-slate-500 text-center leading-relaxed">
            {description}
          </Text>
        </View>
        <Pressable
          onPress={() =>
            router.push({
              pathname: "/(auth)/customer/sign-in",
              params: returnTo ? { returnTo } : undefined,
            })
          }
          style={Shadows.primaryButton}
          className="w-full flex-row items-center justify-center gap-2 rounded-full bg-[#00372c] py-3.5"
        >
          <LogIn size={16} color="#FFFFFF" />
          <Text className="text-sm font-bold text-white">Sign In as Customer</Text>
        </Pressable>
        <Pressable
          onPress={() =>
            router.push({
              pathname: "/(auth)/customer/sign-up",
              params: returnTo ? { returnTo } : undefined,
            })
          }
          className="py-1"
        >
          <Text className="text-xs font-bold text-[#00372c]">
            New here? Create Customer Account
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

