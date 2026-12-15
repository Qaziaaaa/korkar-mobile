import React from "react";
import { useQuery } from "@tanstack/react-query";
import * as Linking from "expo-linking";
import { useRouter } from "expo-router";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Headphones,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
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
      <SafeAreaView className="flex-1 items-center justify-center bg-[#F8FAFC]" edges={["top"]}>
        <ActivityIndicator size="large" color="#0F8B8D" />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-[#F8FAFC]" edges={["top"]}>
      <ScreenHeader
        title="Verification Status"
        subtitle="Account review & trust status"
        right={
          <Pressable
            onPress={openSupport}
            className="flex-row items-center gap-1 rounded-full bg-teal/10 px-3 py-1.5"
          >
            <Headphones size={14} color="#0F766E" />
            <Text className="text-xs font-bold text-teal">Support</Text>
          </Pressable>
        }
      />

      <ScrollView contentContainerClassName="p-4 gap-4 pb-10">
        {status === "APPROVED" ? (
          <Card className="items-center gap-3 py-7">
            <View className="h-16 w-16 items-center justify-center rounded-full bg-emerald-100">
              <CheckCircle2 size={36} color="#16A34A" />
            </View>
            <Badge label="VERIFIED PRO" tone="success" dot />
            <Text className="text-center text-xl font-extrabold text-[#123B5D]">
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
              <XCircle size={36} color="#DC2626" />
            </View>
            <Badge label="REJECTED" tone="danger" dot />
            <Text className="text-center text-xl font-extrabold text-[#123B5D]">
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
              <AlertTriangle size={34} color="#D97706" />
            </View>
            <Badge label="CHANGES REQUESTED" tone="orange" dot />
            <Text className="text-center text-xl font-extrabold text-[#123B5D]">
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
          <Card className="gap-4 py-6">
            <View className="items-center gap-2">
              <View className="h-16 w-16 items-center justify-center rounded-full bg-amber-50 border border-amber-200">
                <Clock size={34} color="#F59E0B" />
              </View>
              <Badge label="PENDING REVIEW" tone="orange" dot />
              <Text className="text-center text-lg font-extrabold text-[#123B5D]">
                Verification In Progress
              </Text>
              <Text className="text-center text-xs text-slate-500 px-2">
                We automatically check every 10 seconds. Most profiles are reviewed
                within 24 hours.
              </Text>
            </View>

            <View className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 gap-3">
              <View className="flex-row items-center gap-2.5">
                <ShieldCheck size={16} color="#16A34A" />
                <Text className="text-xs font-bold text-[#123B5D]">
                  1. Application & CNIC Received
                </Text>
              </View>
              <View className="flex-row items-center gap-2.5">
                <Clock size={16} color="#F59E0B" />
                <Text className="text-xs font-bold text-[#123B5D]">
                  2. Trust & Safety Verification (Active)
                </Text>
              </View>
              <View className="flex-row items-center gap-2.5">
                <ShieldAlert size={16} color="#94A3B8" />
                <Text className="text-xs font-medium text-slate-500">
                  3. Radar Access Unlocked
                </Text>
              </View>
            </View>

            <Button
              variant="outline"
              loading={isRefetching}
              onPress={() => {
                void refetch();
              }}
            >
              <RefreshCw size={14} color="#0F766E" />
              <Text className="text-xs font-bold text-teal">Refresh Status</Text>
            </Button>
          </Card>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}
