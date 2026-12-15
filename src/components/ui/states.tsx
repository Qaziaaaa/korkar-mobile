import React from "react";
import { ActivityIndicator, Text, View } from "react-native";

export function LoadingState({ label = "Loading..." }: { label?: string }) {
  return (
    <View className="flex-1 items-center justify-center py-12">
      <ActivityIndicator size="large" color="#0F766E" />
      <Text className="mt-3 text-xs font-medium text-muted-foreground">
        {label}
      </Text>
    </View>
  );
}

export function EmptyState({
  title,
  description,
  icon,
  action,
}: {
  title: string;
  description?: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <View className="items-center justify-center rounded-2xl border border-dashed border-border bg-white px-6 py-10">
      {icon ? <View className="mb-3">{icon}</View> : null}
      <Text className="text-center text-base font-bold text-navy">{title}</Text>
      {description ? (
        <Text className="mt-1 text-center text-xs text-muted-foreground">
          {description}
        </Text>
      ) : null}
      {action ? <View className="mt-4">{action}</View> : null}
    </View>
  );
}

