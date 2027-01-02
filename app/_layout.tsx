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
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";

void SplashScreen.preventAutoHideAsync();
import { ActivityIndicator, Text, TextInput, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { hydrateAuthStorage } from "@/lib/auth-storage";
import { hydrateActiveAsapJob } from "@/lib/post-job-draft";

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
  const [fontsLoaded] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    Inter_800ExtraBold,
  });

  useEffect(() => {
    void Promise.all([hydrateAuthStorage(), hydrateActiveAsapJob()]).finally(
      () => setHydrated(true)
    );
  }, []);

  useEffect(() => {
    if (hydrated && fontsLoaded) {
      const id = requestAnimationFrame(() => {
        void SplashScreen.hideAsync();
      });
      return () => cancelAnimationFrame(id);
    }
  }, [hydrated, fontsLoaded]);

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

  if (!hydrated || !fontsLoaded) {
    return (
      <SafeAreaProvider>
        <StatusBar style="light" />
        <View
          style={{
            flex: 1,
            backgroundColor: "#0B473B",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <ActivityIndicator size="small" color="#fcaa33" />
        </View>
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider style={{ flex: 1, backgroundColor: "#0B473B" }}>
      <QueryClientProvider client={queryClient}>
        <StatusBar style="dark" />
        <Stack
          screenOptions={{
            headerShown: false,
            animation: "none",
            contentStyle: { backgroundColor: "#f9f9f7" },
          }}
        />
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
