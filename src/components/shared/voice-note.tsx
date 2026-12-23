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
          backgroundColor: isMine ? "#002018" : "#FFFFFF",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Mic size={12} color={isMine ? "#9fd1c1" : "#00372c"} />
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
          color={isMine ? "#c0c8c4" : "#404945"}
          fill={isMine ? "#c0c8c4" : "#404945"}
        />
      ) : (
        <Play
          size={20}
          color={isMine ? "#c0c8c4" : "#404945"}
          fill={isMine ? "#c0c8c4" : "#404945"}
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
            backgroundColor: isMine ? "#9fd1c1" : "#00372c",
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
                    ? "#9fd1c1"
                    : "rgba(255,255,255,0.34)"
                  : isPlayed
                  ? "#00372c"
                  : "#c0c8c4",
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
              color: isMine ? "#c0c8c4" : "#404945",
            }}
          >
            {formatSecs(displaySecs)}
          </Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
            {timestamp ? (
              <Text
                style={{
                  fontSize: 10.5,
                  color: isMine ? "#c0c8c4" : "#404945",
                }}
              >
                {timestamp}
              </Text>
            ) : null}
            {isMine ? (
              isRead ? (
                <CheckCheck size={13} color="#9fd1c1" />
              ) : (
                <Check size={13} color="#707975" />
              )
            ) : null}
            {onDelete ? (
              <Pressable onPress={onDelete} hitSlop={6}>
                <Trash2 size={12} color="#ba1a1a" />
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
              backgroundColor: "#002018",
              borderBottomRightRadius: 4,
            }
          : {
              backgroundColor: "#FFFFFF",
              borderWidth: 1,
              borderColor: "#c0c8c4",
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
    <View style={{ gap: 6 }}>
      {isRecording ? (
        <View
          style={{
            backgroundColor: "#002018",
            borderRadius: 18,
            paddingHorizontal: 14,
            paddingVertical: 12,
            gap: 10,
            shadowColor: "#002018",
            shadowOffset: { width: 0, height: 4 },
            shadowOpacity: 0.2,
            shadowRadius: 8,
            elevation: 4,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 7 }}>
              <View
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: 999,
                  backgroundColor: "#fcaa33",
                }}
              />
              <Text style={{ fontSize: 12, fontWeight: "700", color: "#FFFFFF" }}>
                Listening...
              </Text>
            </View>
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 3,
                backgroundColor: "#00372c",
                paddingHorizontal: 9,
                paddingVertical: 3,
                borderRadius: 999,
              }}
            >
              <Text style={{ fontSize: 11.5, fontWeight: "800", color: "#bbeddc" }}>
                {formatSecs(elapsed)}
              </Text>
              <Text style={{ fontSize: 10.5, color: "#71a192" }}>/ 2:00</Text>
            </View>
          </View>

          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 3,
              height: 32,
              paddingHorizontal: 10,
              backgroundColor: "#00372c",
              borderRadius: 12,
            }}
          >
            {liveWave.map((h, i) => (
              <View
                key={i}
                style={{
                  width: 2.5,
                  height: `${Math.max(22, h)}%`,
                  borderRadius: 999,
                  backgroundColor: i % 3 === 0 ? "#fcaa33" : "#9fd1c1",
                }}
              />
            ))}
          </View>

          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
            <Pressable
              onPress={cancelRecording}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 6,
                paddingHorizontal: 12,
                paddingVertical: 8,
                borderRadius: 12,
                backgroundColor: "rgba(255,255,255,0.1)",
              }}
            >
              <Trash2 size={13} color="#ffdad6" />
              <Text style={{ fontSize: 11.5, fontWeight: "700", color: "#FFFFFF" }}>
                Discard
              </Text>
            </Pressable>
            <Pressable
              onPress={stopRecording}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 6,
                paddingHorizontal: 16,
                paddingVertical: 8,
                borderRadius: 12,
                backgroundColor: "#fcaa33",
              }}
            >
              <Square size={11} color="#002018" fill="#002018" />
              <Text style={{ fontSize: 12, fontWeight: "800", color: "#002018" }}>
                Save Voice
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
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
            backgroundColor: "#FFFFFF",
            borderRadius: 16,
            borderWidth: 1,
            borderColor: "#c0c8c4",
            paddingHorizontal: 12,
            paddingVertical: 11,
          }}
        >
          <View
            style={{
              width: 40,
              height: 40,
              borderRadius: 999,
              backgroundColor: "#00372c",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Mic size={18} color="#FFFFFF" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 13, fontWeight: "800", color: "#1a1c1b" }}>
              Tap to Record Voice Note
            </Text>
            <Text style={{ fontSize: 11, color: "#404945", marginTop: 1 }}>
              Describe the problem in your own words · Up to 2 mins
            </Text>
          </View>
        </Pressable>
      )}
    </View>
  );
}
