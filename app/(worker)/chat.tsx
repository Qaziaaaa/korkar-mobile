import React, { useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import * as ImagePicker from "expo-image-picker";
import * as Linking from "expo-linking";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  ArrowLeft,
  CheckCheck,
  ImagePlus,
  Menu,
  MessageSquare,
  Mic,
  Phone,
  Send,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react-native";
import {
  Alert,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { VoiceNotePlayer, VoiceNoteRecorder } from "@/components/shared/voice-note";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { EmptyState, LoadingState } from "@/components/ui/states";
import { WorkerDrawer } from "@/components/worker/worker-drawer";
import {
  fetchWorkerChatMessages,
  fetchWorkerConversations,
  resolveWorkerMediaUrl,
  sendWorkerChatMessage,
  uploadWorkerChatImage,
  uploadWorkerVoiceNote,
  type WorkerChatMessage,
  type WorkerConversation,
} from "@/features/worker/worker-api";
import { getStoredUser } from "@/lib/auth-storage";
import { getSocket } from "@/lib/socket";
import { CHAT_EVENT, SOCKET_EVENTS } from "@/lib/socket-events";

const WORKER_QUICK_SUGGESTIONS = [
  "I am on the way",
  "I have arrived at the location",
  "Please share the OTP",
  "Do you have spare parts ready?",
];

function parseVoicePayload(content?: string): { audioUrl?: string; durationSeconds?: number } | null {
  if (!content) return null;
  const trimmed = content.trim();
  if (trimmed.startsWith("{") && trimmed.includes("voice")) {
    try {
      const parsed = JSON.parse(trimmed) as {
        type?: string;
        messageType?: string;
        audioUrl?: string;
        url?: string;
        durationSeconds?: number;
      };
      if (parsed.type === "voice" || parsed.messageType === "voice") {
        return {
          audioUrl: resolveWorkerMediaUrl(parsed.audioUrl || parsed.url),
          durationSeconds: parsed.durationSeconds,
        };
      }
    } catch {
      return null;
    }
  }
  return null;
}

function previewText(lastMessage?: string): string {
  if (!lastMessage) return "Tap to message customer";
  if (parseVoicePayload(lastMessage)) return "🎤 Voice Note";
  if (lastMessage.startsWith("http") && /\.(jpg|jpeg|png|webp)/i.test(lastMessage)) {
    return "📷 Photo";
  }
  return lastMessage;
}

export default function WorkerChatScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const params = useLocalSearchParams<{ jobId?: string; conversationId?: string }>();
  const me = getStoredUser("WORKER");

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectedConv, setSelectedConv] = useState<WorkerConversation | null>(null);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [recordingVoice, setRecordingVoice] = useState(false);
  const [isCustomerTyping, setIsCustomerTyping] = useState(false);
  const listRef = useRef<FlatList<WorkerChatMessage>>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const { data: conversations = [], isLoading: loadingList } = useQuery({
    queryKey: ["worker", "chat", "conversations"],
    queryFn: fetchWorkerConversations,
  });

  // Auto-open conversation if deep-linked via ?jobId or ?conversationId
  useEffect(() => {
    if (selectedConv || conversations.length === 0) return;
    if (params.conversationId) {
      const found = conversations.find((c) => c.id === params.conversationId);
      if (found) setSelectedConv(found);
    } else if (params.jobId) {
      const found = conversations.find((c) => c.jobId === params.jobId);
      if (found) {
        setSelectedConv(found);
      } else {
        setSelectedConv({
          id: params.jobId,
          jobId: params.jobId,
          customerName: "Customer",
        });
      }
    }
  }, [conversations, params.conversationId, params.jobId, selectedConv]);

  const activeThreadId = selectedConv?.id || selectedConv?.jobId || "";

  const { data: messages = [], refetch: refetchMessages } = useQuery({
    queryKey: ["worker", "chat", "messages", activeThreadId],
    queryFn: () => fetchWorkerChatMessages(activeThreadId),
    enabled: Boolean(activeThreadId),
  });

  // Real-time Socket.IO chat listeners
  useEffect(() => {
    const socket = getSocket("WORKER");
    if (activeThreadId) {
      socket.emit(CHAT_EVENT.join, { conversationId: activeThreadId, jobId: selectedConv?.jobId });
      socket.emit(CHAT_EVENT.read, { conversationId: activeThreadId });
    }

    const onIncoming = () => {
      void queryClient.invalidateQueries({ queryKey: ["worker", "chat", "conversations"] });
      if (activeThreadId) void refetchMessages();
    };
    const onTyping = (payload: { conversationId?: string; userId?: string }) => {
      if (payload?.userId === me?.id) return;
      if (payload?.conversationId && payload.conversationId !== activeThreadId) return;
      setIsCustomerTyping(true);
    };
    const onStopTyping = (payload: { conversationId?: string }) => {
      if (payload?.conversationId && payload.conversationId !== activeThreadId) return;
      setIsCustomerTyping(false);
    };

    socket.on(CHAT_EVENT.receive, onIncoming);
    socket.on("message", onIncoming);
    socket.on(SOCKET_EVENTS.conversationUpdated, onIncoming);
    socket.on(CHAT_EVENT.typing, onTyping);
    socket.on(CHAT_EVENT.stopTyping, onStopTyping);

    return () => {
      if (activeThreadId) {
        socket.emit(CHAT_EVENT.leave, { conversationId: activeThreadId });
      }
      socket.off(CHAT_EVENT.receive, onIncoming);
      socket.off("message", onIncoming);
      socket.off(SOCKET_EVENTS.conversationUpdated, onIncoming);
      socket.off(CHAT_EVENT.typing, onTyping);
      socket.off(CHAT_EVENT.stopTyping, onStopTyping);
    };
  }, [activeThreadId, selectedConv?.jobId, me?.id, queryClient, refetchMessages]);

  const handleTextChange = (val: string) => {
    setText(val);
    if (!activeThreadId) return;
    const socket = getSocket("WORKER");
    socket.emit(CHAT_EVENT.typing, { conversationId: activeThreadId });
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      socket.emit(CHAT_EVENT.stopTyping, { conversationId: activeThreadId });
    }, 2500);
  };

  const handleSendText = async (overrideText?: string) => {
    const msg = (overrideText ?? text).trim();
    if (!msg || !activeThreadId || sending) return;
    setSending(true);
    if (!overrideText) setText("");
    try {
      await sendWorkerChatMessage(activeThreadId, { text: msg, content: msg, messageType: "TEXT" });
      await refetchMessages();
    } catch (err) {
      Alert.alert("Send Failed", err instanceof Error ? err.message : "Could not send message.");
    } finally {
      setSending(false);
    }
  };

  const handlePickImage = async () => {
    if (!activeThreadId) return;
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert("Permission Required", "Allow photo library access to send images.");
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.8,
    });
    if (res.canceled || !res.assets[0]) return;
    setSending(true);
    try {
      const up = await uploadWorkerChatImage(res.assets[0].uri);
      await sendWorkerChatMessage(activeThreadId, {
        imageKey: up.key,
        imageUrl: up.url,
        messageType: "IMAGE",
      });
      await refetchMessages();
    } catch (err) {
      Alert.alert("Upload Failed", err instanceof Error ? err.message : "Could not send image.");
    } finally {
      setSending(false);
    }
  };

  const handleSendVoice = async (uri: string, durationSec: number) => {
    if (!activeThreadId) return;
    setRecordingVoice(false);
    setSending(true);
    try {
      const up = await uploadWorkerVoiceNote(uri);
      const payload = JSON.stringify({
        type: "voice",
        messageType: "voice",
        audioUrl: up.url,
        durationSeconds: durationSec,
      });
      await sendWorkerChatMessage(activeThreadId, {
        text: payload,
        content: payload,
        messageType: "VOICE",
      });
      await refetchMessages();
    } catch (err) {
      Alert.alert("Voice Note Failed", err instanceof Error ? err.message : "Could not send voice note.");
    } finally {
      setSending(false);
    }
  };

  const totalUnread = useMemo(
    () => conversations.reduce((sum, c) => sum + (c.unreadCount || 0), 0),
    [conversations]
  );

  // Thread View (100% Web Parity)
  if (selectedConv) {
    const shortOrderCode = selectedConv.jobId
      ? `#${selectedConv.jobId.replace(/[^a-zA-Z0-9]/g, "").slice(-6).toUpperCase()}`
      : "";

    return (
      <SafeAreaView className="flex-1 bg-white" edges={["top", "bottom"]}>
        {/* 1. Chat Top Header */}
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            borderBottomWidth: 1,
            borderBottomColor: "#E2E8F0",
            backgroundColor: "#FFFFFF",
            paddingHorizontal: 16,
            paddingVertical: 12,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10, flex: 1 }}>
            <View style={{ position: "relative" }}>
              <Avatar
                uri={resolveWorkerMediaUrl(selectedConv.customerAvatar)}
                name={selectedConv.customerName || "Customer"}
                size={40}
              />
              <View
                style={{
                  position: "absolute",
                  bottom: 0,
                  right: 0,
                  width: 11,
                  height: 11,
                  borderRadius: 999,
                  backgroundColor: "#10B981",
                  borderWidth: 2,
                  borderColor: "#FFFFFF",
                }}
              />
            </View>
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
                <Text
                  numberOfLines={1}
                  style={{
                    fontSize: 14.5,
                    fontWeight: "800",
                    color: "#0F172A",
                  }}
                >
                  {selectedConv.customerName || "Customer"}
                </Text>
                <ShieldCheck size={14} color="#0F8B8D" />
              </View>
              <Text
                numberOfLines={1}
                style={{
                  fontSize: 11.5,
                  color: "#64748B",
                  marginTop: 1,
                }}
              >
                {isCustomerTyping ? (
                  <Text style={{ color: "#0F8B8D", fontWeight: "700" }}>Typing...</Text>
                ) : (
                  <>
                    Verified Customer ·{" "}
                    <Text style={{ color: "#16A34A", fontWeight: "700" }}>Online</Text>
                  </>
                )}
              </Text>
            </View>
          </View>

          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            {selectedConv.customerPhone ? (
              <Pressable
                onPress={() => void Linking.openURL(`tel:${selectedConv.customerPhone}`)}
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 999,
                  backgroundColor: "#ECFDF5",
                  borderWidth: 1,
                  borderColor: "#BBF7D0",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Phone size={16} color="#16A34A" />
              </Pressable>
            ) : null}
            <Pressable
              onPress={() => setSelectedConv(null)}
              style={{
                width: 36,
                height: 36,
                borderRadius: 999,
                backgroundColor: "#F1F5F9",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <X size={17} color="#64748B" />
            </Pressable>
          </View>
        </View>

        {/* Sub-header Job & Order Banner */}
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            backgroundColor: "#F0FDFA",
            borderBottomWidth: 1,
            borderBottomColor: "#CCFBF1",
            paddingHorizontal: 16,
            paddingVertical: 8,
          }}
        >
          <Text
            numberOfLines={1}
            style={{
              flex: 1,
              fontSize: 12,
              fontWeight: "700",
              color: "#0F8B8D",
            }}
          >
            {selectedConv.jobTitle || "Active Job"}
          </Text>
          {shortOrderCode ? (
            <Text style={{ fontSize: 11, fontWeight: "600", color: "#64748B" }}>
              Order {shortOrderCode}
            </Text>
          ) : null}
        </View>

        <KeyboardAvoidingView
          className="flex-1"
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <FlatList
            ref={listRef}
            data={messages}
            keyExtractor={(item, idx) => item.id || String(idx)}
            contentContainerStyle={{
              padding: 16,
              gap: 10,
              flexGrow: 1,
            }}
            onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
            ListEmptyComponent={
              <View
                style={{
                  flex: 1,
                  minHeight: 280,
                  alignItems: "center",
                  justifyContent: "center",
                  paddingHorizontal: 24,
                  gap: 8,
                }}
              >
                <View
                  style={{
                    width: 48,
                    height: 48,
                    borderRadius: 16,
                    backgroundColor: "#F0FDFA",
                    borderWidth: 1,
                    borderColor: "#99F6E4",
                    alignItems: "center",
                    justifyContent: "center",
                    marginBottom: 4,
                  }}
                >
                  <ShieldCheck size={24} color="#0F8B8D" />
                </View>
                <Text
                  style={{
                    fontSize: 15,
                    fontWeight: "800",
                    color: "#0F172A",
                    textAlign: "center",
                  }}
                >
                  No messages yet
                </Text>
                <Text
                  style={{
                    fontSize: 12,
                    color: "#64748B",
                    textAlign: "center",
                    lineHeight: 18,
                    maxWidth: 260,
                  }}
                >
                  Send a message or voice note below to coordinate with your customer.
                </Text>
              </View>
            }
            renderItem={({ item }) => {
              const isMine =
                item.senderId === me?.id ||
                (item.senderRole || "").toUpperCase() === "WORKER";
              const voice = parseVoicePayload(item.content);
              const imgUri = resolveWorkerMediaUrl(item.imageUrl);
              const audioUri = voice?.audioUrl || resolveWorkerMediaUrl(item.audioUrl);

              return (
                <View
                  className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 ${
                    isMine
                      ? "self-end bg-[#123B5D] rounded-br-sm"
                      : "self-start border border-slate-200 bg-white rounded-bl-sm"
                  }`}
                >
                  {imgUri ? (
                    <Image
                      source={{ uri: imgUri }}
                      className="mb-1.5 h-44 w-56 rounded-xl"
                      resizeMode="cover"
                    />
                  ) : null}
                  {audioUri ? (
                    <VoiceNotePlayer
                      uri={audioUri}
                      durationSeconds={voice?.durationSeconds ?? item.durationSeconds}
                    />
                  ) : item.content && !voice ? (
                    <Text
                      className={`text-xs leading-5 ${
                        isMine ? "text-white" : "text-[#123B5D]"
                      }`}
                    >
                      {item.content}
                    </Text>
                  ) : null}
                  <View className="mt-1 flex-row items-center justify-end gap-1">
                    <Text
                      className={`text-[9px] ${
                        isMine ? "text-slate-300" : "text-slate-400"
                      }`}
                    >
                      {item.createdAt
                        ? new Date(item.createdAt).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })
                        : ""}
                    </Text>
                    {isMine ? (
                      <CheckCheck
                        size={12}
                        color={item.isRead ? "#38BDF8" : "#94A3B8"}
                      />
                    ) : null}
                  </View>
                </View>
              );
            }}
          />

          {/* Quick Reply Bar */}
          <View
            style={{
              borderTopWidth: 1,
              borderTopColor: "#F1F5F9",
              backgroundColor: "#FFFFFF",
              paddingVertical: 8,
            }}
          >
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{
                paddingHorizontal: 12,
                alignItems: "center",
                gap: 8,
              }}
            >
              <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                <Sparkles size={13} color="#0F8B8D" />
                <Text
                  style={{
                    fontSize: 11.5,
                    fontWeight: "700",
                    color: "#0F8B8D",
                  }}
                >
                  Quick Reply:
                </Text>
              </View>
              {WORKER_QUICK_SUGGESTIONS.map((chip) => (
                <Pressable
                  key={chip}
                  onPress={() => void handleSendText(chip)}
                  style={{
                    borderRadius: 999,
                    borderWidth: 1,
                    borderColor: "#E2E8F0",
                    backgroundColor: "#FFFFFF",
                    paddingHorizontal: 12,
                    paddingVertical: 6,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 11.5,
                      fontWeight: "500",
                      color: "#334155",
                    }}
                  >
                    {chip}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>

          {recordingVoice ? (
            <View className="border-t border-slate-200 bg-white p-3 gap-2">
              <View className="flex-row items-center justify-between">
                <Text className="text-xs font-bold text-[#123B5D]">
                  Record Voice Note
                </Text>
                <Pressable onPress={() => setRecordingVoice(false)}>
                  <X size={16} color="#64748B" />
                </Pressable>
              </View>
              <VoiceNoteRecorder
                onRecorded={(uri, dur) => void handleSendVoice(uri, dur)}
                onClear={() => setRecordingVoice(false)}
              />
            </View>
          ) : (
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 8,
                borderTopWidth: 1,
                borderTopColor: "#E2E8F0",
                backgroundColor: "#FFFFFF",
                paddingHorizontal: 12,
                paddingVertical: 10,
              }}
            >
              <Pressable
                onPress={handlePickImage}
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 12,
                  borderWidth: 1,
                  borderColor: "#E2E8F0",
                  backgroundColor: "#FFFFFF",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <ImagePlus size={18} color="#475569" />
              </Pressable>
              <TextInput
                value={text}
                onChangeText={handleTextChange}
                placeholder="Type a message..."
                placeholderTextColor="#94A3B8"
                style={{
                  flex: 1,
                  borderRadius: 12,
                  borderWidth: 1,
                  borderColor: "#E2E8F0",
                  backgroundColor: "#F8FAFC",
                  paddingHorizontal: 14,
                  paddingVertical: 9,
                  fontSize: 13,
                  color: "#0F172A",
                }}
              />
              <Pressable
                onPress={() => setRecordingVoice(true)}
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 12,
                  backgroundColor: "#F0FDFA",
                  borderWidth: 1,
                  borderColor: "#99F6E4",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Mic size={18} color="#0F8B8D" />
              </Pressable>
              <Pressable
                onPress={() => void handleSendText()}
                disabled={sending || !text.trim()}
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 12,
                  backgroundColor: text.trim() ? "#0F8B8D" : "#99F6E4",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Send size={16} color="#FFFFFF" />
              </Pressable>
            </View>
          )}
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  // Conversations List View
  return (
    <SafeAreaView className="flex-1 bg-[#F8FAFC]" edges={["top"]}>
      <View className="flex-row items-center justify-between border-b border-slate-200 bg-white px-4 py-3">
        <View className="flex-row items-center gap-3">
          <Pressable
            onPress={() => setDrawerOpen(true)}
            className="h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-slate-50"
          >
            <Menu size={20} color="#123B5D" />
          </Pressable>
          <View>
            <Text className="text-lg font-extrabold text-[#123B5D]">Messages</Text>
            <Text className="text-[11px] text-slate-500">
              {conversations.length} customer chats
              {totalUnread > 0 ? ` · ${totalUnread} unread` : ""}
            </Text>
          </View>
        </View>
      </View>

      {loadingList ? (
        <LoadingState label="Loading conversations..." />
      ) : (
        <FlatList
          data={conversations}
          keyExtractor={(item) => item.id || item.jobId || Math.random().toString()}
          contentContainerClassName="p-4 gap-2.5 pb-10"
          renderItem={({ item }) => (
            <Pressable
              onPress={() => setSelectedConv(item)}
              className="flex-row items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm"
            >
              <Avatar
                uri={resolveWorkerMediaUrl(item.customerAvatar)}
                name={item.customerName || "Customer"}
                size={44}
              />
              <View className="flex-1 gap-0.5">
                <View className="flex-row items-center justify-between">
                  <Text className="text-sm font-extrabold text-[#123B5D]" numberOfLines={1}>
                    {item.customerName || "Customer"}
                  </Text>
                  {item.lastMessageAt ? (
                    <Text className="text-[10px] text-slate-400">
                      {new Date(item.lastMessageAt).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </Text>
                  ) : null}
                </View>
                {item.jobTitle ? (
                  <Text className="text-[11px] font-semibold text-[#0F8B8D]" numberOfLines={1}>
                    {item.jobTitle}
                  </Text>
                ) : null}
                <Text className="text-xs text-slate-500" numberOfLines={1}>
                  {previewText(item.lastMessage)}
                </Text>
              </View>
              {item.unreadCount && item.unreadCount > 0 ? (
                <View className="rounded-full bg-[#0F8B8D] px-2 py-0.5">
                  <Text className="text-[10px] font-extrabold text-white">
                    {item.unreadCount > 99 ? "99+" : item.unreadCount}
                  </Text>
                </View>
              ) : null}
            </Pressable>
          )}
          ListEmptyComponent={
            <EmptyState
              icon={<MessageSquare size={32} color="#0F8B8D" />}
              title="No active conversations"
              description="Accept a job offer to start chatting with customers."
              action={
                <Button size="sm" onPress={() => router.push("/(worker)/jobs")}>
                  View My Jobs
                </Button>
              }
            />
          }
        />
      )}

      <WorkerDrawer visible={drawerOpen} onClose={() => setDrawerOpen(false)} />
    </SafeAreaView>
  );
}
