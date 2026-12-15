import React, { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Briefcase,
  Calendar,
  Menu,
  Settings,
  Wallet,
  X,
} from "lucide-react-native";
import { Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LoadingState } from "@/components/ui/states";
import { WalletTopUpModal } from "@/components/worker/wallet-topup-modal";
import { WorkerDrawer } from "@/components/worker/worker-drawer";
import {
  fetchWorkerMe,
  fetchWorkerWalletBalance,
  fetchWorkerWalletLedger,
  setWorkerAvailability,
  type WorkerWalletLedgerItem,
} from "@/features/worker/worker-api";
import { formatRs } from "@/lib/money";
import { formatOrderCode } from "@/lib/order-code";
import { getSocket } from "@/lib/socket";
import { SOCKET_EVENTS } from "@/lib/socket-events";
import { useRouter } from "expo-router";

function formatLedgerDateHeader(iso?: string): string {
  if (!iso) return "RECENT TRANSACTIONS";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "RECENT TRANSACTIONS";
  return d
    .toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    })
    .toUpperCase();
}

export default function WorkerWalletScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [topUpOpen, setTopUpOpen] = useState(false);
  const [showTopUpNotice, setShowTopUpNotice] = useState(true);
  const [isOnline, setIsOnline] = useState(true);

  const { data: workerMe } = useQuery({
    queryKey: ["worker", "me"],
    queryFn: fetchWorkerMe,
  });

  useEffect(() => {
    if (typeof workerMe?.workerProfile?.isAvailable === "boolean") {
      setIsOnline(workerMe.workerProfile.isAvailable);
    }
  }, [workerMe]);

  const handleToggleOnline = async (next: boolean) => {
    setIsOnline(next);
    try {
      await setWorkerAvailability(next);
    } catch {
      setIsOnline(!next);
    }
  };

  const {
    data: balanceData,
    isLoading: loadingBal,
    refetch: refetchBal,
  } = useQuery({
    queryKey: ["worker", "wallet", "balance"],
    queryFn: fetchWorkerWalletBalance,
  });

  const {
    data: ledger = [],
    isLoading: loadingLedger,
    refetch: refetchLedger,
    isRefetching,
  } = useQuery({
    queryKey: ["worker", "wallet", "ledger"],
    queryFn: fetchWorkerWalletLedger,
  });

  useEffect(() => {
    const socket = getSocket("WORKER");
    const refresh = () => {
      void queryClient.invalidateQueries({ queryKey: ["worker", "wallet", "balance"] });
      void queryClient.invalidateQueries({ queryKey: ["worker", "wallet", "ledger"] });
    };
    socket.on(SOCKET_EVENTS.walletBalanceUpdated, refresh);
    socket.on(SOCKET_EVENTS.walletEarningsRecorded, refresh);
    socket.on(SOCKET_EVENTS.walletCommissionHeld, refresh);
    socket.on(SOCKET_EVENTS.walletCommissionDeducted, refresh);
    return () => {
      socket.off(SOCKET_EVENTS.walletBalanceUpdated, refresh);
      socket.off(SOCKET_EVENTS.walletEarningsRecorded, refresh);
      socket.off(SOCKET_EVENTS.walletCommissionHeld, refresh);
      socket.off(SOCKET_EVENTS.walletCommissionDeducted, refresh);
    };
  }, [queryClient]);

  const groupedLedger = useMemo(() => {
    const map = new Map<string, WorkerWalletLedgerItem[]>();
    ledger.forEach((tx) => {
      const key = formatLedgerDateHeader(tx.createdAt);
      const list = map.get(key) ?? [];
      list.push(tx);
      map.set(key, list);
    });
    return Array.from(map.entries());
  }, [ledger]);

  const balance = balanceData?.balance ?? 0;

  return (
    <SafeAreaView className="flex-1 bg-white" edges={["top"]}>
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

      {loadingBal || loadingLedger ? (
        <LoadingState label="Loading wallet details..." />
      ) : (
        <ScrollView
          contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 36 }}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={() => {
                void refetchBal();
                void refetchLedger();
              }}
              tintColor="#0F8B8D"
            />
          }
        >
          {/* Current Balance Card */}
          <View
            style={{
              borderRadius: 14,
              borderWidth: 1,
              borderColor: "rgba(15, 139, 141, 0.2)",
              backgroundColor: "rgba(15, 139, 141, 0.05)",
              padding: 16,
              gap: 12,
            }}
          >
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 10,
              }}
            >
              <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                <View
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: 12,
                    backgroundColor: "#0F8B8D",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Wallet size={22} color="#FFFFFF" />
                </View>
                <View>
                  <Text
                    style={{
                      fontSize: 10.5,
                      fontWeight: "700",
                      color: "#64748B",
                      letterSpacing: 0.6,
                    }}
                  >
                    CURRENT BALANCE
                  </Text>
                  <Text
                    style={{
                      fontSize: 24,
                      fontWeight: "900",
                      color: "#123B5D",
                    }}
                  >
                    {formatRs(balance)}
                  </Text>
                </View>
              </View>

              <Pressable
                disabled
                style={{
                  backgroundColor: "#0F8B8D",
                  borderRadius: 12,
                  paddingHorizontal: 14,
                  paddingVertical: 9,
                  opacity: 0.5,
                }}
              >
                <Text style={{ fontSize: 12, fontWeight: "700", color: "#FFFFFF" }}>
                  Top Up Wallet
                </Text>
              </Pressable>
            </View>

            {showTopUpNotice ? (
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  borderRadius: 10,
                  backgroundColor: "#FFFFFF",
                  borderWidth: 1,
                  borderColor: "rgba(15, 139, 141, 0.2)",
                  paddingHorizontal: 12,
                  paddingVertical: 9,
                }}
              >
                <Text style={{ fontSize: 12, fontWeight: "600", color: "#134E4A" }}>
                  Contact admin for top up
                </Text>
                <Pressable onPress={() => setShowTopUpNotice(false)} hitSlop={8}>
                  <X size={14} color="#94A3B8" />
                </Pressable>
              </View>
            ) : null}
          </View>

          {/* Transaction History Container */}
          <View
            style={{
              borderRadius: 16,
              borderWidth: 1,
              borderColor: "rgba(226, 232, 240, 0.9)",
              backgroundColor: "#FFFFFF",
              overflow: "hidden",
            }}
          >
            {/* Header */}
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                paddingHorizontal: 16,
                paddingVertical: 14,
                borderBottomWidth: 1,
                borderBottomColor: "#F1F5F9",
              }}
            >
              <Text style={{ fontSize: 15, fontWeight: "800", color: "#123B5D" }}>
                Transaction History
              </Text>
              <View
                style={{
                  borderRadius: 999,
                  backgroundColor: "#F1F5F9",
                  borderWidth: 1,
                  borderColor: "rgba(226, 232, 240, 0.9)",
                  paddingHorizontal: 12,
                  paddingVertical: 4,
                }}
              >
                <Text style={{ fontSize: 11.5, fontWeight: "700", color: "#334155" }}>
                  {ledger.length} Records
                </Text>
              </View>
            </View>

            {/* Body */}
            <View style={{ padding: 16, gap: 18 }}>
              {groupedLedger.length === 0 ? (
                <View style={{ alignItems: "center", paddingVertical: 24, gap: 6 }}>
                  <Calendar size={32} color="#CBD5E1" />
                  <Text style={{ fontSize: 13.5, fontWeight: "700", color: "#123B5D" }}>
                    No Transactions Yet
                  </Text>
                  <Text
                    style={{
                      fontSize: 11.5,
                      color: "#64748B",
                      textAlign: "center",
                    }}
                  >
                    Your wallet top-ups and commission deductions will appear here.
                  </Text>
                </View>
              ) : (
                groupedLedger.map(([dateHeader, items]) => (
                  <View key={dateHeader} style={{ gap: 10 }}>
                    {/* Date Section Header */}
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                      <View
                        style={{
                          width: 24,
                          height: 24,
                          borderRadius: 999,
                          backgroundColor: "rgba(18, 59, 93, 0.08)",
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        <Calendar size={12} color="#123B5D" />
                      </View>
                      <Text
                        style={{
                          fontSize: 11.5,
                          fontWeight: "800",
                          color: "#123B5D",
                          letterSpacing: 0.6,
                        }}
                      >
                        {dateHeader}
                      </Text>
                      <View
                        style={{
                          flex: 1,
                          height: 1,
                          backgroundColor: "#E2E8F0",
                        }}
                      />
                    </View>

                    {/* Items */}
                    <View style={{ gap: 10 }}>
                      {items.map((tx, idx) => {
                        const typeUpper = (tx.type || "").toUpperCase();
                        const isTopUp =
                          typeUpper === "TOP_UP" ||
                          typeUpper.includes("CREDIT") ||
                          typeUpper.includes("REVERS");
                        const isHold = typeUpper === "COMMISSION_HELD";
                        const jobTag = tx.jobId
                          ? formatOrderCode(tx.jobId).replace(/^#/, "")
                          : null;

                        return (
                          <View
                            key={tx.id || idx}
                            style={{
                              borderRadius: 14,
                              borderWidth: 1,
                              borderColor: "rgba(226, 232, 240, 0.85)",
                              backgroundColor: "#FFFFFF",
                              padding: 14,
                              gap: 10,
                            }}
                          >
                            <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 12 }}>
                              <View
                                style={{
                                  width: 40,
                                  height: 40,
                                  borderRadius: 12,
                                  alignItems: "center",
                                  justifyContent: "center",
                                  backgroundColor: isTopUp ? "#ECFDF5" : "#FEF2F2",
                                  borderWidth: 1,
                                  borderColor: isTopUp ? "#A7F3D0" : "#FECACA",
                                }}
                              >
                                {isTopUp ? (
                                  <ArrowDownLeft size={18} color="#059669" />
                                ) : (
                                  <ArrowUpRight size={18} color="#DC2626" />
                                )}
                              </View>

                              <View style={{ flex: 1, gap: 4 }}>
                                <View
                                  style={{
                                    flexDirection: "row",
                                    alignItems: "center",
                                    flexWrap: "wrap",
                                    gap: 6,
                                  }}
                                >
                                  <Text
                                    style={{
                                      fontSize: 13.5,
                                      fontWeight: "800",
                                      color: "#123B5D",
                                    }}
                                  >
                                    {isTopUp
                                      ? "Top Up"
                                      : isHold
                                      ? "Commission Hold"
                                      : "Deduction"}
                                  </Text>

                                  {jobTag ? (
                                    <View
                                      style={{
                                        flexDirection: "row",
                                        alignItems: "center",
                                        gap: 4,
                                        backgroundColor: "rgba(18, 59, 93, 0.08)",
                                        borderWidth: 1,
                                        borderColor: "rgba(18, 59, 93, 0.16)",
                                        borderRadius: 999,
                                        paddingHorizontal: 8,
                                        paddingVertical: 2,
                                      }}
                                    >
                                      <Briefcase size={10} color="#0F8B8D" />
                                      <Text
                                        style={{
                                          fontSize: 10.5,
                                          fontWeight: "700",
                                          color: "#123B5D",
                                        }}
                                      >
                                        Job {jobTag}
                                      </Text>
                                    </View>
                                  ) : null}
                                </View>

                                <Text
                                  style={{
                                    fontSize: 11.5,
                                    color: "#64748B",
                                    lineHeight: 16,
                                  }}
                                >
                                  {tx.description ||
                                    (isTopUp
                                      ? "Wallet Credit"
                                      : "Commission Deducted")}
                                </Text>
                              </View>
                            </View>

                            {/* Bottom Row: Amount & Balance */}
                            <View
                              style={{
                                borderTopWidth: 1,
                                borderTopColor: "#F1F5F9",
                                paddingTop: 10,
                                flexDirection: "row",
                                alignItems: "center",
                                justifyContent: "space-between",
                              }}
                            >
                              <Text
                                style={{
                                  fontSize: 15,
                                  fontWeight: "900",
                                  color: isTopUp ? "#059669" : "#0F172A",
                                }}
                              >
                                {isTopUp ? "+" : "-"}
                                {formatRs(Math.abs(tx.amount))}
                              </Text>

                              {typeof tx.resultingBalance === "number" ? (
                                <Text style={{ fontSize: 11, color: "#64748B" }}>
                                  Balance:{" "}
                                  <Text style={{ fontWeight: "800", color: "#123B5D" }}>
                                    {formatRs(tx.resultingBalance)}
                                  </Text>
                                </Text>
                              ) : null}
                            </View>
                          </View>
                        );
                      })}
                    </View>
                  </View>
                ))
              )}
            </View>
          </View>
        </ScrollView>
      )}

      <WalletTopUpModal
        visible={topUpOpen}
        balance={balance}
        onClose={() => setTopUpOpen(false)}
      />

      <WorkerDrawer visible={drawerOpen} onClose={() => setDrawerOpen(false)} />
    </SafeAreaView>
  );
}
