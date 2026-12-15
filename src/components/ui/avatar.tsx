import React from "react";
import { Image, Text, View } from "react-native";

export function Avatar({
  uri,
  name = "U",
  size = 40,
}: {
  uri?: string | null;
  name?: string;
  size?: number;
}) {
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("") || "U";

  if (uri) {
    return (
      <Image
        source={{ uri }}
        style={{ width: size, height: size, borderRadius: size / 2 }}
        className="bg-muted"
      />
    );
  }

  return (
    <View
      style={{ width: size, height: size, borderRadius: size / 2 }}
      className="items-center justify-center bg-teal/15 border border-teal/20"
    >
      <Text className="text-xs font-bold text-teal">{initials}</Text>
    </View>
  );
}

