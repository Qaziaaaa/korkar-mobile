import React, { useState } from "react";
import * as ImagePicker from "expo-image-picker";
import * as Linking from "expo-linking";
import { useRouter } from "expo-router";
import {
  AlertCircle,
  ArrowRight,
  Camera,
  CheckCircle2,
  Headphones,
  MessageCircle,
  Phone,
  ShieldCheck,
  X,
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
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  cancelWorkerJob,
  resolveWorkerMediaUrl,
  submitRepairEstimate,
  submitVisitInspection,
  uploadInspectionPhoto,
  type WorkerJobItem,
} from "@/features/worker/worker-api";
import { WORKERFIX_CONFIG } from "@/lib/config";
import { formatRs } from "@/lib/money";
import { Shadows } from "@/theme/colors";

export function WorkerStep2InspectionView({
  job,
  onSubmitted,
  onCancelled,
}: {
  job: WorkerJobItem;
  onSubmitted: () => void;
  onCancelled: () => void;
}) {
  const router = useRouter();
  const [diagnosis, setDiagnosis] = useState("");
  const [repairPrice, setRepairPrice] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelling, setCancelling] = useState(false);

  const visitId = job.visitId || job.id;
  const agreedVisitFee =
    Number(
      job.lockedVisitCharge ?? job.suggestedVisitCharge ?? job.visitCharge ?? 500
    ) || 0;
  const numRepairPrice = Number(repairPrice.replace(/[^0-9]/g, "")) || 0;
  const customerName = job.customer?.name || "Customer";
  const areaCity = [job.area || "Location", job.city || "Peshawar"].join(" · ");

  const handleUploadPhoto = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      setError("Media library permission is required to upload fault photos.");
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.8,
    });
    if (res.canceled || !res.assets[0]) return;
    setUploading(true);
    setError(null);
    try {
      const up = await uploadInspectionPhoto(res.assets[0].uri);
      if (up.url) {
        setPhotos((prev) => [...prev, up.url!]);
      } else {
        setError("Photo upload did not return a valid URL. Please try again.");
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to upload inspection photo."
      );
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async () => {
    setError(null);
    if (!diagnosis.trim() || numRepairPrice <= 0) {
      setError("Please fill in diagnosis and price estimate.");
      return;
    }
    if (photos.length === 0) {
      setError("Please attach at least one fault photo.");
      return;
    }

    setSubmitting(true);
    try {
      await submitVisitInspection(visitId, {
        diagnosis: diagnosis.trim(),
        repairPlan: "Standard on-site repair and parts replacement",
        repairEstimate: numRepairPrice,
        inspectionPhotos: photos,
      });
      await submitRepairEstimate(visitId, {
        description: diagnosis.trim(),
        amount: numRepairPrice,
      });
      onSubmitted();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to submit quotation."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancelReason.trim()) return;
    setCancelling(true);
    try {
      await cancelWorkerJob(job.id, cancelReason.trim());
      setCancelOpen(false);
      onCancelled();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to cancel visit");
    } finally {
      setCancelling(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-[#f9f9f7]" edges={["top", "bottom"]}>
      {/* 1. TOP HEADER (Cancel visit | ● 2/3 Diagnosis & Quote | Headphones) */}
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          backgroundColor: "#FFFFFF",
          borderBottomWidth: 1,
          borderBottomColor: "#c0c8c4",
          paddingHorizontal: 14,
          paddingVertical: 10,
        }}
      >
        <Pressable
          onPress={() => setCancelOpen(true)}
          style={{
            backgroundColor: "#f9f9f7",
            borderWidth: 1,
            borderColor: "#c0c8c4",
            borderRadius: 999,
            paddingHorizontal: 14,
            paddingVertical: 7,
          }}
        >
          <Text style={{ fontSize: 12, fontWeight: "700", color: "#1a1c1b" }}>
            Cancel visit
          </Text>
        </Pressable>

        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 6,
            backgroundColor: "#f4f4f2",
            borderWidth: 1,
            borderColor: "rgba(226, 232, 240, 0.85)",
            borderRadius: 999,
            paddingHorizontal: 12,
            paddingVertical: 6,
          }}
        >
          <View
            style={{
              width: 8,
              height: 8,
              borderRadius: 999,
              backgroundColor: "#00372c",
            }}
          />
          <Text style={{ fontSize: 11.5, fontWeight: "800", color: "#002018" }}>
            2/3 Diagnosis & Quote
          </Text>
        </View>

        <Pressable
          onPress={() =>
            void Linking.openURL(`https://wa.me/${WORKERFIX_CONFIG.rawWhatsapp}`)
          }
          style={{
            width: 36,
            height: 36,
            borderRadius: 999,
            backgroundColor: "#f9f9f7",
            borderWidth: 1,
            borderColor: "#c0c8c4",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Headphones size={17} color="#002018" />
        </Pressable>
      </View>

      {/* Customer Mini Bar */}
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          backgroundColor: "#FFFFFF",
          borderBottomWidth: 1,
          borderBottomColor: "#f4f4f2",
          paddingHorizontal: 14,
          paddingVertical: 10,
          gap: 10,
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10, flex: 1 }}>
          <View
            style={{
              width: 38,
              height: 38,
              borderRadius: 999,
              backgroundColor: "#f4f4f2",
              borderWidth: 1,
              borderColor: "#c0c8c4",
              alignItems: "center",
              justifyContent: "center",
              overflow: "hidden",
            }}
          >
            {job.customer?.avatarUrl ? (
              <Avatar
                uri={resolveWorkerMediaUrl(job.customer.avatarUrl)}
                name={customerName}
                size={38}
              />
            ) : (
              <Text style={{ fontSize: 12, fontWeight: "800", color: "#002018" }}>
                {customerName.slice(0, 2).toUpperCase()}
              </Text>
            )}
          </View>
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
              <Text style={{ fontSize: 13, fontWeight: "800", color: "#002018" }} numberOfLines={1}>
                {customerName}
              </Text>
              <ShieldCheck size={14} color="#2a6959" />
            </View>
            <Text style={{ fontSize: 11, color: "#404945" }} numberOfLines={1}>
              {areaCity}
            </Text>
          </View>
        </View>

        <View style={{ flexDirection: "row", gap: 8 }}>
          <Pressable
            onPress={() => {
              if (job.customer?.phone) void Linking.openURL(`tel:${job.customer.phone}`);
            }}
            style={{
              width: 34,
              height: 34,
              borderRadius: 999,
              backgroundColor: "#bbeddc",
              borderWidth: 1,
              borderColor: "#A7F3D0",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Phone size={15} color="#2a6959" />
          </Pressable>
          <Pressable
            onPress={() => router.push(`/(worker)/chat?jobId=${job.id}`)}
            style={{
              width: 34,
              height: 34,
              borderRadius: 999,
              backgroundColor: "#bbeddc",
              borderWidth: 1,
              borderColor: "#9fd1c1",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <MessageCircle size={15} color="#00372c" />
          </Pressable>
        </View>
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 36 }}>
        {/* Main Diagnostic White Card */}
        <View
          style={[
            {
              borderRadius: 24,
              borderWidth: 1,
              borderColor: "rgba(226, 232, 240, 0.9)",
              backgroundColor: "#FFFFFF",
              padding: 18,
              gap: 18,
            },
            Shadows.subtleCard,
          ]}
        >
          {/* Field 1: Fault Diagnosis & Findings */}
          <View style={{ gap: 8 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <View
                style={{
                  width: 22,
                  height: 22,
                  borderRadius: 6,
                  backgroundColor: "#bbeddc",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Text style={{ fontSize: 11.5, fontWeight: "900", color: "#00372c" }}>
                  1
                </Text>
              </View>
              <Text style={{ fontSize: 13, fontWeight: "900", color: "#1a1c1b" }}>
                Fault Diagnosis & Findings
              </Text>
            </View>

            <TextInput
              value={diagnosis}
              onChangeText={setDiagnosis}
              multiline
              numberOfLines={4}
              textAlignVertical="top"
              placeholder="Describe root cause of fault (e.g., burnt circuit breaker, loose wiring joint, motor capacitor failure)..."
              placeholderTextColor="#707975"
              style={{
                minHeight: 96,
                borderRadius: 12,
                backgroundColor: "#f9f9f7",
                borderWidth: 1,
                borderColor: "#c0c8c4",
                padding: 12,
                fontSize: 13,
                color: "#1a1c1b",
              }}
            />
          </View>

          {/* Field 2: Proposed Repair Cost (Rs.) */}
          <View
            style={{
              gap: 8,
              paddingTop: 12,
              borderTopWidth: 1,
              borderTopColor: "#f4f4f2",
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <View
                style={{
                  width: 22,
                  height: 22,
                  borderRadius: 6,
                  backgroundColor: "#bbeddc",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Text style={{ fontSize: 11.5, fontWeight: "900", color: "#00372c" }}>
                  2
                </Text>
              </View>
              <Text style={{ fontSize: 13, fontWeight: "900", color: "#1a1c1b" }}>
                Proposed Repair Cost (Rs.)
              </Text>
            </View>

            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                borderRadius: 12,
                backgroundColor: "#f9f9f7",
                borderWidth: 1,
                borderColor: "#c0c8c4",
                paddingHorizontal: 14,
                height: 48,
                gap: 8,
              }}
            >
              <Text style={{ fontSize: 14, fontWeight: "900", color: "#707975" }}>
                Rs
              </Text>
              <TextInput
                value={repairPrice}
                onChangeText={(t) => setRepairPrice(t.replace(/[^0-9]/g, ""))}
                keyboardType="number-pad"
                placeholder="1500"
                placeholderTextColor="#707975"
                style={{
                  flex: 1,
                  fontSize: 15,
                  fontWeight: "900",
                  color: "#002018",
                }}
              />
            </View>
          </View>

          {/* Field 3: Fault Photo Evidence */}
          <View
            style={{
              gap: 10,
              paddingTop: 12,
              borderTopWidth: 1,
              borderTopColor: "#f4f4f2",
            }}
          >
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <View
                  style={{
                    width: 22,
                    height: 22,
                    borderRadius: 6,
                    backgroundColor: "#bbeddc",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Text style={{ fontSize: 11.5, fontWeight: "900", color: "#00372c" }}>
                    3
                  </Text>
                </View>
                <Text style={{ fontSize: 13, fontWeight: "900", color: "#1a1c1b" }}>
                  Fault Photo Evidence
                </Text>
              </View>

              <Text style={{ fontSize: 12, fontWeight: "700", color: "#404945" }}>
                {photos.length} {photos.length === 1 ? "photo" : "photos"}
              </Text>
            </View>

            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
              {photos.map((uri, idx) => (
                <View
                  key={idx}
                  style={{
                    width: 92,
                    height: 92,
                    borderRadius: 12,
                    overflow: "hidden",
                    borderWidth: 1,
                    borderColor: "#c0c8c4",
                    position: "relative",
                  }}
                >
                  <Image
                    source={{ uri }}
                    style={{ width: "100%", height: "100%" }}
                    resizeMode="cover"
                  />
                  <Pressable
                    onPress={() =>
                      setPhotos((prev) => prev.filter((_, i) => i !== idx))
                    }
                    style={{
                      position: "absolute",
                      top: 4,
                      right: 4,
                      width: 22,
                      height: 22,
                      borderRadius: 999,
                      backgroundColor: "rgba(15, 23, 42, 0.8)",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <X size={12} color="#FFFFFF" />
                  </Pressable>
                </View>
              ))}

              <Pressable
                disabled={uploading}
                onPress={() => void handleUploadPhoto()}
                style={{
                  width: 92,
                  height: 92,
                  borderRadius: 12,
                  borderWidth: 2,
                  borderStyle: "dashed",
                  borderColor: "#c0c8c4",
                  backgroundColor: "#f9f9f7",
                  alignItems: "center",
                  justifyContent: "center",
                  padding: 6,
                }}
              >
                <View
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 999,
                    backgroundColor: "#FFFFFF",
                    borderWidth: 1,
                    borderColor: "#c0c8c4",
                    alignItems: "center",
                    justifyContent: "center",
                    marginBottom: 4,
                  }}
                >
                  {uploading ? (
                    <ActivityIndicator size="small" color="#00372c" />
                  ) : (
                    <Camera size={16} color="#00372c" />
                  )}
                </View>
                <Text
                  style={{
                    fontSize: 10.5,
                    fontWeight: "700",
                    color: "#404945",
                    textAlign: "center",
                  }}
                >
                  + Upload Photo
                </Text>
              </Pressable>
            </View>

            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <CheckCircle2 size={14} color="#059669" />
              <Text style={{ flex: 1, fontSize: 11.5, color: "#404945" }}>
                Clear photos help customer approve quote instantly.
              </Text>
            </View>
          </View>
        </View>

        {/* ON-SITE DIAGNOSTIC Gradient Card */}
        <View style={[{ borderRadius: 24 }, Shadows.elevatedCard]}>
          <View
            style={{
              borderRadius: 24,
              overflow: "hidden",
              backgroundColor: "#002018",
            }}
          >
          <Svg
            width="100%"
            height="100%"
            style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
          >
            <Defs>
              <LinearGradient id="diagGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <Stop offset="0%" stopColor="#002018" />
                <Stop offset="100%" stopColor="#00372c" />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="100%" height="100%" fill="url(#diagGrad)" />
          </Svg>

          <View style={{ padding: 18, gap: 10 }}>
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
                  color: "#9fd1c1",
                  letterSpacing: 0.6,
                }}
              >
                ON-SITE DIAGNOSTIC
              </Text>
              <View
                style={{
                  borderRadius: 999,
                  backgroundColor: "rgba(255, 255, 255, 0.2)",
                  paddingHorizontal: 10,
                  paddingVertical: 3,
                }}
              >
                <Text style={{ fontSize: 10.5, fontWeight: "700", color: "#FFFFFF" }}>
                  Doorstep PIN Verified
                </Text>
              </View>
            </View>

            <Text style={{ fontSize: 17, fontWeight: "900", color: "#FFFFFF" }}>
              {job.title}
            </Text>

            <View
              style={{
                borderTopWidth: 1,
                borderTopColor: "rgba(255, 255, 255, 0.2)",
                paddingTop: 10,
                flexDirection: "row",
                justifyContent: "space-between",
              }}
            >
              <Text style={{ fontSize: 12, color: "#bbeddc" }}>
                Agreed Visit Fee:
              </Text>
              <Text style={{ fontSize: 12.5, fontWeight: "900", color: "#FFFFFF" }}>
                {formatRs(agreedVisitFee)}
              </Text>
            </View>
          </View>
        </View>
        </View>

        {/* Total Quotation Summary Box */}
        <View
          style={[
            {
              borderRadius: 16,
              backgroundColor: "#f9f9f7",
              borderWidth: 1,
              borderColor: "rgba(226, 232, 240, 0.9)",
              padding: 16,
              gap: 10,
            },
            Shadows.innerCard,
          ]}
        >
          <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
            <Text style={{ fontSize: 12.5, color: "#404945" }}>Agreed Visit Fee:</Text>
            <Text style={{ fontSize: 12.5, fontWeight: "700", color: "#1a1c1b" }}>
              {formatRs(agreedVisitFee)}
            </Text>
          </View>
          <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
            <Text style={{ fontSize: 12.5, color: "#404945" }}>
              Proposed Repair Estimate:
            </Text>
            <Text style={{ fontSize: 12.5, fontWeight: "700", color: "#1a1c1b" }}>
              {formatRs(numRepairPrice)}
            </Text>
          </View>
          <View
            style={{
              borderTopWidth: 1,
              borderTopColor: "#c0c8c4",
              paddingTop: 10,
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <Text style={{ fontSize: 14, fontWeight: "900", color: "#002018" }}>
              Total Job Value:
            </Text>
            <Text style={{ fontSize: 17, fontWeight: "900", color: "#00372c" }}>
              {formatRs(agreedVisitFee + numRepairPrice)}
            </Text>
          </View>
        </View>

        {error ? (
          <View className="flex-row items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3">
            <AlertCircle size={15} color="#ba1a1a" />
            <Text className="flex-1 text-xs font-medium text-rose-700">{error}</Text>
          </View>
        ) : null}

        {/* Submit Quotation CTA */}
        <View style={[{ borderRadius: 16 }, Shadows.primaryButton]}>
          <Pressable
            disabled={submitting}
            onPress={() => void handleSubmit()}
            style={{
              borderRadius: 16,
              overflow: "hidden",
              height: 54,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: "#002018",
              opacity: submitting ? 0.8 : 1,
            }}
          >
            <Svg
              width="100%"
              height="100%"
              style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
            >
              <Defs>
                <LinearGradient id="submitQuoteGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                  <Stop offset="0%" stopColor="#002018" />
                  <Stop offset="100%" stopColor="#00372c" />
                </LinearGradient>
              </Defs>
              <Rect x="0" y="0" width="100%" height="100%" fill="url(#submitQuoteGrad)" />
            </Svg>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              {submitting ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : null}
              <Text style={{ fontSize: 15, fontWeight: "800", color: "#FFFFFF" }}>
                {submitting ? "Submitting Quotation..." : "Submit Quotation to Customer"}
              </Text>
              {!submitting ? <ArrowRight size={16} color="#FFFFFF" /> : null}
            </View>
          </Pressable>
        </View>
      </ScrollView>

      {/* Cancel Visit Modal */}
      <Modal
        visible={cancelOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setCancelOpen(false)}
      >
        <View
          style={{
            flex: 1,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: "rgba(15, 23, 42, 0.6)",
            padding: 20,
          }}
        >
          <View
            style={{
              width: "100%",
              maxWidth: 380,
              borderRadius: 20,
              backgroundColor: "#FFFFFF",
              padding: 20,
              gap: 12,
            }}
          >
            <View className="flex-row items-center justify-between">
              <Text style={{ fontSize: 16, fontWeight: "800", color: "#1a1c1b" }}>
                Cancel Visit
              </Text>
              <Pressable onPress={() => setCancelOpen(false)}>
                <X size={18} color="#404945" />
              </Pressable>
            </View>
            <Input
              label="Reason for cancellation"
              placeholder="Explain why you need to cancel"
              value={cancelReason}
              onChangeText={setCancelReason}
            />
            <View className="flex-row gap-2 pt-1">
              <Button
                variant="outline"
                className="flex-1"
                onPress={() => setCancelOpen(false)}
              >
                Keep Visit
              </Button>
              <Button
                variant="destructive"
                className="flex-1"
                loading={cancelling}
                onPress={() => void handleConfirmCancel()}
              >
                Confirm Cancel
              </Button>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

