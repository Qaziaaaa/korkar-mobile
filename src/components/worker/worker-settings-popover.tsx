import * as SecureStore from "expo-secure-store";
import { Settings, X } from "lucide-react-native";
import React, { useEffect, useState } from "react";
import { Modal, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const LANGUAGE_KEY = "korkar_worker_language";

interface WorkerSettingsPopoverProps {
  visible: boolean;
  onClose: () => void;
  showRelevantJobs: boolean;
  onToggleShowRelevantJobs: (val: boolean) => void;
}

export function WorkerSettingsPopover({
  visible,
  onClose,
  showRelevantJobs,
  onToggleShowRelevantJobs,
}: WorkerSettingsPopoverProps) {
  const insets = useSafeAreaInsets();
  const [language, setLanguage] = useState<"en" | "ur">("en");

  useEffect(() => {
    void SecureStore.getItemAsync(LANGUAGE_KEY)
      .then((val) => {
        if (val === "ur" || val === "en") {
          setLanguage(val);
        }
      })
      .catch(() => {});
  }, []);

  const handleSelectLanguage = (next: "en" | "ur") => {
    setLanguage(next);
    void SecureStore.setItemAsync(LANGUAGE_KEY, next).catch(() => {});
  };

  const isUr = language === "ur";

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <Pressable
        onPress={onClose}
        style={{
          flex: 1,
          alignItems: "flex-end",
          justifyContent: "flex-start",
          paddingTop: insets.top + 56,
          paddingRight: 12,
          backgroundColor: "rgba(15, 23, 42, 0.04)",
        }}
      >
        <Pressable
          onPress={(e) => e.stopPropagation()}
          style={{
            width: 292,
            borderRadius: 16,
            borderWidth: 1,
            borderColor: "#E2E8F0",
            backgroundColor: "#FFFFFF",
            padding: 16,
            shadowColor: "#0F172A",
            shadowOffset: { width: 0, height: 10 },
            shadowOpacity: 0.14,
            shadowRadius: 20,
            elevation: 12,
          }}
        >
          {/* Panel Header */}
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              paddingBottom: 12,
              borderBottomWidth: 1,
              borderBottomColor: "#F1F5F9",
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Settings size={16} color="#0F8B8D" />
              <Text
                style={{
                  fontSize: 14,
                  fontWeight: "800",
                  color: "#0F2942",
                }}
              >
                {isUr ? "سیٹنگز" : "Settings"}
              </Text>
            </View>
            <Pressable
              onPress={onClose}
              hitSlop={8}
              style={{
                padding: 4,
                borderRadius: 8,
              }}
            >
              <X size={16} color="#94A3B8" />
            </Pressable>
          </View>

          {/* Language Selection */}
          <View style={{ paddingVertical: 12 }}>
            <Text
              style={{
                fontSize: 11,
                fontWeight: "700",
                textTransform: "uppercase",
                letterSpacing: 0.8,
                color: "#64748B",
                marginBottom: 8,
              }}
            >
              {isUr ? "زبان (Language)" : "LANGUAGE"}
            </Text>

            <View style={{ flexDirection: "row", gap: 8 }}>
              {/* Urdu Pill */}
              <Pressable
                onPress={() => handleSelectLanguage("ur")}
                style={{
                  flex: 1,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 8,
                  borderRadius: 12,
                  borderWidth: isUr ? 1.5 : 1,
                  borderColor: isUr ? "#0F8B8D" : "#E2E8F0",
                  backgroundColor: isUr ? "#F0FDFA" : "#FFFFFF",
                  paddingHorizontal: 10,
                  paddingVertical: 10,
                }}
              >
                <View
                  style={{
                    width: 15,
                    height: 15,
                    borderRadius: 999,
                    borderWidth: 1.5,
                    borderColor: isUr ? "#0F8B8D" : "#64748B",
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: "#FFFFFF",
                  }}
                >
                  {isUr ? (
                    <View
                      style={{
                        width: 8,
                        height: 8,
                        borderRadius: 999,
                        backgroundColor: "#0F8B8D",
                      }}
                    />
                  ) : null}
                </View>
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: "700",
                    color: isUr ? "#0F8B8D" : "#334155",
                  }}
                >
                  اردو
                </Text>
              </Pressable>

              {/* English Pill */}
              <Pressable
                onPress={() => handleSelectLanguage("en")}
                style={{
                  flex: 1,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 8,
                  borderRadius: 12,
                  borderWidth: !isUr ? 1.5 : 1,
                  borderColor: !isUr ? "#0F8B8D" : "#E2E8F0",
                  backgroundColor: !isUr ? "#F0FDFA" : "#FFFFFF",
                  paddingHorizontal: 10,
                  paddingVertical: 10,
                }}
              >
                <View
                  style={{
                    width: 15,
                    height: 15,
                    borderRadius: 999,
                    borderWidth: 1.5,
                    borderColor: !isUr ? "#0F8B8D" : "#64748B",
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: "#FFFFFF",
                  }}
                >
                  {!isUr ? (
                    <View
                      style={{
                        width: 8,
                        height: 8,
                        borderRadius: 999,
                        backgroundColor: "#0F8B8D",
                      }}
                    />
                  ) : null}
                </View>
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: "700",
                    color: !isUr ? "#0F8B8D" : "#334155",
                  }}
                >
                  English
                </Text>
              </Pressable>
            </View>
          </View>

          {/* Divider */}
          <View style={{ height: 1, backgroundColor: "#F1F5F9" }} />

          {/* Show Relevant Jobs Toggle */}
          <View
            style={{
              paddingTop: 12,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 12,
            }}
          >
            <Text
              style={{
                fontSize: 13,
                fontWeight: "700",
                color: "#0F2942",
              }}
            >
              Show Relevant Jobs
            </Text>

            <Pressable
              onPress={() => onToggleShowRelevantJobs(!showRelevantJobs)}
              hitSlop={6}
              style={{
                width: 40,
                height: 22,
                borderRadius: 999,
                padding: 2,
                backgroundColor: showRelevantJobs ? "#0F8B8D" : "#E2E8F0",
                justifyContent: "center",
                alignItems: showRelevantJobs ? "flex-end" : "flex-start",
              }}
            >
              <View
                style={{
                  width: 18,
                  height: 18,
                  borderRadius: 999,
                  backgroundColor: "#FFFFFF",
                  shadowColor: "#0F172A",
                  shadowOffset: { width: 0, height: 1 },
                  shadowOpacity: 0.18,
                  shadowRadius: 2,
                  elevation: 2,
                }}
              />
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

