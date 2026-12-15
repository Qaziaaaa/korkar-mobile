import React, { useState } from "react";
import { useLocalSearchParams } from "expo-router";
import { Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ScreenHeader } from "@/components/ui/screen-header";
import { http } from "@/lib/api-client";

export default function WorkerNegotiationScreen() {
  const { jobId } = useLocalSearchParams<{ jobId: string }>();
  const [quote, setQuote] = useState("");
  const [notes, setNotes] = useState("");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handlePropose = async () => {
    const amount = Number(quote);
    if (!jobId || !amount || amount <= 0) {
      setStatusMsg("Enter a valid repair quote amount.");
      return;
    }
    setLoading(true);
    setStatusMsg(null);
    try {
      await http.post(`/repairs/job/${jobId}/propose`, {
        proposedAmount: amount,
        description: notes.trim() || "Repair quote proposed",
      });
      setStatusMsg("Repair quote sent to customer for approval.");
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : "Failed to send quote");
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
      <ScreenHeader
        title="Repair Negotiation"
        subtitle="Propose or counter repair quote"
        showBack
      />
      <View className="p-4 gap-4">
        <Card className="gap-4">
          <Input
            label="Repair Quote Amount (Rs.)"
            placeholder="e.g. 2500"
            keyboardType="numeric"
            value={quote}
            onChangeText={setQuote}
          />
          <Input
            label="Scope of Work / Parts"
            placeholder="Describe parts and labor..."
            value={notes}
            onChangeText={setNotes}
          />
          {statusMsg ? (
            <Text className="text-xs font-semibold text-teal">{statusMsg}</Text>
          ) : null}
          <Button loading={loading} onPress={handlePropose}>
            Submit Repair Quote
          </Button>
        </Card>
      </View>
    </SafeAreaView>
  );
}

