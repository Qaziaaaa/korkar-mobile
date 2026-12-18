import React, { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import * as ImagePicker from "expo-image-picker";
import * as Location from "expo-location";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BrickWall,
  Briefcase,
  Bug,
  Calendar,
  Cctv,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Droplets,
  Edit2,
  Flame,
  Hammer,
  Home,
  Layers,
  MapPin,
  PaintRoller,
  PlugZap,
  Plus,
  Search,
  ShieldCheck,
  Snowflake,
  Sparkles,
  Sprout,
  Sun,
  Trash2,
  Truck,
  Upload,
  Volume2,
  Wrench,
  X,
  Zap,
} from "lucide-react-native";
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import MapView, { Marker } from "react-native-maps";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { ImmediateJobSearchingScreen } from "@/components/customer/immediate-job-searching-screen";
import { JobPostedSuccessModal } from "@/components/customer/job-posted-success-modal";
import { VoiceNotePlayer, VoiceNoteRecorder } from "@/components/shared/voice-note";
import {
  createCustomerJob,
  fetchCategories,
  uploadMobileFile,
} from "@/features/customer/customer-api";
import { http } from "@/lib/api-client";
import { getAccessToken } from "@/lib/auth-storage";
import {
  clearActiveAsapJob,
  clearPostJobDraft,
  getActiveAsapJob,
  getPostJobDraft,
  saveActiveAsapJob,
  savePostJobDraft,
} from "@/lib/post-job-draft";
import { unwrapRows } from "@/lib/unwrap-rows";

type WizardStep = 1 | 2 | 3 | 4;

interface SavedAddressItem {
  id: string;
  label?: string;
  area?: string;
  address?: string;
  fullAddress?: string;
  landmark?: string;
  latitude?: number;
  longitude?: number;
  isDefault?: boolean;
}

const STEPS: { step: WizardStep; label: string }[] = [
  { step: 1, label: "1. Service" },
  { step: 2, label: "2. Details" },
  { step: 3, label: "3. Schedule" },
  { step: 4, label: "4. Review" },
];

const POPULAR_SEARCH_TAGS = [
  { label: "⚡ AC Service", category: "ac" },
  { label: "🔧 Plumbing Repair", category: "plumb" },
  { label: "💡 Electrician Visit", category: "electr" },
  { label: "🪑 Carpenter Service", category: "carpent" },
  { label: "☀️ Solar & UPS", category: "solar" },
];

const FALLBACK_AREAS = [
  "Central District",
  "University Town",
  "Hayatabad Phase 1-3",
  "Hayatabad Phase 4-7",
  "Saddar & Cantt",
  "Gulbahar & City Area",
  "Warsak Road Sector",
  "Ring Road Belt",
  "DHA Phase 1",
  "Model Town",
  "Kohat Road Belt",
  "Dalazak Road",
  "Charsadda Road",
  "Board Bazaar",
];

const TIME_WINDOWS = [
  { id: "morning", label: "Morning", time: "8:00 AM – 12:00 PM" },
  { id: "afternoon", label: "Afternoon", time: "12:00 PM – 4:00 PM" },
  { id: "evening", label: "Evening", time: "4:00 PM – 8:00 PM" },
  { id: "specific", label: "Specific time", time: "Exact time" },
];

function getCategoryMeta(name: string) {
  const n = name.toLowerCase();
  if (n.includes("plumb") || n.includes("geyser")) {
    return {
      subtitle: "Pipes, Sanitary & Leaks",
      Icon: Droplets,
      iconColor: "#2563EB",
      iconBg: "#EFF6FF",
    };
  }
  if (n.includes("electr")) {
    return {
      subtitle: "Wiring, DB & Short Circuits",
      Icon: PlugZap,
      iconColor: "#D97706",
      iconBg: "#FFFBEB",
    };
  }
  if (n.includes("ac") || n.includes("refriger")) {
    return {
      subtitle: "Inverter Gas & Servicing",
      Icon: Snowflake,
      iconColor: "#0F8B8D",
      iconBg: "#F0FDFA",
    };
  }
  if (n.includes("carpent")) {
    return {
      subtitle: "Doors, Furniture & Locks",
      Icon: Hammer,
      iconColor: "#EA580C",
      iconBg: "#FFF7ED",
    };
  }
  if (n.includes("paint")) {
    return {
      subtitle: "Interior, Wall Putty & Polish",
      Icon: PaintRoller,
      iconColor: "#9333EA",
      iconBg: "#FAF5FF",
    };
  }
  if (n.includes("clean")) {
    return {
      subtitle: "Deep Cleaning & Sofas",
      Icon: Sparkles,
      iconColor: "#059669",
      iconBg: "#ECFDF5",
    };
  }
  if (n.includes("solar") || n.includes("ups")) {
    return {
      subtitle: "Solar Panels, Inverters & Batteries",
      Icon: Sun,
      iconColor: "#CA8A04",
      iconBg: "#FEFCE8",
    };
  }
  if (n.includes("mason") || n.includes("mistr")) {
    return {
      subtitle: "Tiles, Marble & Civil Repair",
      Icon: BrickWall,
      iconColor: "#E11D48",
      iconBg: "#FFF1F2",
    };
  }
  if (n.includes("cctv") || n.includes("security")) {
    return {
      subtitle: "Cameras, DVR & Smart Locks",
      Icon: Cctv,
      iconColor: "#4F46E5",
      iconBg: "#EEF2FF",
    };
  }
  if (n.includes("weld")) {
    return {
      subtitle: "Steel Gates, Grills & Fabrication",
      Icon: Flame,
      iconColor: "#DC2626",
      iconBg: "#FEF2F2",
    };
  }
  if (n.includes("garden") || n.includes("mali")) {
    return {
      subtitle: "Lawn Care, Pruning & Landscaping",
      Icon: Sprout,
      iconColor: "#16A34A",
      iconBg: "#F0FDF4",
    };
  }
  if (n.includes("pest")) {
    return {
      subtitle: "Termite, Dengue & Fumigation",
      Icon: Bug,
      iconColor: "#65A30D",
      iconBg: "#F7FEE7",
    };
  }
  if (n.includes("mover") || n.includes("packer")) {
    return {
      subtitle: "Home Shifting, Packing & Loading",
      Icon: Truck,
      iconColor: "#0284C7",
      iconBg: "#F0F9FF",
    };
  }
  if (n.includes("handyman") || n.includes("general")) {
    return {
      subtitle: "Drilling, Hangings & Small Repairs",
      Icon: Wrench,
      iconColor: "#0D9488",
      iconBg: "#F0FDFA",
    };
  }
  return {
    subtitle: `${name || "Home"} Services & Repair`,
    Icon: Briefcase,
    iconColor: "#0F8B8D",
    iconBg: "#F0FDFA",
  };
}

function getCommonIssues(catName: string): string[] {
  const n = catName.toLowerCase();
  if (n.includes("plumb")) {
    return [
      "Pipe leaking",
      "Sink / Drain blocked",
      "Tap replacement",
      "Geyser installation",
      "Water motor issue",
    ];
  }
  if (n.includes("electr")) {
    return [
      "Short circuit / Breaker trip",
      "UPS wiring",
      "Switchboard repair",
      "Ceiling fan installation",
      "New light point",
    ];
  }
  if (n.includes("ac") || n.includes("refriger")) {
    return [
      "AC not cooling",
      "AC gas refill",
      "AC master service",
      "Water leaking from indoor unit",
      "Compressor check",
    ];
  }
  if (n.includes("carpent")) {
    return [
      "Door lock repair",
      "Cabinet hinge fix",
      "Wardrobe repair",
      "Wooden door alignment",
    ];
  }
  if (n.includes("paint")) {
    return [
      "Room wall painting",
      "Dampness / Seepage putty",
      "Door polish",
      "Ceiling touch-up",
    ];
  }
  if (n.includes("clean")) {
    return [
      "Deep home cleaning",
      "Sofa shampooing",
      "Water tank cleaning",
      "Bathroom deep clean",
    ];
  }
  return ["General inspection", "Repair / Maintenance", "New installation"];
}

function toLocalDateString(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function buildPreferredVisitTime(dateStr: string, slot: string): string | undefined {
  if (!dateStr) return undefined;
  let hours = 10;
  let minutes = 0;
  if (slot.includes("12:00 PM")) {
    hours = 12;
  } else if (slot.includes("4:00 PM")) {
    hours = 16;
  } else {
    const match = slot.match(/(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
    if (match) {
      hours = Number(match[1]);
      minutes = Number(match[2]);
      const mer = (match[3] || "").toUpperCase();
      if (mer === "PM" && hours < 12) hours += 12;
      if (mer === "AM" && hours === 12) hours = 0;
    }
  }
  const [y, m, d] = dateStr.split("-").map(Number);
  if (!y || !m || !d) return undefined;
  return new Date(y, m - 1, d, hours, minutes, 0).toISOString();
}

function formatJobDate(dateStr?: string) {
  if (!dateStr) return "Today";
  const today = toLocalDateString();
  if (dateStr === today) return "Today";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

export default function PostJobWizardScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const params = useLocalSearchParams<{
    categoryId?: string;
    categoryName?: string;
    initialSearch?: string;
    resumeStep?: string;
  }>();

  const hasInitialCategory = Boolean(params.categoryId || params.categoryName);
  const [currentStep, setCurrentStep] = useState<WizardStep>(
    hasInitialCategory ? 2 : 1
  );
  const [maxVisitedStep, setMaxVisitedStep] = useState<WizardStep>(
    hasInitialCategory ? 2 : 1
  );

  const [serviceSearch, setServiceSearch] = useState(params.initialSearch ?? "");
  const [categoryId, setCategoryId] = useState(params.categoryId ?? "");
  const [categoryName, setCategoryName] = useState(params.categoryName ?? "");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const [voiceUri, setVoiceUri] = useState<string | undefined>(undefined);
  const [voiceDuration, setVoiceDuration] = useState<number>(0);

  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(null);
  const [showCustomLocation, setShowCustomLocation] = useState(false);
  const [areaModalOpen, setAreaModalOpen] = useState(false);
  const [area, setArea] = useState("Hayatabad Phase 1-3");
  const [address, setAddress] = useState("");
  const [landmark, setLandmark] = useState("");
  const [coords, setCoords] = useState({
    latitude: 34.0045,
    longitude: 71.477,
  });
  const [scheduleType, setScheduleType] = useState<"asap" | "scheduled">("asap");
  const [specificTime, setSpecificTime] = useState("10:00 AM");

  const calendarDays = useMemo(() => {
    const today = new Date();
    return Array.from({ length: 5 }, (_, i) => {
      const d = new Date();
      d.setDate(today.getDate() + i);
      return {
        dateString: toLocalDateString(d),
        dayName: d.toLocaleDateString("en-US", { weekday: "short" }),
        dayNumber: d.getDate(),
        monthName: d.toLocaleDateString("en-US", { month: "short" }),
        isToday: i === 0,
        isTomorrow: i === 1,
      };
    });
  }, []);

  const [preferredDate, setPreferredDate] = useState(calendarDays[0].dateString);
  const [preferredTimeSlot, setPreferredTimeSlot] = useState(TIME_WINDOWS[0].time);

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [postedJobId, setPostedJobId] = useState<string | null>(null);
  const [showUrgentRadar, setShowUrgentRadar] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);

  const { data: categories = [], isLoading: categoriesLoading } = useQuery({
    queryKey: ["categories"],
    queryFn: fetchCategories,
  });

  const { data: areas = FALLBACK_AREAS } = useQuery({
    queryKey: ["locations", "areas"],
    queryFn: async () => {
      try {
        const res = await http.get<unknown>("/locations/areas");
        const rows = unwrapRows<{ name: string }>(res);
        return rows.length > 0 ? rows.map((r) => r.name) : FALLBACK_AREAS;
      } catch {
        return FALLBACK_AREAS;
      }
    },
  });

  const isCustomerSignedIn = Boolean(getAccessToken("CUSTOMER"));
  const { data: savedAddresses = [] } = useQuery({
    queryKey: ["customer", "addresses"],
    enabled: isCustomerSignedIn,
    queryFn: async () => {
      try {
        const res = await http.get<unknown>("/users/me/addresses");
        return unwrapRows<SavedAddressItem>(res);
      } catch {
        return [];
      }
    },
  });

  useEffect(() => {
    if (params.categoryId || params.resumeStep) return;
    void getActiveAsapJob().then((active) => {
      if (!active?.jobId) return;
      setPostedJobId(active.jobId);
      setCategoryName(active.categoryName);
      setArea(active.area);
      setShowUrgentRadar(true);
    });
  }, [params.categoryId, params.resumeStep]);

  useEffect(() => {
    if (params.resumeStep !== "4" && params.resumeStep !== "2") return;
    const targetStep: WizardStep = params.resumeStep === "4" ? 4 : 2;
    void getPostJobDraft().then((draft) => {
      if (!draft) return;
      setCategoryId(draft.categoryId);
      setCategoryName(draft.categoryName);
      setTitle(draft.title);
      setDescription(draft.description);
      setPhotos(draft.photos || []);
      setVoiceUri(draft.voiceUri);
      setVoiceDuration(draft.voiceDuration || 0);
      setArea(draft.area || "Hayatabad Phase 1-3");
      setAddress(draft.address || "");
      setLandmark(draft.landmark || "");
      if (draft.coords) setCoords(draft.coords);
      setScheduleType(draft.scheduleType || "asap");
      if (draft.preferredDate) setPreferredDate(draft.preferredDate);
      if (draft.preferredTimeSlot) setPreferredTimeSlot(draft.preferredTimeSlot);
      if (draft.specificTime) setSpecificTime(draft.specificTime);
      setMaxVisitedStep(targetStep);
      setCurrentStep(targetStep);
    });
  }, [params.resumeStep]);

  useEffect(() => {
    if (params.categoryId) {
      setCategoryId(params.categoryId);
      setCategoryName(params.categoryName ?? "");
      setCurrentStep(2);
      setMaxVisitedStep((prev) => (prev < 2 ? 2 : prev));
    }
  }, [params.categoryId, params.categoryName]);

  useEffect(() => {
    if (savedAddresses.length > 0 && !selectedAddressId && !address.trim()) {
      const def =
        savedAddresses.find((a) => a.isDefault) || savedAddresses[0];
      if (def) {
        setSelectedAddressId(def.id);
        setAddress(def.fullAddress || def.address || "");
        if (def.area) setArea(def.area);
        if (def.landmark) setLandmark(def.landmark);
        if (def.latitude && def.longitude) {
          setCoords({ latitude: def.latitude, longitude: def.longitude });
        }
      }
    }
  }, [savedAddresses, selectedAddressId, address]);

  const filteredCategories = useMemo(() => {
    const q = serviceSearch.trim().toLowerCase();
    if (!q) return categories;
    return categories.filter((c) => {
      const meta = getCategoryMeta(c.name);
      return (
        c.name.toLowerCase().includes(q) ||
        meta.subtitle.toLowerCase().includes(q)
      );
    });
  }, [categories, serviceSearch]);

  const goToStep = (step: WizardStep) => {
    setError(null);
    setCurrentStep(step);
    setMaxVisitedStep((prev) => (step > prev ? step : prev));
  };

  const handleSelectSavedAddress = (addr: SavedAddressItem) => {
    setSelectedAddressId(addr.id);
    setAddress(addr.fullAddress || addr.address || "");
    setArea(addr.area || "Hayatabad Phase 1-3");
    setLandmark(addr.landmark || "");
    if (addr.latitude && addr.longitude) {
      setCoords({ latitude: addr.latitude, longitude: addr.longitude });
    }
    setShowCustomLocation(false);
    setError(null);
  };

  const handlePickPhoto = async () => {
    if (photos.length >= 3) return;
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      setError("Photo library permission is required to attach images.");
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.7,
    });
    if (!res.canceled && res.assets[0]) {
      setPhotos((prev) => [...prev, res.assets[0].uri].slice(0, 3));
    }
  };

  const handleUseGps = async () => {
    setGpsLoading(true);
    setError(null);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        setError("Location permission denied.");
        return;
      }
      const loc = await Location.getCurrentPositionAsync({});
      setCoords({
        latitude: loc.coords.latitude,
        longitude: loc.coords.longitude,
      });
    } catch {
      setError("Could not get GPS location. Please move the map pin manually.");
    } finally {
      setGpsLoading(false);
    }
  };

  const handleQuickTagClick = (tag: (typeof POPULAR_SEARCH_TAGS)[number]) => {
    const match = categories.find(
      (c) =>
        c.name.toLowerCase().includes(tag.category) ||
        tag.category.includes(c.name.toLowerCase())
    );
    if (match) {
      setCategoryId(match.id);
      setCategoryName(match.name);
    }
    setTitle(tag.label);
    setError(null);
  };

  const handleNextFromStep2 = () => {
    if (!title.trim() || (!description.trim() && !voiceUri)) {
      setError(
        "Please enter a job title and either a detailed description or a voice note."
      );
      return;
    }
    goToStep(3);
  };

  const isSelectedDateToday = preferredDate === toLocalDateString();
  const parseTimeHour = (slotText: string): number | null => {
    const match = slotText.match(/(\d{1,2}):(\d{2})\s*(AM|PM)/i);
    if (!match) return null;
    let h = Number(match[1]);
    const mer = match[3].toUpperCase();
    if (mer === "PM" && h < 12) h += 12;
    if (mer === "AM" && h === 12) h = 0;
    return h;
  };
  const isSlotPassed = (slotId: string) => {
    if (!isSelectedDateToday) return false;
    const h = new Date().getHours();
    if (slotId === "morning") return h >= 12;
    if (slotId === "afternoon") return h >= 16;
    if (slotId === "evening") return h >= 20;
    if (slotId === "specific") {
      const targetH = parseTimeHour(specificTime);
      return targetH !== null ? targetH <= h : false;
    }
    return false;
  };

  const handleNextFromStep3 = async () => {
    if (!address.trim() || !area.trim()) {
      setError("Please select a saved address or enter your area and street / house number.");
      return;
    }
    if (!coords.latitude || !coords.longitude) {
      setError("Please pin your location on the map.");
      return;
    }
    if (scheduleType === "scheduled") {
      if (preferredDate < toLocalDateString()) {
        setError("Please select today or a future date.");
        return;
      }
      const selectedWindow = TIME_WINDOWS.find(
        (w) => w.time === preferredTimeSlot
      );
      if (selectedWindow && isSlotPassed(selectedWindow.id)) {
        setError("That time slot has already passed today. Please pick a later slot or tomorrow.");
        return;
      }
    }

    const token = getAccessToken("CUSTOMER");
    if (!token) {
      await savePostJobDraft({
        categoryId,
        categoryName,
        title,
        description,
        photos,
        voiceUri,
        voiceDuration,
        area,
        address,
        landmark,
        coords,
        scheduleType,
        preferredDate,
        preferredTimeSlot,
        specificTime,
      });
      router.push({
        pathname: "/(auth)/customer/sign-in",
        params: { returnTo: "/(customer)/post-job?resumeStep=4" },
      });
      return;
    }

    goToStep(4);
  };

  const handleSubmit = async () => {
    const resolvedCategoryId = categoryId || categories[0]?.id;
    if (!resolvedCategoryId) {
      setError("Please select a service category.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const uploadedPhotos: string[] = [];
      for (const uri of photos) {
        const url = await uploadMobileFile(
          "/uploads/job-photo",
          uri,
          "file",
          "image/jpeg"
        );
        if (url) uploadedPhotos.push(url);
      }
      let uploadedVoiceUrl: string | undefined;
      if (voiceUri) {
        const vUrl = await uploadMobileFile(
          "/uploads/voice-note",
          voiceUri,
          "file",
          "audio/m4a"
        );
        if (vUrl) uploadedVoiceUrl = vUrl;
      }

      const preferredVisitTime =
        scheduleType === "asap"
          ? undefined
          : buildPreferredVisitTime(preferredDate, preferredTimeSlot);

      const created = await createCustomerJob({
        categoryId: resolvedCategoryId,
        title: title.trim(),
        description:
          description.trim() ||
          (uploadedVoiceUrl ? "Voice note attached" : title.trim()),
        address: landmark.trim()
          ? `${address.trim()} (Near: ${landmark.trim()})`
          : address.trim(),
        area,
        city: "Peshawar",
        urgency: scheduleType === "asap" ? "EMERGENCY" : "NORMAL",
        latitude: coords.latitude,
        longitude: coords.longitude,
        suggestedVisitCharge:
          selectedCategoryObj?.defaultVisitCharge && selectedCategoryObj.defaultVisitCharge > 0
            ? selectedCategoryObj.defaultVisitCharge
            : 500,
        ...(preferredVisitTime ? { preferredVisitTime } : {}),
        ...(uploadedPhotos.length > 0 ? { images: uploadedPhotos } : {}),
        ...(uploadedVoiceUrl ? { voiceNoteUrl: uploadedVoiceUrl } : {}),
      });
      await queryClient.invalidateQueries({ queryKey: ["customer", "jobs"] });
      await clearPostJobDraft();
      setPostedJobId(created.id);
      if (scheduleType === "asap") {
        await saveActiveAsapJob({
          jobId: created.id,
          categoryName: selectedCategoryDisplay,
          area,
        });
        setShowUrgentRadar(true);
      } else {
        setShowSuccessModal(true);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to post job.");
    } finally {
      setSubmitting(false);
    }
  };

  const progressPercent = (currentStep / 4) * 100;
  const selectedCategoryObj = categories.find((c) => c.id === categoryId);
  const selectedCategoryDisplay =
    categoryName || selectedCategoryObj?.name || "Select Service";
  const selectedCategoryMeta = getCategoryMeta(selectedCategoryDisplay);
  const SelectedCatIcon = selectedCategoryMeta.Icon;
  const commonIssues =
    Array.isArray(selectedCategoryObj?.commonIssues) &&
    selectedCategoryObj.commonIssues.length > 0
      ? selectedCategoryObj.commonIssues
      : getCommonIssues(selectedCategoryDisplay);

  const isSpecificSelected =
    preferredTimeSlot === specificTime ||
    !["8:00 AM – 12:00 PM", "12:00 PM – 4:00 PM", "4:00 PM – 8:00 PM"].includes(
      preferredTimeSlot
    );

  return (
    <SafeAreaView className="flex-1 bg-white" edges={["top"]}>
      {/* Top Bar matching post-job-wizard.tsx */}
      <View className="flex-row items-center justify-between border-b border-slate-200 bg-white px-4 py-3">
        <Pressable
          onPress={() => router.replace("/(customer)/dashboard")}
          className="flex-row items-center gap-2"
        >
          <Image
            source={require("../../assets/korkar-logo.png")}
            style={{ width: 28, height: 28, borderRadius: 7 }}
            resizeMode="cover"
          />
          <Text className="text-base font-extrabold text-[#123B5D]">Korkar</Text>
        </Pressable>
        <Pressable
          onPress={() => router.back()}
          className="flex-row items-center gap-1 px-2.5 py-1.5 rounded-lg"
        >
          <Text className="text-xs font-semibold text-slate-500">Save & Exit</Text>
          <X size={16} color="#64748B" />
        </Pressable>
      </View>

      {/* WizardProgressStepper */}
      <View className="px-3 pt-2.5 pb-2 border-b border-slate-200/80 bg-white">
        <View className="flex-row items-center justify-between gap-1">
          {STEPS.map((s, idx) => {
            const isActive = currentStep === s.step;
            const isCompleted =
              s.step < currentStep || (s.step <= maxVisitedStep && !isActive);
            const isUpcoming = s.step > maxVisitedStep;

            return (
              <React.Fragment key={s.step}>
                <Pressable
                  disabled={isUpcoming}
                  onPress={() => {
                    if (s.step <= maxVisitedStep) goToStep(s.step);
                  }}
                  className={`flex-row items-center justify-center gap-1.5 py-1.5 rounded-xl ${
                    isActive
                      ? "bg-[#0F8B8D] px-3.5"
                      : "bg-transparent px-2"
                  } ${isUpcoming ? "opacity-60" : ""}`}
                >
                  <View
                    className={`h-5 w-5 rounded-full items-center justify-center ${
                      isActive
                        ? "bg-white"
                        : isCompleted
                        ? "bg-[#0F8B8D]"
                        : "bg-slate-200"
                    }`}
                  >
                    {isCompleted ? (
                      <Check size={12} color="#FFFFFF" strokeWidth={3} />
                    ) : (
                      <Text
                        className={`text-[11px] font-bold ${
                          isActive ? "text-[#0F8B8D]" : "text-slate-600"
                        }`}
                      >
                        {s.step}
                      </Text>
                    )}
                  </View>
                  {isActive ? (
                    <Text className="text-[11px] font-bold text-white">
                      {s.label}
                    </Text>
                  ) : null}
                </Pressable>
                {idx < STEPS.length - 1 ? (
                  <ChevronRight size={13} color="#CBD5E1" />
                ) : null}
              </React.Fragment>
            );
          })}
        </View>

        <View className="w-full h-1 bg-slate-100 rounded-full mt-2 overflow-hidden">
          <View
            className="h-full bg-[#0F8B8D] rounded-full"
            style={{ width: `${progressPercent}%` }}
          />
        </View>
      </View>

      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          className="flex-1"
          contentContainerStyle={{
            paddingHorizontal: 16,
            paddingTop: 18,
            paddingBottom: 110,
          }}
          keyboardShouldPersistTaps="handled"
        >
          {/* ================= STEP 1: SERVICE SELECTION ================= */}
          {currentStep === 1 ? (
            <View className="gap-4">
              {/* Header */}
              <View className="items-center">
                <Text className="text-2xl font-extrabold text-[#123B5D] text-center tracking-tight">
                  What service do you need today?
                </Text>
                <Text className="text-xs text-slate-600 font-medium text-center mt-1 px-2">
                  Choose from our verified local technicians with guaranteed on-time arrival and transparent pricing.
                </Text>
              </View>

              {/* Search Input */}
              <View className="gap-2.5">
                <View className="flex-row items-center bg-white border border-slate-200 rounded-xl px-3.5 py-2.5">
                  <Search size={16} color="#94A3B8" />
                  <TextInput
                    className="flex-1 ml-2.5 text-xs font-medium text-[#123B5D]"
                    placeholder="Search service, e.g. AC repair, plumber..."
                    placeholderTextColor="#94A3B8"
                    value={serviceSearch}
                    onChangeText={setServiceSearch}
                  />
                  {serviceSearch ? (
                    <Pressable onPress={() => setServiceSearch("")}>
                      <Text className="text-xs font-bold text-slate-500">Clear</Text>
                    </Pressable>
                  ) : null}
                </View>

                {/* Popular Tags */}
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 6, alignItems: "center" }}
                >
                  <View className="flex-row items-center gap-1 pr-1">
                    <Sparkles size={12} color="#F59E0B" />
                    <Text className="text-[11px] font-bold text-slate-600">
                      Popular:
                    </Text>
                  </View>
                  {POPULAR_SEARCH_TAGS.map((tag) => (
                    <Pressable
                      key={tag.label}
                      onPress={() => handleQuickTagClick(tag)}
                      className="px-2.5 py-1 rounded-full bg-white border border-slate-200"
                    >
                      <Text className="text-[11px] font-bold text-slate-700">
                        {tag.label}
                      </Text>
                    </Pressable>
                  ))}
                </ScrollView>
              </View>

              {/* Category List */}
              {categoriesLoading ? (
                <View className="py-10 items-center">
                  <ActivityIndicator size="small" color="#0F8B8D" />
                </View>
              ) : filteredCategories.length === 0 ? (
                <View className="py-8 items-center">
                  <Text className="text-sm text-slate-500">
                    No matching service categories found.
                  </Text>
                </View>
              ) : (
                <View className="gap-2.5">
                  {filteredCategories.map((cat) => {
                    const isSelected = categoryId === cat.id;
                    const meta = getCategoryMeta(cat.name);
                    const Icon = meta.Icon;
                    return (
                      <Pressable
                        key={cat.id}
                        onPress={() => {
                          setCategoryId(cat.id);
                          setCategoryName(cat.name);
                          setError(null);
                        }}
                        className={`p-3.5 rounded-xl border flex-row items-center justify-between gap-3 ${
                          isSelected
                            ? "bg-[#0F8B8D]/10 border-[#0F8B8D]"
                            : "bg-white border-slate-200"
                        }`}
                      >
                        <View className="flex-row items-center gap-3 flex-1">
                          <View
                            className={`h-10 w-10 rounded-xl items-center justify-center ${
                              isSelected ? "bg-[#0F8B8D]" : "bg-slate-100"
                            }`}
                          >
                            <Icon
                              size={20}
                              color={isSelected ? "#FFFFFF" : "#334155"}
                            />
                          </View>
                          <View className="flex-1">
                            <Text className="text-sm font-extrabold text-[#123B5D]">
                              {cat.name}
                            </Text>
                            <Text
                              className="text-[11px] font-medium text-slate-600"
                              numberOfLines={1}
                            >
                              {meta.subtitle}
                            </Text>
                          </View>
                        </View>

                        <View
                          className={`h-5 w-5 rounded-full items-center justify-center border ${
                            isSelected
                              ? "bg-[#0F8B8D] border-[#0F8B8D]"
                              : "bg-white border-slate-300"
                          }`}
                        >
                          {isSelected ? (
                            <Check size={12} color="#FFFFFF" strokeWidth={3} />
                          ) : null}
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              )}
            </View>
          ) : null}

          {/* ================= STEP 2: JOB DETAILS ================= */}
          {currentStep === 2 ? (
            <View className="gap-4">
              {/* Card 1: Service + Common Issues + Title + Description */}
              <View className="bg-white rounded-2xl border border-slate-200 p-4 gap-4 shadow-sm">
                {/* Selected Service Banner */}
                <View className="flex-row items-center justify-between bg-slate-50 px-3 py-2.5 rounded-xl border border-slate-200/80">
                  <View className="flex-row items-center gap-2.5 flex-1">
                    <View className="h-9 w-9 rounded-lg bg-[#0F8B8D]/10 items-center justify-center">
                      <SelectedCatIcon size={18} color="#0F8B8D" />
                    </View>
                    <Text
                      className="text-sm font-bold text-[#123B5D] flex-1"
                      numberOfLines={1}
                    >
                      {selectedCategoryDisplay}
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => goToStep(1)}
                    className="flex-row items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200"
                  >
                    <Edit2 size={12} color="#0F8B8D" />
                    <Text className="text-xs font-bold text-[#0F8B8D]">
                      Change Service
                    </Text>
                  </Pressable>
                </View>

                {/* Common Issues */}
                <View className="gap-2">
                  <View className="flex-row items-center gap-1.5">
                    <Sparkles size={14} color="#0F8B8D" />
                    <Text className="text-xs font-bold text-[#123B5D]">
                      Common Issues (Select to fill title)
                    </Text>
                  </View>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={{ gap: 6 }}
                  >
                    {commonIssues.map((issue) => {
                      const active = title === issue;
                      return (
                        <Pressable
                          key={issue}
                          onPress={() => {
                            setTitle(issue);
                            setError(null);
                          }}
                          className={`flex-row items-center gap-1 px-3 py-1.5 rounded-xl border ${
                            active
                              ? "bg-[#0F8B8D] border-[#0F8B8D]"
                              : "bg-slate-50 border-slate-200"
                          }`}
                        >
                          {active ? <Check size={12} color="#FFFFFF" strokeWidth={3} /> : null}
                          <Text
                            className={`text-xs font-medium ${
                              active ? "text-white font-bold" : "text-slate-700"
                            }`}
                          >
                            {issue}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                </View>

                {/* Job Title */}
                <View className="gap-1.5">
                  <Text className="text-xs font-bold text-[#123B5D]">
                    Job Title <Text className="text-red-500">*</Text>
                  </Text>
                  <TextInput
                    className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm font-medium text-[#123B5D]"
                    placeholder="e.g. AC not cooling or leaking pipe"
                    placeholderTextColor="#94A3B8"
                    value={title}
                    onChangeText={(t) => {
                      setTitle(t);
                      setError(null);
                    }}
                  />
                </View>

                {/* Detailed Description */}
                <View className="gap-1.5">
                  <View className="flex-row items-center justify-between">
                    <Text className="text-xs font-bold text-[#123B5D]">
                      Detailed Description{" "}
                      {!voiceUri ? (
                        <Text className="text-red-500">* </Text>
                      ) : null}
                      {!voiceUri ? (
                        <Text className="text-[11px] font-semibold text-amber-700">
                          (Required)
                        </Text>
                      ) : (
                        <Text className="text-[11px] font-medium text-[#0F8B8D]">
                          (Optional — Voice note recorded)
                        </Text>
                      )}
                    </Text>
                    <Text className="text-[11px] font-bold text-slate-400">
                      {description.length} / 1000
                    </Text>
                  </View>
                  <TextInput
                    className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm font-medium text-[#123B5D] min-h-[100px]"
                    placeholder="Describe the issue, symptoms, or work required..."
                    placeholderTextColor="#94A3B8"
                    multiline
                    maxLength={1000}
                    textAlignVertical="top"
                    value={description}
                    onChangeText={(t) => {
                      setDescription(t);
                      setError(null);
                    }}
                  />
                  {description.trim().length > 0 && description.trim().length < 30 ? (
                    <Text className="text-[11px] font-medium text-amber-600">
                      Adding more details helps pros quote accurately
                    </Text>
                  ) : null}
                  <Text className="text-[11px] font-medium text-slate-500">
                    Mention any specific brand, model, or floor number
                  </Text>
                </View>
              </View>

              {/* Card 2: Photos & Voice Note */}
              <View className="bg-white rounded-2xl border border-slate-200 p-4 gap-3.5 shadow-sm">
                <View>
                  <Text className="text-sm font-bold text-[#123B5D]">
                    Photos & Voice Note
                  </Text>
                  <Text className="text-xs font-medium text-slate-500 mt-0.5">
                    Photos or a voice note help pros diagnose accurately
                  </Text>
                </View>

                {/* Upload Photos Dropzone matching step-2-job-details.tsx */}
                <View className="rounded-2xl bg-slate-50 border border-slate-200 p-3.5 min-h-[128px] justify-center">
                  {photos.length === 0 ? (
                    <Pressable
                      onPress={handlePickPhoto}
                      className="items-center justify-center py-2 gap-1.5"
                    >
                      <View className="h-10 w-10 rounded-xl bg-white border border-slate-200 items-center justify-center">
                        <Upload size={18} color="#0F8B8D" />
                      </View>
                      <Text className="text-xs font-bold text-[#0F8B8D]">
                        Upload Photos
                      </Text>
                      <Text className="text-[11px] font-medium text-slate-600">
                        Optional · PNG, JPG up to 3 photos
                      </Text>
                    </Pressable>
                  ) : (
                    <View className="gap-2.5">
                      <View className="flex-row items-center justify-between">
                        <Text className="text-xs font-bold text-slate-700">
                          Photos (Optional - {photos.length}/3)
                        </Text>
                        {photos.length < 3 ? (
                          <Pressable
                            onPress={handlePickPhoto}
                            className="flex-row items-center gap-0.5"
                          >
                            <Plus size={12} color="#0F8B8D" />
                            <Text className="text-[11px] font-bold text-[#0F8B8D]">
                              Add more
                            </Text>
                          </Pressable>
                        ) : null}
                      </View>
                      <View className="flex-row gap-2">
                        {photos.map((uri, idx) => (
                          <View
                            key={uri}
                            className="relative h-14 w-14 rounded-xl overflow-hidden border border-slate-200 bg-white"
                          >
                            <Image
                              source={{ uri }}
                              className="h-full w-full"
                              resizeMode="cover"
                            />
                            <Pressable
                              onPress={() =>
                                setPhotos((prev) => prev.filter((_, i) => i !== idx))
                              }
                              className="absolute right-0.5 top-0.5 h-4 w-4 rounded-full bg-black/70 items-center justify-center"
                            >
                              <Trash2 size={9} color="#FFFFFF" />
                            </Pressable>
                          </View>
                        ))}
                      </View>
                    </View>
                  )}
                </View>

                {/* Voice Note Box matching step-2-job-details.tsx */}
                <View className="rounded-2xl bg-slate-50 border border-slate-200 p-3.5 gap-2">
                  <View className="flex-row items-center justify-between">
                    <Text className="text-xs font-extrabold text-[#123B5D]">
                      Voice Note
                    </Text>
                    {voiceUri ? (
                      <View className="px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200">
                        <Text className="text-[10.5px] font-bold text-emerald-700">
                          ✓ Recorded
                        </Text>
                      </View>
                    ) : description.trim().length > 0 ? (
                      <View className="px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200">
                        <Text className="text-[10.5px] font-bold text-slate-500">
                          Optional (Text provided)
                        </Text>
                      </View>
                    ) : (
                      <View className="px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200">
                        <Text className="text-[10.5px] font-bold text-amber-700">
                          Voice or Text required *
                        </Text>
                      </View>
                    )}
                  </View>
                  <VoiceNoteRecorder
                    voiceUri={voiceUri}
                    durationSeconds={voiceDuration}
                    onRecorded={(uri, dur) => {
                      setVoiceUri(uri);
                      setVoiceDuration(dur);
                      setError(null);
                    }}
                    onClear={() => {
                      setVoiceUri(undefined);
                      setVoiceDuration(0);
                    }}
                  />
                </View>
              </View>
            </View>
          ) : null}

          {/* ================= STEP 3: LOCATION & SCHEDULE ================= */}
          {currentStep === 3 ? (
            <View className="gap-5">
              {/* SECTION 1: WHERE SHOULD THE WORKER COME? */}
              <View className="gap-3">
                <View>
                  <Text className="text-base font-bold text-[#123B5D]">
                    Where should the worker come?
                  </Text>
                  <Text className="text-xs font-medium text-slate-500 mt-0.5">
                    Select where the service is needed
                  </Text>
                </View>

                {!showCustomLocation && savedAddresses.length > 0 ? (
                  <View className="gap-2.5">
                    {savedAddresses.map((addr) => {
                      const isSel = selectedAddressId === addr.id;
                      const displayAddress = addr.fullAddress || addr.address || "";
                      return (
                        <Pressable
                          key={addr.id}
                          onPress={() => handleSelectSavedAddress(addr)}
                          className={`p-3.5 rounded-2xl border flex-row items-center justify-between gap-3 ${
                            isSel
                              ? "border-[#0F8B8D] bg-[#0F8B8D]/5"
                              : "border-slate-200 bg-white"
                          }`}
                        >
                          <View className="flex-row items-center gap-3 flex-1">
                            <View
                              className={`h-9 w-9 rounded-xl items-center justify-center ${
                                isSel ? "bg-[#0F8B8D]" : "bg-slate-100"
                              }`}
                            >
                              <Home
                                size={16}
                                color={isSel ? "#FFFFFF" : "#475569"}
                              />
                            </View>
                            <View className="flex-1">
                              <View className="flex-row items-center gap-1.5">
                                <Text className="text-xs font-bold text-[#123B5D]">
                                  {addr.label || "Saved Address"}
                                </Text>
                                {addr.isDefault ? (
                                  <View className="px-1.5 py-0.5 rounded-full bg-amber-100">
                                    <Text className="text-[10px] font-bold text-amber-800">
                                      Default
                                    </Text>
                                  </View>
                                ) : null}
                              </View>
                              <Text
                                className="text-xs font-medium text-slate-600 mt-0.5"
                                numberOfLines={2}
                              >
                                {displayAddress}
                                {addr.area ? ` · ${addr.area}` : ""}
                              </Text>
                            </View>
                          </View>
                          {isSel ? (
                            <View className="flex-row items-center gap-1">
                              <Check size={14} color="#0F8B8D" strokeWidth={3} />
                              <Text className="text-[11px] font-bold text-[#0F8B8D]">
                                Selected
                              </Text>
                            </View>
                          ) : null}
                        </Pressable>
                      );
                    })}

                    <Pressable
                      onPress={() => {
                        setShowCustomLocation(true);
                        setSelectedAddressId(null);
                      }}
                      className="p-3 rounded-2xl border border-dashed border-[#0F8B8D]/50 bg-white flex-row items-center justify-center gap-1.5"
                    >
                      <Plus size={15} color="#0F8B8D" />
                      <Text className="text-xs font-bold text-[#0F8B8D]">
                        Add / Select another address
                      </Text>
                    </Pressable>
                  </View>
                ) : (
                  <View className="gap-3 bg-white rounded-2xl border border-slate-200 p-4">
                    {savedAddresses.length > 0 ? (
                      <Pressable
                        onPress={() => {
                          setShowCustomLocation(false);
                          const def =
                            savedAddresses.find((a) => a.isDefault) ||
                            savedAddresses[0];
                          if (def) handleSelectSavedAddress(def);
                        }}
                        className="flex-row items-center gap-1 self-start"
                      >
                        <ArrowLeft size={13} color="#0F8B8D" />
                        <Text className="text-xs font-bold text-[#0F8B8D]">
                          Use a saved address
                        </Text>
                      </Pressable>
                    ) : null}

                    {/* Map Pin Picker */}
                    <View className="h-44 rounded-2xl overflow-hidden border border-slate-200">
                      <MapView
                        style={{ flex: 1 }}
                        region={{
                          latitude: coords.latitude,
                          longitude: coords.longitude,
                          latitudeDelta: 0.02,
                          longitudeDelta: 0.02,
                        }}
                        onPress={(e) => setCoords(e.nativeEvent.coordinate)}
                      >
                        <Marker
                          coordinate={coords}
                          draggable
                          onDragEnd={(e) => setCoords(e.nativeEvent.coordinate)}
                        />
                      </MapView>
                    </View>

                    <Pressable
                      onPress={handleUseGps}
                      disabled={gpsLoading}
                      className="flex-row items-center justify-center gap-1.5 py-2.5 rounded-xl bg-teal-50 border border-[#0F8B8D]/30"
                    >
                      <MapPin size={14} color="#0F8B8D" />
                      <Text className="text-xs font-bold text-[#0F8B8D]">
                        {gpsLoading
                          ? "Detecting GPS..."
                          : "Use My Current GPS Location"}
                      </Text>
                    </Pressable>

                    {/* Area Dropdown Selector matching step-3-location-schedule.tsx */}
                    <View className="gap-1.5">
                      <Text className="text-xs font-bold text-[#123B5D]">
                        Area / Sector <Text className="text-red-500">*</Text>
                      </Text>
                      <Pressable
                        onPress={() => setAreaModalOpen(true)}
                        className="flex-row items-center justify-between bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-3"
                      >
                        <Text className="text-sm font-medium text-[#123B5D]">
                          {area || "Select Area / Sector"}
                        </Text>
                        <ChevronDown size={16} color="#64748B" />
                      </Pressable>
                    </View>

                    {/* Street / House No. */}
                    <View className="gap-1.5">
                      <Text className="text-xs font-bold text-[#123B5D]">
                        Street / House No. <Text className="text-red-500">*</Text>
                      </Text>
                      <TextInput
                        className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm font-medium text-[#123B5D]"
                        placeholder="e.g. House 14, Street 3, Phase 2"
                        placeholderTextColor="#94A3B8"
                        value={address}
                        onChangeText={(t) => {
                          setAddress(t);
                          setError(null);
                        }}
                      />
                    </View>

                    {/* Nearest Landmark */}
                    <View className="gap-1.5">
                      <Text className="text-xs font-bold text-[#123B5D]">
                        Nearest Landmark (Optional)
                      </Text>
                      <TextInput
                        className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm font-medium text-[#123B5D]"
                        placeholder="e.g. Near Bilal Masjid"
                        placeholderTextColor="#94A3B8"
                        value={landmark}
                        onChangeText={setLandmark}
                      />
                    </View>
                  </View>
                )}
              </View>

              <View className="h-px bg-slate-200/80" />

              {/* SECTION 2: WHEN DO YOU NEED THE SERVICE? */}
              <View className="gap-3">
                <View>
                  <Text className="text-base font-bold text-[#123B5D]">
                    When do you need the service?
                  </Text>
                  <Text className="text-xs font-medium text-slate-500 mt-0.5">
                    Choose immediate arrival or schedule for later
                  </Text>
                </View>

                {/* Choice 1: ASAP vs Choice 2: Schedule for later */}
                <View className="gap-2.5">
                  <Pressable
                    onPress={() => {
                      setScheduleType("asap");
                      setError(null);
                    }}
                    className={`p-3.5 rounded-2xl border gap-2 ${
                      scheduleType === "asap"
                        ? "border-[#0F8B8D] bg-[#0F8B8D]/5"
                        : "border-slate-200 bg-white"
                    }`}
                  >
                    <View className="flex-row items-start justify-between gap-2">
                      <View className="flex-row items-center gap-2.5 flex-1">
                        <View
                          className={`h-9 w-9 rounded-xl items-center justify-center ${
                            scheduleType === "asap"
                              ? "bg-[#0F8B8D]"
                              : "bg-amber-100"
                          }`}
                        >
                          <Zap
                            size={18}
                            color={scheduleType === "asap" ? "#FFFFFF" : "#B45309"}
                          />
                        </View>
                        <View className="flex-1">
                          <Text className="text-sm font-bold text-[#123B5D]">
                            ⚡ As soon as possible
                          </Text>
                          <Text className="text-xs font-semibold text-[#0F8B8D]">
                            Estimated arrival: 30–60 minutes
                          </Text>
                        </View>
                      </View>
                      {scheduleType === "asap" ? (
                        <CheckCircle2 size={18} color="#0F8B8D" />
                      ) : null}
                    </View>
                    <Text className="text-xs font-medium text-slate-500">
                      Nearby available workers will be notified.
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={() => {
                      const currentH = new Date().getHours();
                      let nextDate = preferredDate || calendarDays[0].dateString;
                      let nextSlot = preferredTimeSlot;
                      if (nextDate === toLocalDateString()) {
                        if (currentH >= 20) {
                          nextDate = calendarDays[1]?.dateString || nextDate;
                          nextSlot = "8:00 AM – 12:00 PM";
                        } else if (currentH >= 16) {
                          nextSlot = "4:00 PM – 8:00 PM";
                        } else if (currentH >= 12) {
                          nextSlot = "12:00 PM – 4:00 PM";
                        } else {
                          nextSlot = "8:00 AM – 12:00 PM";
                        }
                      }
                      setPreferredDate(nextDate);
                      setPreferredTimeSlot(nextSlot);
                      setScheduleType("scheduled");
                      setError(null);
                    }}
                    className={`p-3.5 rounded-2xl border gap-2 ${
                      scheduleType === "scheduled"
                        ? "border-[#0F8B8D] bg-[#0F8B8D]/5"
                        : "border-slate-200 bg-white"
                    }`}
                  >
                    <View className="flex-row items-start justify-between gap-2">
                      <View className="flex-row items-center gap-2.5 flex-1">
                        <View
                          className={`h-9 w-9 rounded-xl items-center justify-center ${
                            scheduleType === "scheduled"
                              ? "bg-[#0F8B8D]"
                              : "bg-teal-100"
                          }`}
                        >
                          <Calendar
                            size={18}
                            color={
                              scheduleType === "scheduled" ? "#FFFFFF" : "#0F8B8D"
                            }
                          />
                        </View>
                        <View className="flex-1">
                          <Text className="text-sm font-bold text-[#123B5D]">
                            📅 Schedule for later
                          </Text>
                          <Text className="text-xs font-medium text-slate-500">
                            Choose a date & arrival time
                          </Text>
                        </View>
                      </View>
                      {scheduleType === "scheduled" ? (
                        <CheckCircle2 size={18} color="#0F8B8D" />
                      ) : null}
                    </View>
                    <Text className="text-xs font-medium text-slate-500">
                      Choose a date and arrival time.
                    </Text>
                  </Pressable>
                </View>

                {/* Progressive Disclosure: Date & Time Windows */}
                {scheduleType === "scheduled" ? (
                  <View className="gap-4 pt-1">
                    {/* 5-Day Strip */}
                    <View className="gap-2">
                      <Text className="text-xs font-bold text-[#123B5D] uppercase tracking-wider">
                        Choose a day
                      </Text>
                      <View className="flex-row gap-1.5">
                        {calendarDays.map((day) => {
                          const isSel = preferredDate === day.dateString;
                          return (
                            <Pressable
                              key={day.dateString}
                              onPress={() => setPreferredDate(day.dateString)}
                              className={`flex-1 py-2.5 px-1 rounded-2xl border items-center justify-center ${
                                isSel
                                  ? "border-[#0F8B8D] bg-[#0F8B8D]"
                                  : "border-slate-200 bg-white"
                              }`}
                            >
                              <Text
                                className={`text-[10px] font-bold uppercase ${
                                  isSel ? "text-white/90" : "text-slate-400"
                                }`}
                                numberOfLines={1}
                              >
                                {day.isToday
                                  ? "Today"
                                  : day.isTomorrow
                                  ? "Tomorrow"
                                  : day.dayName}
                              </Text>
                              <Text
                                className={`text-sm font-extrabold mt-0.5 ${
                                  isSel ? "text-white" : "text-slate-800"
                                }`}
                              >
                                {day.dayNumber}
                              </Text>
                              <Text
                                className={`text-[10px] font-medium ${
                                  isSel ? "text-white/80" : "text-slate-500"
                                }`}
                              >
                                {day.monthName}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    </View>

                    {/* Arrival Time Windows (2x2 Grid) */}
                    <View className="gap-2">
                      <Text className="text-xs font-bold text-[#123B5D] uppercase tracking-wider">
                        Choose an arrival time
                      </Text>
                      <View className="flex-row flex-wrap gap-2">
                        {TIME_WINDOWS.map((slot) => {
                          const passed = isSlotPassed(slot.id);
                          const isSel =
                            !passed &&
                            (slot.id === "specific"
                              ? isSpecificSelected
                              : preferredTimeSlot === slot.time);
                          return (
                            <Pressable
                              key={slot.id}
                              disabled={passed}
                              onPress={() => {
                                if (passed) return;
                                if (slot.id === "specific") {
                                  setPreferredTimeSlot(specificTime);
                                } else {
                                  setPreferredTimeSlot(slot.time);
                                }
                              }}
                              style={{ width: "48.5%" }}
                              className={`p-3 rounded-2xl border items-center justify-center gap-0.5 ${
                                passed
                                  ? "border-slate-200 bg-slate-50 opacity-40"
                                  : isSel
                                  ? "border-[#0F8B8D] bg-[#0F8B8D]/10"
                                  : "border-slate-200 bg-white"
                              }`}
                            >
                              <Text
                                className={`text-xs font-bold ${
                                  passed
                                    ? "text-slate-400"
                                    : isSel
                                    ? "text-[#0F8B8D]"
                                    : "text-slate-700"
                                }`}
                              >
                                {slot.label} {passed ? "(Passed)" : ""}
                              </Text>
                              <Text className="text-[10.5px] font-medium text-slate-500 text-center">
                                {slot.id === "specific" && isSpecificSelected
                                  ? preferredTimeSlot
                                  : slot.time}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>

                      {isSpecificSelected ? (
                        <View className="p-3 bg-slate-50 rounded-2xl border border-slate-200 gap-2">
                          <Text className="text-xs font-bold text-[#123B5D]">
                            Select exact arrival time:
                          </Text>
                          <ScrollView
                            horizontal
                            showsHorizontalScrollIndicator={false}
                            contentContainerStyle={{ gap: 6 }}
                          >
                            {[
                              "9:00 AM",
                              "10:00 AM",
                              "11:00 AM",
                              "2:00 PM",
                              "5:00 PM",
                              "7:00 PM",
                              "9:00 PM",
                            ].map((t) => {
                              const th = parseTimeHour(t);
                              const past =
                                isSelectedDateToday &&
                                th !== null &&
                                th <= new Date().getHours();
                              const active = specificTime === t;
                              return (
                                <Pressable
                                  key={t}
                                  disabled={past}
                                  onPress={() => {
                                    setSpecificTime(t);
                                    setPreferredTimeSlot(t);
                                    setError(null);
                                  }}
                                  className={`px-3 py-1.5 rounded-xl border ${
                                    past
                                      ? "bg-slate-100 border-slate-200 opacity-40"
                                      : active
                                      ? "bg-[#0F8B8D] border-[#0F8B8D]"
                                      : "bg-white border-slate-200"
                                  }`}
                                >
                                  <Text
                                    className={`text-xs font-bold ${
                                      active ? "text-white" : "text-[#123B5D]"
                                    }`}
                                  >
                                    {t}
                                  </Text>
                                </Pressable>
                              );
                            })}
                          </ScrollView>
                        </View>
                      ) : null}
                    </View>
                  </View>
                ) : null}

                {/* Step 3 Compact Summary */}
                {address.trim() ? (
                  <View className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 gap-1.5">
                    <View className="flex-row items-center gap-2">
                      <MapPin size={14} color="#0F8B8D" />
                      <Text
                        className="text-xs font-bold text-[#123B5D] flex-1"
                        numberOfLines={1}
                      >
                        Location: {address} · {area}
                      </Text>
                    </View>
                    <View className="flex-row items-center gap-2">
                      <Clock size={14} color="#0F8B8D" />
                      <Text
                        className="text-xs font-medium text-slate-600 flex-1"
                        numberOfLines={1}
                      >
                        Arrival:{" "}
                        {scheduleType === "asap"
                          ? "As soon as possible (30–60 min)"
                          : `${formatJobDate(preferredDate)} · ${preferredTimeSlot}`}
                      </Text>
                    </View>
                  </View>
                ) : null}
              </View>
            </View>
          ) : null}

          {/* ================= STEP 4: REVIEW & POST ================= */}
          {currentStep === 4 ? (
            <View className="gap-4">
              {/* Header */}
              <View>
                <Text className="text-xl font-extrabold text-[#123B5D]">
                  Review & Post Job
                </Text>
                <Text className="text-xs font-medium text-slate-600 mt-0.5">
                  Please review the details below before publishing your request to available verified professionals.
                </Text>
              </View>

              {/* Card 1: Service & Problem Description */}
              <View className="bg-white rounded-2xl border border-slate-100 p-4 relative shadow-sm">
                <Pressable
                  onPress={() => goToStep(2)}
                  className="absolute top-3.5 right-3.5 p-1.5 rounded-lg z-10"
                >
                  <Edit2 size={16} color="#0F8B8D" />
                </Pressable>

                <View className="flex-row items-start gap-3 pr-8">
                  <View
                    style={{ backgroundColor: selectedCategoryMeta.iconBg }}
                    className="h-12 w-12 rounded-xl items-center justify-center border border-slate-200/60"
                  >
                    <SelectedCatIcon
                      size={22}
                      color={selectedCategoryMeta.iconColor}
                    />
                  </View>
                  <View className="flex-1">
                    <View className="self-start px-2.5 py-0.5 rounded-full bg-[#0F8B8D]/10 mb-1">
                      <Text className="text-[11px] font-bold text-[#0F8B8D]">
                        {selectedCategoryDisplay}
                      </Text>
                    </View>
                    <Text className="text-sm font-bold text-[#123B5D]">
                      {title || "Service Request"}
                    </Text>
                    <Text className="text-xs font-medium text-slate-600 mt-1 leading-relaxed">
                      {description.trim() ||
                        (voiceUri
                          ? "Voice note explanation attached."
                          : "No detailed description provided.")}
                    </Text>
                  </View>
                </View>
              </View>

              {/* Card 2: Media Attachments */}
              <View className="bg-white rounded-2xl border border-slate-100 p-4 relative shadow-sm gap-2.5">
                <Pressable
                  onPress={() => goToStep(2)}
                  className="absolute top-3.5 right-3.5 p-1.5 rounded-lg z-10"
                >
                  <Edit2 size={16} color="#0F8B8D" />
                </Pressable>

                <View className="flex-row items-center gap-1.5">
                  <Volume2 size={16} color="#0F8B8D" />
                  <Text className="text-xs font-bold text-[#123B5D]">
                    Media Attachments
                  </Text>
                </View>

                {photos.length > 0 ? (
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={{ gap: 8 }}
                  >
                    {photos.map((uri) => (
                      <Image
                        key={uri}
                        source={{ uri }}
                        className="h-16 w-16 rounded-xl border border-slate-200"
                        resizeMode="cover"
                      />
                    ))}
                  </ScrollView>
                ) : (
                  <Text className="text-xs font-medium italic text-slate-500">
                    No photos attached
                  </Text>
                )}

                {voiceUri ? (
                  <VoiceNotePlayer uri={voiceUri} durationSeconds={voiceDuration} />
                ) : (
                  <Text className="text-[11px] font-medium text-slate-500">
                    No voice note recorded
                  </Text>
                )}
              </View>

              {/* Card 3: Location & Schedule */}
              <View className="bg-white rounded-2xl border border-slate-100 p-4 relative shadow-sm">
                <Pressable
                  onPress={() => goToStep(3)}
                  className="absolute top-3.5 right-3.5 p-1.5 rounded-lg z-10"
                >
                  <Edit2 size={16} color="#0F8B8D" />
                </Pressable>

                <View className="gap-1 pr-8">
                  <View className="flex-row items-center gap-1.5">
                    <MapPin size={15} color="#0F8B8D" />
                    <Text className="text-xs font-bold text-[#123B5D]">
                      Location
                    </Text>
                  </View>
                  <Text className="text-xs font-bold text-[#123B5D]">
                    {address || "Address not provided"}
                  </Text>
                  <Text className="text-[11px] font-medium text-slate-600">
                    {area} • {landmark.trim() || "Location Hub"}
                  </Text>
                </View>

                <View className="h-px bg-slate-100 my-3" />

                <View className="gap-1.5">
                  <View className="flex-row items-center gap-1.5">
                    <Clock size={15} color="#0F8B8D" />
                    <Text className="text-xs font-bold text-[#123B5D]">
                      Preferred Time
                    </Text>
                  </View>
                  <View className="flex-row flex-wrap gap-1.5">
                    <View className="flex-row items-center gap-1 px-2.5 py-1 bg-slate-50 border border-slate-200/80 rounded-lg">
                      <Calendar size={12} color="#0F8B8D" />
                      <Text className="text-xs font-bold text-[#123B5D]">
                        {formatJobDate(preferredDate)}
                      </Text>
                    </View>
                    <View className="px-2.5 py-1 bg-slate-50 border border-slate-200/80 rounded-lg">
                      <Text className="text-xs font-bold text-[#123B5D]">
                        {scheduleType === "asap"
                          ? "Immediate / ASAP"
                          : preferredTimeSlot}
                      </Text>
                    </View>
                  </View>
                </View>

                <View className="mt-3 pt-2.5 border-t border-slate-100 flex-row items-center gap-1.5">
                  <ShieldCheck size={14} color="#16A34A" />
                  <Text className="text-[11.5px] font-medium text-slate-600 flex-1">
                    Exact coordinates shared with booked technician
                  </Text>
                </View>
              </View>

              {/* WorkerFIX Verified Service Trust Banner */}
              <View className="p-3.5 rounded-2xl bg-white border border-slate-100 flex-row items-center justify-between gap-3 shadow-sm">
                <View className="flex-row items-center gap-2.5 flex-1">
                  <View className="h-8 w-8 rounded-xl bg-green-100 items-center justify-center">
                    <ShieldCheck size={18} color="#15803D" />
                  </View>
                  <View className="flex-1">
                    <Text className="text-xs font-bold text-[#123B5D]">
                      WorkerFIX Verified Service
                    </Text>
                    <Text className="text-[11px] font-medium text-slate-600 mt-0.5">
                      All technicians are verified with doorstep OTP PIN confirmation and transparent pricing.
                    </Text>
                  </View>
                </View>
                <CheckCircle2 size={18} color="#16A34A" />
              </View>
            </View>
          ) : null}

          {error ? (
            <View className="mt-4 flex-row items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3">
              <AlertCircle size={16} color="#DC2626" />
              <Text className="flex-1 text-xs font-semibold text-red-700">
                {error}
              </Text>
            </View>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Fixed Bottom Actions Bar (matching web rounded-full pills) */}
      <View
        className="border-t border-slate-200 bg-white/95 px-4 pt-3 flex-row items-center justify-between gap-3"
        style={{ paddingBottom: Math.max(insets.bottom, 12) }}
      >
        {currentStep === 1 ? (
          <>
            <Text className="text-xs font-semibold text-slate-500">
              {categoryId ? (
                <Text className="text-[#0F8B8D] font-bold">
                  ✓ Service selected
                </Text>
              ) : (
                "Select a service"
              )}
            </Text>
            <Pressable
              disabled={!categoryId}
              onPress={() => goToStep(2)}
              className={`px-6 py-3 rounded-full flex-row items-center gap-2 ${
                categoryId ? "bg-[#0F8B8D]" : "bg-slate-200"
              }`}
            >
              <Text
                className={`text-xs font-bold ${
                  categoryId ? "text-white" : "text-slate-400"
                }`}
              >
                Continue to Details
              </Text>
              <ArrowRight
                size={15}
                color={categoryId ? "#FFFFFF" : "#94A3B8"}
              />
            </Pressable>
          </>
        ) : (
          <>
            <Pressable
              onPress={() => goToStep((currentStep - 1) as WizardStep)}
              className="px-5 py-3 rounded-full border border-slate-200 bg-white flex-row items-center gap-1.5"
            >
              <ArrowLeft size={15} color="#334155" />
              <Text className="text-xs font-bold text-slate-700">Back</Text>
            </Pressable>

            {currentStep === 2 ? (
              <Pressable
                onPress={handleNextFromStep2}
                className="px-6 py-3 rounded-full bg-[#0F8B8D] flex-row items-center gap-2"
              >
                <Text className="text-xs font-bold text-white">
                  Continue to Schedule
                </Text>
                <ArrowRight size={15} color="#FFFFFF" />
              </Pressable>
            ) : currentStep === 3 ? (
              <Pressable
                onPress={handleNextFromStep3}
                className="px-6 py-3 rounded-full bg-[#0F8B8D] flex-row items-center gap-2"
              >
                <Text className="text-xs font-bold text-white">
                  Continue to Review
                </Text>
                <ArrowRight size={15} color="#FFFFFF" />
              </Pressable>
            ) : (
              <Pressable
                disabled={submitting}
                onPress={handleSubmit}
                className={`px-6 py-3 rounded-full bg-[#0F8B8D] flex-row items-center gap-2 ${
                  submitting ? "opacity-60" : ""
                }`}
              >
                <Text className="text-xs font-bold text-white">
                  {submitting
                    ? "Publishing Job Request..."
                    : "Post Job & Get Offers"}
                </Text>
                {!submitting ? <ArrowRight size={15} color="#FFFFFF" /> : null}
              </Pressable>
            )}
          </>
        )}
      </View>

      {/* Immediate Urgent Radar Modal */}
      {showUrgentRadar && postedJobId ? (
        <ImmediateJobSearchingScreen
          visible={showUrgentRadar}
          jobId={postedJobId}
          categoryName={selectedCategoryDisplay}
          area={area}
          onBooked={(acceptedJobId) => {
            void clearActiveAsapJob();
            setShowUrgentRadar(false);
            router.replace(`/(customer)/jobs/${acceptedJobId}`);
          }}
          onClose={() => {
            void clearActiveAsapJob();
            setShowUrgentRadar(false);
            router.replace("/(customer)/jobs");
          }}
        />
      ) : null}

      {/* Scheduled Job Success Modal */}
      <JobPostedSuccessModal
        visible={showSuccessModal}
        jobId={postedJobId ?? ""}
        categoryName={selectedCategoryDisplay}
        area={area}
        onViewJobs={() => {
          setShowSuccessModal(false);
          if (postedJobId) {
            router.replace(`/(customer)/jobs/${postedJobId}`);
          } else {
            router.replace("/(customer)/jobs");
          }
        }}
        onClose={() => {
          setShowSuccessModal(false);
          router.replace("/(customer)/dashboard");
        }}
      />
      {/* Area Picker Modal */}
      <Modal
        visible={areaModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setAreaModalOpen(false)}
      >
        <View className="flex-1 justify-end bg-slate-900/50">
          <View className="bg-white rounded-t-3xl p-5 max-h-[65%] gap-3">
            <View className="flex-row items-center justify-between border-b border-slate-100 pb-3">
              <Text className="text-base font-extrabold text-[#123B5D]">
                Select Area / Sector
              </Text>
              <Pressable onPress={() => setAreaModalOpen(false)}>
                <X size={18} color="#475569" />
              </Pressable>
            </View>
            <ScrollView>
              {areas.map((a) => {
                const active = area === a;
                return (
                  <Pressable
                    key={a}
                    onPress={() => {
                      setArea(a);
                      setAreaModalOpen(false);
                    }}
                    className={`flex-row items-center justify-between px-3.5 py-3 rounded-xl mb-1.5 ${
                      active ? "bg-[#0F8B8D]/10" : "bg-slate-50"
                    }`}
                  >
                    <Text
                      className={`text-sm font-bold ${
                        active ? "text-[#0F8B8D]" : "text-[#123B5D]"
                      }`}
                    >
                      {a}
                    </Text>
                    {active ? <Check size={16} color="#0F8B8D" /> : null}
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
