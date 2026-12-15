import React from "react";
import { useRouter } from "expo-router";
import { Home, Wrench } from "lucide-react-native";
import { Text, View } from "react-native";
import { AuthShell } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";

export default function LoginScreen() {
  const router = useRouter();

  return (
    <AuthShell>
      <View className="items-center text-center">
        <Text className="text-center text-2xl font-extrabold text-navy">
          Welcome Back
        </Text>
        <Text className="mt-1.5 text-center text-sm font-medium text-muted-foreground">
          Choose your portal to sign in or create an account
        </Text>
      </View>

      <View className="mt-8 gap-3.5">
        <Button
          size="lg"
          onPress={() => router.push("/(auth)/customer/sign-in")}
          className="shadow-md"
        >
          <Home size={18} color="#FFFFFF" />
          <Text className="text-sm font-semibold text-white">
            Sign In as Customer
          </Text>
        </Button>

        <Button
          size="lg"
          variant="outline"
          onPress={() => router.push("/(auth)/worker/sign-in")}
          className="border-teal/40"
        >
          <Wrench size={18} color="#0F766E" />
          <Text className="text-sm font-semibold text-teal">
            Sign In as Worker / Pro
          </Text>
        </Button>
      </View>
    </AuthShell>
  );
}

