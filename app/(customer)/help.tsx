import React, { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import {
  ChevronDown,
  ChevronUp,
  HelpCircle,
  Menu,
  MessageCircle,
  Phone,
  Plus,
  Search,
  ShieldCheck,
} from "lucide-react-native";
import { Alert, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { CustomerDrawer } from "@/components/customer/customer-drawer";
import { Button } from "@/components/ui/button";
import {
  fetchCustomerJobs,
  fetchMyDisputes,
  submitDispute,
  uploadMobileFile,
} from "@/features/customer/customer-api";
import { getAccessToken } from "@/lib/auth-storage";
import { WORKERFIX_CONFIG } from "@/lib/config";
import { Shadows } from "@/theme/colors";

const FAQS = [
  {
    q: "How does the Visit & Diagnostic Fee work?",
    a: "You pay the agreed visit fee when the verified technician arrives and inspects the issue. If you proceed with the repair, you approve the repair quote separately.",
  },
  {
    q: "What is the Doorstep Arrival Security PIN?",
    a: "When a technician is scheduled to visit, a unique PIN is generated on your booking. Share it with the technician only when they arrive at your doorstep.",
  },
  {
    q: "Are all technicians CNIC verified?",
    a: "Yes. Every Korkar Pro completes CNIC verification and background screening before receiving any customer job requests.",
  },
  {
    q: "How can I cancel or reschedule a booking?",
    a: "Open your booking from My Bookings and contact support or chat directly with your assigned technician.",
  },
];

const ISSUE_TYPES = [
  { id: "SERVICE_QUALITY", label: "Service Quality" },
  { id: "PRICE_CHANGE", label: "Pricing / Quote" },
  { id: "NO_SHOW", label: "No Show / Delay" },
  { id: "PAYMENT", label: "Payment" },
  { id: "OTHER", label: "Other" },
];

export default function CustomerHelpScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const isSignedIn = Boolean(getAccessToken("CUSTOMER"));
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [faqQuery, setFaqQuery] = useState("");
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  const [selectedJobId, setSelectedJobId] = useState("");
  const [issueType, setIssueType] = useState("OTHER");
  const [priority, setPriority] = useState<"medium" | "high">("medium");
  const [resolutionPref, setResolutionPref] = useState<"rework" | "refund" | "credit">("rework");
  const [subject, setSubject] = useState("");
  const [ticketMsg, setTicketMsg] = useState("");
  const [evidenceUris, setEvidenceUris] = useState<string[]>([]);
  const [sendingTicket, setSendingTicket] = useState(false);
  const [ticketSent, setTicketSent] = useState(false);

  const { data: myJobs = [] } = useQuery({
    queryKey: ["customer", "jobs", "help"],
    queryFn: () => fetchCustomerJobs(),
    enabled: isSignedIn,
  });

  const { data: disputes = [] } = useQuery({
    queryKey: ["customer", "disputes"],
    queryFn: fetchMyDisputes,
    enabled: isSignedIn,
  });

  const filteredFaqs = useMemo(() => {
    const q = faqQuery.trim().toLowerCase();
    if (!q) return FAQS;
    return FAQS.filter(
      (f) => f.q.toLowerCase().includes(q) || f.a.toLowerCase().includes(q)
    );
  }, [faqQuery]);

  const handlePickEvidence = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert("Permission Required", "Allow photo library access to attach evidence.");
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.75,
    });
    if (!res.canceled && res.assets[0]) {
      setEvidenceUris((prev) => [...prev, res.assets[0].uri].slice(0, 3));
    }
  };

  const handleSendTicket = async () => {
    if (!isSignedIn) {
      router.push("/(auth)/customer/sign-in");
      return;
    }
    if (!selectedJobId) {
      Alert.alert("Select a Job", "Please select the booking/job related to this ticket.");
      return;
    }
    if (!subject.trim() || !ticketMsg.trim()) return;
    setSendingTicket(true);
    try {
      const uploadedEvidence: string[] = [];
      for (const uri of evidenceUris) {
        const url = await uploadMobileFile("/uploads/job-photo", uri, "file", "image/jpeg");
        if (url) uploadedEvidence.push(url);
      }
      await submitDispute({
        jobId: selectedJobId,
        type: issueType,
        description: `[${priority.toUpperCase()} | ${resolutionPref}] ${subject.trim()}: ${ticketMsg.trim()}`,
        ...(uploadedEvidence.length > 0 ? { evidence: uploadedEvidence } : {}),
      });
      await queryClient.invalidateQueries({ queryKey: ["customer", "disputes"] });
      setSubject("");
      setTicketMsg("");
      setEvidenceUris([]);
      setTicketSent(true);
    } catch (err) {
      Alert.alert(
        "Submission Failed",
        err instanceof Error ? err.message : "Could not submit support ticket."
      );
    } finally {
      setSendingTicket(false);
    }
  };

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
              Help & Support
            </Text>
            <Text className="text-[11px] font-medium text-slate-500">
              24/7 Customer Assistance & FAQs
            </Text>
          </View>
        </View>
      </View>

      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
      <ScrollView contentContainerClassName="p-4 gap-4 pb-10">
        {/* Hero Helpline Card */}
        <View style={Shadows.elevatedCard} className="bg-[#002018] rounded-3xl p-5 gap-3">
          <View className="flex-row items-center gap-2">
            <ShieldCheck size={18} color="#00372c" />
            <Text className="text-xs font-bold uppercase tracking-wider text-[#00372c]">
              24/7 Peshawar Helpline
            </Text>
          </View>
          <Text className="text-xl font-extrabold text-white">
            Need immediate help?
          </Text>
          <Text className="text-xs text-slate-300 leading-relaxed">
            Our support team is available around the clock for booking changes, safety PIN issues, or dispute resolution.
          </Text>
          <View className="flex-row gap-2.5 pt-1">
            <Button
              className="flex-1 bg-[#00372c]"
              onPress={() =>
                Linking.openURL(`tel:${WORKERFIX_CONFIG.rawSupportPhone}`)
              }
            >
              <Phone size={15} color="#FFFFFF" />
              <Text className="text-xs font-bold text-white">
                Call {WORKERFIX_CONFIG.supportPhone}
              </Text>
            </Button>
            <Button
              variant="outline"
              className="flex-1 bg-white border-0"
              onPress={() =>
                Linking.openURL(`https://wa.me/${WORKERFIX_CONFIG.rawWhatsapp}`)
              }
            >
              <MessageCircle size={15} color="#00372c" />
              <Text className="text-xs font-bold text-[#00372c]">WhatsApp</Text>
            </Button>
          </View>
        </View>

        {/* Active Cases / Disputes */}
        {isSignedIn && disputes.length > 0 ? (
          <View className="gap-2.5">
            <Text className="text-base font-extrabold text-[#002018]">
              Active Support Cases ({disputes.length})
            </Text>
            {(disputes as Array<{ id: string; type?: string; status?: string; description?: string }>).map(
              (d) => {
                const st = (d.status || "OPEN").toUpperCase();
                const stage = st === "RESOLVED" || st === "CLOSED" ? 2 : st === "IN_REVIEW" || st === "UNDER_REVIEW" ? 1 : 0;
                return (
                <View
                  key={d.id}
                  style={Shadows.subtleCard}
                  className="bg-white rounded-2xl border border-slate-200 p-3.5 gap-2"
                >
                  <View className="flex-row items-center justify-between">
                    <Text className="text-xs font-extrabold text-[#00372c]">
                      {d.type || "SUPPORT"}
                    </Text>
                    <Text className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700">
                      {d.status || "OPEN"}
                    </Text>
                  </View>
                  <Text className="text-xs text-slate-600" numberOfLines={2}>
                    {d.description}
                  </Text>
                  <View className="flex-row items-center gap-1 pt-1">
                    {["Submitted", "Under Review", "Resolved"].map((lbl, idx) => (
                      <View key={lbl} className="flex-1 gap-1">
                        <View
                          className={`h-1 rounded-full ${
                            idx <= stage ? "bg-[#00372c]" : "bg-slate-200"
                          }`}
                        />
                        <Text
                          className={`text-[9px] font-bold ${
                            idx <= stage ? "text-[#00372c]" : "text-slate-400"
                          }`}
                        >
                          {lbl}
                        </Text>
                      </View>
                    ))}
                  </View>
                </View>
              );
              }
            )}
          </View>
        ) : null}

        {/* Interactive FAQ Accordion */}
        <View className="gap-2.5">
          <View className="flex-row items-center gap-1.5">
            <HelpCircle size={16} color="#00372c" />
            <Text className="text-base font-extrabold text-[#002018]">
              Frequently Asked Questions
            </Text>
          </View>

          <View className="flex-row items-center h-10 rounded-xl border border-slate-200 bg-white px-3">
            <Search size={14} color="#707975" />
            <TextInput
              value={faqQuery}
              onChangeText={setFaqQuery}
              placeholder="Search FAQs..."
              placeholderTextColor="#707975"
              className="flex-1 ml-2 text-xs text-[#002018]"
            />
          </View>

          {filteredFaqs.map((item, idx) => {
            const isOpen = openIndex === idx;
            return (
              <Pressable
                key={item.q}
                onPress={() => setOpenIndex(isOpen ? null : idx)}
                style={Shadows.subtleCard}
                className="bg-white rounded-2xl border border-slate-200 p-4 gap-2"
              >
                <View className="flex-row items-center justify-between gap-2">
                  <Text className="flex-1 text-sm font-bold text-[#002018]">
                    {item.q}
                  </Text>
                  {isOpen ? (
                    <ChevronUp size={16} color="#00372c" />
                  ) : (
                    <ChevronDown size={16} color="#404945" />
                  )}
                </View>
                {isOpen ? (
                  <Text className="text-xs text-slate-600 leading-relaxed pt-1 border-t border-slate-100">
                    {item.a}
                  </Text>
                ) : null}
              </Pressable>
            );
          })}
        </View>

        {/* Direct Support Ticket */}
        <View style={Shadows.subtleCard} className="bg-white rounded-2xl border border-slate-200 p-4 gap-3">
          <Text className="text-base font-extrabold text-[#002018]">
            Submit a Support Ticket
          </Text>
          {ticketSent ? (
            <View className="rounded-xl bg-emerald-50 border border-emerald-200 p-3">
              <Text className="text-xs font-bold text-emerald-700">
                Ticket submitted! Our support team will contact you shortly.
              </Text>
            </View>
          ) : null}
          <View className="flex-row flex-wrap gap-1.5">
            {ISSUE_TYPES.map((t) => (
              <Pressable
                key={t.id}
                onPress={() => setIssueType(t.id)}
                className={`px-2.5 py-1 rounded-full border ${
                  issueType === t.id
                    ? "bg-[#00372c] border-[#00372c]"
                    : "bg-slate-50 border-slate-200"
                }`}
              >
                <Text
                  className={`text-[11px] font-bold ${
                    issueType === t.id ? "text-white" : "text-slate-600"
                  }`}
                >
                  {t.label}
                </Text>
              </Pressable>
            ))}
          </View>

          {myJobs.length > 0 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
              {myJobs.slice(0, 6).map((j) => (
                <Pressable
                  key={j.id}
                  onPress={() => setSelectedJobId(selectedJobId === j.id ? "" : j.id)}
                  className={`px-2.5 py-1 rounded-full border ${
                    selectedJobId === j.id
                      ? "bg-[#002018] border-[#002018]"
                      : "bg-slate-50 border-slate-200"
                  }`}
                >
                  <Text
                    className={`text-[11px] font-bold ${
                      selectedJobId === j.id ? "text-white" : "text-slate-600"
                    }`}
                    numberOfLines={1}
                  >
                    {j.title}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          ) : null}

          <View className="flex-row items-center justify-between gap-2">
            <View className="flex-row gap-1.5">
              {(["medium", "high"] as const).map((p) => (
                <Pressable
                  key={p}
                  onPress={() => setPriority(p)}
                  className={`px-2.5 py-1 rounded-full border ${
                    priority === p
                      ? "bg-amber-600 border-amber-600"
                      : "bg-slate-50 border-slate-200"
                  }`}
                >
                  <Text
                    className={`text-[10px] font-bold uppercase ${
                      priority === p ? "text-white" : "text-slate-600"
                    }`}
                  >
                    {p}
                  </Text>
                </Pressable>
              ))}
            </View>
            <View className="flex-row gap-1.5">
              {(["rework", "refund", "credit"] as const).map((r) => (
                <Pressable
                  key={r}
                  onPress={() => setResolutionPref(r)}
                  className={`px-2.5 py-1 rounded-full border ${
                    resolutionPref === r
                      ? "bg-[#00372c] border-[#00372c]"
                      : "bg-slate-50 border-slate-200"
                  }`}
                >
                  <Text
                    className={`text-[10px] font-bold capitalize ${
                      resolutionPref === r ? "text-white" : "text-slate-600"
                    }`}
                  >
                    {r}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>

          <TextInput
            value={subject}
            onChangeText={setSubject}
            placeholder="Subject (e.g. Booking or Payment issue)"
            placeholderTextColor="#707975"
            className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-xs text-[#002018]"
          />
          <TextInput
            value={ticketMsg}
            onChangeText={setTicketMsg}
            placeholder="Describe your issue..."
            placeholderTextColor="#707975"
            multiline
            numberOfLines={3}
            textAlignVertical="top"
            className="h-24 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-[#002018]"
          />
          <Pressable
            onPress={handlePickEvidence}
            className="flex-row items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-300 bg-slate-50 py-2.5"
          >
            <Plus size={14} color="#00372c" />
            <Text className="text-xs font-bold text-[#00372c]">
              Attach Evidence Photo ({evidenceUris.length}/3)
            </Text>
          </Pressable>
          <Button
            loading={sendingTicket}
            onPress={handleSendTicket}
            className="bg-[#00372c]"
          >
            {isSignedIn ? "Send Support Ticket" : "Sign In to Submit Ticket"}
          </Button>
        </View>
        {/* Peace of Mind Checklist */}
        <View style={Shadows.subtleCard} className="bg-white rounded-2xl border border-slate-200 p-4 gap-2">
          <View className="flex-row items-center gap-1.5">
            <ShieldCheck size={16} color="#00372c" />
            <Text className="text-sm font-extrabold text-[#002018]">
              Korkar Peace-of-Mind Checklist
            </Text>
          </View>
          {[
            "1. Verify technician CNIC & Doorstep Arrival PIN before work starts.",
            "2. Confirm the upfront Visit Fee vs Repair Quote inside the app.",
            "3. Keep all photos, voice notes, and chat inside Korkar for protection.",
            "4. Rate & review your technician after completion.",
          ].map((tip) => (
            <Text key={tip} className="text-xs text-slate-600 leading-relaxed">
              {tip}
            </Text>
          ))}
        </View>
      </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
