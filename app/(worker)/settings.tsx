import React, { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import {
  AlertCircle,
  CheckCircle2,
  Lock,
  LogOut,
  Menu,
  ShieldCheck,
  Trash2,
} from "lucide-react-native";
import { Alert, Pressable, ScrollView, Switch, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { WorkerDrawer } from "@/components/worker/worker-drawer";
import { logoutUser } from "@/features/auth/auth-api";
import {
  changeWorkerPassword,
  deleteWorkerAccount,
  fetchNotificationPreferences,
  fetchWorkerPrivacy,
  updateNotificationPreferences,
  updateWorkerPrivacy,
} from "@/features/worker/worker-api";
import { disconnectSocket } from "@/lib/socket";

export default function WorkerSettingsScreen() {
  const router = useRouter();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [pwBusy, setPwBusy] = useState(false);
  const [pwMsg, setPwMsg] = useState<string | null>(null);
  const [pwError, setPwError] = useState<string | null>(null);

  const [profileVisible, setProfileVisible] = useState(true);
  const [showVisitCharge, setShowVisitCharge] = useState(true);
  const [pushEnabled, setPushEnabled] = useState(true);
  const [jobAlertsEnabled, setJobAlertsEnabled] = useState(true);
  const [deleteConfirm, setDeleteConfirm] = useState("");

  const { data: privacy } = useQuery({
    queryKey: ["worker", "privacy"],
    queryFn: fetchWorkerPrivacy,
  });

  const { data: notifPrefs } = useQuery({
    queryKey: ["worker", "notif-prefs"],
    queryFn: fetchNotificationPreferences,
  });

  useEffect(() => {
    if (privacy) {
      if (typeof privacy.profileVisible === "boolean") {
        setProfileVisible(privacy.profileVisible);
      }
      if (typeof privacy.showVisitCharge === "boolean") {
        setShowVisitCharge(privacy.showVisitCharge);
      }
    }
  }, [privacy]);

  useEffect(() => {
    if (notifPrefs) {
      if (typeof notifPrefs.PUSH === "boolean") setPushEnabled(notifPrefs.PUSH);
      if (typeof notifPrefs.JOB_MATCHED === "boolean") {
        setJobAlertsEnabled(notifPrefs.JOB_MATCHED);
      }
    }
  }, [notifPrefs]);

  const handlePasswordChange = async () => {
    setPwError(null);
    setPwMsg(null);
    if (!currentPassword || newPassword.length < 8) {
      setPwError("Enter current password and a new password (8+ chars).");
      return;
    }
    setPwBusy(true);
    try {
      await changeWorkerPassword({ currentPassword, newPassword });
      setCurrentPassword("");
      setNewPassword("");
      setPwMsg("Password updated successfully.");
    } catch (err) {
      setPwError(err instanceof Error ? err.message : "Failed to update password");
    } finally {
      setPwBusy(false);
    }
  };

  const handleTogglePrivacy = async (
    key: "profileVisible" | "showVisitCharge",
    val: boolean
  ) => {
    if (key === "profileVisible") setProfileVisible(val);
    else setShowVisitCharge(val);
    await updateWorkerPrivacy({ [key]: val }).catch(() => {});
  };

  const handleToggleNotif = async (key: "PUSH" | "JOB_MATCHED", val: boolean) => {
    if (key === "PUSH") setPushEnabled(val);
    else setJobAlertsEnabled(val);
    await updateNotificationPreferences({ ...(notifPrefs || {}), [key]: val }).catch(
      () => {}
    );
  };

  const handleDeleteAccount = async () => {
    if (deleteConfirm.trim().toUpperCase() !== "DELETE") {
      Alert.alert("Confirmation Required", 'Type "DELETE" to permanently delete.');
      return;
    }
    try {
      await deleteWorkerAccount("DELETE");
      disconnectSocket();
      await logoutUser("WORKER");
      router.replace("/(auth)/worker/sign-in");
    } catch (err) {
      Alert.alert("Error", err instanceof Error ? err.message : "Failed to delete");
    }
  };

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
          <Text className="text-lg font-extrabold text-[#123B5D]">Settings</Text>
        </View>
      </View>

      <ScrollView contentContainerClassName="p-4 gap-4 pb-12">
        {/* Privacy */}
        <Card className="gap-3">
          <View className="flex-row items-center gap-2">
            <ShieldCheck size={16} color="#0F8B8D" />
            <Text className="text-sm font-extrabold text-[#123B5D]">
              Privacy & Visibility
            </Text>
          </View>
          <View className="flex-row items-center justify-between">
            <Text className="text-xs font-semibold text-slate-700">
              Show Profile to Customers
            </Text>
            <Switch
              value={profileVisible}
              onValueChange={(v) => void handleTogglePrivacy("profileVisible", v)}
              trackColor={{ false: "#CBD5E1", true: "#0F8B8D" }}
            />
          </View>
          <View className="flex-row items-center justify-between">
            <Text className="text-xs font-semibold text-slate-700">
              Display Standard Visit Charge
            </Text>
            <Switch
              value={showVisitCharge}
              onValueChange={(v) => void handleTogglePrivacy("showVisitCharge", v)}
              trackColor={{ false: "#CBD5E1", true: "#0F8B8D" }}
            />
          </View>
        </Card>

        {/* Notifications */}
        <Card className="gap-3">
          <Text className="text-sm font-extrabold text-[#123B5D]">
            Notification Channels
          </Text>
          <View className="flex-row items-center justify-between">
            <Text className="text-xs font-semibold text-slate-700">
              Push Notifications
            </Text>
            <Switch
              value={pushEnabled}
              onValueChange={(v) => void handleToggleNotif("PUSH", v)}
              trackColor={{ false: "#CBD5E1", true: "#0F8B8D" }}
            />
          </View>
          <View className="flex-row items-center justify-between">
            <Text className="text-xs font-semibold text-slate-700">
              Nearby Job Radar Alerts
            </Text>
            <Switch
              value={jobAlertsEnabled}
              onValueChange={(v) => void handleToggleNotif("JOB_MATCHED", v)}
              trackColor={{ false: "#CBD5E1", true: "#0F8B8D" }}
            />
          </View>
        </Card>

        {/* Change Password */}
        <Card className="gap-3">
          <View className="flex-row items-center gap-2">
            <Lock size={16} color="#123B5D" />
            <Text className="text-sm font-extrabold text-[#123B5D]">
              Change Password
            </Text>
          </View>
          <Input
            label="Current Password"
            isPassword
            value={currentPassword}
            onChangeText={setCurrentPassword}
          />
          <Input
            label="New Password (8+ chars)"
            isPassword
            value={newPassword}
            onChangeText={setNewPassword}
          />
          {pwError ? (
            <View className="flex-row items-center gap-1.5">
              <AlertCircle size={14} color="#DC2626" />
              <Text className="text-xs text-rose-600">{pwError}</Text>
            </View>
          ) : null}
          {pwMsg ? (
            <View className="flex-row items-center gap-1.5">
              <CheckCircle2 size={14} color="#16A34A" />
              <Text className="text-xs text-emerald-700">{pwMsg}</Text>
            </View>
          ) : null}
          <Button loading={pwBusy} onPress={handlePasswordChange}>
            Update Password
          </Button>
        </Card>

        {/* Onboarding & Verification */}
        <Card className="gap-2.5">
          <Button
            variant="outline"
            onPress={() => router.push("/(worker)/onboarding?edit=1")}
          >
            Update Onboarding & Documents
          </Button>
          <Button
            variant="outline"
            onPress={() => router.push("/(worker)/verification-status")}
          >
            View Verification Status
          </Button>
          <Button
            variant="outline"
            onPress={async () => {
              disconnectSocket();
              await logoutUser("WORKER");
              router.replace("/(auth)/worker/sign-in");
            }}
          >
            <LogOut size={15} color="#123B5D" />
            <Text className="text-xs font-bold text-[#123B5D]">Sign Out</Text>
          </Button>
        </Card>

        {/* Delete Account */}
        <Card className="gap-3 border-rose-200">
          <View className="flex-row items-center gap-2">
            <Trash2 size={16} color="#DC2626" />
            <Text className="text-sm font-extrabold text-rose-700">
              Delete Worker Account
            </Text>
          </View>
          <Input
            label='Type "DELETE" to confirm'
            placeholder="DELETE"
            value={deleteConfirm}
            onChangeText={setDeleteConfirm}
          />
          <Button variant="destructive" onPress={handleDeleteAccount}>
            Delete Account Permanently
          </Button>
        </Card>
      </ScrollView>

      <WorkerDrawer visible={drawerOpen} onClose={() => setDrawerOpen(false)} />
    </SafeAreaView>
  );
}
