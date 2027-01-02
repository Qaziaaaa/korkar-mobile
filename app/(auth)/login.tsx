import React from "react";
import { useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import {
  ChevronRight,
  HelpCircle,
  Home,
  Lock,
  ShieldCheck,
  Wrench,
} from "lucide-react-native";
import { Image, Linking, Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { WORKERFIX_CONFIG } from "@/lib/config";
import { Shadows } from "@/theme/colors";

export default function LoginScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  return (
    <View style={{ flex: 1, backgroundColor: "#002018" }}>
      <StatusBar style="light" />

      {/* Top Deep Forest Hero */}
      <View
        style={{
          paddingTop: Math.max(insets.top, 16) + 10,
          paddingBottom: 28,
          paddingHorizontal: 22,
          position: "relative",
          overflow: "hidden",
        }}
      >
        {/* Subtle ambient glow accents */}
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            right: -50,
            top: -40,
            width: 190,
            height: 190,
            borderRadius: 999,
            backgroundColor: "rgba(42, 105, 89, 0.28)",
          }}
        />
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            left: -40,
            bottom: -60,
            width: 140,
            height: 140,
            borderRadius: 999,
            backgroundColor: "rgba(159, 209, 193, 0.08)",
          }}
        />

        {/* Top Bar: Logo + Help */}
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <Image
              source={require("../../assets/korkar-logo.png")}
              style={{
                width: 40,
                height: 40,
                borderRadius: 12,
                borderWidth: 1,
                borderColor: "rgba(255,255,255,0.16)",
              }}
              resizeMode="cover"
            />
            <Text
              style={{
                fontSize: 20,
                fontWeight: "800",
                color: "#FFFFFF",
                letterSpacing: 0.2,
              }}
            >
              Korkar
            </Text>
          </View>

          <Pressable
            onPress={() => void Linking.openURL(`tel:${WORKERFIX_CONFIG.rawSupportPhone}`)}
            hitSlop={8}
            style={{
              width: 38,
              height: 38,
              borderRadius: 999,
              backgroundColor: "rgba(255, 255, 255, 0.12)",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <HelpCircle size={18} color="#FFFFFF" />
          </Pressable>
        </View>

        {/* Hero Headline */}
        <View style={{ marginTop: 26, gap: 8 }}>
          <Text
            style={{
              fontSize: 27,
              fontWeight: "800",
              color: "#FFFFFF",
              lineHeight: 33,
              letterSpacing: -0.3,
            }}
          >
            Trusted Home Pros{"\n"}at Your Doorstep
          </Text>
          <Text
            style={{
              fontSize: 13.5,
              lineHeight: 19.5,
              color: "rgba(255, 255, 255, 0.78)",
              maxWidth: 310,
            }}
          >
            Book verified plumbers, electricians &amp; AC technicians in minutes with upfront visit pricing.
          </Text>
        </View>
      </View>

      {/* Bottom Rounded Sheet */}
      <View
        style={{
          flex: 1,
          backgroundColor: "#f9f9f7",
          borderTopLeftRadius: 32,
          borderTopRightRadius: 32,
          overflow: "hidden",
        }}
      >
        <ScrollView
          contentContainerStyle={{
            flexGrow: 1,
            justifyContent: "space-between",
            paddingHorizontal: 20,
            paddingTop: 24,
            paddingBottom: Math.max(insets.bottom, 16) + 12,
          }}
          showsVerticalScrollIndicator={false}
        >
          <View style={{ gap: 14 }}>
            <Text
              style={{
                fontSize: 11.5,
                fontWeight: "800",
                letterSpacing: 1,
                textTransform: "uppercase",
                color: "#707975",
                paddingLeft: 2,
              }}
            >
              Choose your portal
            </Text>

            {/* Customer Portal Card */}
            <Pressable
              onPress={() => router.push("/(auth)/customer/sign-in")}
              style={[
                Shadows.primaryButton,
                {
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 14,
                  borderRadius: 22,
                  backgroundColor: "#00372c",
                  padding: 18,
                },
              ]}
            >
              <View
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: 15,
                  backgroundColor: "rgba(255, 255, 255, 0.14)",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Home size={22} color="#FFFFFF" />
              </View>
              <View style={{ flex: 1, gap: 3 }}>
                <Text style={{ fontSize: 16, fontWeight: "800", color: "#FFFFFF" }}>
                  Sign In as Customer
                </Text>
                <Text
                  style={{
                    fontSize: 12.5,
                    color: "rgba(255, 255, 255, 0.82)",
                    lineHeight: 17.5,
                  }}
                >
                  Book verified pros &amp; track live arrival
                </Text>
              </View>
              <ChevronRight size={20} color="#9fd1c1" />
            </Pressable>

            {/* Worker / Pro Portal Card */}
            <Pressable
              onPress={() => router.push("/(auth)/worker/sign-in")}
              style={[
                Shadows.elevatedCard,
                {
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 14,
                  borderRadius: 22,
                  backgroundColor: "#FFFFFF",
                  borderWidth: 1,
                  borderColor: "#e6ece9",
                  padding: 18,
                },
              ]}
            >
              <View
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: 15,
                  backgroundColor: "#e3f5ef",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Wrench size={21} color="#00372c" />
              </View>
              <View style={{ flex: 1, gap: 3 }}>
                <Text style={{ fontSize: 16, fontWeight: "800", color: "#002018" }}>
                  Sign In as Worker / Pro
                </Text>
                <Text style={{ fontSize: 12.5, color: "#404945", lineHeight: 17.5 }}>
                  Go online, send offers &amp; track earnings
                </Text>
              </View>
              <ChevronRight size={20} color="#00372c" />
            </Pressable>

            {/* Guest Mode Pill */}
            <Pressable
              onPress={() => router.replace("/(customer)/dashboard")}
              style={{
                alignSelf: "center",
                marginTop: 6,
                paddingVertical: 11,
                paddingHorizontal: 20,
                borderRadius: 999,
                backgroundColor: "#FFFFFF",
                borderWidth: 1,
                borderColor: "#dce4e0",
              }}
            >
              <Text style={{ fontSize: 13, fontWeight: "700", color: "#00372c" }}>
                Browse Services as Guest →
              </Text>
            </Pressable>
          </View>

          {/* Minimal Trust Footer */}
          <View
            style={{
              marginTop: 24,
              paddingTop: 14,
              borderTopWidth: 1,
              borderTopColor: "#e8eeeb",
            }}
          >
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                gap: 12,
              }}
            >
              <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
                <ShieldCheck size={14} color="#00372c" />
                <Text style={{ fontSize: 11.5, fontWeight: "700", color: "#002018" }}>
                  CNIC Verified
                </Text>
              </View>
              <View
                style={{
                  width: 4,
                  height: 4,
                  borderRadius: 999,
                  backgroundColor: "#c0c8c4",
                }}
              />
              <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
                <Lock size={14} color="#00372c" />
                <Text style={{ fontSize: 11.5, fontWeight: "700", color: "#002018" }}>
                  100% Secure
                </Text>
              </View>
            </View>
            <Text
              style={{
                marginTop: 6,
                textAlign: "center",
                fontSize: 10.5,
                color: "#707975",
              }}
            >
              © {new Date().getFullYear()} Korkar • Verified Home Services
            </Text>
          </View>
        </ScrollView>
      </View>
    </View>
  );
}
