import React from "react";
import { useRouter } from "expo-router";
import {
  ChevronRight,
  HelpCircle,
  Home,
  Lock,
  ShieldCheck,
  Sparkles,
  Wrench,
} from "lucide-react-native";
import { Image, Linking, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { WORKERFIX_CONFIG } from "@/lib/config";

export default function LoginScreen() {
  const router = useRouter();

  return (
    <SafeAreaView className="flex-1 bg-white" edges={["top", "bottom"]}>
      {/* Clean Top Bar (Support only — no redundant back arrow or duplicate logo) */}
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "flex-end",
          paddingHorizontal: 18,
          paddingTop: 10,
          paddingBottom: 4,
        }}
      >
        <Pressable
          onPress={() => void Linking.openURL(`tel:${WORKERFIX_CONFIG.rawSupportPhone}`)}
          style={{
            width: 38,
            height: 38,
            borderRadius: 999,
            backgroundColor: "#F1F5F9",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <HelpCircle size={18} color="#475569" />
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          justifyContent: "space-between",
          paddingHorizontal: 22,
          paddingTop: 12,
          paddingBottom: 20,
        }}
      >
        {/* Hero Brand & Tagline */}
        <View style={{ alignItems: "center", gap: 10, marginTop: 8 }}>
          <View
            style={{
              borderRadius: 22,
              shadowColor: "#0D4A3E",
              shadowOffset: { width: 0, height: 8 },
              shadowOpacity: 0.18,
              shadowRadius: 16,
              elevation: 8,
            }}
          >
            <Image
              source={require("../../assets/korkar-logo.png")}
              style={{ width: 88, height: 88, borderRadius: 22 }}
              resizeMode="cover"
            />
          </View>

          <Text
            style={{
              marginTop: 6,
              textAlign: "center",
              fontSize: 25,
              fontWeight: "800",
              color: "#123B5D",
            }}
          >
            Welcome to Korkar
          </Text>
          <Text
            style={{
              textAlign: "center",
              fontSize: 13.5,
              lineHeight: 19,
              color: "#64748B",
              maxWidth: 290,
            }}
          >
            Choose your portal to sign in, book a technician, or manage your visits.
          </Text>

          {/* Compact Trust Highlights */}
          <View
            style={{
              flexDirection: "row",
              flexWrap: "wrap",
              justifyContent: "center",
              gap: 6,
              marginTop: 4,
            }}
          >
            {["Instant Dispatch", "CNIC Verified", "Upfront Pricing"].map((tag) => (
              <View
                key={tag}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 4,
                  borderRadius: 999,
                  backgroundColor: "#F0FDFA",
                  borderWidth: 1,
                  borderColor: "#CCFBF1",
                  paddingHorizontal: 10,
                  paddingVertical: 4,
                }}
              >
                <Sparkles size={10} color="#0F766E" />
                <Text style={{ fontSize: 10.5, fontWeight: "700", color: "#0F766E" }}>
                  {tag}
                </Text>
              </View>
            ))}
          </View>
        </View>

        {/* Portal Selection Cards */}
        <View style={{ gap: 12, marginVertical: 20 }}>
          {/* Customer Portal Card */}
          <Pressable
            onPress={() => router.push("/(auth)/customer/sign-in")}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 14,
              borderRadius: 20,
              borderWidth: 1.5,
              borderColor: "#0F766E",
              backgroundColor: "#0F766E",
              padding: 16,
              shadowColor: "#0F766E",
              shadowOffset: { width: 0, height: 6 },
              shadowOpacity: 0.2,
              shadowRadius: 12,
              elevation: 5,
            }}
          >
            <View
              style={{
                width: 46,
                height: 46,
                borderRadius: 14,
                backgroundColor: "rgba(255, 255, 255, 0.16)",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Home size={22} color="#FFFFFF" />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={{ fontSize: 15.5, fontWeight: "800", color: "#FFFFFF" }}>
                Sign In as Customer
              </Text>
              <Text style={{ fontSize: 12, color: "rgba(255, 255, 255, 0.85)", lineHeight: 17 }}>
                Book verified plumbers, electricians, AC &amp; home pros
              </Text>
            </View>
            <ChevronRight size={20} color="#FFFFFF" />
          </Pressable>

          {/* Worker / Pro Portal Card */}
          <Pressable
            onPress={() => router.push("/(auth)/worker/sign-in")}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 14,
              borderRadius: 20,
              borderWidth: 1.5,
              borderColor: "#E2E8F0",
              backgroundColor: "#FFFFFF",
              padding: 16,
              shadowColor: "#0F172A",
              shadowOffset: { width: 0, height: 3 },
              shadowOpacity: 0.05,
              shadowRadius: 8,
              elevation: 2,
            }}
          >
            <View
              style={{
                width: 46,
                height: 46,
                borderRadius: 14,
                backgroundColor: "#E6F4F1",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Wrench size={21} color="#0F766E" />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={{ fontSize: 15.5, fontWeight: "800", color: "#123B5D" }}>
                Sign In as Worker / Pro
              </Text>
              <Text style={{ fontSize: 12, color: "#64748B", lineHeight: 17 }}>
                Go online, send visit offers, and track earnings
              </Text>
            </View>
            <ChevronRight size={20} color="#0F766E" />
          </Pressable>

          {/* Guest Mode Shortcut */}
          <Pressable
            onPress={() => router.replace("/(customer)/dashboard")}
            style={{
              alignSelf: "center",
              paddingVertical: 8,
              paddingHorizontal: 14,
              marginTop: 2,
            }}
          >
            <Text style={{ fontSize: 13, fontWeight: "700", color: "#0F766E" }}>
              Browse Services as Guest →
            </Text>
          </Pressable>
        </View>

        {/* Trust Footer */}
        <View style={{ borderTopWidth: 1, borderTopColor: "#F1F5F9", paddingTop: 14 }}>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 12,
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
              <ShieldCheck size={14} color="#0F766E" />
              <Text style={{ fontSize: 11, fontWeight: "700", color: "#123B5D" }}>
                CNIC Verified
              </Text>
            </View>
            <View
              style={{
                width: 4,
                height: 4,
                borderRadius: 999,
                backgroundColor: "#CBD5E1",
              }}
            />
            <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
              <Lock size={14} color="#0F766E" />
              <Text style={{ fontSize: 11, fontWeight: "700", color: "#123B5D" }}>
                100% Secure &amp; Encrypted
              </Text>
            </View>
          </View>
          <Text
            style={{
              marginTop: 6,
              textAlign: "center",
              fontSize: 10.5,
              color: "#94A3B8",
            }}
          >
            © {new Date().getFullYear()} Korkar • Verified Home Services
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
