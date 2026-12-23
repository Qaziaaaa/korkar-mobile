import React, { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import * as ImagePicker from "expo-image-picker";
import * as SecureStore from "expo-secure-store";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  AirVent,
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Award,
  BrickWall,
  Bug,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Compass,
  CreditCard,
  Droplets,
  FileCheck2,
  FileText,
  Flame,
  Hammer,
  LayoutGrid,
  Lock,
  MapPin,
  Paintbrush,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Sun,
  Trash2,
  Tv,
  Upload,
  User,
  UserCheck,
  Wrench,
  Zap,
} from "lucide-react-native";
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ScreenHeader } from "@/components/ui/screen-header";
import {
  fetchCategories,
  fetchWorkerMe,
  resolveWorkerMediaUrl,
  saveWorkerBasicProfile,
  saveWorkerDocuments,
  saveWorkerServiceAreas,
  submitWorkerOnboarding,
  uploadWorkerCertificate,
  uploadWorkerCnicDocument,
  uploadWorkerProfilePhoto,
} from "@/features/worker/worker-api";
import { getStoredUser } from "@/lib/auth-storage";

const DRAFT_KEY = "worker_onboarding_draft_v1";

const PESHAWAR_AREAS = [
  "Hayatabad",
  "University Town",
  "Peshawar Cantt",
  "Saddar",
  "Gulbahar",
  "Warsak Road",
  "Ring Road",
  "Board Bazaar",
  "Dalazak Road",
  "Kohat Road",
  "City Center",
  "Charsadda Road",
];

const RADIUS_OPTIONS = ["5", "10", "15", "20", "30", "50"];

const CITIES = ["Peshawar", "Islamabad", "Rawalpindi", "Lahore", "Karachi", "Mardan", "Abbottabad"];

const STEP_BADGE_LABELS = [
  "Personal Details",
  "Trade Skills",
  "Experience & Cert",
  "Service Areas",
  "CNIC Verification",
  "Review & Submit",
];

const EXP_OPTIONS = [
  { value: "0", label: "< 1 Year", sub: "Beginner", icon: "🌱" },
  { value: "2", label: "1 - 3 Years", sub: "Intermediate", icon: "⚡" },
  { value: "5", label: "4 - 7 Years", sub: "Skilled Pro", icon: "🏆" },
  { value: "8", label: "8+ Years", sub: "Master", icon: "👑" },
];

function isExpBucketSelected(val: string, bucketVal: string): boolean {
  const num = parseInt(val || "0", 10);
  if (Number.isNaN(num)) return bucketVal === "0";
  if (bucketVal === "0") return num < 1;
  if (bucketVal === "2") return num >= 1 && num <= 3;
  if (bucketVal === "5") return num >= 4 && num <= 7;
  return num >= 8;
}

function renderSkillIcon(name: string, color: string) {
  const lower = (name || "").toLowerCase();
  if (lower.includes("plumb")) return <Droplets size={18} color={color} />;
  if (lower.includes("electr")) return <Zap size={18} color={color} />;
  if (lower.includes("ac") || lower.includes("refrig") || lower.includes("air")) {
    return <AirVent size={18} color={color} />;
  }
  if (lower.includes("carpent") || lower.includes("wood")) return <Hammer size={18} color={color} />;
  if (lower.includes("paint")) return <Paintbrush size={18} color={color} />;
  if (lower.includes("clean")) return <Sparkles size={18} color={color} />;
  if (lower.includes("mason")) return <BrickWall size={18} color={color} />;
  if (lower.includes("pest")) return <Bug size={18} color={color} />;
  if (lower.includes("solar")) return <Sun size={18} color={color} />;
  if (lower.includes("weld")) return <Flame size={18} color={color} />;
  if (lower.includes("appliance")) return <Tv size={18} color={color} />;
  return <Wrench size={18} color={color} />;
}

export default function WorkerOnboardingScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ edit?: string }>();
  const isEditMode = params.edit === "1";
  const storedUser = getStoredUser("WORKER");

  const [step, setStep] = useState(1);
  const [submitted, setSubmitted] = useState(false);

  // Step 1: Personal
  const [avatarUrl, setAvatarUrl] = useState<string | undefined>(storedUser?.avatarUrl);
  const [fullName, setFullName] = useState(storedUser?.name || "");
  const [phone, setPhone] = useState(storedUser?.phone || "");
  const [email, setEmail] = useState(storedUser?.email || "");
  const [city, setCity] = useState("Peshawar");

  // Step 2: Skills
  const [selectedSkills, setSelectedSkills] = useState<string[]>([]);

  // Step 3: Experience & Bio
  const [experienceYears, setExperienceYears] = useState("2");
  const [bio, setBio] = useState("");
  const [certificateUrl, setCertificateUrl] = useState<string | undefined>();

  // Step 4: Service Areas
  const [selectedAreas, setSelectedAreas] = useState<string[]>(["Hayatabad"]);
  const [primaryAddress, setPrimaryAddress] = useState("");
  const [coverageRadius, setCoverageRadius] = useState("20");

  // Step 5: Documents
  const [cnicFrontUrl, setCnicFrontUrl] = useState<string | undefined>();
  const [cnicBackUrl, setCnicBackUrl] = useState<string | undefined>();
  const [cnicNumber, setCnicNumber] = useState("");

  const [uploadingField, setUploadingField] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cityModalOpen, setCityModalOpen] = useState(false);
  const [radiusModalOpen, setRadiusModalOpen] = useState(false);

  const { data: workerMe, isLoading: loadingProfile } = useQuery({
    queryKey: ["worker", "me"],
    queryFn: fetchWorkerMe,
  });

  const {
    data: categories = [],
    isLoading: loadingCategories,
    isError: categoriesError,
    refetch: refetchCategories,
  } = useQuery({
    queryKey: ["worker", "categories"],
    queryFn: fetchCategories,
  });

  // Status guards + hydrate draft
  useEffect(() => {
    if (!workerMe) return;
    const wp = workerMe.workerProfile;
    const vStatus = wp?.verificationStatus;
    const isComplete =
      workerMe.progress?.complete ??
      wp?.isComplete ??
      Boolean(wp?.cnicFront && wp?.cnicBack);

    if (!isEditMode) {
      if (vStatus === "APPROVED") {
        router.replace("/(worker)/dashboard");
        return;
      }
      if (vStatus === "PENDING" && isComplete) {
        router.replace("/(worker)/verification-status");
        return;
      }
    }

    if (workerMe.name) setFullName((prev) => prev || workerMe.name || "");
    if (workerMe.phone) setPhone((prev) => prev || workerMe.phone || "");
    if (workerMe.email) setEmail((prev) => prev || workerMe.email || "");
    if (workerMe.avatarUrl) setAvatarUrl((prev) => prev || workerMe.avatarUrl);
    if (wp?.city) setCity(wp.city);
    if (wp?.bio) setBio((prev) => prev || wp.bio || "");
    if (typeof wp?.experienceYears === "number") {
      setExperienceYears(String(wp.experienceYears));
    }
    if (Array.isArray(wp?.skills) && wp.skills.length > 0) {
      setSelectedSkills(wp.skills);
    } else if (Array.isArray(wp?.skillCategories) && wp.skillCategories.length > 0) {
      setSelectedSkills(
        wp.skillCategories
          .map((s) => (typeof s === "string" ? s : s.name || s.id || ""))
          .filter(Boolean)
      );
    }
    if (Array.isArray(wp?.serviceAreas) && wp.serviceAreas.length > 0) {
      const labels = wp.serviceAreas
        .map((a) => (typeof a === "string" ? a : a.label || ""))
        .filter(Boolean);
      if (labels.length > 0) setSelectedAreas(labels);
      const firstObj = wp.serviceAreas.find((a) => typeof a !== "string" && a.address);
      if (firstObj && typeof firstObj !== "string" && firstObj.address) {
        setPrimaryAddress(firstObj.address);
      }
    }
    if (wp?.cnicFront) setCnicFrontUrl(resolveWorkerMediaUrl(wp.cnicFront));
    if (wp?.cnicBack) setCnicBackUrl(resolveWorkerMediaUrl(wp.cnicBack));
    if (wp?.certificate) setCertificateUrl(resolveWorkerMediaUrl(wp.certificate));
  }, [workerMe, isEditMode, router]);

  useEffect(() => {
    SecureStore.getItemAsync(DRAFT_KEY)
      .then((raw) => {
        if (!raw) return;
        const parsed = JSON.parse(raw) as Record<string, unknown>;
        if (typeof parsed.fullName === "string" && parsed.fullName) setFullName(parsed.fullName);
        if (typeof parsed.city === "string" && parsed.city) setCity(parsed.city);
        if (typeof parsed.bio === "string" && parsed.bio) setBio(parsed.bio);
        if (typeof parsed.primaryAddress === "string") setPrimaryAddress(parsed.primaryAddress);
        if (Array.isArray(parsed.selectedSkills)) setSelectedSkills(parsed.selectedSkills as string[]);
        if (Array.isArray(parsed.selectedAreas)) setSelectedAreas(parsed.selectedAreas as string[]);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const payload = JSON.stringify({
      fullName,
      city,
      bio,
      primaryAddress,
      selectedSkills,
      selectedAreas,
    });
    SecureStore.setItemAsync(DRAFT_KEY, payload).catch(() => {});
  }, [fullName, city, bio, primaryAddress, selectedSkills, selectedAreas]);

  const pickAndUpload = async (
    target: "avatar" | "certificate" | "cnicFront" | "cnicBack"
  ) => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      setError("Allow photo library access to upload documents.");
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.8,
    });
    if (res.canceled || !res.assets[0]) return;
    const uri = res.assets[0].uri;

    setUploadingField(target);
    setError(null);
    try {
      if (target === "avatar") {
        const up = await uploadWorkerProfilePhoto(uri);
        if (up.url) setAvatarUrl(up.url);
      } else if (target === "certificate") {
        const up = await uploadWorkerCertificate(uri);
        if (up.url) setCertificateUrl(up.url);
      } else if (target === "cnicFront") {
        const up = await uploadWorkerCnicDocument(uri);
        if (up.url) setCnicFrontUrl(up.url);
      } else {
        const up = await uploadWorkerCnicDocument(uri);
        if (up.url) setCnicBackUrl(up.url);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed. Try again.");
    } finally {
      setUploadingField(null);
    }
  };

  const toggleSkill = (skillName: string) => {
    setSelectedSkills((prev) =>
      prev.includes(skillName) ? prev.filter((s) => s !== skillName) : [...prev, skillName]
    );
  };

  const toggleArea = (area: string) => {
    setSelectedAreas((prev) =>
      prev.includes(area) ? prev.filter((a) => a !== area) : [...prev, area]
    );
  };

  const validateCurrentStep = (): boolean => {
    setError(null);
    if (step === 1) {
      if (!avatarUrl) {
        setError("Please upload your face portrait photo.");
        return false;
      }
      if (fullName.trim().length < 3) {
        setError("Enter your full name as printed on your CNIC.");
        return false;
      }
      if (!city.trim()) {
        setError("Select or enter your city.");
        return false;
      }
    } else if (step === 2) {
      if (selectedSkills.length === 0) {
        setError("Select at least one skill category.");
        return false;
      }
    } else if (step === 3) {
      if (bio.trim().length < 10) {
        setError("Write a short bio of at least 10 characters.");
        return false;
      }
    } else if (step === 4) {
      if (selectedAreas.length === 0) {
        setError("Select at least one service area.");
        return false;
      }
    } else if (step === 5) {
      if (!cnicFrontUrl || !cnicBackUrl) {
        setError("Upload both CNIC Front and CNIC Back photos.");
        return false;
      }
    }
    return true;
  };

  const handleNext = () => {
    if (!validateCurrentStep()) return;
    setStep((s) => Math.min(6, s + 1));
  };

  const handleSubmit = async () => {
    if (!cnicFrontUrl || !cnicBackUrl) {
      setError("CNIC Front and Back documents are required.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await saveWorkerBasicProfile({
        name: fullName.trim(),
        avatarUrl,
        skills: selectedSkills,
        experienceYears: Number(experienceYears) || 1,
        bio: bio.trim(),
      });
      await saveWorkerServiceAreas({
        serviceAreas: selectedAreas.map((label) => ({
          label,
          address: primaryAddress.trim() || `${label}, ${city}`,
        })),
      });
      await saveWorkerDocuments({
        cnicFront: cnicFrontUrl,
        cnicBack: cnicBackUrl,
        certificate: certificateUrl,
      });
      await submitWorkerOnboarding();
      await SecureStore.deleteItemAsync(DRAFT_KEY).catch(() => {});
      setSubmitted(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to submit onboarding.");
    } finally {
      setSaving(false);
    }
  };

  if (loadingProfile) {
    return (
      <SafeAreaView className="flex-1 items-center justify-center bg-[#f9f9f7]" edges={["top"]}>
        <ActivityIndicator size="large" color="#00372c" />
        {/* Radius Picker Modal */}
      <Modal
        visible={radiusModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setRadiusModalOpen(false)}
      >
        <Pressable
          onPress={() => setRadiusModalOpen(false)}
          style={{
            flex: 1,
            justifyContent: "center",
            alignItems: "center",
            backgroundColor: "rgba(15, 23, 42, 0.5)",
            paddingHorizontal: 24,
          }}
        >
          <View
            style={{
              width: "100%",
              maxWidth: 320,
              borderRadius: 20,
              backgroundColor: "#FFFFFF",
              padding: 16,
              gap: 6,
            }}
          >
            <Text
              style={{
                fontSize: 14,
                fontWeight: "800",
                color: "#002018",
                marginBottom: 6,
              }}
            >
              Select Coverage Radius
            </Text>
            {RADIUS_OPTIONS.map((r) => {
              const selected = coverageRadius === r;
              return (
                <Pressable
                  key={r}
                  onPress={() => {
                    setCoverageRadius(r);
                    setRadiusModalOpen(false);
                  }}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "space-between",
                    borderRadius: 12,
                    paddingHorizontal: 12,
                    paddingVertical: 10,
                    backgroundColor: selected ? "#bbeddc" : "#FFFFFF",
                  }}
                >
                  <Text
                    style={{
                      fontSize: 13.5,
                      fontWeight: selected ? "700" : "500",
                      color: selected ? "#00372c" : "#002018",
                    }}
                  >
                    Up to {r} km
                  </Text>
                  {selected ? <Check size={16} color="#00372c" /> : null}
                </Pressable>
              );
            })}
          </View>
        </Pressable>
      </Modal>
    </SafeAreaView>
    );
  }

  if (submitted) {
    return (
      <SafeAreaView className="flex-1 bg-white" edges={["top", "bottom"]}>
        <View
          style={{
            flex: 1,
            alignItems: "center",
            justifyContent: "center",
            paddingHorizontal: 22,
          }}
        >
          <View style={{ width: "100%", maxWidth: 360, alignItems: "center", gap: 14 }}>
            {/* Double-ring Green Check Circle */}
            <View
              style={{
                width: 60,
                height: 60,
                borderRadius: 999,
                backgroundColor: "#DCFCE7",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <View
                style={{
                  width: 42,
                  height: 42,
                  borderRadius: 999,
                  backgroundColor: "#2a6959",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Check size={22} color="#FFFFFF" />
              </View>
            </View>

            <View style={{ alignItems: "center", gap: 6 }}>
              <Text
                style={{
                  textAlign: "center",
                  fontSize: 22,
                  fontWeight: "800",
                  color: "#002018",
                }}
              >
                Profile Submitted! 🎉
              </Text>
              <Text
                style={{
                  textAlign: "center",
                  fontSize: 12.5,
                  lineHeight: 18,
                  color: "#404945",
                }}
              >
                Thank you for joining WorkerFIX. Your verified photo, trade credentials,
                and Smart CNIC documents have been submitted successfully.
              </Text>
            </View>

            {/* Under Review Amber Card */}
            <View
              style={{
                width: "100%",
                borderRadius: 16,
                borderWidth: 1,
                borderColor: "#ffb95d",
                backgroundColor: "#FFFDF5",
                padding: 14,
                gap: 8,
                marginTop: 2,
              }}
            >
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 8,
                }}
              >
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                  <Clock size={14} color="#855400" />
                  <Text
                    style={{
                      fontSize: 12.5,
                      fontWeight: "800",
                      color: "#653e00",
                    }}
                  >
                    Under Review
                  </Text>
                </View>
                <View
                  style={{
                    borderRadius: 999,
                    backgroundColor: "#ffddb7",
                    paddingHorizontal: 8,
                    paddingVertical: 3,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 10,
                      fontWeight: "700",
                      color: "#6b4200",
                    }}
                  >
                    Pending Admin Check
                  </Text>
                </View>
              </View>
              <Text
                style={{
                  fontSize: 11.5,
                  lineHeight: 17,
                  color: "#78350F",
                }}
              >
                Our compliance team is verifying your Smart CNIC, photo match, and trade
                certificate with NADRA records. We will notify you via SMS when you are
                approved to receive customer visits.
              </Text>
            </View>

            {/* Track Verification Status Button */}
            <Pressable
              onPress={() => router.replace("/(worker)/verification-status")}
              style={{
                width: "100%",
                height: 48,
                borderRadius: 999,
                backgroundColor: "#00372c",
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                gap: 8,
                marginTop: 4,
              }}
            >
              <Clock size={15} color="#FFFFFF" />
              <Text style={{ fontSize: 13.5, fontWeight: "700", color: "#FFFFFF" }}>
                Track Verification Status
              </Text>
            </Pressable>

            {/* Go to Worker Portal Button */}
            <Pressable
              onPress={() => router.replace("/(worker)/verification-status")}
              style={{
                width: "100%",
                height: 46,
                borderRadius: 999,
                borderWidth: 1,
                borderColor: "#c0c8c4",
                backgroundColor: "#f9f9f7",
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                gap: 8,
              }}
            >
              <LayoutGrid size={15} color="#002018" />
              <Text style={{ fontSize: 13, fontWeight: "700", color: "#002018" }}>
                Go to Worker Portal
              </Text>
            </Pressable>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  const displayPhone = phone
    ? phone.startsWith("+92")
      ? phone.slice(3).startsWith("0")
        ? phone.slice(3)
        : `0${phone.slice(3)}`
      : phone
    : "";

  return (
    <SafeAreaView className="flex-1 bg-white" edges={["top", "bottom"]}>
      {/* Step Progress Header (100% Web Parity) */}
      <View
        style={{
          backgroundColor: "#FFFFFF",
          paddingHorizontal: 20,
          paddingTop: 12,
          paddingBottom: 14,
        }}
      >
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: 10,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            {isEditMode ? (
              <Pressable onPress={() => router.back()} hitSlop={8}>
                <ArrowLeft size={16} color="#002018" />
              </Pressable>
            ) : null}
            <Text
              style={{
                fontSize: 12,
                fontWeight: "800",
                letterSpacing: 0.7,
                color: "#002018",
                textTransform: "uppercase",
              }}
            >
              STEP {step} OF 6
            </Text>
          </View>
          <View
            style={{
              borderRadius: 999,
              borderWidth: 1,
              borderColor: "rgba(15, 118, 110, 0.22)",
              backgroundColor: "#bbeddc",
              paddingHorizontal: 12,
              paddingVertical: 4,
            }}
          >
            <Text
              style={{
                fontSize: 11.5,
                fontWeight: "700",
                color: "#00372c",
              }}
            >
              {STEP_BADGE_LABELS[step - 1]}
            </Text>
          </View>
        </View>

        <View style={{ flexDirection: "row", gap: 7 }}>
          {[1, 2, 3, 4, 5, 6].map((num) => {
            const activeOrDone = num <= step;
            return (
              <View
                key={num}
                style={{
                  flex: 1,
                  height: 6,
                  borderRadius: 999,
                  backgroundColor: activeOrDone ? "#00372c" : "#c0c8c4",
                }}
              />
            );
          })}
        </View>
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{
          paddingHorizontal: 20,
          paddingTop: 4,
          paddingBottom: 16,
          gap: 16,
        }}
        keyboardShouldPersistTaps="handled"
      >
        <View style={{ gap: 16 }}>
          {step === 1 ? (
            <View style={{ gap: 16 }}>
              {/* Heading */}
              <View>
                <Text
                  style={{
                    fontSize: 11,
                    fontWeight: "800",
                    letterSpacing: 0.9,
                    color: "#00372c",
                    textTransform: "uppercase",
                  }}
                >
                  BASIC INFORMATION
                </Text>
                <Text
                  style={{
                    marginTop: 4,
                    fontSize: 23,
                    fontWeight: "800",
                    color: "#002018",
                  }}
                >
                  Tell us about yourself
                </Text>
                <Text
                  style={{
                    marginTop: 4,
                    fontSize: 13,
                    lineHeight: 19,
                    color: "#404945",
                  }}
                >
                  Enter your basic information and portrait photo to get started.
                </Text>
              </View>

              {/* Face Portrait Card */}
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 14,
                  borderRadius: 16,
                  borderWidth: 1,
                  borderColor: "#f4f4f2",
                  backgroundColor: "#FFFFFF",
                  padding: 14,
                  shadowColor: "#002018",
                  shadowOffset: { width: 0, height: 2 },
                  shadowOpacity: 0.05,
                  shadowRadius: 8,
                  elevation: 2,
                }}
              >
                <Pressable
                  onPress={() => pickAndUpload("avatar")}
                  disabled={uploadingField === "avatar"}
                  style={{ position: "relative" }}
                >
                  <View
                    style={{
                      width: 72,
                      height: 72,
                      borderRadius: 999,
                      borderWidth: 1.5,
                      borderStyle: avatarUrl ? "solid" : "dashed",
                      borderColor: avatarUrl ? "#00372c" : "#9fd1c1",
                      backgroundColor: "#bbeddc",
                      alignItems: "center",
                      justifyContent: "center",
                      overflow: "hidden",
                    }}
                  >
                    {uploadingField === "avatar" ? (
                      <ActivityIndicator size="small" color="#00372c" />
                    ) : avatarUrl ? (
                      <Image
                        source={{ uri: resolveWorkerMediaUrl(avatarUrl) }}
                        style={{ width: 72, height: 72 }}
                        resizeMode="cover"
                      />
                    ) : (
                      <Camera size={24} color="#00372c" />
                    )}
                  </View>
                  <View
                    style={{
                      position: "absolute",
                      right: 0,
                      bottom: 0,
                      width: 22,
                      height: 22,
                      borderRadius: 999,
                      backgroundColor: "#00372c",
                      borderWidth: 2,
                      borderColor: "#FFFFFF",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Plus size={12} color="#FFFFFF" />
                  </View>
                </Pressable>

                <View style={{ flex: 1, gap: 4 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                    <Text
                      style={{
                        fontSize: 13.5,
                        fontWeight: "800",
                        color: "#002018",
                      }}
                    >
                      Face Portrait <Text style={{ color: "#ba1a1a" }}>*</Text>
                    </Text>
                    <View
                      style={{
                        borderRadius: 999,
                        backgroundColor: "#bbeddc",
                        paddingHorizontal: 8,
                        paddingVertical: 2,
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 10,
                          fontWeight: "700",
                          color: "#00372c",
                        }}
                      >
                        Required
                      </Text>
                    </View>
                  </View>
                  <Text
                    style={{
                      fontSize: 11.5,
                      lineHeight: 16,
                      color: "#404945",
                    }}
                  >
                    Tap the circle to upload from files or take a photo.
                  </Text>
                </View>
              </View>

              {/* Full Name */}
              <View>
                <Text
                  style={{
                    marginLeft: 4,
                    marginBottom: 6,
                    fontSize: 11,
                    fontWeight: "800",
                    letterSpacing: 0.5,
                    color: "#002018",
                  }}
                >
                  FULL NAME <Text style={{ color: "#ba1a1a" }}>*</Text>
                </Text>
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    height: 48,
                    borderRadius: 999,
                    borderWidth: 1,
                    borderColor: "#c0c8c4",
                    backgroundColor: "#FFFFFF",
                    paddingHorizontal: 16,
                  }}
                >
                  <User size={15} color="#707975" style={{ marginRight: 10 }} />
                  <TextInput
                    placeholder="e.g. Tariq Mehmood"
                    placeholderTextColor="#707975"
                    value={fullName}
                    onChangeText={setFullName}
                    style={{ flex: 1, fontSize: 13.5, color: "#1a1c1b" }}
                  />
                </View>
              </View>

              {/* Phone Number (Locked + Verified) */}
              <View>
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "space-between",
                    marginBottom: 6,
                    paddingHorizontal: 4,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 11,
                      fontWeight: "800",
                      letterSpacing: 0.5,
                      color: "#002018",
                    }}
                  >
                    PHONE NUMBER <Text style={{ color: "#ba1a1a" }}>*</Text>
                  </Text>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 3 }}>
                    <Check size={12} color="#00372c" />
                    <Text
                      style={{
                        fontSize: 11,
                        fontWeight: "700",
                        color: "#00372c",
                      }}
                    >
                      Verified
                    </Text>
                  </View>
                </View>
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    height: 48,
                    borderRadius: 999,
                    borderWidth: 1,
                    borderColor: "#c0c8c4",
                    backgroundColor: "#f9f9f7",
                    paddingHorizontal: 16,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 13,
                      fontWeight: "700",
                      color: "#707975",
                      marginRight: 10,
                    }}
                  >
                    +92
                  </Text>
                  <Text
                    numberOfLines={1}
                    style={{
                      flex: 1,
                      fontSize: 13.5,
                      color: "#404945",
                    }}
                  >
                    {displayPhone || "03XX-XXXXXXX"}
                  </Text>
                  <Lock size={14} color="#707975" />
                </View>
                <Text
                  style={{
                    marginLeft: 4,
                    marginTop: 5,
                    fontSize: 10.5,
                    color: "#707975",
                  }}
                >
                  Phone number from your registration is locked for account verification.
                </Text>
              </View>

              {/* 2-Column Row: City + Email (Optional) */}
              <View style={{ flexDirection: "row", gap: 10 }}>
                <View style={{ flex: 1 }}>
                  <Text
                    style={{
                      marginLeft: 4,
                      marginBottom: 6,
                      fontSize: 11,
                      fontWeight: "800",
                      letterSpacing: 0.5,
                      color: "#002018",
                    }}
                  >
                    CITY
                  </Text>
                  <Pressable
                    onPress={() => setCityModalOpen(true)}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "space-between",
                      height: 46,
                      borderRadius: 999,
                      borderWidth: 1,
                      borderColor: "#c0c8c4",
                      backgroundColor: "#FFFFFF",
                      paddingHorizontal: 14,
                    }}
                  >
                    <Text
                      numberOfLines={1}
                      style={{
                        fontSize: 13,
                        fontWeight: "600",
                        color: "#002018",
                        flex: 1,
                      }}
                    >
                      {city}
                    </Text>
                    <ChevronDown size={15} color="#404945" />
                  </Pressable>
                </View>

                <View style={{ flex: 1 }}>
                  <Text
                    style={{
                      marginLeft: 4,
                      marginBottom: 6,
                      fontSize: 11,
                      fontWeight: "800",
                      letterSpacing: 0.5,
                      color: "#002018",
                    }}
                  >
                    EMAIL (OPTIONAL)
                  </Text>
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      height: 46,
                      borderRadius: 999,
                      borderWidth: 1,
                      borderColor: "#c0c8c4",
                      backgroundColor: "#FFFFFF",
                      paddingHorizontal: 14,
                    }}
                  >
                    <TextInput
                      placeholder="e.g. tariq@pro.pk"
                      placeholderTextColor="#707975"
                      value={email}
                      onChangeText={setEmail}
                      autoCapitalize="none"
                      keyboardType="email-address"
                      style={{ flex: 1, fontSize: 13, color: "#1a1c1b" }}
                    />
                  </View>
                </View>
              </View>
            </View>
          ) : null}

        {step === 2 ? (
          <View style={{ gap: 16 }}>
            {/* Header Row */}
            <View
              style={{
                flexDirection: "row",
                alignItems: "flex-start",
                justifyContent: "space-between",
                gap: 10,
              }}
            >
              <View style={{ flex: 1 }}>
                <Text
                  style={{
                    fontSize: 11,
                    fontWeight: "800",
                    letterSpacing: 0.9,
                    color: "#00372c",
                    textTransform: "uppercase",
                  }}
                >
                  TRADE SKILLS
                </Text>
                <Text
                  style={{
                    marginTop: 4,
                    fontSize: 23,
                    fontWeight: "800",
                    color: "#002018",
                    lineHeight: 28,
                  }}
                >
                  What services do you provide?
                </Text>
                <Text
                  style={{
                    marginTop: 6,
                    fontSize: 13,
                    lineHeight: 19,
                    color: "#404945",
                  }}
                >
                  Select one or more skills to receive matching client jobs.
                </Text>
              </View>

              <View
                style={{
                  borderRadius: 999,
                  borderWidth: 1,
                  borderColor: "rgba(15, 118, 110, 0.25)",
                  backgroundColor: "#bbeddc",
                  paddingHorizontal: 10,
                  paddingVertical: 4,
                  marginTop: 2,
                }}
              >
                <Text
                  style={{
                    fontSize: 11.5,
                    fontWeight: "700",
                    color: "#00372c",
                  }}
                >
                  {selectedSkills.length} Selected
                </Text>
              </View>
            </View>

            {/* Loading Skeleton */}
            {loadingCategories ? (
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
                {[1, 2, 3, 4, 5, 6].map((idx) => (
                  <View
                    key={idx}
                    style={{
                      width: "31%",
                      minHeight: 104,
                      borderRadius: 16,
                      borderWidth: 1,
                      borderColor: "#c0c8c4",
                      backgroundColor: "#FFFFFF",
                      alignItems: "center",
                      justifyContent: "center",
                      padding: 10,
                      gap: 8,
                    }}
                  >
                    <View
                      style={{
                        width: 38,
                        height: 38,
                        borderRadius: 999,
                        backgroundColor: "#c0c8c4",
                      }}
                    />
                    <View
                      style={{
                        width: 56,
                        height: 10,
                        borderRadius: 6,
                        backgroundColor: "#c0c8c4",
                      }}
                    />
                  </View>
                ))}
              </View>
            ) : categoriesError && categories.length === 0 ? (
              <View
                style={{
                  borderRadius: 16,
                  borderWidth: 1,
                  borderColor: "#ffdad6",
                  backgroundColor: "#ffdad6",
                  padding: 20,
                  alignItems: "center",
                  gap: 10,
                }}
              >
                <AlertCircle size={28} color="#ba1a1a" />
                <Text
                  style={{
                    fontSize: 13,
                    fontWeight: "600",
                    color: "#1a1c1b",
                    textAlign: "center",
                  }}
                >
                  Unable to load categories from database.
                </Text>
                <Pressable
                  onPress={() => void refetchCategories()}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 6,
                    borderRadius: 999,
                    borderWidth: 1,
                    borderColor: "#00372c",
                    paddingHorizontal: 14,
                    paddingVertical: 7,
                  }}
                >
                  <RefreshCw size={13} color="#00372c" />
                  <Text style={{ fontSize: 12, fontWeight: "700", color: "#00372c" }}>
                    Retry
                  </Text>
                </Pressable>
              </View>
            ) : (
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 9 }}>
                {categories.map((cat) => {
                  const isSelected =
                    selectedSkills.includes(cat.name) || selectedSkills.includes(cat.id);
                  return (
                    <Pressable
                      key={cat.id}
                      onPress={() => toggleSkill(cat.name)}
                      style={{
                        width: "31.4%",
                        minHeight: 106,
                        borderRadius: 16,
                        borderWidth: isSelected ? 2 : 1,
                        borderColor: isSelected ? "#00372c" : "#c0c8c4",
                        backgroundColor: isSelected
                          ? "rgba(15, 118, 110, 0.08)"
                          : "#FFFFFF",
                        paddingHorizontal: 8,
                        paddingVertical: 12,
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <View
                        style={{
                          width: 40,
                          height: 40,
                          borderRadius: 999,
                          backgroundColor: isSelected ? "#002018" : "#f4f4f2",
                          alignItems: "center",
                          justifyContent: "center",
                          marginBottom: 8,
                        }}
                      >
                        {renderSkillIcon(
                          cat.name,
                          isSelected ? "#FFFFFF" : "#404945"
                        )}
                      </View>
                      <Text
                        numberOfLines={1}
                        style={{
                          width: "100%",
                          textAlign: "center",
                          fontSize: 11.5,
                          fontWeight: "700",
                          color: "#002018",
                        }}
                      >
                        {cat.name}
                      </Text>
                      {isSelected ? (
                        <View
                          style={{
                            flexDirection: "row",
                            alignItems: "center",
                            gap: 3,
                            marginTop: 4,
                          }}
                        >
                          <Check size={11} color="#00372c" />
                          <Text
                            style={{
                              fontSize: 10.5,
                              fontWeight: "700",
                              color: "#00372c",
                            }}
                          >
                            Selected
                          </Text>
                        </View>
                      ) : (
                        <Text
                          style={{
                            marginTop: 4,
                            fontSize: 10.5,
                            fontWeight: "500",
                            color: "#707975",
                          }}
                        >
                          Tap to select
                        </Text>
                      )}
                    </Pressable>
                  );
                })}
              </View>
            )}
          </View>
        ) : null}

        {step === 3 ? (
          <View style={{ gap: 16 }}>
            {/* Header Row */}
            <View>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "flex-start",
                  justifyContent: "space-between",
                  gap: 10,
                }}
              >
                <View style={{ flex: 1 }}>
                  <Text
                    style={{
                      fontSize: 11,
                      fontWeight: "800",
                      letterSpacing: 0.9,
                      color: "#00372c",
                      textTransform: "uppercase",
                    }}
                  >
                    EXPERIENCE &amp; PROOF
                  </Text>
                  <Text
                    style={{
                      marginTop: 4,
                      fontSize: 23,
                      fontWeight: "800",
                      color: "#002018",
                      lineHeight: 28,
                    }}
                  >
                    Experience &amp; Qualifications
                  </Text>
                </View>

                <View
                  style={{
                    borderRadius: 999,
                    borderWidth: 1,
                    borderColor: "rgba(15, 118, 110, 0.22)",
                    backgroundColor: "#bbeddc",
                    paddingHorizontal: 10,
                    paddingVertical: 4,
                    marginTop: 2,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 11,
                      fontWeight: "700",
                      color: "#00372c",
                    }}
                  >
                    Pro Credential
                  </Text>
                </View>
              </View>
              <Text
                style={{
                  marginTop: 6,
                  fontSize: 13,
                  lineHeight: 19,
                  color: "#404945",
                }}
              >
                Tell clients how long you&apos;ve worked in your trade and attach any skill proof.
              </Text>
            </View>

            {/* Years of Experience 4-Card Row */}
            <View>
              <Text
                style={{
                  marginBottom: 8,
                  fontSize: 11,
                  fontWeight: "800",
                  letterSpacing: 0.6,
                  color: "#002018",
                  textTransform: "uppercase",
                }}
              >
                YEARS OF EXPERIENCE <Text style={{ color: "#ba1a1a" }}>*</Text>
              </Text>
              <View style={{ flexDirection: "row", gap: 7 }}>
                {EXP_OPTIONS.map((opt) => {
                  const selected = isExpBucketSelected(experienceYears, opt.value);
                  return (
                    <Pressable
                      key={opt.value}
                      onPress={() => setExperienceYears(opt.value)}
                      style={{
                        flex: 1,
                        borderRadius: 14,
                        borderWidth: selected ? 2 : 1,
                        borderColor: selected ? "#00372c" : "#c0c8c4",
                        backgroundColor: selected ? "#bbeddc" : "#FFFFFF",
                        paddingVertical: 11,
                        paddingHorizontal: 4,
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <Text style={{ fontSize: 16, marginBottom: 4 }}>{opt.icon}</Text>
                      <Text
                        numberOfLines={1}
                        style={{
                          fontSize: 11,
                          fontWeight: "800",
                          color: selected ? "#00372c" : "#002018",
                          textAlign: "center",
                        }}
                      >
                        {opt.label}
                      </Text>
                      <Text
                        numberOfLines={1}
                        style={{
                          marginTop: 2,
                          fontSize: 9.5,
                          fontWeight: "500",
                          color: selected ? "#00372c" : "#404945",
                          textAlign: "center",
                        }}
                      >
                        {opt.sub}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Work Summary / Bio */}
            <View>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  marginBottom: 6,
                }}
              >
                <Text
                  style={{
                    fontSize: 11,
                    fontWeight: "800",
                    letterSpacing: 0.6,
                    color: "#002018",
                    textTransform: "uppercase",
                  }}
                >
                  WORK SUMMARY / BIO <Text style={{ color: "#ba1a1a" }}>*</Text>
                </Text>
                <Text style={{ fontSize: 11, color: "#707975" }}>
                  Shown on your visit quotes
                </Text>
              </View>
              <TextInput
                placeholder="Tell clients about your hands-on experience, equipment, and reliability..."
                placeholderTextColor="#707975"
                multiline
                value={bio}
                onChangeText={setBio}
                style={{
                  minHeight: 108,
                  borderRadius: 16,
                  borderWidth: 1,
                  borderColor: "#c0c8c4",
                  backgroundColor: "#FFFFFF",
                  padding: 14,
                  fontSize: 13,
                  color: "#1a1c1b",
                  textAlignVertical: "top",
                }}
              />
            </View>

            {/* Trade Certificate Dropzone */}
            <View style={{ gap: 10 }}>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "flex-start",
                  justifyContent: "space-between",
                  gap: 8,
                }}
              >
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                    <FileText size={15} color="#00372c" />
                    <Text
                      style={{
                        fontSize: 13,
                        fontWeight: "800",
                        color: "#002018",
                      }}
                    >
                      Trade Certificate
                    </Text>
                  </View>
                  <Text
                    style={{
                      marginTop: 2,
                      fontSize: 11,
                      color: "#404945",
                    }}
                  >
                    NAVTTC, TEVTA, apprenticeship letter or trade proof
                  </Text>
                </View>

                <View
                  style={{
                    borderRadius: 999,
                    borderWidth: 1,
                    borderColor: "rgba(15, 118, 110, 0.25)",
                    backgroundColor: "#bbeddc",
                    paddingHorizontal: 10,
                    paddingVertical: 3,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 10.5,
                      fontWeight: "700",
                      color: "#00372c",
                    }}
                  >
                    Optional
                  </Text>
                </View>
              </View>

              {certificateUrl ? (
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "space-between",
                    borderRadius: 16,
                    borderWidth: 1,
                    borderColor: "#9fd1c1",
                    backgroundColor: "#F0FDF4",
                    paddingHorizontal: 14,
                    paddingVertical: 12,
                  }}
                >
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 10, flex: 1 }}>
                    <FileCheck2 size={18} color="#2a6959" />
                    <Text
                      numberOfLines={1}
                      style={{
                        fontSize: 12.5,
                        fontWeight: "700",
                        color: "#166534",
                        flex: 1,
                      }}
                    >
                      Certificate Uploaded ✓
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => setCertificateUrl(undefined)}
                    hitSlop={8}
                    style={{ padding: 4 }}
                  >
                    <Trash2 size={16} color="#ba1a1a" />
                  </Pressable>
                </View>
              ) : (
                <Pressable
                  onPress={() => pickAndUpload("certificate")}
                  disabled={uploadingField === "certificate"}
                  style={{
                    borderRadius: 16,
                    borderWidth: 1.5,
                    borderStyle: "dashed",
                    borderColor: "#c0c8c4",
                    backgroundColor: "#f9f9f7",
                    paddingVertical: 20,
                    paddingHorizontal: 16,
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 6,
                  }}
                >
                  <View
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: 999,
                      backgroundColor: "#bbeddc",
                      alignItems: "center",
                      justifyContent: "center",
                      marginBottom: 2,
                    }}
                  >
                    {uploadingField === "certificate" ? (
                      <ActivityIndicator size="small" color="#00372c" />
                    ) : (
                      <Upload size={16} color="#00372c" />
                    )}
                  </View>
                  <Text style={{ fontSize: 12.5, fontWeight: "700", color: "#002018" }}>
                    <Text
                      style={{
                        color: "#00372c",
                        textDecorationLine: "underline",
                      }}
                    >
                      Click to upload
                    </Text>{" "}
                    certificate
                  </Text>
                  <Text style={{ fontSize: 11, color: "#707975" }}>
                    PDF, JPG, PNG (Max 10MB)
                  </Text>
                </Pressable>
              )}
            </View>
          </View>
        ) : null}

        {step === 4 ? (
          <View style={{ gap: 16 }}>
            {/* Header Row */}
            <View>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "flex-start",
                  justifyContent: "space-between",
                  gap: 10,
                }}
              >
                <View style={{ flex: 1 }}>
                  <Text
                    style={{
                      fontSize: 11,
                      fontWeight: "800",
                      letterSpacing: 0.9,
                      color: "#00372c",
                      textTransform: "uppercase",
                    }}
                  >
                    SERVICE RADIUS
                  </Text>
                  <Text
                    style={{
                      marginTop: 4,
                      fontSize: 23,
                      fontWeight: "800",
                      color: "#002018",
                    }}
                  >
                    Service Areas
                  </Text>
                </View>
                <View
                  style={{
                    borderRadius: 999,
                    borderWidth: 1,
                    borderColor: "rgba(15, 118, 110, 0.22)",
                    backgroundColor: "#bbeddc",
                    paddingHorizontal: 10,
                    paddingVertical: 4,
                    marginTop: 2,
                  }}
                >
                  <Text style={{ fontSize: 11, fontWeight: "700", color: "#00372c" }}>
                    Matching Radar
                  </Text>
                </View>
              </View>
              <Text
                style={{
                  marginTop: 4,
                  fontSize: 13,
                  lineHeight: 19,
                  color: "#404945",
                }}
              >
                Select the localities you can visit for client jobs.
              </Text>
            </View>

            {/* Select Towns / Localities */}
            <View style={{ gap: 8 }}>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <Text
                  style={{
                    fontSize: 11,
                    fontWeight: "800",
                    letterSpacing: 0.5,
                    color: "#002018",
                    textTransform: "uppercase",
                  }}
                >
                  SELECT TOWNS / LOCALITIES <Text style={{ color: "#ba1a1a" }}>*</Text>
                </Text>
                <Text style={{ fontSize: 11.5, fontWeight: "700", color: "#00372c" }}>
                  {selectedAreas.length} Selected
                </Text>
              </View>

              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {PESHAWAR_AREAS.map((area) => {
                  const active = selectedAreas.includes(area);
                  return (
                    <Pressable
                      key={area}
                      onPress={() => toggleArea(area)}
                      style={{
                        borderRadius: 999,
                        borderWidth: active ? 1.5 : 1,
                        borderColor: active ? "#00372c" : "#c0c8c4",
                        backgroundColor: active ? "#bbeddc" : "#FFFFFF",
                        paddingHorizontal: 12,
                        paddingVertical: 7,
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 11.5,
                          fontWeight: active ? "700" : "600",
                          color: active ? "#00372c" : "#002018",
                        }}
                      >
                        {area}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Base Workshop Location */}
            <View>
              <Text
                style={{
                  marginLeft: 4,
                  marginBottom: 6,
                  fontSize: 11,
                  fontWeight: "800",
                  letterSpacing: 0.5,
                  color: "#002018",
                  textTransform: "uppercase",
                }}
              >
                BASE WORKSHOP LOCATION <Text style={{ color: "#ba1a1a" }}>*</Text>
              </Text>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  height: 48,
                  borderRadius: 999,
                  borderWidth: 1,
                  borderColor: "#c0c8c4",
                  backgroundColor: "#FFFFFF",
                  paddingHorizontal: 16,
                }}
              >
                <MapPin size={15} color="#707975" style={{ marginRight: 10 }} />
                <TextInput
                  placeholder="e.g. Commercial Area / Main Road"
                  placeholderTextColor="#707975"
                  value={primaryAddress}
                  onChangeText={setPrimaryAddress}
                  style={{ flex: 1, fontSize: 13.5, color: "#1a1c1b" }}
                />
              </View>
            </View>

            {/* Radius */}
            <View>
              <Text
                style={{
                  marginLeft: 4,
                  marginBottom: 6,
                  fontSize: 11,
                  fontWeight: "800",
                  letterSpacing: 0.5,
                  color: "#002018",
                  textTransform: "uppercase",
                }}
              >
                RADIUS
              </Text>
              <Pressable
                onPress={() => setRadiusModalOpen(true)}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  height: 48,
                  borderRadius: 999,
                  borderWidth: 1,
                  borderColor: "#c0c8c4",
                  backgroundColor: "#FFFFFF",
                  paddingHorizontal: 16,
                }}
              >
                <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                  <Compass size={15} color="#707975" />
                  <Text style={{ fontSize: 13.5, fontWeight: "600", color: "#002018" }}>
                    Up to {coverageRadius} km
                  </Text>
                </View>
                <ChevronDown size={15} color="#404945" />
              </Pressable>
            </View>

            {/* GPS Matching Notice */}
            <View
              style={{
                borderRadius: 14,
                borderWidth: 1,
                borderColor: "#c0c8c4",
                backgroundColor: "#f9f9f7",
                paddingHorizontal: 14,
                paddingVertical: 11,
              }}
            >
              <Text style={{ fontSize: 11.5, lineHeight: 17, color: "#404945" }}>
                📍 <Text style={{ fontWeight: "800", color: "#002018" }}>GPS Matching:</Text>{" "}
                Nearby jobs within your chosen radius will match automatically.
              </Text>
            </View>
          </View>
        ) : null}

        {step === 5 ? (
          <View style={{ gap: 18 }}>
            {/* Heading */}
            <View>
              <Text
                style={{
                  fontSize: 23,
                  fontWeight: "800",
                  color: "#002018",
                }}
              >
                CNIC Verification
              </Text>
              <Text
                style={{
                  marginTop: 4,
                  fontSize: 13,
                  lineHeight: 19,
                  color: "#404945",
                }}
              >
                Upload front and back photos of your National Identity Card.
              </Text>
            </View>

            {/* CNIC Number (Optional) */}
            <View>
              <Text
                style={{
                  marginLeft: 4,
                  marginBottom: 6,
                  fontSize: 11,
                  fontWeight: "800",
                  letterSpacing: 0.5,
                  color: "#002018",
                  textTransform: "uppercase",
                }}
              >
                CNIC NUMBER (OPTIONAL)
              </Text>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  height: 48,
                  borderRadius: 999,
                  borderWidth: 1,
                  borderColor: "#c0c8c4",
                  backgroundColor: "#FFFFFF",
                  paddingHorizontal: 16,
                }}
              >
                <CreditCard size={15} color="#707975" style={{ marginRight: 10 }} />
                <TextInput
                  placeholder="e.g. 17301-1234567-1"
                  placeholderTextColor="#707975"
                  value={cnicNumber}
                  onChangeText={setCnicNumber}
                  style={{ flex: 1, fontSize: 13.5, color: "#1a1c1b" }}
                />
              </View>
            </View>

            {/* 2-Column CNIC Upload Boxes */}
            <View style={{ flexDirection: "row", gap: 12 }}>
              {/* CNIC Front */}
              <View style={{ flex: 1, gap: 8 }}>
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 4,
                  }}
                >
                  <Text style={{ fontSize: 12, fontWeight: "800", color: "#002018" }}>
                    CNIC Front <Text style={{ color: "#ba1a1a" }}>*</Text>
                  </Text>
                  <View
                    style={{
                      borderRadius: 999,
                      backgroundColor: "#bbeddc",
                      paddingHorizontal: 7,
                      paddingVertical: 2,
                    }}
                  >
                    <Text style={{ fontSize: 9.5, fontWeight: "700", color: "#00372c" }}>
                      Required
                    </Text>
                  </View>
                </View>

                <Pressable
                  onPress={() => pickAndUpload("cnicFront")}
                  disabled={uploadingField === "cnicFront"}
                  style={{
                    minHeight: 112,
                    borderRadius: 16,
                    borderWidth: 1.5,
                    borderStyle: cnicFrontUrl ? "solid" : "dashed",
                    borderColor: cnicFrontUrl ? "#00372c" : "#c0c8c4",
                    backgroundColor: "#f9f9f7",
                    alignItems: "center",
                    justifyContent: "center",
                    padding: 8,
                    overflow: "hidden",
                  }}
                >
                  {uploadingField === "cnicFront" ? (
                    <ActivityIndicator size="small" color="#00372c" />
                  ) : cnicFrontUrl ? (
                    <Image
                      source={{ uri: cnicFrontUrl }}
                      style={{ width: "100%", height: 96, borderRadius: 10 }}
                      resizeMode="cover"
                    />
                  ) : (
                    <View style={{ alignItems: "center", gap: 4 }}>
                      <Upload size={18} color="#00372c" />
                      <Text
                        style={{
                          fontSize: 12,
                          fontWeight: "700",
                          color: "#00372c",
                          textDecorationLine: "underline",
                          marginTop: 2,
                        }}
                      >
                        Upload Front
                      </Text>
                      <Text style={{ fontSize: 10.5, color: "#707975" }}>Max 5MB</Text>
                    </View>
                  )}
                </Pressable>
              </View>

              {/* CNIC Back */}
              <View style={{ flex: 1, gap: 8 }}>
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 4,
                  }}
                >
                  <Text style={{ fontSize: 12, fontWeight: "800", color: "#002018" }}>
                    CNIC Back <Text style={{ color: "#ba1a1a" }}>*</Text>
                  </Text>
                  <View
                    style={{
                      borderRadius: 999,
                      backgroundColor: "#bbeddc",
                      paddingHorizontal: 7,
                      paddingVertical: 2,
                    }}
                  >
                    <Text style={{ fontSize: 9.5, fontWeight: "700", color: "#00372c" }}>
                      Required
                    </Text>
                  </View>
                </View>

                <Pressable
                  onPress={() => pickAndUpload("cnicBack")}
                  disabled={uploadingField === "cnicBack"}
                  style={{
                    minHeight: 112,
                    borderRadius: 16,
                    borderWidth: 1.5,
                    borderStyle: cnicBackUrl ? "solid" : "dashed",
                    borderColor: cnicBackUrl ? "#00372c" : "#c0c8c4",
                    backgroundColor: "#f9f9f7",
                    alignItems: "center",
                    justifyContent: "center",
                    padding: 8,
                    overflow: "hidden",
                  }}
                >
                  {uploadingField === "cnicBack" ? (
                    <ActivityIndicator size="small" color="#00372c" />
                  ) : cnicBackUrl ? (
                    <Image
                      source={{ uri: cnicBackUrl }}
                      style={{ width: "100%", height: 96, borderRadius: 10 }}
                      resizeMode="cover"
                    />
                  ) : (
                    <View style={{ alignItems: "center", gap: 4 }}>
                      <Upload size={18} color="#00372c" />
                      <Text
                        style={{
                          fontSize: 12,
                          fontWeight: "700",
                          color: "#00372c",
                          textDecorationLine: "underline",
                          marginTop: 2,
                        }}
                      >
                        Upload Back
                      </Text>
                      <Text style={{ fontSize: 10.5, color: "#707975" }}>Max 5MB</Text>
                    </View>
                  )}
                </Pressable>
              </View>
            </View>
          </View>
        ) : null}

        {step === 6 ? (
          <View style={{ gap: 8 }}>
            {/* Header Row */}
            <View>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "flex-start",
                  justifyContent: "space-between",
                  gap: 8,
                }}
              >
                <View style={{ flex: 1 }}>
                  <Text
                    style={{
                      fontSize: 10.5,
                      fontWeight: "800",
                      letterSpacing: 0.9,
                      color: "#00372c",
                      textTransform: "uppercase",
                    }}
                  >
                    VERIFICATION REVIEW
                  </Text>
                  <Text
                    style={{
                      marginTop: 2,
                      fontSize: 20,
                      fontWeight: "800",
                      color: "#002018",
                    }}
                  >
                    Review your profile
                  </Text>
                </View>

                <View
                  style={{
                    borderRadius: 999,
                    borderWidth: 1,
                    borderColor: "rgba(15, 118, 110, 0.22)",
                    backgroundColor: "#bbeddc",
                    paddingHorizontal: 10,
                    paddingVertical: 3,
                    marginTop: 2,
                  }}
                >
                  <Text style={{ fontSize: 10.5, fontWeight: "700", color: "#00372c" }}>
                    Final Step
                  </Text>
                </View>
              </View>
              <Text
                style={{
                  marginTop: 2,
                  fontSize: 11.5,
                  lineHeight: 16,
                  color: "#404945",
                }}
              >
                Please check your details before submitting for admin verification.
              </Text>
            </View>

            {/* Card 0: Personal Info */}
            <View
              style={{
                borderRadius: 14,
                borderWidth: 1,
                borderColor: "#c0c8c4",
                backgroundColor: "#FFFFFF",
                paddingHorizontal: 12,
                paddingVertical: 8,
                gap: 5,
              }}
            >
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                  <User size={13} color="#00372c" />
                  <Text style={{ fontSize: 12, fontWeight: "800", color: "#002018" }}>
                    Personal Info
                  </Text>
                </View>
                <Pressable onPress={() => setStep(1)} hitSlop={6}>
                  <Text style={{ fontSize: 11, fontWeight: "700", color: "#00372c" }}>
                    [Edit]
                  </Text>
                </Pressable>
              </View>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <Avatar
                  uri={resolveWorkerMediaUrl(avatarUrl)}
                  name={fullName || "Pro"}
                  size={34}
                />
                <View style={{ flex: 1 }}>
                  <Text
                    numberOfLines={1}
                    style={{ fontSize: 12, fontWeight: "800", color: "#002018" }}
                  >
                    {fullName || "Worker"}
                  </Text>
                  <Text
                    style={{
                      fontSize: 10.5,
                      fontWeight: "700",
                      color: avatarUrl ? "#00372c" : "#707975",
                    }}
                  >
                    {avatarUrl ? "✓ Photo Attached" : "No Photo"}
                  </Text>
                </View>
              </View>
              <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 8 }}>
                <Text style={{ fontSize: 11, color: "#404945" }}>Phone:</Text>
                <Text style={{ fontSize: 11, fontWeight: "700", color: "#002018" }}>
                  +92 {displayPhone}
                </Text>
              </View>
              <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 8 }}>
                <Text style={{ fontSize: 11, color: "#404945" }}>City:</Text>
                <Text style={{ fontSize: 11, fontWeight: "700", color: "#002018" }}>
                  {city}
                </Text>
              </View>
            </View>

            {/* Card 1: Selected Services */}
            <View
              style={{
                borderRadius: 14,
                borderWidth: 1,
                borderColor: "#c0c8c4",
                backgroundColor: "#FFFFFF",
                paddingHorizontal: 13,
                paddingVertical: 10,
                gap: 7,
              }}
            >
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                  <Wrench size={13} color="#00372c" />
                  <Text style={{ fontSize: 12.5, fontWeight: "800", color: "#002018" }}>
                    Selected Services ({selectedSkills.length})
                  </Text>
                </View>
                <Pressable onPress={() => setStep(2)} hitSlop={6}>
                  <Text style={{ fontSize: 11.5, fontWeight: "700", color: "#00372c" }}>
                    [Edit]
                  </Text>
                </Pressable>
              </View>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                {selectedSkills.map((s) => (
                  <View
                    key={s}
                    style={{
                      borderRadius: 999,
                      backgroundColor: "#bbeddc",
                      paddingHorizontal: 10,
                      paddingVertical: 3,
                    }}
                  >
                    <Text style={{ fontSize: 11, fontWeight: "700", color: "#00372c" }}>
                      {s}
                    </Text>
                  </View>
                ))}
              </View>
            </View>

            {/* Card 2: Experience */}
            <View
              style={{
                borderRadius: 14,
                borderWidth: 1,
                borderColor: "#c0c8c4",
                backgroundColor: "#FFFFFF",
                paddingHorizontal: 13,
                paddingVertical: 10,
                gap: 5,
              }}
            >
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  marginBottom: 2,
                }}
              >
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                  <Award size={13} color="#00372c" />
                  <Text style={{ fontSize: 12.5, fontWeight: "800", color: "#002018" }}>
                    Experience
                  </Text>
                </View>
                <Pressable onPress={() => setStep(3)} hitSlop={6}>
                  <Text style={{ fontSize: 11.5, fontWeight: "700", color: "#00372c" }}>
                    [Edit]
                  </Text>
                </Pressable>
              </View>
              <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 8 }}>
                <Text style={{ fontSize: 11.5, color: "#404945" }}>Trade Experience:</Text>
                <Text style={{ fontSize: 11.5, fontWeight: "700", color: "#002018" }}>
                  {(() => {
                    const matched = EXP_OPTIONS.find((o) =>
                      isExpBucketSelected(experienceYears, o.value)
                    );
                    return matched ? `${matched.label} (${matched.sub})` : `${experienceYears} yrs`;
                  })()}
                </Text>
              </View>
              <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 8 }}>
                <Text style={{ fontSize: 11.5, color: "#404945" }}>Certificate:</Text>
                <Text style={{ fontSize: 11.5, fontWeight: "700", color: "#00372c" }}>
                  {certificateUrl ? "✓ Attached" : "Not Attached"}
                </Text>
              </View>
            </View>

            {/* Card 3: Service Coverage */}
            <View
              style={{
                borderRadius: 14,
                borderWidth: 1,
                borderColor: "#c0c8c4",
                backgroundColor: "#FFFFFF",
                paddingHorizontal: 13,
                paddingVertical: 10,
                gap: 5,
              }}
            >
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  marginBottom: 2,
                }}
              >
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                  <MapPin size={13} color="#00372c" />
                  <Text style={{ fontSize: 12.5, fontWeight: "800", color: "#002018" }}>
                    Service Coverage
                  </Text>
                </View>
                <Pressable onPress={() => setStep(4)} hitSlop={6}>
                  <Text style={{ fontSize: 11.5, fontWeight: "700", color: "#00372c" }}>
                    [Edit]
                  </Text>
                </Pressable>
              </View>
              <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 8 }}>
                <Text style={{ fontSize: 11.5, color: "#404945" }}>Service Areas:</Text>
                <Text
                  numberOfLines={1}
                  style={{
                    flex: 1,
                    textAlign: "right",
                    fontSize: 11.5,
                    fontWeight: "700",
                    color: "#002018",
                  }}
                >
                  {selectedAreas.join(", ")}
                </Text>
              </View>
              <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 8 }}>
                <Text style={{ fontSize: 11.5, color: "#404945" }}>Radius:</Text>
                <Text style={{ fontSize: 11.5, fontWeight: "700", color: "#002018" }}>
                  Up to {coverageRadius} km
                </Text>
              </View>
            </View>

            {/* Card 4: NADRA CNIC */}
            <View
              style={{
                borderRadius: 14,
                borderWidth: 1,
                borderColor: "#c0c8c4",
                backgroundColor: "#FFFFFF",
                paddingHorizontal: 13,
                paddingVertical: 10,
                gap: 5,
              }}
            >
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  marginBottom: 2,
                }}
              >
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                  <CreditCard size={13} color="#00372c" />
                  <Text style={{ fontSize: 12.5, fontWeight: "800", color: "#002018" }}>
                    NADRA CNIC
                  </Text>
                </View>
                <Pressable onPress={() => setStep(5)} hitSlop={6}>
                  <Text style={{ fontSize: 11.5, fontWeight: "700", color: "#00372c" }}>
                    [Edit]
                  </Text>
                </Pressable>
              </View>
              <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 8 }}>
                <Text style={{ fontSize: 11.5, color: "#404945" }}>CNIC Front (*):</Text>
                <Text
                  style={{
                    fontSize: 11.5,
                    fontWeight: "700",
                    color: cnicFrontUrl ? "#00372c" : "#ba1a1a",
                  }}
                >
                  {cnicFrontUrl ? "✓ Attached" : "Missing"}
                </Text>
              </View>
              <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 8 }}>
                <Text style={{ fontSize: 11.5, color: "#404945" }}>CNIC Back (*):</Text>
                <Text
                  style={{
                    fontSize: 11.5,
                    fontWeight: "700",
                    color: cnicBackUrl ? "#00372c" : "#ba1a1a",
                  }}
                >
                  {cnicBackUrl ? "✓ Attached" : "Missing"}
                </Text>
              </View>
            </View>
          </View>
        ) : null}

        </View>
      </ScrollView>

      {/* Fixed Non-Scrolling Bottom Footer */}
      <View
        style={{
          gap: 10,
          paddingHorizontal: 20,
          paddingTop: 10,
          paddingBottom: 14,
          backgroundColor: "#FFFFFF",
        }}
      >
          {error ? (
            <View className="flex-row items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3">
              <AlertCircle size={16} color="#ba1a1a" />
              <Text className="flex-1 text-xs font-medium text-rose-700">{error}</Text>
            </View>
          ) : null}

          <View style={{ flexDirection: "row", gap: 10 }}>
            {step > 1 ? (
              <Pressable
                onPress={() => setStep((s) => Math.max(1, s - 1))}
                style={{
                  flex: 0.72,
                  height: 50,
                  borderRadius: 999,
                  borderWidth: 1,
                  borderColor: "#c0c8c4",
                  backgroundColor: "#FFFFFF",
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 5,
                  paddingHorizontal: 12,
                }}
              >
                <ArrowLeft size={15} color="#002018" />
                <Text
                  numberOfLines={1}
                  style={{ fontSize: 13.5, fontWeight: "700", color: "#002018" }}
                >
                  Back
                </Text>
              </Pressable>
            ) : null}

            {step < 6 ? (
              <Pressable
                onPress={handleNext}
                disabled={uploadingField !== null}
                style={{
                  flex: 1.5,
                  height: 50,
                  borderRadius: 999,
                  backgroundColor: "#00372c",
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 6,
                  paddingHorizontal: 14,
                  opacity: uploadingField !== null ? 0.6 : 1,
                  shadowColor: "#002018",
                  shadowOffset: { width: 0, height: 4 },
                  shadowOpacity: 0.2,
                  shadowRadius: 8,
                  elevation: 4,
                }}
              >
                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.85}
                  style={{ fontSize: 13.5, fontWeight: "700", color: "#FFFFFF" }}
                >
                  {step === 1
                    ? "Continue to Skills"
                    : step === 2
                    ? "Continue to Experience"
                    : step === 3
                    ? "Continue to Service Areas"
                    : step === 4
                    ? "Continue to Documents"
                    : "Continue"}
                </Text>
                {step !== 5 ? <ArrowRight size={15} color="#FFFFFF" /> : null}
              </Pressable>
            ) : (
              <Pressable
                onPress={handleSubmit}
                disabled={saving}
                style={{
                  flex: 1.5,
                  height: 52,
                  borderRadius: 999,
                  backgroundColor: "#00372c",
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 8,
                  opacity: saving ? 0.7 : 1,
                  shadowColor: "#002018",
                  shadowOffset: { width: 0, height: 4 },
                  shadowOpacity: 0.2,
                  shadowRadius: 8,
                  elevation: 4,
                }}
              >
                {saving ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <FileCheck2 size={16} color="#FFFFFF" />
                    <Text style={{ fontSize: 14.5, fontWeight: "700", color: "#FFFFFF" }}>
                      Submit Profile
                    </Text>
                  </>
                )}
              </Pressable>
            )}
          </View>
        </View>

      {/* City Picker Modal */}
      <Modal
        visible={cityModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setCityModalOpen(false)}
      >
        <Pressable
          onPress={() => setCityModalOpen(false)}
          style={{
            flex: 1,
            justifyContent: "center",
            alignItems: "center",
            backgroundColor: "rgba(15, 23, 42, 0.5)",
            paddingHorizontal: 24,
          }}
        >
          <View
            style={{
              width: "100%",
              maxWidth: 320,
              borderRadius: 20,
              backgroundColor: "#FFFFFF",
              padding: 16,
              gap: 6,
            }}
          >
            <Text
              style={{
                fontSize: 14,
                fontWeight: "800",
                color: "#002018",
                marginBottom: 6,
              }}
            >
              Select City
            </Text>
            {CITIES.map((c) => {
              const selected = city === c;
              return (
                <Pressable
                  key={c}
                  onPress={() => {
                    setCity(c);
                    setCityModalOpen(false);
                  }}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "space-between",
                    borderRadius: 12,
                    paddingHorizontal: 12,
                    paddingVertical: 10,
                    backgroundColor: selected ? "#bbeddc" : "#FFFFFF",
                  }}
                >
                  <Text
                    style={{
                      fontSize: 13.5,
                      fontWeight: selected ? "700" : "500",
                      color: selected ? "#00372c" : "#002018",
                    }}
                  >
                    {c}
                  </Text>
                  {selected ? <Check size={16} color="#00372c" /> : null}
                </Pressable>
              );
            })}
          </View>
        </Pressable>
      </Modal>
      {/* Radius Picker Modal */}
      <Modal
        visible={radiusModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setRadiusModalOpen(false)}
      >
        <Pressable
          onPress={() => setRadiusModalOpen(false)}
          style={{
            flex: 1,
            justifyContent: "center",
            alignItems: "center",
            backgroundColor: "rgba(15, 23, 42, 0.5)",
            paddingHorizontal: 24,
          }}
        >
          <View
            style={{
              width: "100%",
              maxWidth: 320,
              borderRadius: 20,
              backgroundColor: "#FFFFFF",
              padding: 16,
              gap: 6,
            }}
          >
            <Text
              style={{
                fontSize: 14,
                fontWeight: "800",
                color: "#002018",
                marginBottom: 6,
              }}
            >
              Select Coverage Radius
            </Text>
            {RADIUS_OPTIONS.map((r) => {
              const selected = coverageRadius === r;
              return (
                <Pressable
                  key={r}
                  onPress={() => {
                    setCoverageRadius(r);
                    setRadiusModalOpen(false);
                  }}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "space-between",
                    borderRadius: 12,
                    paddingHorizontal: 12,
                    paddingVertical: 10,
                    backgroundColor: selected ? "#bbeddc" : "#FFFFFF",
                  }}
                >
                  <Text
                    style={{
                      fontSize: 13.5,
                      fontWeight: selected ? "700" : "500",
                      color: selected ? "#00372c" : "#002018",
                    }}
                  >
                    Up to {r} km
                  </Text>
                  {selected ? <Check size={16} color="#00372c" /> : null}
                </Pressable>
              );
            })}
          </View>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}
