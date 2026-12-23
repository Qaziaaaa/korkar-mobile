import React, { useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
} from "expo-audio";
import * as ImagePicker from "expo-image-picker";
import { useLocalSearchParams, useRouter } from "expo-router";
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
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  Wrench,
  X,
} from "lucide-react-native";
import {
  Alert,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { CustomerDrawer } from "@/components/customer/customer-drawer";
import { GuestSignInCard } from "@/components/customer/guest-sign-in-card";
import { VoiceNotePlayer } from "@/components/shared/voice-note";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { EmptyState, LoadingState } from "@/components/ui/states";
import {
  fetchConversations,
  fetchCustomerVisits,
  fetchMessages,
  markChatRead,
  resolveMediaUrl,
  sendChatMessage,
  uploadChatImage,
  uploadMobileFile,
} from "@/features/customer/customer-api";
import { getAccessToken, getStoredUser } from "@/lib/auth-storage";
import { getSocket } from "@/lib/socket";
import { CHAT_EVENT } from "@/lib/socket-events";

interface ChatTarget {
  id: string;
  jobId: string;
  jobTitle: string;
  technicianName: string;
  technicianAvatar?: string | null;
  technicianPhone?: string;
  status: string;
  lastMessage?: string;
  lastMessageAt?: string;
  unreadCount: number;
}

interface MessageRow {
  id: string;
  senderId?: string;
  text?: string;
  content?: string;
  imageUrl?: string;
  createdAt?: string;
  isRead?: boolean;
}

const QUICK_REPLIES = [
  "Where are you now?",
  "Please call when you arrive",
  "Got it, thanks!",
];

function isInactiveStatus(status?: string): boolean {
  const s = (status || "").toUpperCase();
  return (
    s === "COMPLETED" ||
    s === "CANCELLED" ||
    s === "PAID" ||
    s === "REVIEWED" ||
    s === "DISPUTED" ||
    s.includes("COMPLETE")
  );
}

function getStatusPill(status: string) {
  const s = status.toUpperCase();
  if (s === "IN_PROGRESS" || s === "REPAIR_IN_PROGRESS") {
    return { label: "In Progress", bg: "bg-emerald-50", text: "text-emerald-700" };
  }
  if (s === "ARRIVED" || s === "VISIT_IN_PROGRESS") {
    return { label: "On Site", bg: "bg-amber-50", text: "text-amber-700" };
  }
  return { label: "Scheduled", bg: "bg-teal-50", text: "text-[#00372c]" };
}

function formatTime(iso?: string) {
  if (!iso) return "";
  try {
    return new Date(iso).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

function formatSecs(sec: number) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

function parseVoicePayload(
  body: string
): { audioUrl: string; durationSeconds: number } | null {
  if (!body) return null;
  const trimmed = body.trim();
  if (trimmed.startsWith("{")) {
    try {
      const parsed = JSON.parse(trimmed) as {
        type?: string;
        messageType?: string;
        audioUrl?: string;
        durationSeconds?: number;
      };
      if (
        (parsed.type === "voice" || parsed.messageType === "voice") &&
        parsed.audioUrl
      ) {
        return {
          audioUrl: resolveMediaUrl(parsed.audioUrl) || parsed.audioUrl,
          durationSeconds: Number(parsed.durationSeconds ?? 0),
        };
      }
    } catch {}
  }
  if (trimmed.startsWith("[VOICE_NOTE:")) {
    try {
      const parsed = JSON.parse(
        trimmed.slice("[VOICE_NOTE:".length, -1)
      ) as { audioUrl?: string; durationSeconds?: number };
      if (parsed.audioUrl) {
        return {
          audioUrl: resolveMediaUrl(parsed.audioUrl) || parsed.audioUrl,
          durationSeconds: Number(parsed.durationSeconds ?? 0),
        };
      }
    } catch {}
  }
  if (trimmed.startsWith("VOICE_NOTE:")) {
    const parts = trimmed.split(":");
    const dur = Number(parts[parts.length - 1] ?? 0);
    const url = parts.slice(1, parts.length - 1).join(":");
    if (url) {
      return {
        audioUrl: resolveMediaUrl(url) || url,
        durationSeconds: Number.isNaN(dur) ? 0 : dur,
      };
    }
  }
  if (trimmed.startsWith("[Voice] ")) {
    const url = trimmed.replace("[Voice] ", "");
    return {
      audioUrl: resolveMediaUrl(url) || url,
      durationSeconds: 0,
    };
  }
  return null;
}

function formatLastMessagePreview(raw?: string): string {
  if (!raw) return "Tap to chat with technician";
  if (parseVoicePayload(raw)) return "🎤 Voice Note";
  if (raw.startsWith("[Photo]")) return "📷 Photo";
  return raw;
}

export default function CustomerChatScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ jobId?: string; visitId?: string }>();
  const user = getStoredUser("CUSTOMER");
  const isSignedIn = Boolean(getAccessToken("CUSTOMER"));
  const queryClient = useQueryClient();
  const flatListRef = useRef<FlatList<MessageRow>>(null);
  const voiceStartRef = useRef<number>(0);
  const typingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTypingEmitRef = useRef<number>(0);
  const recTickRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedTarget, setSelectedTarget] = useState<ChatTarget | null>(null);
  const [draft, setDraft] = useState("");
  const [msgLimit, setMsgLimit] = useState(50);
  const [isOtherTyping, setIsOtherTyping] = useState(false);
  const [sending, setSending] = useState(false);
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const [isRecordingVoice, setIsRecordingVoice] = useState(false);
  const [recElapsed, setRecElapsed] = useState(0);

  const {
    data: conversations = [],
    isLoading: convLoading,
    refetch,
    isRefetching,
  } = useQuery({
    queryKey: ["customer", "conversations"],
    queryFn: fetchConversations,
    enabled: isSignedIn,
  });

  const { data: visits = [] } = useQuery({
    queryKey: ["customer", "visits"],
    queryFn: fetchCustomerVisits,
    enabled: isSignedIn,
  });

  const targets = useMemo<ChatTarget[]>(() => {
    const map = new Map<string, ChatTarget>();

    for (const c of conversations as Array<{
      id: string;
      jobId?: string;
      lastMessage?: string;
      lastMessageAt?: string;
      updatedAt?: string;
      unreadCount?: number;
      job?: { id: string; title?: string; status?: string };
      worker?: { name?: string; avatarUrl?: string | null; phone?: string };
    }>) {
      if (isInactiveStatus(c.job?.status)) continue;
      map.set(c.id, {
        id: c.id,
        jobId: c.jobId || c.id,
        jobTitle: c.job?.title || "Service Request",
        technicianName: c.worker?.name || "Technician",
        technicianAvatar: resolveMediaUrl(c.worker?.avatarUrl),
        technicianPhone: c.worker?.phone,
        status: c.job?.status || "SCHEDULED",
        lastMessage: c.lastMessage,
        lastMessageAt: c.lastMessageAt || c.updatedAt,
        unreadCount: c.unreadCount ?? 0,
      });
    }

    for (const v of visits as Array<{
      id: string;
      jobId?: string;
      status?: string;
      job?: { title?: string };
      worker?: { name?: string; avatarUrl?: string | null; phone?: string };
    }>) {
      if (isInactiveStatus(v.status)) continue;
      const key = v.jobId || v.id;
      const exists = Array.from(map.values()).some((t) => t.jobId === key);
      if (!exists) {
        map.set(key, {
          id: "",
          jobId: key,
          jobTitle: v.job?.title || "Scheduled Visit",
          technicianName: v.worker?.name || "Assigned Technician",
          technicianAvatar: resolveMediaUrl(v.worker?.avatarUrl),
          technicianPhone: v.worker?.phone,
          status: v.status || "SCHEDULED",
          unreadCount: 0,
        });
      }
    }

    return Array.from(map.values());
  }, [conversations, visits]);

  useEffect(() => {
    const targetParam = params.jobId || params.visitId;
    if (targetParam && !selectedTarget && targets.length > 0) {
      const match = targets.find(
        (t) => t.jobId === targetParam || t.id === targetParam
      );
      if (match) setSelectedTarget(match);
    }
  }, [params.jobId, params.visitId, targets, selectedTarget]);

  const filteredTargets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return targets;
    return targets.filter(
      (t) =>
        t.technicianName.toLowerCase().includes(q) ||
        t.jobTitle.toLowerCase().includes(q) ||
        t.jobId.toLowerCase().includes(q)
    );
  }, [targets, searchQuery]);

  const { data: messages = [] } = useQuery({
    queryKey: ["customer", "messages", selectedTarget?.id, msgLimit],
    queryFn: () => fetchMessages(selectedTarget!.id, 1, msgLimit),
    enabled: Boolean(selectedTarget?.id),
  });

  const invertedMessages = useMemo(() => {
    const seen = new Set<string>();
    const unique: MessageRow[] = [];
    for (const m of messages as MessageRow[]) {
      if (m.id) {
        if (seen.has(m.id)) continue;
        seen.add(m.id);
      }
      unique.push(m);
    }
    return unique.reverse();
  }, [messages]);

  // Global list-view Socket.IO listener for live unread/lastMessage updates
  useEffect(() => {
    if (!isSignedIn) return;
    const socket = getSocket("CUSTOMER");
    const onAnyMessage = () => {
      void queryClient.invalidateQueries({
        queryKey: ["customer", "conversations"],
      });
    };
    socket.on(CHAT_EVENT.receive, onAnyMessage);
    return () => {
      socket.off(CHAT_EVENT.receive, onAnyMessage);
    };
  }, [isSignedIn, queryClient]);

  // Active thread Socket.IO listeners
  useEffect(() => {
    if (!selectedTarget?.id) return;
    const convId = selectedTarget.id;
    const jobId = selectedTarget.jobId;
    const socket = getSocket("CUSTOMER");
    socket.emit(CHAT_EVENT.join, { conversationId: convId });
    void markChatRead(convId).catch(() => {});

    const onMessage = (payload?: {
      conversationId?: string;
      jobId?: string;
      message?: MessageRow;
    }) => {
      void queryClient.invalidateQueries({
        queryKey: ["customer", "conversations"],
      });
      if (
        payload?.conversationId &&
        payload.conversationId !== convId &&
        payload.jobId !== jobId
      ) {
        return;
      }
      void markChatRead(convId).catch(() => {});
      if (payload?.message?.id) {
        const incoming = payload.message;
        queryClient.setQueryData<MessageRow[]>(
          ["customer", "messages", convId, msgLimit],
          (old = []) => {
            if (old.some((m) => m.id === incoming.id)) return old;
            const inText = (incoming.text || incoming.content || "").trim();
            const optIdx = old.findIndex(
              (m) =>
                m.id?.startsWith("opt-") &&
                (m.senderId === incoming.senderId || !m.senderId) &&
                (m.text || m.content || "").trim() === inText
            );
            if (optIdx !== -1) {
              return old.map((m, i) => (i === optIdx ? { ...m, ...incoming } : m));
            }
            return [...old, incoming];
          }
        );
        return;
      }
      void queryClient.invalidateQueries({
        queryKey: ["customer", "messages", convId],
      });
    };
    const onTyping = (payload?: {
      conversationId?: string;
      jobId?: string;
      userId?: string;
    }) => {
      if (payload?.userId && payload.userId === user?.id) return;
      if (
        payload?.conversationId &&
        payload.conversationId !== convId &&
        payload.jobId !== jobId
      ) {
        return;
      }
      setIsOtherTyping(true);
    };
    const onStopTyping = (payload?: {
      conversationId?: string;
      jobId?: string;
      userId?: string;
    }) => {
      if (
        payload?.conversationId &&
        payload.conversationId !== convId &&
        payload.jobId !== jobId
      ) {
        return;
      }
      setIsOtherTyping(false);
    };
    const onRead = (payload?: { conversationId?: string; jobId?: string }) => {
      if (
        payload?.conversationId &&
        payload.conversationId !== convId &&
        payload.jobId !== jobId
      ) {
        return;
      }
      queryClient.setQueryData<MessageRow[]>(
        ["customer", "messages", convId, msgLimit],
        (old = []) =>
          Array.isArray(old)
            ? old.map((m) => (m.senderId === user?.id ? { ...m, isRead: true } : m))
            : []
      );
    };

    socket.on(CHAT_EVENT.receive, onMessage);
    socket.on(CHAT_EVENT.typing, onTyping);
    socket.on(CHAT_EVENT.stopTyping, onStopTyping);
    socket.on("chat:read", onRead);

    return () => {
      if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
      socket.emit(CHAT_EVENT.leave, { conversationId: convId });
      socket.off(CHAT_EVENT.receive, onMessage);
      socket.off(CHAT_EVENT.typing, onTyping);
      socket.off(CHAT_EVENT.stopTyping, onStopTyping);
      socket.off("chat:read", onRead);
    };
  }, [selectedTarget?.id, selectedTarget?.jobId, user?.id, msgLimit, queryClient]);

  useEffect(() => {
    return () => {
      if (recTickRef.current) clearInterval(recTickRef.current);
      if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    };
  }, []);

  const bindConversationAfterSend = async (
    target: ChatTarget
  ): Promise<string> => {
    if (target.id) return target.id;
    const updated = await fetchConversations();
    const match = (updated as Array<{ id: string; jobId?: string }>).find(
      (c) => c.jobId === target.jobId
    );
    if (match?.id) {
      setSelectedTarget((prev) => (prev ? { ...prev, id: match.id } : prev));
      return match.id;
    }
    return "";
  };

  const handleSend = async (overrideText?: string) => {
    const rawText = (overrideText ?? draft).trim();
    if (!selectedTarget || !rawText) return;
    if (!overrideText) setDraft("");

    const activeCacheKey = [
      "customer",
      "messages",
      selectedTarget.id,
      msgLimit,
    ];
    const tempId = `opt-${Date.now()}`;
    const optimisticRow: MessageRow = {
      id: tempId,
      senderId: user?.id,
      text: rawText,
      content: rawText,
      createdAt: new Date().toISOString(),
      isRead: false,
    };
    queryClient.setQueryData<MessageRow[]>(activeCacheKey, (old = []) => [
      ...(Array.isArray(old) ? old : []),
      optimisticRow,
    ]);
    flatListRef.current?.scrollToOffset({ offset: 0, animated: true });

    try {
      const socket = getSocket("CUSTOMER");
      if (selectedTarget.id) {
        socket.emit(CHAT_EVENT.stopTyping, {
          conversationId: selectedTarget.id,
        });
      }
      const sent = (await sendChatMessage(selectedTarget.id, {
        text: rawText,
        jobId: selectedTarget.jobId,
      })) as Partial<MessageRow> & { conversationId?: string };
      const activeConvId = await bindConversationAfterSend(selectedTarget);
      const resolvedRow: MessageRow = {
        ...optimisticRow,
        ...sent,
        text: sent?.text ?? sent?.content ?? rawText,
        content: sent?.content ?? sent?.text ?? rawText,
      };
      const mergeResolved = (list: MessageRow[]) => {
        const alreadyFromSocket =
          resolvedRow.id &&
          resolvedRow.id !== tempId &&
          list.some((m) => m.id === resolvedRow.id);
        if (alreadyFromSocket) {
          return list
            .filter((m) => m.id !== tempId)
            .map((m) => (m.id === resolvedRow.id ? { ...m, ...resolvedRow } : m));
        }
        return list.map((m) => (m.id === tempId ? resolvedRow : m));
      };
      if (!selectedTarget.id && activeConvId) {
        const currentList =
          queryClient.getQueryData<MessageRow[]>(activeCacheKey) || [optimisticRow];
        queryClient.setQueryData<MessageRow[]>(
          ["customer", "messages", activeConvId, msgLimit],
          mergeResolved(currentList)
        );
      } else {
        queryClient.setQueryData<MessageRow[]>(activeCacheKey, (old = []) =>
          mergeResolved(old)
        );
      }
      void queryClient.invalidateQueries({
        queryKey: ["customer", "conversations"],
      });
    } catch (err) {
      queryClient.setQueryData<unknown[]>(activeCacheKey, (old = []) =>
        Array.isArray(old)
          ? old.filter((m) => (m as { id?: string })?.id !== tempId)
          : []
      );
      if (!overrideText) setDraft(rawText);
      Alert.alert(
        "Message Not Sent",
        err instanceof Error ? err.message : "Could not send message."
      );
    }
  };

  const sendImageUri = async (uri: string) => {
    if (!selectedTarget || sending) return;
    setSending(true);
    try {
      const imageKey = await uploadChatImage(uri);
      if (!imageKey) {
        Alert.alert("Upload Failed", "Could not upload image.");
        return;
      }
      await sendChatMessage(selectedTarget.id, {
        text: "",
        imageKey,
        jobId: selectedTarget.jobId,
      });
      const activeConvId = await bindConversationAfterSend(selectedTarget);
      if (activeConvId) {
        await queryClient.invalidateQueries({
          queryKey: ["customer", "messages", activeConvId],
        });
      }
      void queryClient.invalidateQueries({
        queryKey: ["customer", "conversations"],
      });
    } catch (err) {
      Alert.alert(
        "Send Failed",
        err instanceof Error ? err.message : "Could not send image."
      );
    } finally {
      setSending(false);
    }
  };

  const handlePickImage = async () => {
    if (!selectedTarget || sending) return;
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert(
        "Permission Required",
        "Allow photo library access to send images."
      );
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.75,
    });
    if (!res.canceled && res.assets[0]) {
      await sendImageUri(res.assets[0].uri);
    }
  };

  const handleTakePhoto = async () => {
    if (!selectedTarget || sending) return;
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert(
        "Permission Required",
        "Allow camera access to take photos."
      );
      return;
    }
    const res = await ImagePicker.launchCameraAsync({
      mediaTypes: ["images"],
      quality: 0.75,
    });
    if (!res.canceled && res.assets[0]) {
      await sendImageUri(res.assets[0].uri);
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
    setIsRecordingVoice(false);
    setRecElapsed(0);
  };

  const handleToggleVoice = async () => {
    if (!selectedTarget) return;
    if (isRecordingVoice) {
      stopRecordingTimers();
      try {
        await recorder.stop();
        setIsRecordingVoice(false);
        const durationSeconds = Math.max(
          1,
          Math.round((Date.now() - voiceStartRef.current) / 1000)
        );
        const localUri = recorder.uri;
        if (localUri) {
          const remoteUrl = await uploadMobileFile(
            "/uploads/voice-note",
            localUri,
            "file",
            "audio/mp4"
          );
          if (!remoteUrl) {
            Alert.alert("Upload Failed", "Could not upload voice note.");
            return;
          }
          const payload = JSON.stringify({
            type: "voice",
            messageType: "voice",
            audioUrl: remoteUrl,
            durationSeconds,
          });
          await sendChatMessage(selectedTarget.id, {
            text: payload,
            jobId: selectedTarget.jobId,
          });
          const activeConvId = await bindConversationAfterSend(selectedTarget);
          if (activeConvId) {
            await queryClient.invalidateQueries({
              queryKey: ["customer", "messages", activeConvId],
            });
          }
          void queryClient.invalidateQueries({
            queryKey: ["customer", "conversations"],
          });
        }
      } catch (err) {
        setIsRecordingVoice(false);
        Alert.alert(
          "Voice Error",
          err instanceof Error ? err.message : "Could not send voice note."
        );
      }
      return;
    }
    try {
      const perm = await requestRecordingPermissionsAsync();
      if (!perm.granted) {
        Alert.alert(
          "Microphone Permission",
          "Allow microphone access to record voice messages."
        );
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
      setIsRecordingVoice(true);
      recTickRef.current = setInterval(() => {
        setRecElapsed((p) => p + 1);
      }, 1000);
    } catch {
      Alert.alert("Recording Error", "Could not start voice recording.");
    }
  };

  // THREAD VIEW
  if (selectedTarget) {
    const pill = getStatusPill(selectedTarget.status);
    const shortOrder = selectedTarget.jobId.slice(-6).toUpperCase();
    return (
      <SafeAreaView className="flex-1 bg-white" edges={["top", "bottom"]}>
        {/* 1. Chat Top Header (100% Worker & Web Parity) */}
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
                setSelectedTarget(null);
                setIsOtherTyping(false);
              }}
              hitSlop={8}
              style={{ padding: 4 }}
            >
              <ArrowLeft size={20} color="#404945" />
            </Pressable>
            <View style={{ position: "relative" }}>
              <Avatar
                uri={selectedTarget.technicianAvatar}
                name={selectedTarget.technicianName}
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
                {selectedTarget.technicianName}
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
                  {isOtherTyping
                    ? "Typing..."
                    : `Verified Technician · Order #${shortOrder}`}
                </Text>
              </View>
            </View>
          </View>

          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            {selectedTarget.technicianPhone ? (
              <Pressable
                onPress={() =>
                  void Linking.openURL(`tel:${selectedTarget.technicianPhone}`)
                }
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
            {selectedTarget.jobTitle}
          </Text>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 5,
              borderRadius: 999,
              backgroundColor: "#ffddb7",
              borderWidth: 1,
              borderColor: "#ffb95d",
              paddingHorizontal: 10,
              paddingVertical: 3,
            }}
          >
            <View
              style={{
                width: 6,
                height: 6,
                borderRadius: 999,
                backgroundColor: "#855400",
              }}
            />
            <Text style={{ fontSize: 10.5, fontWeight: "700", color: "#653e00" }}>
              {pill.label}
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
                Send a message or voice note below to coordinate with your technician.
              </Text>
            </View>
          ) : (
            <FlatList
              ref={flatListRef}
              data={invertedMessages}
              inverted
              keyboardShouldPersistTaps="handled"
              removeClippedSubviews={false}
              keyExtractor={(item, idx) => item.id || String(idx)}
              contentContainerStyle={{
                padding: 16,
                gap: 10,
              }}
              ListFooterComponent={
                messages.length >= msgLimit ? (
                  <Pressable
                    onPress={() => setMsgLimit((prev) => prev + 50)}
                    className="self-center px-3 py-1.5 rounded-full bg-white border border-slate-200 mb-2"
                  >
                    <Text className="text-[11px] font-bold text-[#00372c]">
                      Load older messages
                    </Text>
                  </Pressable>
                ) : undefined
              }
              renderItem={({ item }) => {
              const isMine = item.senderId === user?.id;
              const body = item.text || item.content || "";
              const voiceData = parseVoicePayload(body);
              const resolvedImg = resolveMediaUrl(item.imageUrl);
              const showText =
                Boolean(body.trim()) &&
                !voiceData &&
                body.trim() !== "[Photo]";
              const timeLabel = formatTime(item.createdAt);

              if (voiceData && !resolvedImg) {
                return (
                  <View
                    className={`max-w-[84%] ${isMine ? "self-end" : "self-start"}`}
                  >
                    <VoiceNotePlayer
                      uri={voiceData.audioUrl}
                      durationSeconds={voiceData.durationSeconds}
                      isMine={isMine}
                      avatarUri={
                        isMine
                          ? resolveMediaUrl(user?.avatarUrl)
                          : selectedTarget.technicianAvatar
                      }
                      avatarName={
                        isMine
                          ? user?.name || "Me"
                          : selectedTarget.technicianName || "Technician"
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
                  {resolvedImg ? (
                    <Image
                      source={{ uri: resolvedImg }}
                      className="mb-1.5 h-44 w-56 rounded-xl"
                      resizeMode="cover"
                    />
                  ) : null}
                  {voiceData ? (
                    <VoiceNotePlayer
                      uri={voiceData.audioUrl}
                      durationSeconds={voiceData.durationSeconds}
                      isMine={isMine}
                      showMeta={false}
                    />
                  ) : showText ? (
                    <Text
                      className={`text-[13.5px] leading-5 ${
                        isMine ? "text-white" : "text-[#002018]"
                      }`}
                    >
                      {body}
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

          {isOtherTyping ? (
            <View className="px-4 pb-1.5 flex-row items-center gap-1.5">
              <View className="px-3 py-1.5 rounded-2xl bg-white border border-slate-200">
                <Text className="text-[11px] font-semibold text-[#00372c]">
                  {selectedTarget.technicianName} is typing...
                </Text>
              </View>
            </View>
          ) : null}

          {/* Quick Reply Bar */}
          {!isRecordingVoice ? (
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
                {QUICK_REPLIES.map((qr) => (
                  <Pressable
                    key={qr}
                    onPress={() => void handleSend(qr)}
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
                      {qr}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
            </View>
          ) : null}

          {/* Input Bar / Recording Bar */}
          {isRecordingVoice ? (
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
                    {formatSecs(recElapsed)}
                  </Text>
                  <Text style={{ fontSize: 12, color: "#404945" }}>
                    Recording voice...
                  </Text>
                </View>
                <Pressable
                  onPress={handleDiscardVoice}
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
                onPress={handleToggleVoice}
                style={{
                  height: 46,
                  width: 46,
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
                  value={draft}
                  onChangeText={(t) => {
                    setDraft(t);
                    if (selectedTarget?.id) {
                      const socket = getSocket("CUSTOMER");
                      if (t.trim()) {
                        const now = Date.now();
                        if (now - lastTypingEmitRef.current > 1500) {
                          lastTypingEmitRef.current = now;
                          socket.emit(CHAT_EVENT.typing, {
                            conversationId: selectedTarget.id,
                          });
                        }
                        if (typingTimerRef.current)
                          clearTimeout(typingTimerRef.current);
                        typingTimerRef.current = setTimeout(() => {
                          socket.emit(CHAT_EVENT.stopTyping, {
                            conversationId: selectedTarget.id,
                          });
                        }, 2500);
                      } else {
                        if (typingTimerRef.current)
                          clearTimeout(typingTimerRef.current);
                        socket.emit(CHAT_EVENT.stopTyping, {
                          conversationId: selectedTarget.id,
                        });
                      }
                    }
                  }}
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
                  disabled={sending}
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
                  disabled={sending}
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
                  draft.trim() ? void handleSend() : void handleToggleVoice()
                }
                disabled={!draft.trim() && sending}
                style={{
                  height: 46,
                  width: 46,
                  borderRadius: 999,
                  backgroundColor: "#00372c",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {draft.trim() ? (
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

  // CONVERSATIONS LIST VIEW
  return (
    <SafeAreaView className="flex-1 bg-[#f9f9f7]" edges={["top"]}>
      <CustomerDrawer visible={drawerOpen} onClose={() => setDrawerOpen(false)} />

      <View className="flex-row items-center justify-between border-b border-slate-200 bg-white px-4 py-3">
        <View className="flex-row items-center gap-3">
          <Pressable
            onPress={() => setDrawerOpen(true)}
            className="h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-slate-50"
          >
            <Menu size={20} color="#002018" />
          </Pressable>
          <View>
            <Text className="text-lg font-extrabold text-[#002018]">
              Messages
            </Text>
            <Text className="text-[11px] text-slate-500">
              {targets.length} technician chats
            </Text>
          </View>
        </View>
      </View>

      {/* Search Bar */}
      <View className="px-4 pt-3 pb-2">
        <View className="flex-row items-center h-10 rounded-xl border border-slate-200 bg-white px-3">
          <Search size={15} color="#707975" />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search by technician or job..."
            placeholderTextColor="#707975"
            className="flex-1 ml-2 text-xs font-medium text-[#002018]"
          />
          {searchQuery ? (
            <Pressable onPress={() => setSearchQuery("")}>
              <X size={14} color="#707975" />
            </Pressable>
          ) : null}
        </View>
      </View>

      {!isSignedIn ? (
        <GuestSignInCard
          title="Sign in to view messages"
          description="Chat directly with your assigned technicians and share photos or voice notes."
          returnTo="/(customer)/chat"
        />
      ) : convLoading ? (
        <LoadingState label="Loading messages..." />
      ) : (
        <FlatList
          data={filteredTargets}
          keyExtractor={(item) => item.id || item.jobId}
          contentContainerClassName="px-4 gap-3 pb-8"
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={() => {
                void refetch();
              }}
            />
          }
          ListEmptyComponent={
            <EmptyState
              title={
                searchQuery.trim() ? "No matching chats" : "No active chats yet"
              }
              description={
                searchQuery.trim()
                  ? "Try searching with a different technician name or job title."
                  : "Once you confirm a technician for a job, your chat thread will appear here."
              }
              icon={<MessageSquare size={28} color="#404945" />}
              action={
                !searchQuery.trim() ? (
                  <Button
                    onPress={() => router.push("/(customer)/jobs")}
                    className="bg-[#00372c]"
                  >
                    View My Bookings
                  </Button>
                ) : undefined
              }
            />
          }
          ListFooterComponent={
            filteredTargets.length > 0 ? (
              <View className="flex-row items-center justify-center gap-1.5 py-3">
                <ShieldCheck size={14} color="#2a6959" />
                <Text className="text-[11px] font-semibold text-slate-500">
                  100% Verified Technicians
                </Text>
              </View>
            ) : undefined
          }
          renderItem={({ item }) => {
            const pill = getStatusPill(item.status);
            return (
              <Pressable
                onPress={() => setSelectedTarget(item)}
                className="flex-row items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3.5"
              >
                <View className="relative">
                  <Avatar
                    uri={item.technicianAvatar}
                    name={item.technicianName}
                    size={46}
                  />
                  <View className="absolute bottom-0 right-0 h-3 w-3 rounded-full bg-emerald-500 border-2 border-white" />
                </View>
                <View className="flex-1 gap-0.5">
                  <View className="flex-row items-center justify-between gap-2">
                    <View className="flex-row items-center gap-1 flex-1">
                      <Text
                        className="text-sm font-extrabold text-[#002018]"
                        numberOfLines={1}
                      >
                        {item.technicianName}
                      </Text>
                      <ShieldCheck size={13} color="#00372c" />
                    </View>
                    <View className={`px-2 py-0.5 rounded-full ${pill.bg}`}>
                      <Text className={`text-[10px] font-bold ${pill.text}`}>
                        {pill.label}
                      </Text>
                    </View>
                  </View>
                  <View className="flex-row items-center gap-1">
                    <Wrench size={11} color="#00372c" />
                    <Text
                      className="text-xs font-semibold text-[#00372c] flex-1"
                      numberOfLines={1}
                    >
                      {item.jobTitle}
                    </Text>
                  </View>
                  <Text className="text-xs text-slate-500" numberOfLines={1}>
                    {formatLastMessagePreview(item.lastMessage)}
                  </Text>
                </View>

                <View className="items-end justify-between gap-1">
                  {item.lastMessageAt ? (
                    <Text className="text-[10px] text-slate-400">
                      {formatTime(item.lastMessageAt)}
                    </Text>
                  ) : null}
                  {item.unreadCount > 0 ? (
                    <View className="min-w-[20px] h-5 px-1.5 rounded-full bg-[#00372c] items-center justify-center">
                      <Text className="text-[10px] font-extrabold text-white">
                        {item.unreadCount > 99 ? "99+" : item.unreadCount}
                      </Text>
                    </View>
                  ) : null}
                </View>
              </Pressable>
            );
          }}
        />
      )}
    </SafeAreaView>
  );
}
