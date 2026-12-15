import React, { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import * as ImagePicker from "expo-image-picker";
import * as SecureStore from "expo-secure-store";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Camera,
  CheckCircle2,
  FileCheck2,
  MapPin,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Wrench,
} from "lucide-react-native";
import { ActivityIndicator, Image, Pressable, ScrollView, Text, View } from "react-native";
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
  "Saddar",
  "Cantt",
  "Gulbahar",
  "Warsak Road",
  "Ring Road",
  "Dalazak Road",
  "Charsadda Road",
  "Kohat Road",
  "Board Bazaar",
  "Tehkal",
  "Regi Model Town",
  "DHA Peshawar",
  "Bahria Town Peshawar",
];

const CITIES = ["Peshawar", "Islamabad", "Rawalpindi", "Lahore", "Karachi", "Mardan", "Abbottabad"];

const STEP_LABELS = [
  "Personal",
  "Skills",
  "Experience",
  "Areas",
  "Documents",
  "Review",
];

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
  const [coverageRadius, setCoverageRadius] = useState("15");

  // Step 5: Documents
  const [cnicFrontUrl, setCnicFrontUrl] = useState<string | undefined>();
  const [cnicBackUrl, setCnicBackUrl] = useState<string | undefined>();
  const [cnicNumber, setCnicNumber] = useState("");

  const [uploadingField, setUploadingField] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { data: workerMe, isLoading: loadingProfile } = useQuery({
    queryKey: ["worker", "me"],
    queryFn: fetchWorkerMe,
  });

  const { data: categories = [] } = useQuery({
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
      <SafeAreaView className="flex-1 items-center justify-center bg-[#F8FAFC]" edges={["top"]}>
        <ActivityIndicator size="large" color="#0F8B8D" />
      </SafeAreaView>
    );
  }

  if (submitted) {
    return (
      <SafeAreaView className="flex-1 bg-[#F8FAFC]" edges={["top"]}>
        <View className="flex-1 items-center justify-center p-6">
          <Card className="w-full items-center gap-4 p-6">
            <View className="h-16 w-16 items-center justify-center rounded-full bg-emerald-100">
              <CheckCircle2 size={36} color="#16A34A" />
            </View>
            <Text className="text-center text-xl font-extrabold text-[#123B5D]">
              Application Submitted!
            </Text>
            <Text className="text-center text-xs leading-5 text-slate-500">
              Our operations team is reviewing your CNIC and skill profile. Verification
              usually completes within 24 hours.
            </Text>
            <Button
              size="lg"
              className="w-full"
              onPress={() => router.replace("/(worker)/verification-status")}
            >
              Track Verification Status
            </Button>
          </Card>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-[#F8FAFC]" edges={["top"]}>
      <ScreenHeader
        title="Worker Onboarding"
        subtitle={`Step ${step} of 6 · ${STEP_LABELS[step - 1]}`}
        showBack={isEditMode}
      />

      {/* Step Progress Bar */}
      <View className="bg-white px-4 pb-3 pt-1 border-b border-slate-100">
        <View className="flex-row gap-1.5">
          {STEP_LABELS.map((label, idx) => {
            const num = idx + 1;
            const active = num === step;
            const done = num < step;
            return (
              <View key={label} className="flex-1 gap-1">
                <View
                  className={`h-1.5 rounded-full ${
                    done ? "bg-[#16A34A]" : active ? "bg-[#0F8B8D]" : "bg-slate-200"
                  }`}
                />
                <Text
                  numberOfLines={1}
                  className={`text-center text-[10px] font-bold ${
                    active ? "text-[#0F8B8D]" : done ? "text-[#16A34A]" : "text-slate-400"
                  }`}
                >
                  {label}
                </Text>
              </View>
            );
          })}
        </View>
      </View>

      <ScrollView contentContainerClassName="p-4 gap-4 pb-10">
        {step === 1 ? (
          <Card className="gap-4">
            <View className="flex-row items-center gap-3">
              <Avatar uri={resolveWorkerMediaUrl(avatarUrl)} name={fullName || "Pro"} size={60} />
              <View className="flex-1 gap-1">
                <Text className="text-sm font-extrabold text-[#123B5D]">
                  Profile Photo
                </Text>
                <Text className="text-xs text-slate-500">
                  Clear face photo helps customers trust your visit
                </Text>
                <Button
                  size="sm"
                  variant="outline"
                  loading={uploadingField === "avatar"}
                  onPress={() => pickAndUpload("avatar")}
                  className="self-start mt-1"
                >
                  <Camera size={14} color="#0F766E" />
                  <Text className="text-xs font-bold text-teal">
                    {avatarUrl ? "Change Photo" : "Upload Photo"}
                  </Text>
                </Button>
              </View>
            </View>

            <Input
              label="Full Name (as on CNIC)"
              placeholder="e.g. Muhammad Tariq"
              value={fullName}
              onChangeText={setFullName}
            />
            <Input label="Phone Number" value={phone} editable={false} />
            <Input
              label="Email Address"
              placeholder="worker@example.com"
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
            />
            <View className="gap-1.5">
              <Text className="text-xs font-bold text-[#123B5D]">City</Text>
              <View className="flex-row flex-wrap gap-2">
                {CITIES.map((c) => {
                  const active = city === c;
                  return (
                    <Pressable
                      key={c}
                      onPress={() => setCity(c)}
                      className={`rounded-full border px-3 py-1.5 ${
                        active
                          ? "border-[#0F8B8D] bg-[#0F8B8D]"
                          : "border-slate-200 bg-white"
                      }`}
                    >
                      <Text
                        className={`text-xs font-bold ${
                          active ? "text-white" : "text-slate-700"
                        }`}
                      >
                        {c}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </Card>
        ) : null}

        {step === 2 ? (
          <Card className="gap-3">
            <View className="flex-row items-center gap-2">
              <Wrench size={18} color="#0F8B8D" />
              <Text className="text-base font-extrabold text-[#123B5D]">
                Select Your Trade & Skills
              </Text>
            </View>
            <Text className="text-xs text-slate-500">
              Choose all categories you are qualified to work on.
            </Text>
            <View className="flex-row flex-wrap gap-2 pt-1">
              {(categories.length > 0
                ? categories
                : [
                    { id: "plumbing", name: "Plumbing" },
                    { id: "electrical", name: "Electrical" },
                    { id: "ac-repair", name: "AC Repair" },
                    { id: "carpentry", name: "Carpentry" },
                    { id: "painting", name: "Painting" },
                    { id: "appliance", name: "Appliance Repair" },
                  ]
              ).map((cat) => {
                const active = selectedSkills.includes(cat.name);
                return (
                  <Pressable
                    key={cat.id}
                    onPress={() => toggleSkill(cat.name)}
                    className={`rounded-xl border px-3.5 py-2.5 ${
                      active
                        ? "border-[#0F8B8D] bg-[#0F8B8D]/10"
                        : "border-slate-200 bg-white"
                    }`}
                  >
                    <Text
                      className={`text-xs font-bold ${
                        active ? "text-[#0F8B8D]" : "text-slate-700"
                      }`}
                    >
                      {active ? "✓ " : ""}
                      {cat.name}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </Card>
        ) : null}

        {step === 3 ? (
          <Card className="gap-4">
            <View className="flex-row items-center gap-2">
              <Sparkles size={18} color="#0F8B8D" />
              <Text className="text-base font-extrabold text-[#123B5D]">
                Experience & Bio
              </Text>
            </View>
            <Input
              label="Years of Experience"
              placeholder="e.g. 5"
              keyboardType="number-pad"
              value={experienceYears}
              onChangeText={setExperienceYears}
            />
            <Input
              label="Professional Bio (min 10 chars)"
              placeholder="Describe your tools, specialties, and work history..."
              multiline
              value={bio}
              onChangeText={setBio}
            />
            <View className="gap-2">
              <Text className="text-xs font-bold text-[#123B5D]">
                Trade Certificate (Optional)
              </Text>
              <Button
                variant="outline"
                loading={uploadingField === "certificate"}
                onPress={() => pickAndUpload("certificate")}
              >
                <FileCheck2 size={16} color="#0F766E" />
                <Text className="text-xs font-bold text-teal">
                  {certificateUrl ? "Certificate Uploaded ✓" : "Upload Certificate"}
                </Text>
              </Button>
            </View>
          </Card>
        ) : null}

        {step === 4 ? (
          <Card className="gap-4">
            <View className="flex-row items-center gap-2">
              <MapPin size={18} color="#0F8B8D" />
              <Text className="text-base font-extrabold text-[#123B5D]">
                Service Areas & Coverage
              </Text>
            </View>
            <View className="flex-row flex-wrap gap-2">
              {PESHAWAR_AREAS.map((area) => {
                const active = selectedAreas.includes(area);
                return (
                  <Pressable
                    key={area}
                    onPress={() => toggleArea(area)}
                    className={`rounded-full border px-3 py-1.5 ${
                      active
                        ? "border-[#0F8B8D] bg-[#0F8B8D]"
                        : "border-slate-200 bg-white"
                    }`}
                  >
                    <Text
                      className={`text-xs font-bold ${
                        active ? "text-white" : "text-slate-700"
                      }`}
                    >
                      {area}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <Input
              label="Primary Workshop / Base Address"
              placeholder="Shop # / Street / Sector"
              value={primaryAddress}
              onChangeText={setPrimaryAddress}
            />
            <Input
              label="Coverage Radius (km)"
              keyboardType="number-pad"
              value={coverageRadius}
              onChangeText={setCoverageRadius}
            />
          </Card>
        ) : null}

        {step === 5 ? (
          <Card className="gap-4">
            <View className="flex-row items-center gap-2">
              <ShieldCheck size={18} color="#0F8B8D" />
              <Text className="text-base font-extrabold text-[#123B5D]">
                CNIC Identity Verification
              </Text>
            </View>
            <Input
              label="CNIC Number (Optional)"
              placeholder="17301-1234567-1"
              value={cnicNumber}
              onChangeText={setCnicNumber}
            />

            <View className="gap-2">
              <Text className="text-xs font-bold text-[#123B5D]">
                CNIC Front Photo *
              </Text>
              {cnicFrontUrl ? (
                <Image
                  source={{ uri: cnicFrontUrl }}
                  className="h-36 w-full rounded-xl border border-slate-200"
                  resizeMode="cover"
                />
              ) : null}
              <Button
                variant="outline"
                loading={uploadingField === "cnicFront"}
                onPress={() => pickAndUpload("cnicFront")}
              >
                <Camera size={16} color="#0F766E" />
                <Text className="text-xs font-bold text-teal">
                  {cnicFrontUrl ? "Replace CNIC Front ✓" : "Upload CNIC Front"}
                </Text>
              </Button>
            </View>

            <View className="gap-2">
              <Text className="text-xs font-bold text-[#123B5D]">
                CNIC Back Photo *
              </Text>
              {cnicBackUrl ? (
                <Image
                  source={{ uri: cnicBackUrl }}
                  className="h-36 w-full rounded-xl border border-slate-200"
                  resizeMode="cover"
                />
              ) : null}
              <Button
                variant="outline"
                loading={uploadingField === "cnicBack"}
                onPress={() => pickAndUpload("cnicBack")}
              >
                <Camera size={16} color="#0F766E" />
                <Text className="text-xs font-bold text-teal">
                  {cnicBackUrl ? "Replace CNIC Back ✓" : "Upload CNIC Back"}
                </Text>
              </Button>
            </View>
          </Card>
        ) : null}

        {step === 6 ? (
          <Card className="gap-3">
            <View className="flex-row items-center gap-2">
              <UserCheck size={18} color="#0F8B8D" />
              <Text className="text-base font-extrabold text-[#123B5D]">
                Review & Submit
              </Text>
            </View>
            <View className="rounded-xl bg-slate-50 p-3 gap-1.5">
              <Text className="text-xs text-slate-500">Full Name</Text>
              <Text className="text-sm font-bold text-[#123B5D]">{fullName}</Text>
              <Text className="text-xs text-slate-500 mt-1">City & Experience</Text>
              <Text className="text-sm font-bold text-[#123B5D]">
                {city} · {experienceYears} yrs
              </Text>
              <Text className="text-xs text-slate-500 mt-1">Skills</Text>
              <View className="flex-row flex-wrap gap-1.5">
                {selectedSkills.map((s) => (
                  <Badge key={s} label={s} tone="teal" />
                ))}
              </View>
              <Text className="text-xs text-slate-500 mt-1">Service Areas</Text>
              <Text className="text-xs font-semibold text-slate-700">
                {selectedAreas.join(", ")}
              </Text>
              <Text className="text-xs text-slate-500 mt-1">Documents</Text>
              <Text className="text-xs font-semibold text-emerald-700">
                CNIC Front ✓ · CNIC Back ✓{certificateUrl ? " · Certificate ✓" : ""}
              </Text>
            </View>
          </Card>
        ) : null}

        {error ? (
          <View className="flex-row items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3">
            <AlertCircle size={16} color="#DC2626" />
            <Text className="flex-1 text-xs font-medium text-rose-700">{error}</Text>
          </View>
        ) : null}

        <View className="flex-row gap-3">
          {step > 1 ? (
            <Button
              variant="outline"
              onPress={() => setStep((s) => Math.max(1, s - 1))}
              className="flex-1"
            >
              <ArrowLeft size={16} color="#123B5D" />
              <Text className="text-xs font-bold text-[#123B5D]">Back</Text>
            </Button>
          ) : null}

          {step < 6 ? (
            <Button
              onPress={handleNext}
              disabled={uploadingField !== null}
              className="flex-1"
            >
              <Text className="text-xs font-bold text-white">Continue</Text>
              <ArrowRight size={16} color="#FFFFFF" />
            </Button>
          ) : (
            <Button loading={saving} onPress={handleSubmit} className="flex-1">
              Submit for Verification
            </Button>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
