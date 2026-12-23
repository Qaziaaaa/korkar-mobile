import React from "react";
import { CheckCircle2, FileText, Printer, X } from "lucide-react-native";
import { Modal, Pressable, Share, Text, View } from "react-native";
import type { WorkerJobItem } from "@/features/worker/worker-api";
import { formatRs } from "@/lib/money";
import { formatOrderCode } from "@/lib/order-code";
import { Shadows } from "@/theme/colors";

export function WorkerInvoiceModal({
  visible,
  job,
  onClose,
}: {
  visible: boolean;
  job: WorkerJobItem | null;
  onClose: () => void;
}) {
  if (!job) return null;

  const visitFee = job.lockedVisitCharge ?? job.visitCharge ?? 0;
  const repairFee = job.repairCharge ?? 0;
  const grossTotal = job.totalAmount ?? visitFee + repairFee;
  const rawCode = formatOrderCode(job.orderCode || job.id);
  const receiptRef = rawCode.startsWith("#") ? `Order ${rawCode}` : `Order #${rawCode}`;
  const dateRaw = job.completedAt || job.updatedAt || job.createdAt;
  const dateSettled = dateRaw
    ? new Date(dateRaw).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : "—";

  const handlePrintShare = async () => {
    try {
      await Share.share({
        message: [
          `Work Order & Receipt (${receiptRef})`,
          `Customer: ${job.customer?.name || "Customer"}`,
          `Service: ${job.category?.name || job.categoryName || "Service"}`,
          `Location: ${job.area || job.address || "Peshawar"}`,
          `Date Settled: ${dateSettled}`,
          `Diagnostic Visit Fee: ${formatRs(visitFee)}`,
          repairFee > 0 ? `Repair & Parts Labor: ${formatRs(repairFee)}` : null,
          `Total Settled: ${formatRs(grossTotal)}`,
        ]
          .filter(Boolean)
          .join("\n"),
      });
    } catch {
      // Ignore user cancel
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "rgba(15, 23, 42, 0.6)",
          padding: 16,
        }}
      >
        <View
          style={[
            {
              width: "100%",
              maxWidth: 420,
              borderRadius: 24,
              backgroundColor: "#FFFFFF",
              padding: 20,
              gap: 16,
            },
            Shadows.modalSheet,
          ]}
        >
          {/* Header */}
          <View
            style={{
              flexDirection: "row",
              alignItems: "flex-start",
              justifyContent: "space-between",
              borderBottomWidth: 1,
              borderBottomColor: "#f4f4f2",
              paddingBottom: 14,
              gap: 8,
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10, flex: 1 }}>
              <View
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: 12,
                  backgroundColor: "#bbeddc",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <FileText size={20} color="#00372c" />
              </View>
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                  <Text
                    style={{
                      fontSize: 11,
                      fontWeight: "700",
                      color: "#00372c",
                    }}
                  >
                    {receiptRef}
                  </Text>
                  <View
                    style={{
                      paddingHorizontal: 8,
                      paddingVertical: 2,
                      borderRadius: 999,
                      backgroundColor: "#bbeddc",
                      borderWidth: 1,
                      borderColor: "#A7F3D0",
                    }}
                  >
                    <Text style={{ fontSize: 9.5, fontWeight: "800", color: "#047857" }}>
                      PAID & SETTLED
                    </Text>
                  </View>
                </View>
                <Text
                  style={{
                    fontSize: 16,
                    fontWeight: "800",
                    color: "#002018",
                    marginTop: 2,
                  }}
                >
                  Work Order & Receipt
                </Text>
              </View>
            </View>

            <Pressable onPress={onClose} style={{ padding: 4 }}>
              <X size={18} color="#707975" />
            </Pressable>
          </View>

          {/* 2x2 Details Grid */}
          <View
            style={[
              {
                backgroundColor: "#f9f9f7",
                borderRadius: 14,
                borderWidth: 1,
                borderColor: "rgba(226, 232, 240, 0.85)",
                padding: 14,
                gap: 12,
              },
              Shadows.innerCard,
            ]}
          >
            <View style={{ flexDirection: "row", gap: 12 }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 9.5, fontWeight: "700", color: "#707975" }}>
                  CUSTOMER
                </Text>
                <Text
                  style={{ fontSize: 12, fontWeight: "700", color: "#1a1c1b", marginTop: 2 }}
                  numberOfLines={1}
                >
                  {job.customer?.name || "Customer"}
                </Text>
                {job.customer?.phone ? (
                  <Text style={{ fontSize: 10.5, color: "#404945" }} numberOfLines={1}>
                    {job.customer.phone}
                  </Text>
                ) : null}
              </View>

              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 9.5, fontWeight: "700", color: "#707975" }}>
                  LOCATION
                </Text>
                <Text
                  style={{ fontSize: 12, fontWeight: "700", color: "#1a1c1b", marginTop: 2 }}
                  numberOfLines={1}
                >
                  {job.area || job.address || "Peshawar"}
                </Text>
                <Text style={{ fontSize: 10.5, color: "#404945" }} numberOfLines={1}>
                  {job.city || "Peshawar"}
                </Text>
              </View>
            </View>

            <View style={{ flexDirection: "row", gap: 12 }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 9.5, fontWeight: "700", color: "#707975" }}>
                  SERVICE
                </Text>
                <Text
                  style={{ fontSize: 12, fontWeight: "700", color: "#1a1c1b", marginTop: 2 }}
                  numberOfLines={1}
                >
                  {job.category?.name || job.categoryName || "Service"}
                </Text>
              </View>

              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 9.5, fontWeight: "700", color: "#707975" }}>
                  DATE SETTLED
                </Text>
                <Text
                  style={{ fontSize: 12, fontWeight: "700", color: "#1a1c1b", marginTop: 2 }}
                  numberOfLines={1}
                >
                  {dateSettled}
                </Text>
              </View>
            </View>
          </View>

          {/* Earnings Breakdown */}
          <View style={{ gap: 8 }}>
            <Text
              style={{
                fontSize: 10,
                fontWeight: "800",
                color: "#707975",
                letterSpacing: 0.6,
              }}
            >
              EARNINGS BREAKDOWN
            </Text>

            <View style={[{ borderRadius: 14 }, Shadows.innerCard]}>
              <View
                style={{
                  borderWidth: 1,
                  borderColor: "#c0c8c4",
                  borderRadius: 14,
                  backgroundColor: "#FFFFFF",
                  overflow: "hidden",
                }}
              >
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  alignItems: "center",
                  padding: 12,
                  borderBottomWidth: 1,
                  borderBottomColor: "#f4f4f2",
                  gap: 8,
                }}
              >
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 12, fontWeight: "700", color: "#1a1c1b" }}>
                    Diagnostic Visit Fee
                  </Text>
                  <Text style={{ fontSize: 10.5, color: "#404945" }}>
                    On-site fault diagnosis and testing
                  </Text>
                </View>
                <Text style={{ fontSize: 12, fontWeight: "700", color: "#1a1c1b" }}>
                  {formatRs(visitFee)}
                </Text>
              </View>

              {repairFee > 0 ? (
                <View
                  style={{
                    flexDirection: "row",
                    justifyContent: "space-between",
                    alignItems: "center",
                    padding: 12,
                    borderBottomWidth: 1,
                    borderBottomColor: "#f4f4f2",
                    gap: 8,
                  }}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 12, fontWeight: "700", color: "#1a1c1b" }}>
                      Repair & Parts Labor
                    </Text>
                    <Text style={{ fontSize: 10.5, color: "#404945" }}>
                      Approved repair execution
                    </Text>
                  </View>
                  <Text style={{ fontSize: 12, fontWeight: "700", color: "#1a1c1b" }}>
                    {formatRs(repairFee)}
                  </Text>
                </View>
              ) : null}

              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  alignItems: "center",
                  padding: 14,
                  backgroundColor: "#eefaf4",
                  gap: 10,
                }}
              >
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flex: 1 }}>
                  <CheckCircle2 size={15} color="#059669" />
                  <Text style={{ flex: 1, fontSize: 12, fontWeight: "900", color: "#064E3B" }}>
                    {repairFee > 0
                      ? "Total Settled (Visit + Repair)"
                      : "Total Settled (Visit Only)"}
                  </Text>
                </View>
                <Text style={{ fontSize: 16, fontWeight: "900", color: "#065F46" }}>
                  {formatRs(grossTotal)}
                </Text>
              </View>
            </View>
            </View>
          </View>

          {/* Footer Actions: Print | Done */}
          <View style={{ flexDirection: "row", gap: 10, paddingTop: 2 }}>
            <Pressable
              onPress={() => void handlePrintShare()}
              style={[
                {
                  flex: 1,
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 6,
                  paddingVertical: 11,
                  borderRadius: 12,
                  borderWidth: 1,
                  borderColor: "#c0c8c4",
                  backgroundColor: "#FFFFFF",
                },
                Shadows.innerCard,
              ]}
            >
              <Printer size={14} color="#404945" />
              <Text style={{ fontSize: 12, fontWeight: "700", color: "#404945" }}>
                Print
              </Text>
            </Pressable>

            <Pressable
              onPress={onClose}
              style={[
                {
                  flex: 1,
                  alignItems: "center",
                  justifyContent: "center",
                  paddingVertical: 11,
                  borderRadius: 12,
                  backgroundColor: "#002018",
                },
                Shadows.primaryButton,
              ]}
            >
              <Text style={{ fontSize: 12, fontWeight: "700", color: "#FFFFFF" }}>
                Done
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}
