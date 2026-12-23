import React from "react";
import { useRouter } from "expo-router";
import { ArrowLeft } from "lucide-react-native";
import { Pressable, Text, View } from "react-native";

export function ScreenHeader({
  title,
  subtitle,
  showBack = false,
  right,
}: {
  title: string;
  subtitle?: string;
  showBack?: boolean;
  right?: React.ReactNode;
}) {
  const router = useRouter();

  return (
    <View className="flex-row items-center justify-between border-b border-border bg-white px-4 py-3">
      <View className="flex-row items-center gap-3 flex-1">
        {showBack ? (
          <Pressable
            onPress={() => router.back()}
            hitSlop={8}
            className="h-9 w-9 items-center justify-center rounded-full bg-muted"
          >
            <ArrowLeft size={18} color="#002018" />
          </Pressable>
        ) : null}
        <View className="flex-1">
          <Text className="text-lg font-extrabold text-navy" numberOfLines={1}>
            {title}
          </Text>
          {subtitle ? (
            <Text className="text-xs text-muted-foreground" numberOfLines={1}>
              {subtitle}
            </Text>
          ) : null}
        </View>
      </View>
      {right ? <View className="ml-2">{right}</View> : null}
    </View>
  );
}

