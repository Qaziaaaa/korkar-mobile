import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
} from "expo-audio";
import * as ImagePicker from "expo-image-picker";
import * as Linking from "expo-linking";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import {
  ArrowLeft,
  Camera,
  Check,
  CheckCheck,
  Menu,
  MessageSquare,
  Mic,
  Paperclip,
  Phone,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react-native";
import {
  Alert,
  BackHandler,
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
import { VoiceNotePlayer } from "@/components/shared/voice-note";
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
import { Shadows } from "@/theme/colors";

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
  const [recElapsed, setRecElapsed] = useState(0);
  const [isCustomerTyping, setIsCustomerTyping] = useState(false);
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const listRef = useRef<FlatList<WorkerChatMessage>>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTypingEmitRef = useRef<number>(0);
  const voiceStartRef = useRef<number>(0);
  const recTickRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const { data: conversations = [], isLoading: loadingList } = useQuery({
    queryKey: ["worker", "chat", "conversations"],
    queryFn: fetchWorkerConversations,
  });

  // If opened from an active job (?jobId=...), hardware back returns directly to that job (never Dashboard)
  useFocusEffect(
    useCallback(() => {
      if (!params.jobId) return;
      const sub = BackHandler.addEventListener("hardwareBackPress", () => {
        router.replace(`/(worker)/jobs/${params.jobId}`);
        return true;
      });
      return () => sub.remove();
    }, [params.jobId, router])
  );

  // Auto-open conversation if deep-linked via ?jobId or ?conversationId
  useEffect(() => {
    if (selectedConv) return;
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
  const isJobOnlyThread = Boolean(
    selectedConv && (!selectedConv.id || selectedConv.id === selectedConv.jobId)
  );

  const { data: messages = [], refetch: refetchMessages } = useQuery({
    queryKey: ["worker", "chat", "messages", activeThreadId],
    queryFn: () => fetchWorkerChatMessages(activeThreadId, 1, 40, isJobOnlyThread),
    enabled: Boolean(activeThreadId),
    refetchInterval: 15000,
  });

  const invertedMessages = useMemo(() => {
    const seen = new Set<string>();
    const unique: WorkerChatMessage[] = [];
    for (const m of messages) {
      if (m.id) {
        if (seen.has(m.id)) continue;
        seen.add(m.id);
      }
      unique.push(m);
    }
    return unique.reverse();
  }, [messages]);

  // Real-time Socket.IO chat listeners
  useEffect(() => {
    const socket = getSocket("WORKER");
    if (activeThreadId && !isJobOnlyThread) {
      socket.emit(CHAT_EVENT.join, { conversationId: activeThreadId, jobId: selectedConv?.jobId });
      socket.emit(CHAT_EVENT.read, { conversationId: activeThreadId });
    } else if (selectedConv?.jobId) {
      socket.emit(CHAT_EVENT.join, { jobId: selectedConv.jobId });
    }

    const onIncoming = (payload?: {
      conversationId?: string;
      jobId?: string;
      message?: WorkerChatMessage & { text?: string };
    }) => {
      void queryClient.invalidateQueries({ queryKey: ["worker", "chat", "conversations"] });
      if (!activeThreadId) return;
      if (
        payload?.conversationId &&
        payload.conversationId !== activeThreadId &&
        payload.jobId !== selectedConv?.jobId
      ) {
        return;
      }

      if (payload?.message?.id) {
        const incomingMsg: WorkerChatMessage = {
          ...payload.message,
          content: payload.message.content ?? payload.message.text ?? "",
        };
        const targetId =
          isJobOnlyThread && payload.conversationId
            ? payload.conversationId
            : activeThreadId;
        const targetKey = ["worker", "chat", "messages", targetId];

        const mergeIncoming = (old: WorkerChatMessage[]) => {
          if (old.some((m) => m.id === incomingMsg.id)) return old;
          const inText = (incomingMsg.content || "").trim();
          const optIdx = old.findIndex(
            (m) =>
              m.id?.startsWith("opt-") &&
              (m.senderId === incomingMsg.senderId || !m.senderId) &&
              (m.content || "").trim() === inText
          );
          if (optIdx !== -1) {
            return old.map((m, i) => (i === optIdx ? { ...m, ...incomingMsg } : m));
          }
          return [...old, incomingMsg];
        };

        if (isJobOnlyThread && payload.conversationId) {
          const prevList =
            queryClient.getQueryData<WorkerChatMessage[]>([
              "worker",
              "chat",
              "messages",
              activeThreadId,
            ]) || [];
          queryClient.setQueryData<WorkerChatMessage[]>(
            targetKey,
            mergeIncoming(prevList)
          );
          setSelectedConv((prev) =>
            prev ? { ...prev, id: payload.conversationId! } : prev
          );
        } else {
          queryClient.setQueryData<WorkerChatMessage[]>(targetKey, (old = []) =>
            mergeIncoming(old)
          );
        }
        return;
      }

      void refetchMessages();
    };
    const onConvUpdated = () => {
      void queryClient.invalidateQueries({ queryKey: ["worker", "chat", "conversations"] });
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
    socket.on(SOCKET_EVENTS.conversationUpdated, onConvUpdated);
    socket.on(CHAT_EVENT.typing, onTyping);
    socket.on(CHAT_EVENT.stopTyping, onStopTyping);

    return () => {
      if (activeThreadId && !isJobOnlyThread) {
        socket.emit(CHAT_EVENT.leave, { conversationId: activeThreadId });
      }
      socket.off(CHAT_EVENT.receive, onIncoming);
      socket.off("message", onIncoming);
      socket.off(SOCKET_EVENTS.conversationUpdated, onConvUpdated);
      socket.off(CHAT_EVENT.typing, onTyping);
      socket.off(CHAT_EVENT.stopTyping, onStopTyping);
    };
  }, [activeThreadId, isJobOnlyThread, selectedConv?.jobId, me?.id, queryClient, refetchMessages]);

  const handleTextChange = (val: string) => {
    setText(val);
    if (!activeThreadId) return;
    const now = Date.now();
    if (val.trim() && now - lastTypingEmitRef.current > 1500) {
      lastTypingEmitRef.current = now;
      getSocket("WORKER").emit(CHAT_EVENT.typing, { conversationId: activeThreadId });
    }
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      getSocket("WORKER").emit(CHAT_EVENT.stopTyping, { conversationId: activeThreadId });
    }, 2500);
  };

  const handleSendText = async (overrideText?: string) => {
    const msg = (overrideText ?? text).trim();
    if (!msg || !activeThreadId) return;
    if (!overrideText) setText("");

    const tempId = `opt-${Date.now()}`;
    const optimisticMsg: WorkerChatMessage = {
      id: tempId,
      senderId: me?.id,
      senderRole: "WORKER",
      content: msg,
      createdAt: new Date().toISOString(),
      isRead: false,
    };
    const cacheKey = ["worker", "chat", "messages", activeThreadId];
    queryClient.setQueryData<WorkerChatMessage[]>(cacheKey, (old = []) => [
      ...old,
      optimisticMsg,
    ]);
    listRef.current?.scrollToOffset({ offset: 0, animated: true });

    try {
      const sent = await sendWorkerChatMessage(activeThreadId, {
        text: msg,
        content: msg,
        messageType: "TEXT",
        isJobId: isJobOnlyThread,
      });
      const resolvedMsg: WorkerChatMessage = {
        ...optimisticMsg,
        ...sent,
        content: sent?.content ?? (sent as { text?: string })?.text ?? msg,
      };
      const mergeResolved = (list: WorkerChatMessage[]) => {
        const alreadyFromSocket =
          resolvedMsg.id &&
          resolvedMsg.id !== tempId &&
          list.some((m) => m.id === resolvedMsg.id);
        if (alreadyFromSocket) {
          return list
            .filter((m) => m.id !== tempId)
            .map((m) => (m.id === resolvedMsg.id ? { ...m, ...resolvedMsg } : m));
        }
        return list.map((m) => (m.id === tempId ? resolvedMsg : m));
      };
      if (sent?.conversationId && isJobOnlyThread) {
        const currentList =
          queryClient.getQueryData<WorkerChatMessage[]>(cacheKey) || [optimisticMsg];
        queryClient.setQueryData<WorkerChatMessage[]>(
          ["worker", "chat", "messages", sent.conversationId],
          mergeResolved(currentList)
        );
        setSelectedConv((prev) => (prev ? { ...prev, id: sent.conversationId! } : prev));
      } else {
        queryClient.setQueryData<WorkerChatMessage[]>(cacheKey, (old = []) =>
          mergeResolved(old)
        );
      }
      void queryClient.invalidateQueries({ queryKey: ["worker", "chat", "conversations"] });
    } catch (err) {
      queryClient.setQueryData<WorkerChatMessage[]>(cacheKey, (old = []) =>
        old.filter((m) => m.id !== tempId)
      );
      if (!overrideText) setText(msg);
      Alert.alert("Send Failed", err instanceof Error ? err.message : "Could not send message.");
    }
  };

  const sendImageUri = async (uri: string) => {
    if (!activeThreadId) return;
    setSending(true);
    try {
      const up = await uploadWorkerChatImage(uri);
      const sent = await sendWorkerChatMessage(activeThreadId, {
        imageKey: up.key,
        imageUrl: up.url,
        messageType: "IMAGE",
        isJobId: isJobOnlyThread,
      });
      if (sent?.conversationId && isJobOnlyThread) {
        setSelectedConv((prev) => (prev ? { ...prev, id: sent.conversationId! } : prev));
      }
      await refetchMessages();
    } catch (err) {
      Alert.alert("Upload Failed", err instanceof Error ? err.message : "Could not send image.");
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
    await sendImageUri(res.assets[0].uri);
  };

  const handleTakePhoto = async () => {
    if (!activeThreadId) return;
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert("Permission Required", "Allow camera access to take photos.");
      return;
    }
    const res = await ImagePicker.launchCameraAsync({
      mediaTypes: ["images"],
      quality: 0.8,
    });
    if (res.canceled || !res.assets[0]) return;
    await sendImageUri(res.assets[0].uri);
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
      const sent = await sendWorkerChatMessage(activeThreadId, {
        text: payload,
        content: payload,
        messageType: "VOICE",
        isJobId: isJobOnlyThread,
      });
      if (sent?.conversationId && isJobOnlyThread) {
        setSelectedConv((prev) => (prev ? { ...prev, id: sent.conversationId! } : prev));
      }
      await refetchMessages();
    } catch (err) {
      Alert.alert("Voice Note Failed", err instanceof Error ? err.message : "Could not send voice note.");
    } finally {
      setSending(false);
    }
  };

  const stopRecordingTimers = () => {
    if (recTickRef.current) {
      clearInterval(recTickRef.current);
      recTickRef.current = null;
    }
  };

  const handleDiscardVoice = async () => {
    stopRecordingTimers();
    try {
      await recorder.stop();
    } catch {}
    setRecordingVoice(false);
    setRecElapsed(0);
  };

  const handleToggleVoice = async () => {
    if (!activeThreadId) return;
    if (recordingVoice) {
      stopRecordingTimers();
      try {
        await recorder.stop();
        setRecordingVoice(false);
        const dur = Math.max(1, Math.round((Date.now() - voiceStartRef.current) / 1000));
        const uri = recorder.uri;
        setRecElapsed(0);
        if (uri) {
          await handleSendVoice(uri, dur);
        }
      } catch (err) {
        setRecordingVoice(false);
        setRecElapsed(0);
        Alert.alert("Voice Note Failed", err instanceof Error ? err.message : "Could not send voice note.");
      }
      return;
    }
    try {
      const perm = await requestRecordingPermissionsAsync();
      if (!perm.granted) {
        Alert.alert("Microphone Permission", "Allow microphone access to record voice messages.");
        return;
      }
      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });
      await recorder.prepareToRecordAsync();
      voiceStartRef.current = Date.now();
      setRecElapsed(0);
      recorder.record();
      setRecordingVoice(true);
      recTickRef.current = setInterval(() => {
        setRecElapsed(Math.floor((Date.now() - voiceStartRef.current) / 1000));
      }, 500);
    } catch {
      Alert.alert("Microphone Error", "Could not start recording.");
    }
  };

  const formatRecSecs = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${String(s).padStart(2, "0")}`;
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
            borderBottomColor: "#c0c8c4",
            backgroundColor: "#FFFFFF",
            paddingHorizontal: 16,
            paddingVertical: 12,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10, flex: 1 }}>
            <Pressable
              onPress={() => {
                if (params.jobId) {
                  router.replace(`/(worker)/jobs/${params.jobId}`);
                } else {
                  setSelectedConv(null);
                }
              }}
              hitSlop={8}
              style={{ padding: 4 }}
            >
              <ArrowLeft size={20} color="#404945" />
            </Pressable>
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
                  backgroundColor: "#38675a",
                  borderWidth: 2,
                  borderColor: "#FFFFFF",
                }}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text
                numberOfLines={1}
                style={{
                  fontSize: 14.5,
                  fontWeight: "800",
                  color: "#1a1c1b",
                }}
              >
                {selectedConv.customerName || "Customer"}
              </Text>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 4, marginTop: 1 }}>
                <ShieldCheck size={12} color="#00372c" />
                <Text
                  numberOfLines={1}
                  style={{
                    fontSize: 11.5,
                    color: "#404945",
                    flex: 1,
                  }}
                >
                  {isCustomerTyping
                    ? "Typing..."
                    : `Verified Customer${shortOrderCode ? ` · Order ${shortOrderCode}` : ""}`}
                </Text>
              </View>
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
                  backgroundColor: "#bbeddc",
                  borderWidth: 1,
                  borderColor: "#9fd1c1",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Phone size={16} color="#2a6959" />
              </Pressable>
            ) : null}
          </View>
        </View>

        {/* Sub-header Job & Status Banner */}
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            backgroundColor: "#bbeddc",
            borderBottomWidth: 1,
            borderBottomColor: "#bbeddc",
            paddingHorizontal: 16,
            paddingVertical: 8,
            gap: 8,
          }}
        >
          <Text
            numberOfLines={1}
            style={{
              flex: 1,
              fontSize: 12,
              fontWeight: "700",
              color: "#00372c",
            }}
          >
            {selectedConv.jobTitle || "Active Job"}
          </Text>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 5,
              borderRadius: 999,
              borderWidth: 1,
              borderColor: "#ffb95d",
              backgroundColor: "#ffddb7",
              paddingHorizontal: 9,
              paddingVertical: 3,
            }}
          >
            <View
              style={{
                width: 6,
                height: 6,
                borderRadius: 999,
                backgroundColor: "#fcaa33",
              }}
            />
            <Text style={{ fontSize: 10.5, fontWeight: "700", color: "#6b4200" }}>
              Visit In Progress
            </Text>
          </View>
        </View>

        <KeyboardAvoidingView
          className="flex-1"
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          {invertedMessages.length === 0 ? (
            <View
              style={{
                flex: 1,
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
                  backgroundColor: "#bbeddc",
                  borderWidth: 1,
                  borderColor: "#9fd1c1",
                  alignItems: "center",
                  justifyContent: "center",
                  marginBottom: 4,
                }}
              >
                <ShieldCheck size={24} color="#00372c" />
              </View>
              <Text
                style={{
                  fontSize: 15,
                  fontWeight: "800",
                  color: "#1a1c1b",
                  textAlign: "center",
                }}
              >
                No messages yet
              </Text>
              <Text
                style={{
                  fontSize: 12,
                  color: "#404945",
                  textAlign: "center",
                  lineHeight: 18,
                  maxWidth: 260,
                }}
              >
                Send a message or voice note below to coordinate with your customer.
              </Text>
            </View>
          ) : (
            <FlatList
              ref={listRef}
              data={invertedMessages}
              inverted
              keyboardShouldPersistTaps="handled"
              removeClippedSubviews={false}
              keyExtractor={(item, idx) => item.id || String(idx)}
              contentContainerStyle={{
                padding: 16,
                gap: 10,
              }}
              renderItem={({ item }) => {
              const isMine =
                item.senderId === me?.id ||
                (item.senderRole || "").toUpperCase() === "WORKER";
              const voice = parseVoicePayload(item.content);
              const imgUri = resolveWorkerMediaUrl(item.imageUrl);
              const audioUri = voice?.audioUrl || resolveWorkerMediaUrl(item.audioUrl);
              const timeLabel = item.createdAt
                ? new Date(item.createdAt).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  })
                : "";

              if (audioUri && !imgUri) {
                return (
                  <View
                    className={`max-w-[84%] ${isMine ? "self-end" : "self-start"}`}
                  >
                    <VoiceNotePlayer
                      uri={audioUri}
                      durationSeconds={voice?.durationSeconds ?? item.durationSeconds}
                      isMine={isMine}
                      avatarUri={
                        isMine
                          ? resolveWorkerMediaUrl(me?.avatarUrl)
                          : resolveWorkerMediaUrl(selectedConv.customerAvatar)
                      }
                      avatarName={
                        isMine
                          ? me?.name || "Me"
                          : selectedConv.customerName || "Customer"
                      }
                      timestamp={timeLabel}
                      isRead={Boolean(item.isRead)}
                    />
                  </View>
                );
              }

              return (
                <View
                  className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 ${
                    isMine
                      ? "self-end bg-[#002018] rounded-br-sm"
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
                      isMine={isMine}
                      showMeta={false}
                    />
                  ) : item.content && !voice ? (
                    <Text
                      className={`text-[13.5px] leading-5 ${
                        isMine ? "text-white" : "text-[#002018]"
                      }`}
                    >
                      {item.content}
                    </Text>
                  ) : null}
                  <View className="mt-1 flex-row items-center justify-end gap-1">
                    <Text
                      className={`text-[10px] ${
                        isMine ? "text-slate-300" : "text-slate-400"
                      }`}
                    >
                      {timeLabel}
                    </Text>
                    {isMine ? (
                      item.isRead ? (
                        <CheckCheck size={12} color="#9fd1c1" />
                      ) : (
                        <Check size={12} color="#707975" />
                      )
                    ) : null}
                  </View>
                </View>
              );
            }}
            />
          )}

          {/* Quick Reply Bar */}
          <View
            style={{
              borderTopWidth: 1,
              borderTopColor: "#f4f4f2",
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
                <Sparkles size={13} color="#00372c" />
                <Text
                  style={{
                    fontSize: 11.5,
                    fontWeight: "700",
                    color: "#00372c",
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
                    borderColor: "#c0c8c4",
                    backgroundColor: "#FFFFFF",
                    paddingHorizontal: 12,
                    paddingVertical: 6,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 11.5,
                      fontWeight: "500",
                      color: "#404945",
                    }}
                  >
                    {chip}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>

          {recordingVoice ? (
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 8,
                backgroundColor: "#f9f9f7",
                borderTopWidth: 1,
                borderTopColor: "#c0c8c4",
                paddingHorizontal: 10,
                paddingVertical: 8,
              }}
            >
              <View
                style={{
                  flex: 1,
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  backgroundColor: "#FFFFFF",
                  borderRadius: 26,
                  borderWidth: 1,
                  borderColor: "#c0c8c4",
                  paddingHorizontal: 14,
                  height: 46,
                }}
              >
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  <View
                    style={{
                      width: 10,
                      height: 10,
                      borderRadius: 999,
                      backgroundColor: "#ba1a1a",
                    }}
                  />
                  <Text style={{ fontSize: 14, fontWeight: "700", color: "#1a1c1b" }}>
                    {formatRecSecs(recElapsed)}
                  </Text>
                  <Text style={{ fontSize: 12, color: "#404945" }}>
                    Recording voice...
                  </Text>
                </View>
                <Pressable
                  onPress={() => void handleDiscardVoice()}
                  hitSlop={8}
                  style={{
                    height: 32,
                    width: 32,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Trash2 size={18} color="#ba1a1a" />
                </Pressable>
              </View>
              <Pressable
                onPress={() => void handleToggleVoice()}
                style={{
                  width: 46,
                  height: 46,
                  borderRadius: 999,
                  backgroundColor: "#00372c",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Send size={19} color="#FFFFFF" />
              </Pressable>
            </View>
          ) : (
            <View
              style={{
                flexDirection: "row",
                alignItems: "flex-end",
                gap: 8,
                backgroundColor: "#f9f9f7",
                borderTopWidth: 1,
                borderTopColor: "#c0c8c4",
                paddingHorizontal: 10,
                paddingVertical: 8,
              }}
            >
              <View
                style={{
                  flex: 1,
                  flexDirection: "row",
                  alignItems: "flex-end",
                  backgroundColor: "#FFFFFF",
                  borderRadius: 26,
                  borderWidth: 1,
                  borderColor: "#c0c8c4",
                  paddingHorizontal: 14,
                  paddingVertical: 4,
                  minHeight: 46,
                }}
              >
                <TextInput
                  value={text}
                  onChangeText={handleTextChange}
                  placeholder="Message"
                  placeholderTextColor="#707975"
                  multiline
                  style={{
                    flex: 1,
                    fontSize: 15,
                    color: "#1a1c1b",
                    maxHeight: 110,
                    paddingHorizontal: 4,
                    paddingVertical: 7,
                  }}
                />
                <Pressable
                  onPress={handlePickImage}
                  hitSlop={6}
                  style={{
                    height: 36,
                    width: 34,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Paperclip size={20} color="#404945" />
                </Pressable>
                <Pressable
                  onPress={handleTakePhoto}
                  hitSlop={6}
                  style={{
                    height: 36,
                    width: 34,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Camera size={20} color="#404945" />
                </Pressable>
              </View>
              <Pressable
                onPress={() =>
                  text.trim() ? void handleSendText() : void handleToggleVoice()
                }
                style={{
                  width: 46,
                  height: 46,
                  borderRadius: 999,
                  backgroundColor: "#00372c",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {text.trim() ? (
                  <Send size={19} color="#FFFFFF" />
                ) : (
                  <Mic size={20} color="#FFFFFF" />
                )}
              </Pressable>
            </View>
          )}
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  // Conversations List View
  return (
    <SafeAreaView className="flex-1 bg-[#f9f9f7]" edges={["top"]}>
      <View className="flex-row items-center justify-between border-b border-slate-200 bg-white px-4 py-3">
        <View className="flex-row items-center gap-3">
          <Pressable
            onPress={() => setDrawerOpen(true)}
            className="h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-slate-50"
          >
            <Menu size={20} color="#002018" />
          </Pressable>
          <View>
            <Text className="text-lg font-extrabold text-[#002018]">Messages</Text>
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
              className="flex-row items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3.5"
              style={Shadows.subtleCard}
            >
              <Avatar
                uri={resolveWorkerMediaUrl(item.customerAvatar)}
                name={item.customerName || "Customer"}
                size={44}
              />
              <View className="flex-1 gap-0.5">
                <View className="flex-row items-center justify-between">
                  <Text className="text-sm font-extrabold text-[#002018]" numberOfLines={1}>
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
                  <Text className="text-[11px] font-semibold text-[#00372c]" numberOfLines={1}>
                    {item.jobTitle}
                  </Text>
                ) : null}
                <Text className="text-xs text-slate-500" numberOfLines={1}>
                  {previewText(item.lastMessage)}
                </Text>
              </View>
              {item.unreadCount && item.unreadCount > 0 ? (
                <View className="rounded-full bg-[#00372c] px-2 py-0.5">
                  <Text className="text-[10px] font-extrabold text-white">
                    {item.unreadCount > 99 ? "99+" : item.unreadCount}
                  </Text>
                </View>
              ) : null}
            </Pressable>
          )}
          ListEmptyComponent={
            <EmptyState
              icon={<MessageSquare size={32} color="#00372c" />}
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
