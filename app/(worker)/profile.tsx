import React, { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import {
  BadgeCheck,
  Camera,
  CheckCircle2,
  Landmark,
  LogOut,
  MapPin,
  Menu,
  Pencil,
  Save,
  Settings,
  ShieldCheck,
  Star,
  User,
  X,
} from "lucide-react-native";
import {
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LoadingState } from "@/components/ui/states";
import { WorkerDrawer } from "@/components/worker/worker-drawer";
import { logoutUser } from "@/features/auth/auth-api";
import {
  fetchWorkerMe,
  fetchWorkerReviewsByWorkerId,
  resolveWorkerMediaUrl,
  setWorkerAvailability,
  updateWorkerProfile,
  uploadWorkerProfilePhoto,
} from "@/features/worker/worker-api";
import { disconnectSocket } from "@/lib/socket";

const PESHAWAR_LOCATIONS = [
  "Hayatabad",
  "University Town",
  "Saddar",
  "Gulberg",
  "Defence",
  "Tehkal",
  "Warsak Road",
  "Board Bazaar",
  "Charsadda Road",
  "Hashtnagri",
];

export default function WorkerProfileScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [reviewsModalOpen, setReviewsModalOpen] = useState(false);
  const [isOnline, setIsOnline] = useState(true);

  const { data: me, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ["worker", "me"],
    queryFn: fetchWorkerMe,
  });

  const workerId = me?.workerProfile?.id || me?.id || "";
  const { data: reviewsData } = useQuery({
    queryKey: ["worker", "reviews", workerId],
    queryFn: () => fetchWorkerReviewsByWorkerId(workerId, 1, 10),
    enabled: Boolean(workerId),
  });

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [workshopLocation, setWorkshopLocation] = useState("");
  const [serviceAreas, setServiceAreas] = useState<string[]>([]);
  const [bio, setBio] = useState("");
  const [yearsExperience, setYearsExperience] = useState("");
  const [avatarUrl, setAvatarUrl] = useState<string | undefined>();
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  const hydrateFormFromMe = () => {
    if (!me) return;
    setName(me.name || "");
    setPhone(me.phone || "");
    setEmail(me.email || "");
    setAvatarUrl(me.avatarUrl);
    const wp = me.workerProfile;
    if (typeof wp?.isAvailable === "boolean") setIsOnline(wp.isAvailable);
    setWorkshopLocation(wp?.workshopLocation || wp?.city || "");
    const rawAreas = wp?.serviceAreas ?? [];
    setServiceAreas(
      rawAreas
        .map((a) => (typeof a === "string" ? a : a?.label || a?.address || ""))
        .filter(Boolean)
    );
    setBio(wp?.bio || "");
    setYearsExperience(
      String(wp?.yearsExperience ?? wp?.experienceYears ?? 0)
    );
  };

  useEffect(() => {
    hydrateFormFromMe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me]);

  const handleToggleOnline = async (next: boolean) => {
    setIsOnline(next);
    try {
      await setWorkerAvailability(next);
    } catch {
      setIsOnline(!next);
    }
  };

  const handlePickAvatar = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.8,
    });
    if (res.canceled || !res.assets[0]) return;
    setSaving(true);
    try {
      const up = await uploadWorkerProfilePhoto(res.assets[0].uri);
      if (up.url) setAvatarUrl(up.url);
    } finally {
      setSaving(false);
    }
  };

  const toggleArea = (area: string) => {
    setServiceAreas((prev) =>
      prev.includes(area) ? prev.filter((a) => a !== area) : [...prev, area]
    );
  };

  const handleSave = async () => {
    setSaving(true);
    setSaveSuccess(false);
    try {
      await updateWorkerProfile({
        name: name.trim(),
        phone: phone.trim() || undefined,
        email: email.trim() || undefined,
        avatarUrl,
        workshopLocation: workshopLocation.trim() || undefined,
        serviceAreas,
        bio: bio.trim() || undefined,
        yearsExperience: Number(yearsExperience) || 0,
      });
      await queryClient.invalidateQueries({ queryKey: ["worker", "me"] });
      setEditing(false);
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } finally {
      setSaving(false);
    }
  };

  const handleSignOut = async () => {
    disconnectSocket();
    await logoutUser("WORKER");
    router.replace("/(auth)/worker/sign-in");
  };

  const wp = me?.workerProfile;
  const ratingVal = wp?.rating ?? 5;
  const completedCount = wp?.completedJobs ?? 0;

  return (
    <SafeAreaView className="flex-1 bg-[#F8FAFC]" edges={["top"]}>
      {/* Shared DashboardHeader */}
      <View className="flex-row items-center justify-between border-b border-slate-200 bg-white px-4 py-2.5">
        <Pressable
          onPress={() => setDrawerOpen(true)}
          hitSlop={8}
          className="p-2 rounded-xl"
        >
          <Menu size={20} color="#334155" />
        </Pressable>

        <View
          style={{
            flexDirection: "row",
            height: 36,
            width: 148,
            alignItems: "center",
            borderRadius: 999,
            backgroundColor: "#E2E8F0",
            overflow: "hidden",
          }}
        >
          <Pressable
            onPress={() => void handleToggleOnline(false)}
            style={{
              flex: 1,
              height: 36,
              alignItems: "center",
              justifyContent: "center",
              borderRadius: 999,
              backgroundColor: !isOnline ? "#EF4444" : "transparent",
            }}
          >
            <Text
              style={{
                fontSize: 12,
                fontWeight: "800",
                color: !isOnline ? "#FFFFFF" : "#64748B",
              }}
            >
              Offline
            </Text>
          </Pressable>
          <Pressable
            onPress={() => void handleToggleOnline(true)}
            style={{
              flex: 1,
              height: 36,
              alignItems: "center",
              justifyContent: "center",
              borderRadius: 999,
              backgroundColor: isOnline ? "#16A34A" : "transparent",
            }}
          >
            <Text
              style={{
                fontSize: 12,
                fontWeight: "800",
                color: isOnline ? "#FFFFFF" : "#64748B",
              }}
            >
              Online
            </Text>
          </Pressable>
        </View>

        <Pressable
          onPress={() => router.push("/(worker)/settings")}
          hitSlop={8}
          className="p-2 rounded-xl"
        >
          <Settings size={20} color="#334155" />
        </Pressable>
      </View>

      {isLoading ? (
        <LoadingState label="Loading profile details..." />
      ) : (
        <ScrollView
          contentContainerStyle={{ padding: 16, gap: 18, paddingBottom: 40 }}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={() => void refetch()}
              tintColor="#0F8B8D"
            />
          }
        >
          {/* Main Worker Summary Card */}
          <View
            style={{
              borderRadius: 18,
              borderWidth: 1,
              borderColor: "#E2E8F0",
              backgroundColor: "#FFFFFF",
              padding: 20,
              paddingTop: 48,
              alignItems: "center",
              gap: 12,
              position: "relative",
            }}
          >
            {/* Top-Right Edit / Cancel + Saved pill */}
            <View
              style={{
                position: "absolute",
                top: 12,
                right: 12,
                flexDirection: "row",
                alignItems: "center",
                gap: 8,
              }}
            >
              {saveSuccess ? (
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 4,
                    backgroundColor: "#ECFDF5",
                    borderWidth: 1,
                    borderColor: "#A7F3D0",
                    paddingHorizontal: 10,
                    paddingVertical: 5,
                    borderRadius: 10,
                  }}
                >
                  <CheckCircle2 size={13} color="#059669" />
                  <Text style={{ fontSize: 11, fontWeight: "700", color: "#059669" }}>
                    Saved!
                  </Text>
                </View>
              ) : null}

              <Pressable
                onPress={() => {
                  if (editing) {
                    hydrateFormFromMe();
                    setEditing(false);
                  } else {
                    setEditing(true);
                  }
                }}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 5,
                  paddingHorizontal: 12,
                  paddingVertical: 7,
                  borderRadius: 10,
                  backgroundColor: editing ? "#FFFFFF" : "#0F8B8D",
                  borderWidth: editing ? 1 : 0,
                  borderColor: "#CBD5E1",
                }}
              >
                {editing ? (
                  <>
                    <X size={13} color="#334155" />
                    <Text style={{ fontSize: 12, fontWeight: "700", color: "#334155" }}>
                      Cancel
                    </Text>
                  </>
                ) : (
                  <>
                    <Pencil size={13} color="#FFFFFF" />
                    <Text style={{ fontSize: 12, fontWeight: "700", color: "#FFFFFF" }}>
                      Edit Profile
                    </Text>
                  </>
                )}
              </Pressable>
            </View>

            {/* Avatar */}
            <View style={{ position: "relative" }}>
              <Avatar
                uri={resolveWorkerMediaUrl(avatarUrl)}
                name={name || "Pro"}
                size={96}
              />
              {editing ? (
                <Pressable
                  onPress={() => void handlePickAvatar()}
                  style={{
                    position: "absolute",
                    bottom: 0,
                    right: 0,
                    width: 34,
                    height: 34,
                    borderRadius: 999,
                    backgroundColor: "#0F8B8D",
                    borderWidth: 2,
                    borderColor: "#FFFFFF",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Camera size={15} color="#FFFFFF" />
                </Pressable>
              ) : null}
            </View>

            <View style={{ alignItems: "center", gap: 4 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <Text style={{ fontSize: 20, fontWeight: "900", color: "#123B5D" }}>
                  {name || "Worker"}
                </Text>
                {wp?.verificationStatus === "APPROVED" ? (
                  <BadgeCheck size={18} color="#0F8B8D" />
                ) : null}
              </View>

              <Pressable
                onPress={() => setReviewsModalOpen(true)}
                style={{ flexDirection: "row", alignItems: "center", gap: 4 }}
              >
                {[0, 1, 2, 3, 4].map((i) => (
                  <Star
                    key={i}
                    size={15}
                    color={i < Math.floor(ratingVal) ? "#F59E0B" : "#E2E8F0"}
                    fill={i < Math.floor(ratingVal) ? "#F59E0B" : "transparent"}
                  />
                ))}
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: "700",
                    color: "#123B5D",
                    marginLeft: 3,
                  }}
                >
                  {ratingVal.toFixed(1)}
                </Text>
              </Pressable>
            </View>

            <View
              style={{
                width: "100%",
                borderTopWidth: 1,
                borderBottomWidth: 1,
                borderColor: "#E2E8F0",
                paddingVertical: 12,
              }}
            >
              <View
                style={{
                  backgroundColor: "#F8FAFC",
                  borderRadius: 12,
                  padding: 10,
                  alignItems: "center",
                }}
              >
                <Text style={{ fontSize: 11.5, fontWeight: "500", color: "#64748B" }}>
                  Completed Orders
                </Text>
                <Text
                  style={{
                    fontSize: 16,
                    fontWeight: "900",
                    color: "#123B5D",
                    marginTop: 2,
                  }}
                >
                  {completedCount} Jobs
                </Text>
              </View>
            </View>

            <View style={{ width: "100%", gap: 8 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <User size={15} color="#0F8B8D" />
                <Text style={{ fontSize: 12, color: "#475569" }} numberOfLines={1}>
                  {email || "Not provided"}
                </Text>
              </View>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <Landmark size={15} color="#0F8B8D" />
                <Text style={{ fontSize: 12, color: "#475569" }} numberOfLines={1}>
                  {phone || "Not provided"}
                </Text>
              </View>
            </View>
          </View>

          {/* Card 1: Personal Information (Exact match to screenshot) */}
          <View
            style={{
              borderRadius: 18,
              borderWidth: 1,
              borderColor: "#E2E8F0",
              backgroundColor: "#FFFFFF",
              overflow: "hidden",
            }}
          >
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 8,
                paddingHorizontal: 18,
                paddingVertical: 14,
                borderBottomWidth: 1,
                borderBottomColor: "#F1F5F9",
              }}
            >
              <User size={17} color="#0F8B8D" />
              <Text style={{ fontSize: 15, fontWeight: "800", color: "#123B5D" }}>
                Personal Information
              </Text>
            </View>

            <View style={{ padding: 16, gap: 12 }}>
              {editing ? (
                <>
                  <Input label="Full Name" value={name} onChangeText={setName} />
                  <Input
                    label="Phone Number"
                    value={phone}
                    onChangeText={setPhone}
                    keyboardType="phone-pad"
                  />
                  <Input
                    label="Email Address"
                    value={email}
                    onChangeText={setEmail}
                    autoCapitalize="none"
                  />
                </>
              ) : (
                <>
                  <View
                    style={{
                      backgroundColor: "#F8FAFC",
                      borderRadius: 12,
                      padding: 12,
                    }}
                  >
                    <Text style={{ fontSize: 11.5, fontWeight: "500", color: "#64748B" }}>
                      Full Name
                    </Text>
                    <Text
                      style={{
                        fontSize: 14,
                        fontWeight: "800",
                        color: "#123B5D",
                        marginTop: 2,
                      }}
                    >
                      {name || "Worker"}
                    </Text>
                  </View>

                  <View
                    style={{
                      backgroundColor: "#F8FAFC",
                      borderRadius: 12,
                      padding: 12,
                    }}
                  >
                    <Text style={{ fontSize: 11.5, fontWeight: "500", color: "#64748B" }}>
                      Phone Number
                    </Text>
                    <Text
                      style={{
                        fontSize: 14,
                        fontWeight: "800",
                        color: "#123B5D",
                        marginTop: 2,
                      }}
                    >
                      {phone || "Not provided"}
                    </Text>
                  </View>

                  <View
                    style={{
                      backgroundColor: "#F8FAFC",
                      borderRadius: 12,
                      padding: 12,
                    }}
                  >
                    <Text style={{ fontSize: 11.5, fontWeight: "500", color: "#64748B" }}>
                      Email Address
                    </Text>
                    <Text
                      style={{
                        fontSize: 14,
                        fontWeight: "800",
                        color: "#123B5D",
                        marginTop: 2,
                      }}
                    >
                      {email || "Not provided"}
                    </Text>
                  </View>
                </>
              )}
            </View>
          </View>

          {/* Card 2: Location & Coverage Management (Exact match to screenshot) */}
          <View
            style={{
              borderRadius: 18,
              borderWidth: 1,
              borderColor: "#E2E8F0",
              backgroundColor: "#FFFFFF",
              overflow: "hidden",
            }}
          >
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 8,
                paddingHorizontal: 18,
                paddingVertical: 14,
                borderBottomWidth: 1,
                borderBottomColor: "#F1F5F9",
              }}
            >
              <MapPin size={17} color="#0F8B8D" />
              <Text style={{ fontSize: 15, fontWeight: "800", color: "#123B5D" }}>
                Location & Coverage Management
              </Text>
            </View>

            <View style={{ padding: 16, gap: 14 }}>
              {/* 1. WORKSHOP LOCATION (PHYSICAL SHOP) */}
              <View
                style={{
                  borderRadius: 14,
                  borderWidth: 1,
                  borderColor: "rgba(15, 139, 141, 0.22)",
                  backgroundColor: "rgba(15, 139, 141, 0.05)",
                  padding: 14,
                  gap: 6,
                }}
              >
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  <Landmark size={16} color="#0F8B8D" />
                  <Text
                    style={{
                      flex: 1,
                      fontSize: 11.5,
                      fontWeight: "900",
                      color: "#123B5D",
                      letterSpacing: 0.4,
                    }}
                  >
                    1. WORKSHOP LOCATION (PHYSICAL SHOP)
                  </Text>
                </View>
                <Text style={{ fontSize: 11, color: "#64748B", lineHeight: 16 }}>
                  Your physical shop, store, or workshop base address.
                </Text>
                {editing ? (
                  <View style={{ paddingTop: 4 }}>
                    <Input
                      value={workshopLocation}
                      onChangeText={setWorkshopLocation}
                      placeholder="e.g. Shop #14, Main Commercial Avenue"
                    />
                  </View>
                ) : (
                  <Text
                    style={{
                      fontSize: 14,
                      fontWeight: "800",
                      color: "#123B5D",
                      paddingTop: 2,
                    }}
                  >
                    {workshopLocation || "No workshop address provided"}
                  </Text>
                )}
              </View>

              {/* 2. SERVICE LOCATION (DOORSTEP COVERAGE AREAS) */}
              <View
                style={{
                  borderRadius: 14,
                  borderWidth: 1,
                  borderColor: "#A7F3D0",
                  backgroundColor: "rgba(236, 253, 245, 0.55)",
                  padding: 14,
                  gap: 8,
                }}
              >
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  <MapPin size={16} color="#059669" />
                  <Text
                    style={{
                      flex: 1,
                      fontSize: 11.5,
                      fontWeight: "900",
                      color: "#123B5D",
                      letterSpacing: 0.4,
                    }}
                  >
                    2. SERVICE LOCATION (DOORSTEP COVERAGE AREAS)
                  </Text>
                </View>
                <Text style={{ fontSize: 11, color: "#64748B", lineHeight: 16 }}>
                  Select all coverage sectors where you visit customers for doorstep
                  service calls.
                </Text>

                {editing ? (
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, paddingTop: 4 }}>
                    {PESHAWAR_LOCATIONS.map((loc) => {
                      const selected = serviceAreas.includes(loc);
                      return (
                        <Pressable
                          key={loc}
                          onPress={() => toggleArea(loc)}
                          style={{
                            paddingHorizontal: 11,
                            paddingVertical: 6,
                            borderRadius: 8,
                            borderWidth: 1,
                            backgroundColor: selected ? "#0F8B8D" : "#FFFFFF",
                            borderColor: selected ? "#0F8B8D" : "#E2E8F0",
                          }}
                        >
                          <Text
                            style={{
                              fontSize: 12,
                              fontWeight: "600",
                              color: selected ? "#FFFFFF" : "#334155",
                            }}
                          >
                            {selected ? "✓ " : "+ "}
                            {loc}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                ) : serviceAreas.length > 0 ? (
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, paddingTop: 2 }}>
                    {serviceAreas.map((areaName) => (
                      <View
                        key={areaName}
                        style={{
                          backgroundColor: "#FFFFFF",
                          borderWidth: 1,
                          borderColor: "#6EE7B7",
                          borderRadius: 999,
                          paddingHorizontal: 12,
                          paddingVertical: 5,
                        }}
                      >
                        <Text
                          style={{
                            fontSize: 12,
                            fontWeight: "600",
                            color: "#123B5D",
                          }}
                        >
                          📍 {areaName}
                        </Text>
                      </View>
                    ))}
                  </View>
                ) : (
                  <Text style={{ fontSize: 12, color: "#64748B" }}>
                    No coverage areas selected
                  </Text>
                )}
              </View>
            </View>
          </View>

          {/* Card 3: Professional Summary & Bio */}
          <View
            style={{
              borderRadius: 18,
              borderWidth: 1,
              borderColor: "#E2E8F0",
              backgroundColor: "#FFFFFF",
              overflow: "hidden",
            }}
          >
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 8,
                paddingHorizontal: 18,
                paddingVertical: 14,
                borderBottomWidth: 1,
                borderBottomColor: "#F1F5F9",
              }}
            >
              <ShieldCheck size={17} color="#0F8B8D" />
              <Text style={{ fontSize: 15, fontWeight: "800", color: "#123B5D" }}>
                Professional Summary & Bio
              </Text>
            </View>

            <View style={{ padding: 16, gap: 12 }}>
              {editing ? (
                <>
                  <Input
                    label="Bio & Trade Experience"
                    multiline
                    value={bio}
                    onChangeText={setBio}
                  />
                  <Input
                    label="Years of Experience"
                    keyboardType="number-pad"
                    value={yearsExperience}
                    onChangeText={setYearsExperience}
                  />
                  <View style={{ flexDirection: "row", gap: 10, paddingTop: 4 }}>
                    <Button
                      variant="outline"
                      className="flex-1"
                      onPress={() => {
                        hydrateFormFromMe();
                        setEditing(false);
                      }}
                    >
                      Cancel
                    </Button>
                    <Button
                      className="flex-1"
                      loading={saving}
                      onPress={() => void handleSave()}
                    >
                      <Save size={15} color="#FFFFFF" />
                      <Text className="text-xs font-bold text-white">Save Changes</Text>
                    </Button>
                  </View>
                </>
              ) : (
                <>
                  <View
                    style={{
                      backgroundColor: "#F8FAFC",
                      borderRadius: 12,
                      padding: 12,
                    }}
                  >
                    <Text style={{ fontSize: 11.5, fontWeight: "500", color: "#64748B" }}>
                      Bio & Trade Experience
                    </Text>
                    <Text
                      style={{
                        fontSize: 13,
                        fontWeight: "600",
                        color: "#123B5D",
                        marginTop: 3,
                        lineHeight: 19,
                      }}
                    >
                      {bio || "No bio provided"}
                    </Text>
                  </View>
                  <View
                    style={{
                      backgroundColor: "#F8FAFC",
                      borderRadius: 12,
                      padding: 12,
                    }}
                  >
                    <Text style={{ fontSize: 11.5, fontWeight: "500", color: "#64748B" }}>
                      Experience
                    </Text>
                    <Text
                      style={{
                        fontSize: 14,
                        fontWeight: "800",
                        color: "#123B5D",
                        marginTop: 2,
                      }}
                    >
                      {yearsExperience || "0"} Years
                    </Text>
                  </View>
                </>
              )}
            </View>
          </View>

          <Button
            variant="outline"
            onPress={() => router.replace("/(customer)/dashboard")}
          >
            Switch to Customer Portal
          </Button>

          <Button variant="destructive" onPress={() => void handleSignOut()}>
            <LogOut size={16} color="#FFFFFF" />
            <Text className="text-xs font-bold text-white">Sign Out</Text>
          </Button>
        </ScrollView>
      )}

      {/* Customer Reviews Modal (100% Web Parity) */}
      <Modal
        visible={reviewsModalOpen}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setReviewsModalOpen(false)}
      >
        <Pressable
          onPress={() => setReviewsModalOpen(false)}
          style={{
            flex: 1,
            justifyContent: "center",
            alignItems: "center",
            paddingHorizontal: 16,
            backgroundColor: "rgba(15, 23, 42, 0.55)",
          }}
        >
          <Pressable
            onPress={(e) => e.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: 400,
              maxHeight: "84%",
              backgroundColor: "#FFFFFF",
              borderRadius: 20,
              overflow: "hidden",
              shadowColor: "#0F172A",
              shadowOffset: { width: 0, height: 12 },
              shadowOpacity: 0.2,
              shadowRadius: 24,
              elevation: 16,
            }}
          >
            {/* Modal Header */}
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                paddingHorizontal: 18,
                paddingVertical: 14,
                borderBottomWidth: 1,
                borderBottomColor: "#F1F5F9",
              }}
            >
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <Star size={17} color="#F59E0B" fill="#F59E0B" />
                <Text
                  style={{
                    fontSize: 15,
                    fontWeight: "800",
                    color: "#123B5D",
                  }}
                >
                  Customer Reviews
                </Text>
              </View>
              <Pressable
                onPress={() => setReviewsModalOpen(false)}
                hitSlop={8}
                style={{ padding: 4 }}
              >
                <X size={18} color="#64748B" />
              </Pressable>
            </View>

            {/* Modal Body */}
            <ScrollView
              contentContainerStyle={{
                padding: 16,
                gap: 14,
              }}
              showsVerticalScrollIndicator={false}
            >
              {(() => {
                const reviews = reviewsData?.reviews ?? [];
                const totalReviews =
                  reviewsData?.totalReviews ?? reviews.length;
                const avgNum = Number(
                  reviewsData?.averageRating ??
                    me?.workerProfile?.rating ??
                    (reviews.length > 0
                      ? reviews.reduce((acc, r) => acc + (r.rating || 0), 0) /
                        reviews.length
                      : 0)
                );
                const avgDisplay = Number.isInteger(avgNum)
                  ? String(avgNum)
                  : avgNum.toFixed(1);

                const breakdown: Record<number, number> = {
                  5: 0,
                  4: 0,
                  3: 0,
                  2: 0,
                  1: 0,
                };
                if (reviewsData?.breakdown) {
                  for (const s of [5, 4, 3, 2, 1]) {
                    breakdown[s] = Number(reviewsData.breakdown[s] ?? 0);
                  }
                } else {
                  for (const r of reviews) {
                    const star = Math.min(5, Math.max(1, Math.round(r.rating || 0)));
                    breakdown[star] = (breakdown[star] ?? 0) + 1;
                  }
                }
                const maxCount = Math.max(1, ...Object.values(breakdown));

                const formatReviewDate = (iso?: string) => {
                  if (!iso) return "";
                  const d = new Date(iso);
                  if (Number.isNaN(d.getTime())) return "";
                  return d.toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  });
                };

                return (
                  <>
                    {/* Rating Summary & Breakdown Card */}
                    <View
                      style={{
                        borderRadius: 16,
                        borderWidth: 1,
                        borderColor: "#E2E8F0",
                        backgroundColor: "#FFFFFF",
                        padding: 18,
                        gap: 16,
                      }}
                    >
                      {totalReviews === 0 ? (
                        <View style={{ alignItems: "center", gap: 6, paddingVertical: 8 }}>
                          <Text
                            style={{
                              fontSize: 12,
                              fontWeight: "700",
                              textTransform: "uppercase",
                              letterSpacing: 0.8,
                              color: "#64748B",
                            }}
                          >
                            Rating Breakdown
                          </Text>
                          <View style={{ flexDirection: "row", gap: 3, paddingVertical: 4 }}>
                            {[1, 2, 3, 4, 5].map((i) => (
                              <Star key={i} size={16} color="#CBD5E1" />
                            ))}
                          </View>
                          <Text style={{ fontSize: 12, color: "#94A3B8" }}>
                            0 Total Reviews
                          </Text>
                        </View>
                      ) : (
                        <>
                          {/* Top Centered Score */}
                          <View style={{ alignItems: "center", gap: 4 }}>
                            <Text
                              style={{
                                fontSize: 44,
                                fontWeight: "800",
                                color: "#123B5D",
                                lineHeight: 48,
                              }}
                            >
                              {avgDisplay}
                            </Text>
                            <View style={{ flexDirection: "row", gap: 3 }}>
                              {[1, 2, 3, 4, 5].map((i) => (
                                <Star
                                  key={i}
                                  size={16}
                                  color="#F59E0B"
                                  fill={i <= Math.round(avgNum) ? "#F59E0B" : "transparent"}
                                />
                              ))}
                            </View>
                            <Text
                              style={{
                                fontSize: 12.5,
                                color: "#64748B",
                                marginTop: 2,
                              }}
                            >
                              {totalReviews} Total Reviews
                            </Text>
                          </View>

                          {/* Breakdown Bars */}
                          <View style={{ gap: 7 }}>
                            <Text
                              style={{
                                fontSize: 13.5,
                                fontWeight: "600",
                                color: "#123B5D",
                                marginBottom: 2,
                              }}
                            >
                              Rating Breakdown
                            </Text>
                            {([5, 4, 3, 2, 1] as const).map((star) => {
                              const count = breakdown[star] ?? 0;
                              const pct = (count / maxCount) * 100;
                              return (
                                <View
                                  key={star}
                                  style={{
                                    flexDirection: "row",
                                    alignItems: "center",
                                    gap: 8,
                                  }}
                                >
                                  <Text
                                    style={{
                                      width: 14,
                                      textAlign: "right",
                                      fontSize: 12,
                                      fontWeight: "600",
                                      color: "#64748B",
                                    }}
                                  >
                                    {star}
                                  </Text>
                                  <View
                                    style={{
                                      flex: 1,
                                      height: 8,
                                      borderRadius: 999,
                                      backgroundColor: "#5E6E82",
                                      overflow: "hidden",
                                    }}
                                  >
                                    {count > 0 ? (
                                      <View
                                        style={{
                                          height: "100%",
                                          width: `${pct}%`,
                                          borderRadius: 999,
                                          backgroundColor: "#F59E0B",
                                        }}
                                      />
                                    ) : null}
                                  </View>
                                  <Text
                                    style={{
                                      width: 18,
                                      fontSize: 12,
                                      color: "#64748B",
                                    }}
                                  >
                                    {count}
                                  </Text>
                                </View>
                              );
                            })}
                          </View>
                        </>
                      )}
                    </View>

                    {/* Individual Review Cards */}
                    {reviews.length === 0 ? (
                      <Text
                        style={{
                          paddingVertical: 20,
                          textAlign: "center",
                          fontSize: 12,
                          color: "#94A3B8",
                        }}
                      >
                        No customer reviews yet.
                      </Text>
                    ) : (
                      <View style={{ gap: 12 }}>
                        {reviews.map((rev) => {
                          const displayName =
                            rev.reviewerName || rev.customer?.name || "Customer";
                          const cleanName =
                            displayName.replace(/\s*\([^)]*\)/g, "").trim() ||
                            displayName;
                          const initials =
                            cleanName
                              .split(/\s+/)
                              .filter(Boolean)
                              .map((p) => p.replace(/[^a-zA-Z0-9]/g, "")[0])
                              .filter(Boolean)
                              .join("")
                              .slice(0, 2)
                              .toUpperCase() || "C";
                          const dateStr = formatReviewDate(rev.createdAt);

                          return (
                            <View
                              key={rev.id}
                              style={{
                                borderRadius: 16,
                                borderWidth: 1,
                                borderColor: "#E2E8F0",
                                backgroundColor: "#FFFFFF",
                                padding: 14,
                                gap: 10,
                              }}
                            >
                              {/* Top Row */}
                              <View
                                style={{
                                  flexDirection: "row",
                                  alignItems: "flex-start",
                                  justifyContent: "space-between",
                                  gap: 10,
                                }}
                              >
                                <View
                                  style={{
                                    flexDirection: "row",
                                    alignItems: "center",
                                    gap: 10,
                                    flex: 1,
                                  }}
                                >
                                  <View
                                    style={{
                                      width: 40,
                                      height: 40,
                                      borderRadius: 999,
                                      backgroundColor: "rgba(15, 139, 141, 0.1)",
                                      alignItems: "center",
                                      justifyContent: "center",
                                    }}
                                  >
                                    <Text
                                      style={{
                                        fontSize: 12,
                                        fontWeight: "700",
                                        color: "#0F8B8D",
                                      }}
                                    >
                                      {initials}
                                    </Text>
                                  </View>
                                  <View style={{ flex: 1 }}>
                                    <Text
                                      numberOfLines={1}
                                      style={{
                                        fontSize: 13.5,
                                        fontWeight: "700",
                                        color: "#123B5D",
                                      }}
                                    >
                                      {displayName}
                                    </Text>
                                    <Text
                                      numberOfLines={1}
                                      style={{
                                        fontSize: 11.5,
                                        color: "#64748B",
                                        marginTop: 1,
                                      }}
                                    >
                                      {rev.job?.title
                                        ? `Job Reference: ${rev.job.title}`
                                        : dateStr}
                                    </Text>
                                  </View>
                                </View>

                                <View style={{ alignItems: "flex-end", gap: 3 }}>
                                  <View style={{ flexDirection: "row", gap: 2 }}>
                                    {[1, 2, 3, 4, 5].map((i) => (
                                      <Star
                                        key={i}
                                        size={13}
                                        color="#F59E0B"
                                        fill={
                                          i <= Math.round(rev.rating || 0)
                                            ? "#F59E0B"
                                            : "transparent"
                                        }
                                      />
                                    ))}
                                  </View>
                                  {dateStr ? (
                                    <Text style={{ fontSize: 11.5, color: "#64748B" }}>
                                      {dateStr}
                                    </Text>
                                  ) : null}
                                </View>
                              </View>

                              {/* Tags */}
                              {rev.tags && rev.tags.length > 0 ? (
                                <View
                                  style={{
                                    flexDirection: "row",
                                    flexWrap: "wrap",
                                    gap: 6,
                                  }}
                                >
                                  {rev.tags.map((tag) => (
                                    <View
                                      key={tag}
                                      style={{
                                        flexDirection: "row",
                                        alignItems: "center",
                                        gap: 4,
                                        paddingHorizontal: 10,
                                        paddingVertical: 3,
                                        borderRadius: 999,
                                        backgroundColor: "rgba(15, 118, 110, 0.1)",
                                        borderWidth: 1,
                                        borderColor: "rgba(15, 118, 110, 0.2)",
                                      }}
                                    >
                                      <Text
                                        style={{
                                          fontSize: 11,
                                          fontWeight: "600",
                                          color: "#0F766E",
                                        }}
                                      >
                                        ✓ {tag}
                                      </Text>
                                    </View>
                                  ))}
                                </View>
                              ) : null}

                              {/* Comment */}
                              {rev.comment ? (
                                <Text
                                  style={{
                                    fontSize: 13,
                                    lineHeight: 19,
                                    color: "#334155",
                                  }}
                                >
                                  {rev.comment}
                                </Text>
                              ) : !rev.tags || rev.tags.length === 0 ? (
                                <Text
                                  style={{
                                    fontSize: 12.5,
                                    fontStyle: "italic",
                                    color: "#94A3B8",
                                  }}
                                >
                                  No review comment provided
                                </Text>
                              ) : null}
                            </View>
                          );
                        })}
                      </View>
                    )}
                  </>
                );
              })()}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>

      <WorkerDrawer visible={drawerOpen} onClose={() => setDrawerOpen(false)} />
    </SafeAreaView>
  );
}
