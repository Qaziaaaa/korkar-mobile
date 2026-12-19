import React, { useEffect, useRef, useState } from "react";
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioPlayer,
  useAudioPlayerStatus,
  useAudioRecorder,
} from "expo-audio";
import { Check, CheckCheck, Mic, Pause, Play, Square, Trash2, Volume2 } from "lucide-react-native";
import { Alert, Pressable, Text, View } from "react-native";
import { Avatar } from "@/components/ui/avatar";

const DEFAULT_WAVEFORM = [
  24, 42, 65, 36, 82, 54, 38, 92, 60, 32, 76, 48, 66, 94, 44, 58, 30, 74, 52, 34,
  68, 86, 46, 62, 38, 72, 48, 30,
];

function formatSecs(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function VoiceNotePlayer({
  uri,
  durationSeconds = 0,
  isMine = false,
  avatarUri,
  avatarName = "User",
  timestamp,
  isRead = false,
  showMeta = true,
  onDelete,
}: {
  uri: string;
  durationSeconds?: number;
  isMine?: boolean;
  avatarUri?: string | null;
  avatarName?: string;
  timestamp?: string;
  isRead?: boolean;
  showMeta?: boolean;
  onDelete?: () => void;
}) {
  const player = useAudioPlayer(uri);
  const status = useAudioPlayerStatus(player);

  const totalDur =
    status.duration && status.duration > 0 ? status.duration : durationSeconds;
  const currentTime = status.currentTime ?? 0;
  const progressPct = totalDur > 0 ? Math.min(100, (currentTime / totalDur) * 100) : 0;

  const togglePlay = async () => {
    try {
      await setAudioModeAsync({
        allowsRecording: false,
        playsInSilentMode: true,
      });
      if (status.playing) {
        player.pause();
      } else {
        if (status.didJustFinish) {
          await player.seekTo(0);
        }
        player.play();
      }
    } catch {
      Alert.alert("Playback Error", "Could not play voice note.");
    }
  };

  const displaySecs =
    status.playing || currentTime > 0 ? currentTime : totalDur;

  const avatarBlock = (
    <View style={{ position: "relative", width: 42, height: 42 }}>
      <Avatar uri={avatarUri} name={avatarName} size={42} />
      <View
        style={{
          position: "absolute",
          bottom: -2,
          ...(isMine ? { right: -4 } : { left: -4 }),
          width: 18,
          height: 18,
          borderRadius: 999,
          backgroundColor: isMine ? "#123B5D" : "#FFFFFF",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Mic size={12} color={isMine ? "#38BDF8" : "#0F8B8D"} />
      </View>
    </View>
  );

  const playButton = (
    <Pressable
      onPress={togglePlay}
      hitSlop={8}
      style={{
        width: 28,
        height: 32,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {status.playing ? (
        <Pause
          size={20}
          color={isMine ? "#E2E8F0" : "#64748B"}
          fill={isMine ? "#E2E8F0" : "#64748B"}
        />
      ) : (
        <Play
          size={20}
          color={isMine ? "#E2E8F0" : "#64748B"}
          fill={isMine ? "#E2E8F0" : "#64748B"}
        />
      )}
    </Pressable>
  );

  const waveformBlock = (
    <View style={{ flex: 1, minWidth: 145 }}>
      <View
        style={{
          height: 26,
          flexDirection: "row",
          alignItems: "center",
          gap: 2.2,
          position: "relative",
          paddingLeft: 5,
        }}
      >
        <View
          style={{
            position: "absolute",
            left: `${Math.min(93, Math.max(0, progressPct))}%`,
            zIndex: 2,
            width: 11,
            height: 11,
            borderRadius: 999,
            backgroundColor: isMine ? "#38BDF8" : "#0F8B8D",
          }}
        />
        {DEFAULT_WAVEFORM.map((h, i) => {
          const barPct = (i / DEFAULT_WAVEFORM.length) * 100;
          const isPlayed = barPct <= progressPct && progressPct > 0;
          return (
            <View
              key={i}
              style={{
                flex: 1,
                height: `${Math.max(20, h)}%`,
                borderRadius: 999,
                backgroundColor: isMine
                  ? isPlayed
                    ? "#38BDF8"
                    : "rgba(255,255,255,0.34)"
                  : isPlayed
                  ? "#0F8B8D"
                  : "#CBD5E1",
              }}
            />
          );
        })}
      </View>

      {showMeta ? (
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            marginTop: 4,
          }}
        >
          <Text
            style={{
              fontSize: 10.5,
              fontWeight: "500",
              color: isMine ? "#CBD5E1" : "#64748B",
            }}
          >
            {formatSecs(displaySecs)}
          </Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
            {timestamp ? (
              <Text
                style={{
                  fontSize: 10.5,
                  color: isMine ? "#CBD5E1" : "#64748B",
                }}
              >
                {timestamp}
              </Text>
            ) : null}
            {isMine ? (
              isRead ? (
                <CheckCheck size={13} color="#38BDF8" />
              ) : (
                <Check size={13} color="#94A3B8" />
              )
            ) : null}
            {onDelete ? (
              <Pressable onPress={onDelete} hitSlop={6}>
                <Trash2 size={12} color="#DC2626" />
              </Pressable>
            ) : null}
          </View>
        </View>
      ) : null}
    </View>
  );

  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        paddingHorizontal: 12,
        paddingVertical: 10,
        borderRadius: 16,
        ...(isMine
          ? {
              backgroundColor: "#123B5D",
              borderBottomRightRadius: 4,
            }
          : {
              backgroundColor: "#FFFFFF",
              borderWidth: 1,
              borderColor: "#E2E8F0",
              borderBottomLeftRadius: 4,
            }),
      }}
    >
      {isMine ? (
        <>
          {avatarBlock}
          {playButton}
          {waveformBlock}
        </>
      ) : (
        <>
          {playButton}
          {waveformBlock}
          {avatarBlock}
        </>
      )}
    </View>
  );
}

export function VoiceNoteRecorder({
  voiceUri,
  durationSeconds = 0,
  onRecorded,
  onClear,
}: {
  voiceUri?: string;
  durationSeconds?: number;
  onRecorded: (uri: string, durationSec: number) => void;
  onClear: () => void;
}) {
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const [isRecording, setIsRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [liveWave, setLiveWave] = useState<number[]>(DEFAULT_WAVEFORM);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const waveRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (waveRef.current) clearInterval(waveRef.current);
    };
  }, []);

  const clearTimers = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (waveRef.current) {
      clearInterval(waveRef.current);
      waveRef.current = null;
    }
  };

  const startRecording = async () => {
    try {
      const perm = await requestRecordingPermissionsAsync();
      if (!perm.granted) {
        Alert.alert(
          "Microphone Permission",
          "Allow microphone access to record a voice note."
        );
        return;
      }
      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });
      await recorder.prepareToRecordAsync();
      recorder.record();
      setIsRecording(true);
      setElapsed(0);
      timerRef.current = setInterval(() => {
        setElapsed((prev) => {
          if (prev >= 119) {
            void stopRecording();
            return 120;
          }
          return prev + 1;
        });
      }, 1000);
      waveRef.current = setInterval(() => {
        setLiveWave(
          Array.from({ length: 20 }, () => Math.floor(20 + Math.random() * 75))
        );
      }, 150);
    } catch {
      Alert.alert("Recording Error", "Could not start microphone recording.");
    }
  };

  const stopRecording = async () => {
    if (!isRecording) return;
    clearTimers();
    try {
      await recorder.stop();
      setIsRecording(false);
      if (recorder.uri) {
        onRecorded(recorder.uri, Math.max(1, elapsed));
      }
    } catch {
      setIsRecording(false);
    }
  };

  const cancelRecording = async () => {
    clearTimers();
    try {
      await recorder.stop();
    } catch {}
    setIsRecording(false);
    setElapsed(0);
  };

  return (
    <View className="bg-white rounded-xl p-2.5 gap-2">
      <View className="flex-row items-center justify-between gap-1">
        <View className="flex-row items-center gap-1.5">
          <Volume2 size={14} color="#0F8B8D" />
          <Text className="text-xs font-bold text-[#123B5D]">Voice Note</Text>
        </View>
        <View className="bg-slate-50 px-2 py-0.5 rounded-full">
          <Text className="text-[10px] font-medium text-slate-500">
            Up to 2 mins
          </Text>
        </View>
      </View>

      {isRecording ? (
        <View className="gap-2.5 bg-rose-50 border border-red-200 rounded-2xl p-3">
          <View className="flex-row items-center justify-between gap-2">
            <View className="flex-row items-center gap-2">
              <View className="h-2.5 w-2.5 rounded-full bg-red-600" />
              <Text className="text-xs font-extrabold text-red-700 uppercase tracking-wide">
                Recording...
              </Text>
            </View>
            <View className="flex-row items-center gap-1 bg-white/80 px-2 py-0.5 rounded-md border border-red-200">
              <Text className="text-xs font-bold text-red-700">
                {formatSecs(elapsed)}
              </Text>
              <Text className="text-xs text-red-400">/ 2:00</Text>
            </View>
          </View>

          <View className="flex-row items-center justify-between gap-1 h-10 px-1.5 bg-white/80 rounded-xl border border-red-100">
            {liveWave.map((h, i) => (
              <View
                key={i}
                style={{ height: `${h}%` }}
                className="flex-1 rounded-full bg-red-500"
              />
            ))}
          </View>

          <View className="flex-row items-center justify-between gap-2 pt-0.5">
            <Pressable
              onPress={cancelRecording}
              className="flex-row items-center gap-1 px-2.5 py-1.5 rounded-xl border border-red-200 bg-white"
            >
              <Trash2 size={12} color="#DC2626" />
              <Text className="text-[11px] font-bold text-red-600">Discard</Text>
            </Pressable>
            <Pressable
              onPress={stopRecording}
              className="flex-row items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-red-600"
            >
              <Square size={11} color="#FFFFFF" />
              <Text className="text-[11px] font-bold text-white">
                Stop Recording
              </Text>
            </Pressable>
          </View>
        </View>
      ) : voiceUri ? (
        <VoiceNotePlayer
          uri={voiceUri}
          durationSeconds={durationSeconds}
          onDelete={onClear}
        />
      ) : (
        <Pressable
          onPress={startRecording}
          className="w-full py-3.5 px-3 rounded-2xl bg-teal-50/40 border border-dashed border-teal-300 items-center justify-center gap-1.5"
        >
          <View className="h-9 w-9 rounded-full bg-[#0F8B8D]/10 items-center justify-center">
            <Mic size={18} color="#0F8B8D" />
          </View>
          <View className="items-center">
            <Text className="text-xs font-bold text-[#123B5D]">
              Tap to Record Voice Note
            </Text>
            <Text className="text-[10px] font-medium text-slate-500 mt-0.5">
              Describe the problem in your own words
            </Text>
          </View>
        </Pressable>
      )}
    </View>
  );
}
