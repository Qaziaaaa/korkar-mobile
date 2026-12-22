import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import {
  CalendarCheck,
  Menu,
  MessageSquare,
  Navigation,
  Phone,
  ShieldCheck,
} from "lucide-react-native";
import {
  FlatList,
  Linking,
  Pressable,
  RefreshControl,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { CustomerArrivalOtpModal } from "@/components/customer/customer-arrival-otp-modal";
import { CustomerDrawer } from "@/components/customer/customer-drawer";
import { GuestSignInCard } from "@/components/customer/guest-sign-in-card";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState, LoadingState } from "@/components/ui/states";
import { fetchCustomerVisits } from "@/features/customer/customer-api";
import { getAccessToken } from "@/lib/auth-storage";
import { Shadows } from "@/theme/colors";

interface VisitRow {
  id: string;
  jobId?: string;
  status?: string;
  arrivalOtp?: string;
  scheduledDate?: string;
  scheduledTimeSlot?: string;
  job?: { id?: string; title?: string; area?: string };
  worker?: {
    id?: string;
    name?: string;
    phone?: string;
    avatarUrl?: string;
  };
}

export default function CustomerVisitsScreen() {
  const router = useRouter();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [otpVisit, setOtpVisit] = useState<VisitRow | null>(null);
  const isSignedIn = Boolean(getAccessToken("CUSTOMER"));

  const { data: visits = [], isLoading, refetch, isRefetching } = useQuery({
    queryKey: ["customer", "visits"],
    queryFn: fetchCustomerVisits,
    enabled: isSignedIn,
  });

  return (
    <SafeAreaView className="flex-1 bg-[#f9f9f7]" edges={["top"]}>
      <CustomerDrawer visible={drawerOpen} onClose={() => setDrawerOpen(false)} />

      {/* Top Bar */}
      <View className="flex-row items-center justify-between px-4 py-2.5 bg-[#f9f9f7]">
        <View className="flex-row items-center gap-3">
          <Pressable
            onPress={() => setDrawerOpen(true)}
            className="h-10 w-10 items-center justify-center rounded-xl bg-white border border-slate-200"
          >
            <Menu size={20} color="#002018" />
          </Pressable>
          <View>
            <Text className="text-lg font-extrabold text-[#002018]">
              Scheduled Visits
            </Text>
            <Text className="text-[11px] font-medium text-slate-500">
              Doorstep OTP & live technician tracking
            </Text>
          </View>
        </View>
      </View>

      {!isSignedIn ? (
        <GuestSignInCard
          title="Sign in to view visits"
          description="Track scheduled technician visits and verify doorstep arrival PINs."
          returnTo="/(customer)/visits"
        />
      ) : isLoading ? (
        <LoadingState label="Loading scheduled visits..." />
      ) : (
        <FlatList
          data={visits as VisitRow[]}
          keyExtractor={(item) => item.id}
          contentContainerClassName="p-4 gap-3.5 pb-10"
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={() => {
                void refetch();
              }}
            />
          }
          ListEmptyComponent={
            <EmptyState
              title="No scheduled visits"
              description="Once you confirm a technician's offer, your visit schedule and Doorstep PIN appear here."
              icon={<CalendarCheck size={28} color="#404945" />}
              action={
                <Button onPress={() => router.push("/(customer)/jobs")}>
                  View My Bookings
                </Button>
              }
            />
          }
          renderItem={({ item }) => {
            const targetJobId = item.jobId || item.job?.id;
            return (
              <View style={Shadows.subtleCard} className="bg-white rounded-2xl border border-slate-200 p-4 gap-3.5">
                <View className="flex-row items-start justify-between gap-2">
                  <View className="flex-1">
                    <Text className="text-base font-extrabold text-[#002018]">
                      {item.job?.title || "Inspection Visit"}
                    </Text>
                    {item.scheduledTimeSlot ? (
                      <Text className="text-xs text-slate-500 mt-0.5">
                        {item.scheduledTimeSlot}
                      </Text>
                    ) : null}
                  </View>
                  <Badge
                    label={(item.status || "SCHEDULED").replace(/_/g, " ")}
                    tone="teal"
                    dot
                  />
                </View>

                {item.worker ? (
                  <View className="flex-row items-center justify-between bg-slate-50 rounded-xl p-3">
                    <View className="flex-row items-center gap-2.5 flex-1">
                      <Avatar
                        uri={item.worker.avatarUrl}
                        name={item.worker.name || "T"}
                        size={38}
                      />
                      <View className="flex-1">
                        <Text className="text-xs font-bold text-[#002018]">
                          {item.worker.name || "Assigned Technician"}
                        </Text>
                        <Text className="text-[11px] text-[#00372c] font-semibold">
                          Verified Pro
                        </Text>
                      </View>
                    </View>
                    {item.worker.phone ? (
                      <Pressable
                        onPress={() =>
                          Linking.openURL(`tel:${item.worker?.phone}`)
                        }
                        className="h-9 w-9 rounded-full bg-[#00372c]/10 items-center justify-center"
                      >
                        <Phone size={15} color="#00372c" />
                      </Pressable>
                    ) : null}
                  </View>
                ) : null}

                {item.arrivalOtp ? (
                  <Pressable
                    onPress={() => setOtpVisit(item)}
                    className="flex-row items-center justify-between rounded-xl bg-[#00372c]/10 border border-[#00372c]/20 px-3.5 py-2.5"
                  >
                    <View className="flex-row items-center gap-2">
                      <ShieldCheck size={16} color="#00372c" />
                      <Text className="text-xs font-bold text-[#002018]">
                        Doorstep Arrival PIN
                      </Text>
                    </View>
                    <Text className="text-base font-extrabold tracking-widest text-[#00372c]">
                      {item.arrivalOtp}
                    </Text>
                  </Pressable>
                ) : null}

                <View className="flex-row gap-2.5">
                  {targetJobId ? (
                    <Pressable
                      onPress={() =>
                        router.push(`/(customer)/jobs/${targetJobId}/tracking`)
                      }
                      className="flex-1 flex-row items-center justify-center gap-1.5 rounded-xl bg-[#00372c] py-2.5"
                    >
                      <Navigation size={14} color="#FFFFFF" />
                      <Text className="text-xs font-bold text-white">
                        Track Live
                      </Text>
                    </Pressable>
                  ) : null}

                  <Pressable
                    onPress={() =>
                      router.push({
                        pathname: "/(customer)/chat",
                        params: targetJobId ? { jobId: targetJobId } : undefined,
                      })
                    }
                    className="flex-1 flex-row items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 py-2.5"
                  >
                    <MessageSquare size={14} color="#002018" />
                    <Text className="text-xs font-bold text-[#002018]">
                      Chat
                    </Text>
                  </Pressable>
                </View>
              </View>
            );
          }}
        />
      )}

      <CustomerArrivalOtpModal
        visible={Boolean(otpVisit)}
        onClose={() => setOtpVisit(null)}
        otp={otpVisit?.arrivalOtp || ""}
        visitId={otpVisit?.id}
        jobId={otpVisit?.jobId || otpVisit?.job?.id}
        workerName={otpVisit?.worker?.name}
        jobTitle={otpVisit?.job?.title}
      />
    </SafeAreaView>
  );
}
