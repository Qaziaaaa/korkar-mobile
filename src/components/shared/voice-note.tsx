import React, { useEffect, useRef, useState } from "react";
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioPlayer,
  useAudioPlayerStatus,
  useAudioRecorder,
} from "expo-audio";
import { Mic, Pause, Play, Square, Trash2, Volume2 } from "lucide-react-native";
import { Alert, Pressable, Text, View } from "react-native";

const DEFAULT_WAVEFORM = [
  28, 45, 70, 38, 85, 55, 40, 90, 62, 35, 78, 48, 65, 92, 42, 58, 32, 74, 50, 36,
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
  onDelete,
}: {
  uri: string;
  durationSeconds?: number;
  isMine?: boolean;
  onDelete?: () => void;
}) {
  const player = useAudioPlayer(uri);
  const status = useAudioPlayerStatus(player);
  const [speed, setSpeed] = useState<1 | 1.5 | 2>(1);

  const totalDur =
    status.duration && status.duration > 0 ? status.duration : durationSeconds;
  const currentTime = status.currentTime ?? 0;
  const progressPct = totalDur > 0 ? (currentTime / totalDur) * 100 : 0;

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

  const toggleSpeed = () => {
    const next: 1 | 1.5 | 2 = speed === 1 ? 1.5 : speed === 1.5 ? 2 : 1;
    setSpeed(next);
    try {
      player.setPlaybackRate(next);
    } catch {}
  };

  return (
    <View
      className={`rounded-2xl p-3 gap-2 ${
        isMine
          ? "bg-white/15 border border-white/20"
          : "bg-teal-50/90 border border-teal-200/80"
      }`}
    >
      <View className="flex-row items-center gap-2.5">
        <Pressable
          onPress={togglePlay}
          className={`h-9 w-9 rounded-full items-center justify-center ${
            isMine ? "bg-white/25" : "bg-[#0F8B8D]"
          }`}
        >
          {status.playing ? (
            <Pause size={15} color="#FFFFFF" />
          ) : (
            <Play size={15} color="#FFFFFF" />
          )}
        </Pressable>

        <View className="flex-1 gap-1">
          <View className="flex-row items-center gap-1 h-7 px-0.5">
            {DEFAULT_WAVEFORM.map((h, i) => {
              const barPct = (i / DEFAULT_WAVEFORM.length) * 100;
              const isPlayed = barPct <= progressPct;
              return (
                <View
                  key={i}
                  style={{ height: `${Math.max(18, h)}%` }}
                  className={`flex-1 rounded-full ${
                    isMine
                      ? isPlayed
                        ? "bg-white"
                        : "bg-white/40"
                      : isPlayed
                      ? "bg-[#0F8B8D]"
                      : "bg-teal-200/80"
                  }`}
                />
              );
            })}
          </View>

          <View className="flex-row items-center justify-between px-0.5">
            <Text
              className={`text-[11px] font-bold ${
                isMine ? "text-teal-100" : "text-[#0F8B8D]"
              }`}
            >
              {formatSecs(currentTime)}{" "}
              <Text className={isMine ? "text-white/60" : "text-slate-400"}>
                / {formatSecs(totalDur)}
              </Text>
            </Text>

            <View className="flex-row items-center gap-2">
              <Pressable
                onPress={toggleSpeed}
                className={`px-1.5 py-0.5 rounded ${
                  isMine ? "bg-white/20" : "bg-teal-100"
                }`}
              >
                <Text
                  className={`text-[10px] font-bold ${
                    isMine ? "text-white" : "text-[#0F8B8D]"
                  }`}
                >
                  {speed}x
                </Text>
              </Pressable>
              {onDelete ? (
                <Pressable
                  onPress={onDelete}
                  className="h-6 w-6 rounded-full bg-rose-50 items-center justify-center"
                >
                  <Trash2 size={12} color="#DC2626" />
                </Pressable>
              ) : null}
            </View>
          </View>
        </View>
      </View>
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
