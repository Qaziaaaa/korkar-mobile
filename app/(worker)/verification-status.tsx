import React from "react";
import { useQuery } from "@tanstack/react-query";
import * as Linking from "expo-linking";
import { useRouter } from "expo-router";
import {
  AlertTriangle,
  Bell,
  Check,
  CheckCircle2,
  Clock,
  Headphones,
  Home,
  Shield,
  XCircle,
} from "lucide-react-native";
import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ScreenHeader } from "@/components/ui/screen-header";
import { fetchWorkerMe } from "@/features/worker/worker-api";
import { WORKERFIX_CONFIG } from "@/lib/config";

export default function WorkerVerificationStatusScreen() {
  const router = useRouter();
  const { data, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ["worker", "me"],
    queryFn: fetchWorkerMe,
    refetchInterval: (query) => {
      const s = query.state.data?.workerProfile?.verificationStatus;
      return !s || s === "PENDING" ? 10_000 : false;
    },
  });

  const wp = data?.workerProfile;
  const status = (wp?.verificationStatus || "PENDING").toUpperCase();

  const openSupport = () => {
    void Linking.openURL(`https://wa.me/${WORKERFIX_CONFIG.rawWhatsapp}`);
  };

  if (isLoading) {
    return (
      <SafeAreaView className="flex-1 items-center justify-center bg-[#f9f9f7]" edges={["top"]}>
        <ActivityIndicator size="large" color="#00372c" />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-white" edges={["top", "bottom"]}>
      {/* Top Bar: Home on Left, Support Headphones on Right */}
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          paddingHorizontal: 16,
          paddingTop: 8,
          paddingBottom: 8,
        }}
      >
        <Pressable
          onPress={() => router.replace("/(auth)/worker/sign-in")}
          style={{
            width: 40,
            height: 40,
            borderRadius: 999,
            borderWidth: 1,
            borderColor: "#c0c8c4",
            backgroundColor: "#FFFFFF",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Home size={18} color="#002018" />
        </Pressable>

        <Pressable
          onPress={openSupport}
          style={{
            width: 40,
            height: 40,
            borderRadius: 999,
            borderWidth: 1,
            borderColor: "#c0c8c4",
            backgroundColor: "#FFFFFF",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Headphones size={18} color="#002018" />
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 32, gap: 18 }}>
        {status === "APPROVED" ? (
          <Card className="items-center gap-3 py-7">
            <View className="h-16 w-16 items-center justify-center rounded-full bg-emerald-100">
              <CheckCircle2 size={36} color="#2a6959" />
            </View>
            <Badge label="VERIFIED PRO" tone="success" dot />
            <Text className="text-center text-xl font-extrabold text-[#002018]">
              You Are Verified!
            </Text>
            <Text className="text-center text-xs leading-5 text-slate-500 px-3">
              Welcome {data?.name || "Pro"}! Your CNIC and trade documents are approved.
              You can now go online and accept nearby jobs.
            </Text>
            <View className="w-full rounded-xl border border-emerald-200 bg-emerald-50 p-3">
              <Text className="text-xs font-bold text-emerald-800">
                Worker ID: {wp?.id?.slice(0, 8).toUpperCase() || "VERIFIED"}
              </Text>
              <Text className="text-[11px] text-emerald-700 mt-0.5">
                Skills: {(wp?.skills || []).join(", ") || "General Services"}
              </Text>
            </View>
            <Button
              size="lg"
              className="w-full mt-1"
              onPress={() => router.replace("/(worker)/dashboard")}
            >
              Go to Worker Dashboard
            </Button>
          </Card>
        ) : null}

        {status === "REJECTED" ? (
          <Card className="items-center gap-3 py-7">
            <View className="h-16 w-16 items-center justify-center rounded-full bg-rose-100">
              <XCircle size={36} color="#ba1a1a" />
            </View>
            <Badge label="REJECTED" tone="danger" dot />
            <Text className="text-center text-xl font-extrabold text-[#002018]">
              Application Not Approved
            </Text>
            <View className="w-full rounded-xl border border-rose-200 bg-rose-50 p-3">
              <Text className="text-xs font-bold text-rose-800">Reason</Text>
              <Text className="text-xs text-rose-700 mt-1">
                {wp?.rejectionReason ||
                  wp?.adminNotes ||
                  "Uploaded documents could not be verified. Please ensure clear, uncropped CNIC photos."}
              </Text>
            </View>
            <Button
              size="lg"
              className="w-full"
              onPress={() => router.push("/(worker)/onboarding?edit=1")}
            >
              Update & Reapply
            </Button>
            <Button variant="outline" className="w-full" onPress={openSupport}>
              Contact Operations Support
            </Button>
          </Card>
        ) : null}

        {status === "REQUEST_CHANGES" ? (
          <Card className="items-center gap-3 py-7">
            <View className="h-16 w-16 items-center justify-center rounded-full bg-amber-100">
              <AlertTriangle size={34} color="#855400" />
            </View>
            <Badge label="CHANGES REQUESTED" tone="orange" dot />
            <Text className="text-center text-xl font-extrabold text-[#002018]">
              Updates Needed
            </Text>
            <View className="w-full rounded-xl border border-amber-200 bg-amber-50 p-3 gap-1.5">
              <Text className="text-xs font-bold text-amber-900">Reviewer Notes</Text>
              <Text className="text-xs text-amber-800">
                {wp?.adminNotes ||
                  "Please review your profile details and re-upload clear documents."}
              </Text>
              {Array.isArray(wp?.requestedChanges) && wp.requestedChanges.length > 0
                ? wp.requestedChanges.map((item, idx) => (
                    <Text key={idx} className="text-xs text-amber-900">
                      • {item}
                    </Text>
                  ))
                : null}
            </View>
            <Button
              size="lg"
              className="w-full"
              onPress={() => router.push("/(worker)/onboarding?edit=1")}
            >
              Edit Profile & Resubmit
            </Button>
          </Card>
        ) : null}

        {status !== "APPROVED" &&
        status !== "REJECTED" &&
        status !== "REQUEST_CHANGES" ? (
          <View style={{ gap: 20, paddingTop: 6 }}>
            {/* Centered Header */}
            <View style={{ alignItems: "center", gap: 8 }}>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 6,
                  borderRadius: 999,
                  backgroundColor: "#ffddb7",
                  paddingHorizontal: 12,
                  paddingVertical: 5,
                }}
              >
                <Clock size={12} color="#6b4200" />
                <Text style={{ fontSize: 11, fontWeight: "700", color: "#6b4200" }}>
                  Under Compliance Review
                </Text>
              </View>

              <Text
                style={{
                  textAlign: "center",
                  fontSize: 22,
                  fontWeight: "800",
                  color: "#002018",
                  marginTop: 2,
                }}
              >
                Verification in Progress ⏳
              </Text>

              <Text
                style={{
                  textAlign: "center",
                  fontSize: 12.5,
                  lineHeight: 18,
                  color: "#404945",
                  paddingHorizontal: 8,
                }}
              >
                Thank you for submitting your profile, {data?.name?.split(" ")[0] || "Pro"}.
                Our compliance team is verifying your Smart CNIC and trade skills.
              </Text>
            </View>

            {/* Timeline */}
            <View style={{ gap: 4 }}>
              <Text
                style={{
                  fontSize: 11,
                  fontWeight: "800",
                  letterSpacing: 0.8,
                  color: "#002018",
                  textTransform: "uppercase",
                  marginBottom: 10,
                }}
              >
                VERIFICATION PROGRESS TIMELINE:
              </Text>

              {/* Step 1 */}
              <View style={{ flexDirection: "row", gap: 12 }}>
                <View style={{ alignItems: "center" }}>
                  <View
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: 999,
                      backgroundColor: "#2a6959",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Check size={14} color="#FFFFFF" />
                  </View>
                  <View style={{ width: 2, height: 28, backgroundColor: "#c0c8c4", marginVertical: 4 }} />
                </View>
                <View style={{ flex: 1, paddingTop: 2 }}>
                  <Text style={{ fontSize: 13, fontWeight: "800", color: "#002018" }}>
                    1. Profile &amp; Documents Submitted
                  </Text>
                  <Text style={{ fontSize: 11.5, color: "#404945", marginTop: 2, lineHeight: 16 }}>
                    Portrait photo, service areas, and Smart CNIC attached.
                  </Text>
                </View>
              </View>

              {/* Step 2 */}
              <View style={{ flexDirection: "row", gap: 12 }}>
                <View style={{ alignItems: "center" }}>
                  <View
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: 999,
                      borderWidth: 2,
                      borderColor: "#fcaa33",
                      backgroundColor: "#ffddb7",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <View
                      style={{
                        width: 10,
                        height: 10,
                        borderRadius: 999,
                        backgroundColor: "#fcaa33",
                      }}
                    />
                  </View>
                  <View style={{ width: 2, height: 34, backgroundColor: "#c0c8c4", marginVertical: 4 }} />
                </View>
                <View style={{ flex: 1, paddingTop: 2 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                    <Text style={{ fontSize: 13, fontWeight: "800", color: "#002018" }}>
                      2. Document &amp; Identity Verification
                    </Text>
                    <View
                      style={{
                        borderRadius: 999,
                        backgroundColor: "#ffddb7",
                        paddingHorizontal: 8,
                        paddingVertical: 2,
                      }}
                    >
                      <Text style={{ fontSize: 10, fontWeight: "700", color: "#6b4200" }}>
                        In Progress
                      </Text>
                    </View>
                  </View>
                  <Text style={{ fontSize: 11.5, color: "#404945", marginTop: 2, lineHeight: 16 }}>
                    Human compliance officer matching Smart CNIC with verified records.
                  </Text>
                </View>
              </View>

              {/* Step 3 */}
              <View style={{ flexDirection: "row", gap: 12 }}>
                <View style={{ alignItems: "center" }}>
                  <View
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: 999,
                      borderWidth: 1.5,
                      borderColor: "#c0c8c4",
                      backgroundColor: "#f9f9f7",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Shield size={13} color="#707975" />
                  </View>
                </View>
                <View style={{ flex: 1, paddingTop: 2 }}>
                  <Text style={{ fontSize: 13, fontWeight: "700", color: "#707975" }}>
                    3. Verified Pro Badge Activation
                  </Text>
                  <Text style={{ fontSize: 11.5, color: "#707975", marginTop: 2, lineHeight: 16 }}>
                    Worker portal unlocked to receive nearby customer jobs and send offers.
                  </Text>
                </View>
              </View>
            </View>

            {/* Expected Review Turnaround Card */}
            <View
              style={{
                borderRadius: 16,
                borderWidth: 1,
                borderColor: "#c0c8c4",
                backgroundColor: "#f9f9f7",
                padding: 14,
                gap: 6,
              }}
            >
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <Bell size={14} color="#00372c" />
                <Text style={{ fontSize: 12.5, fontWeight: "800", color: "#002018" }}>
                  Expected Review Turnaround:
                </Text>
              </View>
              <Text style={{ fontSize: 11.5, lineHeight: 17, color: "#404945" }}>
                Admin verification typically takes 2 to 24 hours. You will receive an
                instant SMS notification on {data?.phone || "your registered phone"} once
                your verified badge is activated.
              </Text>
            </View>
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}
