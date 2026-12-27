import "../global.css";
import React, { useEffect, useState } from "react";
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  Inter_800ExtraBold,
  useFonts,
} from "@expo-google-fonts/inter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { ActivityIndicator, Image, Text, TextInput, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { hydrateAuthStorage } from "@/lib/auth-storage";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 30_000,
      gcTime: 5 * 60_000,
      refetchOnWindowFocus: false,
    },
  },
});

export default function RootLayout() {
  const [hydrated, setHydrated] = useState(false);
  const [minSplashDone, setMinSplashDone] = useState(false);
  const [fontsLoaded] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    Inter_800ExtraBold,
  });

  useEffect(() => {
    void hydrateAuthStorage().finally(() => setHydrated(true));
    const timer = setTimeout(() => setMinSplashDone(true), 3000);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!fontsLoaded) return;
    const TextAny = Text as unknown as { defaultProps?: { style?: unknown } };
    TextAny.defaultProps = TextAny.defaultProps || {};
    TextAny.defaultProps.style = [
      { fontFamily: "Inter_400Regular" },
      TextAny.defaultProps.style,
    ];

    const InputAny = TextInput as unknown as {
      defaultProps?: { style?: unknown };
    };
    InputAny.defaultProps = InputAny.defaultProps || {};
    InputAny.defaultProps.style = [
      { fontFamily: "Inter_400Regular" },
      InputAny.defaultProps.style,
    ];
  }, [fontsLoaded]);

  if (!hydrated || !fontsLoaded || !minSplashDone) {
    return (
      <SafeAreaProvider>
        <StatusBar style="light" />
        <View style={{ flex: 1, backgroundColor: "#002018" }}>
          <Image
            source={require("../assets/splash-full.png")}
            style={{ width: "100%", height: "100%" }}
            resizeMode="cover"
          />
          <View
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              bottom: 56,
              alignItems: "center",
            }}
          >
            <ActivityIndicator size="small" color="#fcaa33" />
          </View>
        </View>
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <StatusBar style="dark" />
        <Stack screenOptions={{ headerShown: false }} />
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
