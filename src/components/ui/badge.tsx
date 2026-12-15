import React from "react";
import { Text, View } from "react-native";
import { BADGE_TONE_CLASS, DOT_TONE_CLASS, type Tone } from "@/lib/status-meta";

export interface BadgeProps {
  label: string;
  tone?: Tone;
  dot?: boolean;
  className?: string;
}

const TEXT_TONE: Record<Tone, string> = {
  neutral: "text-muted-foreground",
  navy: "text-navy",
  teal: "text-teal",
  orange: "text-orange",
  success: "text-success",
  danger: "text-error",
};

export function Badge({
  label,
  tone = "neutral",
  dot = false,
  className = "",
}: BadgeProps) {
  return (
    <View
      className={`flex-row items-center self-start rounded-full px-2.5 py-1 ${BADGE_TONE_CLASS[tone]} ${className}`}
    >
      {dot ? (
        <View className={`mr-1.5 h-1.5 w-1.5 rounded-full ${DOT_TONE_CLASS[tone]}`} />
      ) : null}
      <Text className={`text-[11px] font-semibold ${TEXT_TONE[tone]}`}>
        {label}
      </Text>
    </View>
  );
}

