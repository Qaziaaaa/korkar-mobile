import React, { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import {
  Bell,
  Camera,
  CheckCircle2,
  Lock,
  LogOut,
  MapPin,
  Menu,
  Plus,
  ShieldCheck,
  Trash2,
  User,
} from "lucide-react-native";
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { CustomerDrawer } from "@/components/customer/customer-drawer";
import { GuestSignInCard } from "@/components/customer/guest-sign-in-card";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { LoadingState } from "@/components/ui/states";
import {
  changePassword,
  fetchNotificationPreferences,
  logoutSession,
  updateNotificationPreferences,
  uploadMobileFile,
} from "@/features/customer/customer-api";
import { http } from "@/lib/api-client";
import { clearTokens, getAccessToken, getStoredUser } from "@/lib/auth-storage";
import { unwrapRows } from "@/lib/unwrap-rows";
import { Shadows } from "@/theme/colors";

type ProfileTab = "personal" | "addresses" | "notifications" | "security";

interface AddressItem {
  id: string;
  label?: string;
  area?: string;
  address: string;
}

export default function CustomerProfileScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const storedUser = getStoredUser("CUSTOMER");
  const isSignedIn = Boolean(getAccessToken("CUSTOMER"));

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<ProfileTab>("personal");

  const [fullName, setFullName] = useState(storedUser?.name || "");
  const [email, setEmail] = useState(storedUser?.email || "");
  const [city, setCity] = useState("Peshawar");
  const [avatarUri, setAvatarUri] = useState<string | undefined>(
    storedUser?.avatarUrl
  );
  const [saving, setSaving] = useState(false);

  // Saved addresses state
  const [newLabel, setNewLabel] = useState("Home");
  const [newArea, setNewArea] = useState("Hayatabad");
  const [newStreet, setNewStreet] = useState("");
  const [newLandmark, setNewLandmark] = useState("");
  const [editingAddrId, setEditingAddrId] = useState<string | null>(null);
  const [addingAddr, setAddingAddr] = useState(false);

  // 7 Notification toggles matching web notifications-tab.tsx
  const [notifMap, setNotifMap] = useState<Record<string, boolean>>({
    smsAlerts: true,
    whatsappUpdates: true,
    pushNotifications: true,
    inAppAlerts: true,
    emailReceipts: true,
    arrivalAlerts: true,
    marketingOffers: false,
  });
  const [currentPw, setCurrentPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [confirmPw, setConfirmPw] = useState("");
  const [changingPw, setChangingPw] = useState(false);

  const { data: notifPrefs } = useQuery({
    queryKey: ["customer", "notification-preferences"],
    queryFn: fetchNotificationPreferences,
    enabled: isSignedIn,
  });

  useEffect(() => {
    if (notifPrefs) {
      setNotifMap((prev) => ({
        ...prev,
        ...notifPrefs,
      }));
    }
  }, [notifPrefs]);

  const { data: me, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ["customer", "me"],
    enabled: isSignedIn,
    queryFn: async () => {
      const res = await http.get<{ user?: Record<string, unknown> } & Record<string, unknown>>(
        "/users/me"
      );
      return (res?.user ?? res) as {
        id?: string;
        name?: string;
        email?: string;
        phone?: string;
        avatarUrl?: string;
        city?: string;
      };
    },
  });

  const { data: addresses = [] } = useQuery({
    queryKey: ["customer", "addresses"],
    enabled: isSignedIn,
    queryFn: async () => {
      try {
        const res = await http.get<unknown>("/users/me/addresses");
        return unwrapRows<AddressItem>(res);
      } catch {
        return [];
      }
    },
  });

  useEffect(() => {
    if (me) {
      if (me.name) setFullName(me.name);
      if (me.email) setEmail(me.email);
      if (me.city) setCity(me.city);
      if (me.avatarUrl) setAvatarUri(me.avatarUrl);
    }
  }, [me]);

  const handlePickAvatar = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert("Permission Required", "Allow photo library access to update your avatar.");
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.8,
    });
    if (!res.canceled && res.assets[0]) {
      const localUri = res.assets[0].uri;
      setAvatarUri(localUri);
      const uploaded = await uploadMobileFile("/uploads/profile-photo", localUri, "file", "image/jpeg");
      if (uploaded) {
        try {
          await http.put("/users/me", { avatarUrl: uploaded });
          await queryClient.invalidateQueries({ queryKey: ["customer", "me"] });
        } catch {}
      }
    }
  };

  const handleDeleteAddress = (addrId: string) => {
    Alert.alert("Remove Address?", "Delete this saved address?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          try {
            await http.delete(`/users/me/addresses/${addrId}`);
            await queryClient.invalidateQueries({ queryKey: ["customer", "addresses"] });
          } catch {}
        },
      },
    ]);
  };

  const handleSaveProfile = async () => {
    setSaving(true);
    try {
      await http.put("/users/me", {
        name: fullName.trim(),
        email: email.trim() || undefined,
        city: city.trim() || undefined,
      });
      await queryClient.invalidateQueries({ queryKey: ["customer", "me"] });
      Alert.alert("Saved", "Your profile has been updated.");
    } catch (err) {
      Alert.alert(
        "Update Failed",
        err instanceof Error ? err.message : "Could not save profile."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleAddAddress = async () => {
    if (!newStreet.trim()) return;
    setAddingAddr(true);
    try {
      const existing = addresses.filter((a) => a.id !== editingAddrId);
      const nextEntry = {
        label: newLabel.trim() || "Home",
        area: newArea.trim() || "Hayatabad",
        address: newStreet.trim(),
        ...(newLandmark.trim() ? { landmark: newLandmark.trim() } : {}),
        city: "Peshawar",
        isDefault:
          editingAddrId
            ? Boolean(
                (addresses.find((a) => a.id === editingAddrId) as { isDefault?: boolean } | undefined)
                  ?.isDefault
              )
            : existing.length === 0,
      };
      const updatedList = [
        ...existing.map((a) => ({
          label: a.label || "Home",
          area: a.area || "Hayatabad",
          address: a.address,
          city: "Peshawar",
          isDefault: Boolean((a as { isDefault?: boolean }).isDefault),
        })),
        nextEntry,
      ];
      await http.post("/users/me/addresses", { addresses: updatedList });
      setNewStreet("");
      setNewLandmark("");
      setEditingAddrId(null);
      await queryClient.invalidateQueries({ queryKey: ["customer", "addresses"] });
    } catch (err) {
      Alert.alert(
        "Failed",
        err instanceof Error ? err.message : "Could not save address."
      );
    } finally {
      setAddingAddr(false);
    }
  };

  const handleSetDefaultAddress = async (addr: AddressItem) => {
    try {
      const updatedList = addresses.map((a) => ({
        label: a.label || "Home",
        area: a.area || "Hayatabad",
        address: a.address,
        city: "Peshawar",
        isDefault: a.id === addr.id,
      }));
      await http.post("/users/me/addresses", { addresses: updatedList });
      await queryClient.invalidateQueries({ queryKey: ["customer", "addresses"] });
    } catch {}
  };

  const handleLogout = async () => {
    try {
      await logoutSession();
    } catch {}
    await clearTokens("CUSTOMER");
    router.replace("/(auth)/login");
  };

  const handleToggleNotif = (key: string, val: boolean) => {
    const next = { ...notifMap, [key]: val };
    setNotifMap(next);
    void updateNotificationPreferences(next).catch(() => {});
  };

  const handleChangePassword = async () => {
    if (!currentPw.trim() || newPw.trim().length < 8) {
      Alert.alert("Invalid Password", "Enter current password and a new password (min 8 chars).");
      return;
    }
    if (newPw !== confirmPw) {
      Alert.alert("Mismatch", "New password and confirmation do not match.");
      return;
    }
    setChangingPw(true);
    try {
      await changePassword(currentPw.trim(), newPw.trim());
      setCurrentPw("");
      setNewPw("");
      setConfirmPw("");
      Alert.alert("Updated", "Your password has been changed.");
    } catch (err) {
      Alert.alert("Failed", err instanceof Error ? err.message : "Could not change password.");
    } finally {
      setChangingPw(false);
    }
  };

  const customerBadgeId = (me?.id || storedUser?.id || "000")
    .slice(-6)
    .toUpperCase();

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
          <Text className="text-lg font-extrabold text-[#002018]">
            Profile & Account
          </Text>
        </View>
      </View>

      {!isSignedIn ? (
        <GuestSignInCard
          title="Sign in to view your profile"
          description="Manage your saved addresses, notification preferences, and account security."
          returnTo="/(customer)/profile"
        />
      ) : isLoading ? (
        <LoadingState label="Loading profile..." />
      ) : (
        <KeyboardAvoidingView
          className="flex-1"
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
        <ScrollView
          contentContainerClassName="px-4 pt-1 pb-10 gap-4"
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={() => {
                void refetch();
              }}
            />
          }
        >
          {/* Header Banner */}
          <View className="gap-1.5">
            <View className="flex-row items-center gap-2 flex-wrap">
              <View className="flex-row items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#002018]/10">
                <ShieldCheck size={13} color="#00372c" />
                <Text className="text-[11px] font-bold text-[#002018]">
                  Verified Customer
                </Text>
              </View>
              <Text className="text-xs text-slate-400">•</Text>
              <Text className="text-xs font-semibold text-slate-500">
                Customer ID CUST-{customerBadgeId}
              </Text>
            </View>
            <Text className="text-2xl font-extrabold text-[#002018]">
              Account Profile
            </Text>
          </View>

          {/* Persistent Customer Profile Header Card */}
          <View style={Shadows.subtleCard} className="bg-white rounded-3xl border border-slate-200 p-5 flex-row items-center gap-4">
            <Pressable onPress={handlePickAvatar} className="relative">
              <Avatar
                uri={avatarUri}
                name={fullName || storedUser?.name || "C"}
                size={68}
              />
              <View className="absolute bottom-0 right-0 h-6 w-6 rounded-full bg-[#00372c] items-center justify-center border-2 border-white">
                <Camera size={11} color="#FFFFFF" />
              </View>
            </Pressable>

            <View className="flex-1">
              <Text className="text-lg font-extrabold text-[#002018]">
                {fullName || "Customer"}
              </Text>
              <Text className="text-xs font-medium text-slate-500 mt-0.5">
                {me?.phone || storedUser?.phone || "Verified Phone"}
              </Text>
              <View className="flex-row items-center gap-1.5 mt-1.5">
                <CheckCircle2 size={12} color="#2a6959" />
                <Text className="text-[11px] font-bold text-[#2a6959]">
                  Phone Verified • {city}
                </Text>
              </View>
            </View>
          </View>

          {/* 4-Tab Bar */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View className="flex-row gap-2">
              {[
                { key: "personal", label: "Personal", Icon: User },
                { key: "addresses", label: "Addresses", Icon: MapPin },
                { key: "notifications", label: "Notifications", Icon: Bell },
                { key: "security", label: "Security", Icon: Lock },
              ].map((t) => {
                const active = activeTab === t.key;
                const Icon = t.Icon;
                return (
                  <Pressable
                    key={t.key}
                    onPress={() => setActiveTab(t.key as ProfileTab)}
                    className={`flex-row items-center gap-1.5 rounded-xl px-3.5 py-2 border ${
                      active
                        ? "bg-[#00372c] border-[#00372c]"
                        : "bg-white border-slate-200"
                    }`}
                  >
                    <Icon size={14} color={active ? "#FFFFFF" : "#404945"} />
                    <Text
                      className={`text-xs font-bold ${
                        active ? "text-white" : "text-[#002018]"
                      }`}
                    >
                      {t.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>

          {/* TAB 1: PERSONAL */}
          {activeTab === "personal" ? (
            <View style={Shadows.subtleCard} className="bg-white rounded-2xl border border-slate-200 p-4 gap-3.5">
              <Text className="text-base font-extrabold text-[#002018]">
                Personal Information
              </Text>
              <View>
                <Text className="text-xs font-bold text-[#002018] mb-1">
                  Full Name
                </Text>
                <TextInput
                  value={fullName}
                  onChangeText={setFullName}
                  placeholder="Your full name"
                  className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-[#002018]"
                />
              </View>
              <View>
                <Text className="text-xs font-bold text-[#002018] mb-1">
                  Email Address (Optional)
                </Text>
                <TextInput
                  value={email}
                  onChangeText={setEmail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  placeholder="you@example.com"
                  className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-[#002018]"
                />
              </View>
              <View>
                <Text className="text-xs font-bold text-[#002018] mb-1">
                  Primary City
                </Text>
                <TextInput
                  value={city}
                  onChangeText={setCity}
                  className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-[#002018]"
                />
              </View>
              <Button loading={saving} onPress={handleSaveProfile}>
                Save Changes
              </Button>
            </View>
          ) : null}

          {/* TAB 2: SAVED ADDRESSES */}
          {activeTab === "addresses" ? (
            <View className="gap-3">
              {addresses.map((addr) => (
                <View
                  key={addr.id}
                  style={Shadows.subtleCard}
                  className="bg-white rounded-2xl border border-slate-200 p-4 flex-row items-center justify-between gap-3"
                >
                  <View className="flex-1">
                    <View className="flex-row items-center gap-1.5">
                      <Text className="text-xs font-extrabold uppercase text-[#00372c]">
                        {addr.label || "Saved Address"}
                      </Text>
                      {(addr as { isDefault?: boolean }).isDefault ? (
                        <View className="px-1.5 py-0.5 rounded-full bg-amber-100">
                          <Text className="text-[10px] font-bold text-amber-800">
                            Default
                          </Text>
                        </View>
                      ) : null}
                    </View>
                    <Text className="text-sm font-bold text-[#002018] mt-0.5">
                      {addr.address}
                    </Text>
                    {addr.area ? (
                      <Text className="text-xs text-slate-500">{addr.area}</Text>
                    ) : null}
                  </View>
                  <View className="flex-row items-center gap-1.5">
                    {!(addr as { isDefault?: boolean }).isDefault ? (
                      <Pressable
                        onPress={() => handleSetDefaultAddress(addr)}
                        className="px-2.5 py-1.5 rounded-xl bg-slate-100"
                      >
                        <Text className="text-[10px] font-bold text-[#002018]">
                          Set Default
                        </Text>
                      </Pressable>
                    ) : null}
                    <Pressable
                      onPress={() => {
                        setEditingAddrId(addr.id);
                        setNewLabel(addr.label || "Home");
                        setNewArea(addr.area || "Hayatabad");
                        setNewStreet(addr.address || "");
                      }}
                      className="px-2.5 py-1.5 rounded-xl bg-teal-50"
                    >
                      <Text className="text-[10px] font-bold text-[#00372c]">
                        Edit
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => handleDeleteAddress(addr.id)}
                      className="h-8 w-8 rounded-xl bg-rose-50 items-center justify-center"
                    >
                      <Trash2 size={14} color="#ba1a1a" />
                    </Pressable>
                  </View>
                </View>
              ))}

              <View style={Shadows.subtleCard} className="bg-white rounded-2xl border border-slate-200 p-4 gap-3">
                <Text className="text-sm font-extrabold text-[#002018]">
                  {editingAddrId ? "Edit Address" : "Add New Address"}
                </Text>
                <TextInput
                  value={newLabel}
                  onChangeText={setNewLabel}
                  placeholder="Label (e.g. Home, Office)"
                  className="h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-[#002018]"
                />
                <TextInput
                  value={newArea}
                  onChangeText={setNewArea}
                  placeholder="Area (e.g. Hayatabad)"
                  className="h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-[#002018]"
                />
                <TextInput
                  value={newStreet}
                  onChangeText={setNewStreet}
                  placeholder="House #, Street #, Sector"
                  className="h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-[#002018]"
                />
                <TextInput
                  value={newLandmark}
                  onChangeText={setNewLandmark}
                  placeholder="Nearest Landmark (Optional)"
                  className="h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-[#002018]"
                />
                <Button loading={addingAddr} onPress={handleAddAddress}>
                  <Plus size={15} color="#FFFFFF" />
                  <Text className="text-xs font-bold text-white">
                    {editingAddrId ? "Update Address" : "Save Address"}
                  </Text>
                </Button>
              </View>
            </View>
          ) : null}

          {/* TAB 3: NOTIFICATIONS */}
          {activeTab === "notifications" ? (
            <View style={Shadows.subtleCard} className="bg-white rounded-2xl border border-slate-200 p-4 gap-3.5">
              <Text className="text-base font-extrabold text-[#002018]">
                Notification Preferences
              </Text>
              {(
                [
                  { key: "smsAlerts", label: "SMS Job & Quote Alerts" },
                  { key: "whatsappUpdates", label: "WhatsApp Status Updates" },
                  { key: "pushNotifications", label: "Mobile Push Notifications" },
                  { key: "inAppAlerts", label: "In-App Real-Time Alerts" },
                  { key: "arrivalAlerts", label: "Technician Arrival & OTP Alerts" },
                  { key: "emailReceipts", label: "Email Invoices & Receipts" },
                  { key: "marketingOffers", label: "Promotions & Seasonal Discounts" },
                ] as const
              ).map((item) => (
                <View key={item.key} className="flex-row items-center justify-between py-0.5">
                  <Text className="text-xs font-semibold text-[#002018] flex-1 pr-2">
                    {item.label}
                  </Text>
                  <Switch
                    value={Boolean(notifMap[item.key])}
                    onValueChange={(v) => handleToggleNotif(item.key, v)}
                    trackColor={{ false: "#c0c8c4", true: "#00372c" }}
                  />
                </View>
              ))}
            </View>
          ) : null}

          {/* TAB 4: SECURITY */}
          {activeTab === "security" ? (
            <View style={Shadows.subtleCard} className="bg-white rounded-2xl border border-slate-200 p-4 gap-3">
              <Text className="text-base font-extrabold text-[#002018]">
                Account & Security
              </Text>
              <View style={Shadows.innerCard} className="rounded-xl bg-slate-50 border border-slate-200 p-3 flex-row items-center justify-between">
                <View>
                  <Text className="text-xs font-bold text-[#002018]">
                    Current Mobile Session
                  </Text>
                  <Text className="text-[11px] text-slate-500">
                    Korkar App ({Platform.OS.toUpperCase()}) • Active now
                  </Text>
                </View>
                <View className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200">
                  <Text className="text-[10px] font-bold text-emerald-700">Active</Text>
                </View>
              </View>
              <TextInput
                value={currentPw}
                onChangeText={setCurrentPw}
                placeholder="Current password"
                placeholderTextColor="#707975"
                secureTextEntry
                className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-[#002018]"
              />
              <TextInput
                value={newPw}
                onChangeText={setNewPw}
                placeholder="New password (min 8 chars)"
                placeholderTextColor="#707975"
                secureTextEntry
                className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-[#002018]"
              />
              <TextInput
                value={confirmPw}
                onChangeText={setConfirmPw}
                placeholder="Confirm new password"
                placeholderTextColor="#707975"
                secureTextEntry
                className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-[#002018]"
              />
              <Button loading={changingPw} onPress={handleChangePassword} className="bg-[#00372c]">
                Update Password
              </Button>
              <Button
                variant="outline"
                onPress={() => router.replace("/(auth)/worker/sign-in")}
              >
                Switch to Worker / Pro Portal
              </Button>
              <Button variant="destructive" onPress={handleLogout}>
                <LogOut size={15} color="#FFFFFF" />
                <Text className="text-xs font-bold text-white">Sign Out</Text>
              </Button>
              <Pressable
                onPress={() => {
                  Alert.alert(
                    "Delete Account?",
                    "This will permanently deactivate your customer account. This action cannot be undone.",
                    [
                      { text: "Cancel", style: "cancel" },
                      {
                        text: "Delete Account",
                        style: "destructive",
                        onPress: async () => {
                          try {
                            await http.delete("/users/me");
                            await clearTokens("CUSTOMER");
                            router.replace("/(auth)/login");
                          } catch (err) {
                            Alert.alert(
                              "Failed",
                              err instanceof Error ? err.message : "Could not delete account."
                            );
                          }
                        },
                      },
                    ]
                  );
                }}
                className="py-2.5 items-center"
              >
                <Text className="text-xs font-bold text-rose-600">
                  Delete Customer Account
                </Text>
              </Pressable>
            </View>
          ) : null}
        </ScrollView>
        </KeyboardAvoidingView>
      )}
    </SafeAreaView>
  );
}
