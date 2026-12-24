import React, { useState } from "react";
import { AlertCircle, CheckCircle2, ShieldCheck, Wrench } from "lucide-react-native";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  Text,
  View,
} from "react-native";
import {
  acceptRepairQuote,
  rejectRepairQuote,
} from "@/features/customer/customer-api";
import { formatRs } from "@/lib/money";
import { Shadows } from "@/theme/colors";

export function CustomerRepairQuoteModal({
  visible,
  onClose,
  repairId,
  proposedAmount,
  visitCharge = 500,
  description,
  onUpdated,
}: {
  visible: boolean;
  onClose: () => void;
  repairId: string;
  proposedAmount: number;
  visitCharge?: number;
  description?: string;
  workerName?: string;
  workerPhone?: string;
  onUpdated?: () => void;
}) {
  const [loading, setLoading] = useState<"accept" | "reject" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const safeProposed = Number.isFinite(Number(proposedAmount))
    ? Number(proposedAmount)
    : 0;
  const safeVisit = Number.isFinite(Number(visitCharge))
    ? Number(visitCharge)
    : 0;

  const handleAction = async (action: "accept" | "reject") => {
    setLoading(action);
    setError(null);
    try {
      if (action === "accept") {
        await acceptRepairQuote(repairId, "CASH");
      } else {
        await rejectRepairQuote(repairId);
      }
      onUpdated?.();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed.");
    } finally {
      setLoading(null);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={() => {}}>
      <View
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "rgba(15, 23, 42, 0.58)",
          paddingHorizontal: 20,
        }}
      >
        <View
          style={[
            Shadows.modalSheet,
            {
              width: "100%",
              maxWidth: 380,
              backgroundColor: "#FFFFFF",
              borderRadius: 28,
              padding: 22,
              gap: 16,
            },
          ]}
        >
          {/* Header */}
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 10,
              paddingBottom: 14,
              borderBottomWidth: 1,
              borderBottomColor: "#edf1ef",
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10, flex: 1 }}>
              <View
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 20,
                  backgroundColor: "#e3f5ef",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Wrench size={18} color="#00372c" />
              </View>
              <Text
                numberOfLines={1}
                style={{
                  fontSize: 16,
                  fontWeight: "800",
                  color: "#002018",
                  flexShrink: 1,
                }}
              >
                Repair Quote
              </Text>
            </View>
            <View
              style={{
                paddingHorizontal: 10,
                paddingVertical: 5,
                borderRadius: 999,
                backgroundColor: "#fef3c7",
                borderWidth: 1,
                borderColor: "#fde68a",
              }}
            >
              <Text style={{ fontSize: 11, fontWeight: "700", color: "#92400e" }}>
                Action Required
              </Text>
            </View>
          </View>

          {/* Quote Breakdown Card */}
          <View
            style={{
              borderRadius: 20,
              backgroundColor: "#f6f8f7",
              borderWidth: 1,
              borderColor: "#e3eae6",
              padding: 16,
              gap: 8,
            }}
          >
            <Text
              style={{
                fontSize: 11,
                fontWeight: "800",
                letterSpacing: 0.8,
                textTransform: "uppercase",
                color: "#6b7872",
              }}
            >
              Quoted Repair Charge
            </Text>
            <Text style={{ fontSize: 30, fontWeight: "900", color: "#00372c" }}>
              {formatRs(safeProposed)}
            </Text>
            {description ? (
              <Text style={{ fontSize: 12.5, color: "#404945", lineHeight: 18 }}>
                {description}
              </Text>
            ) : null}

            <View
              style={{
                marginTop: 6,
                paddingTop: 12,
                borderTopWidth: 1,
                borderTopColor: "#e3eae6",
                gap: 8,
              }}
            >
              <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                <Text style={{ fontSize: 12.5, color: "#6b7872" }}>
                  Diagnostic Visit Fee
                </Text>
                <Text style={{ fontSize: 12.5, fontWeight: "700", color: "#002018" }}>
                  {formatRs(safeVisit)}
                </Text>
              </View>
              <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                <Text style={{ fontSize: 12.5, color: "#6b7872" }}>
                  Repair Charge
                </Text>
                <Text style={{ fontSize: 12.5, fontWeight: "700", color: "#002018" }}>
                  {formatRs(safeProposed)}
                </Text>
              </View>
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  paddingTop: 10,
                  marginTop: 2,
                  borderTopWidth: 1,
                  borderTopColor: "#e3eae6",
                }}
              >
                <Text style={{ fontSize: 13.5, fontWeight: "800", color: "#002018" }}>
                  Total Payable
                </Text>
                <Text style={{ fontSize: 15, fontWeight: "900", color: "#00372c" }}>
                  {formatRs(safeVisit + safeProposed)}
                </Text>
              </View>
            </View>
          </View>

          {error ? (
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 8,
                borderRadius: 14,
                backgroundColor: "#fef2f2",
                borderWidth: 1,
                borderColor: "#fecaca",
                padding: 12,
              }}
            >
              <AlertCircle size={15} color="#b91c1c" />
              <Text style={{ flex: 1, fontSize: 12, fontWeight: "600", color: "#b91c1c" }}>
                {error}
              </Text>
            </View>
          ) : null}

          {/* Safety Notice */}
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 10,
              borderRadius: 16,
              backgroundColor: "#fffbeb",
              borderWidth: 1,
              borderColor: "#fde68a",
              paddingHorizontal: 14,
              paddingVertical: 11,
            }}
          >
            <ShieldCheck size={16} color="#92400e" />
            <Text style={{ flex: 1, fontSize: 12, fontWeight: "500", color: "#92400e", lineHeight: 17 }}>
              Declining this quote only charges the diagnostic visit fee (
              {formatRs(safeVisit)}).
            </Text>
          </View>

          {/* Actions */}
          <View style={{ gap: 10, paddingTop: 2 }}>
            <Pressable
              disabled={loading !== null}
              onPress={() => void handleAction("accept")}
              style={{
                height: 50,
                borderRadius: 16,
                backgroundColor: "#00372c",
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                gap: 8,
                opacity: loading === "reject" ? 0.6 : 1,
              }}
            >
              {loading === "accept" ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <>
                  <CheckCircle2 size={17} color="#FFFFFF" />
                  <Text style={{ fontSize: 14.5, fontWeight: "700", color: "#FFFFFF" }}>
                    Approve & Start Repair
                  </Text>
                </>
              )}
            </Pressable>

            <Pressable
              disabled={loading !== null}
              onPress={() => void handleAction("reject")}
              style={{
                height: 46,
                borderRadius: 16,
                backgroundColor: "#fef2f2",
                borderWidth: 1,
                borderColor: "#fecaca",
                alignItems: "center",
                justifyContent: "center",
                opacity: loading === "accept" ? 0.6 : 1,
              }}
            >
              {loading === "reject" ? (
                <ActivityIndicator size="small" color="#b91c1c" />
              ) : (
                <Text style={{ fontSize: 14, fontWeight: "700", color: "#b91c1c" }}>
                  Decline Quote
                </Text>
              )}
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

