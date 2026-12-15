import React, { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import {
  Bell,
  Camera,
  CheckCircle2,
  LogOut,
  Menu,
  Settings,
  ShieldCheck,
  Star,
} from "lucide-react-native";
import { Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { LoadingState } from "@/components/ui/states";
import { WorkerDrawer } from "@/components/worker/worker-drawer";
import { logoutUser } from "@/features/auth/auth-api";
import {
  fetchWorkerMe,
  resolveWorkerMediaUrl,
  updateWorkerProfile,
  uploadWorkerProfilePhoto,
} from "@/features/worker/worker-api";
import { disconnectSocket } from "@/lib/socket";

export default function WorkerProfileScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const { data: me, isLoading } = useQuery({
    queryKey: ["worker", "me"],
    queryFn: fetchWorkerMe,
  });

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [workshopLocation, setWorkshopLocation] = useState("");
  const [bio, setBio] = useState("");
  const [yearsExperience, setYearsExperience] = useState("");
  const [avatarUrl, setAvatarUrl] = useState<string | undefined>();
  const [saving, setSaving] = useState(false);
  const [savedToast, setSavedToast] = useState(false);

  useEffect(() => {
    if (!me) return;
    setName(me.name || "");
    setEmail(me.email || "");
    setAvatarUrl(me.avatarUrl);
    const wp = me.workerProfile;
    setWorkshopLocation(wp?.workshopLocation || wp?.city || "");
    setBio(wp?.bio || "");
    setYearsExperience(
      String(wp?.yearsExperience ?? wp?.experienceYears ?? "")
    );
  }, [me]);

  const handlePickAvatar = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.8,
    });
    if (res.canceled || !res.assets[0]) return;
    setSaving(true);
    try {
      const up = await uploadWorkerProfilePhoto(res.assets[0].uri);
      if (up.url) {
        setAvatarUrl(up.url);
        await updateWorkerProfile({ avatarUrl: up.url });
        await queryClient.invalidateQueries({ queryKey: ["worker", "me"] });
      }
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    setSavedToast(false);
    try {
      await updateWorkerProfile({
        name: name.trim(),
        email: email.trim() || undefined,
        workshopLocation: workshopLocation.trim() || undefined,
        bio: bio.trim() || undefined,
        yearsExperience: Number(yearsExperience) || undefined,
      });
      await queryClient.invalidateQueries({ queryKey: ["worker", "me"] });
      setSavedToast(true);
    } finally {
      setSaving(false);
    }
  };

  const handleSignOut = async () => {
    disconnectSocket();
    await logoutUser("WORKER");
    router.replace("/(auth)/worker/sign-in");
  };

  if (isLoading) {
    return (
      <SafeAreaView className="flex-1 bg-[#F8FAFC]" edges={["top"]}>
        <LoadingState label="Loading worker profile..." />
      </SafeAreaView>
    );
  }

  const wp = me?.workerProfile;

  return (
    <SafeAreaView className="flex-1 bg-[#F8FAFC]" edges={["top"]}>
      <View className="flex-row items-center justify-between border-b border-slate-200 bg-white px-4 py-3">
        <View className="flex-row items-center gap-3">
          <Pressable
            onPress={() => setDrawerOpen(true)}
            className="h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-slate-50"
          >
            <Menu size={20} color="#123B5D" />
          </Pressable>
          <Text className="text-lg font-extrabold text-[#123B5D]">
            Worker Profile
          </Text>
        </View>
        <Badge label={wp?.verificationStatus || "PRO"} tone="teal" />
      </View>

      <ScrollView contentContainerClassName="p-4 gap-4 pb-12">
        <Card className="items-center gap-2.5 py-5">
          <View>
            <Avatar
              uri={resolveWorkerMediaUrl(avatarUrl)}
              name={name || "Pro"}
              size={72}
            />
            <Pressable
              onPress={handlePickAvatar}
              className="absolute bottom-0 right-0 h-7 w-7 items-center justify-center rounded-full bg-[#0F8B8D] border-2 border-white"
            >
              <Camera size={12} color="#FFFFFF" />
            </Pressable>
          </View>
          <Text className="text-lg font-extrabold text-[#123B5D]">{name}</Text>
          <Text className="text-xs text-slate-500">{me?.phone}</Text>
          <View className="flex-row items-center gap-3 pt-1">
            <Text className="text-xs font-bold text-[#123B5D]">
              ★ {(wp?.rating ?? 5).toFixed(1)} ({wp?.reviewsCount ?? 0} reviews)
            </Text>
            <Text className="text-xs font-bold text-[#0F8B8D]">
              {wp?.completedJobs ?? 0} jobs done
            </Text>
          </View>
        </Card>

        <Card className="gap-3">
          <Text className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
            Edit Profile
          </Text>
          <Input label="Full Name" value={name} onChangeText={setName} />
          <Input label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" />
          <Input
            label="Workshop / Base Location"
            value={workshopLocation}
            onChangeText={setWorkshopLocation}
          />
          <Input
            label="Years of Experience"
            keyboardType="number-pad"
            value={yearsExperience}
            onChangeText={setYearsExperience}
          />
          <Input label="Bio" multiline value={bio} onChangeText={setBio} />
          {savedToast ? (
            <View className="flex-row items-center gap-1.5">
              <CheckCircle2 size={14} color="#16A34A" />
              <Text className="text-xs font-bold text-emerald-700">
                Profile saved
              </Text>
            </View>
          ) : null}
          <Button loading={saving} onPress={handleSave}>
            Save Profile Changes
          </Button>
        </Card>

        <Card className="gap-2">
          <Pressable
            onPress={() => router.push("/(worker)/verification-status")}
            className="flex-row items-center justify-between py-2.5 border-b border-slate-100"
          >
            <View className="flex-row items-center gap-2.5">
              <ShieldCheck size={16} color="#0F8B8D" />
              <Text className="text-xs font-bold text-[#123B5D]">
                Verification Status
              </Text>
            </View>
            <Badge label={wp?.verificationStatus || "PENDING"} tone="teal" />
          </Pressable>
          <Pressable
            onPress={() => router.push("/(worker)/reviews")}
            className="flex-row items-center justify-between py-2.5 border-b border-slate-100"
          >
            <View className="flex-row items-center gap-2.5">
              <Star size={16} color="#F59E0B" />
              <Text className="text-xs font-bold text-[#123B5D]">
                Customer Reviews
              </Text>
            </View>
          </Pressable>
          <Pressable
            onPress={() => router.push("/(worker)/notifications")}
            className="flex-row items-center justify-between py-2.5 border-b border-slate-100"
          >
            <View className="flex-row items-center gap-2.5">
              <Bell size={16} color="#123B5D" />
              <Text className="text-xs font-bold text-[#123B5D]">
                Notifications
              </Text>
            </View>
          </Pressable>
          <Pressable
            onPress={() => router.push("/(worker)/settings")}
            className="flex-row items-center justify-between py-2.5"
          >
            <View className="flex-row items-center gap-2.5">
              <Settings size={16} color="#123B5D" />
              <Text className="text-xs font-bold text-[#123B5D]">
                Account & Privacy Settings
              </Text>
            </View>
          </Pressable>
        </Card>

        <Button
          variant="outline"
          onPress={() => router.replace("/(customer)/dashboard")}
        >
          Switch to Customer Portal
        </Button>

        <Button variant="destructive" onPress={handleSignOut}>
          <LogOut size={16} color="#FFFFFF" />
          <Text className="text-xs font-bold text-white">Sign Out</Text>
        </Button>
      </ScrollView>

      <WorkerDrawer visible={drawerOpen} onClose={() => setDrawerOpen(false)} />
    </SafeAreaView>
  );
}
