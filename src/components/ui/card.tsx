import React from "react";
import { Text, View, type ViewProps } from "react-native";
import { Shadows } from "@/theme/colors";

export function Card({
  className = "",
  style,
  children,
  ...props
}: ViewProps & { className?: string }) {
  return (
    <View
      style={[Shadows.subtleCard, style]}
      className={`rounded-2xl border border-border bg-card p-4 ${className}`}
      {...props}
    >
      {children}
    </View>
  );
}

export function CardHeader({
  className = "",
  children,
  ...props
}: ViewProps & { className?: string }) {
  return (
    <View className={`mb-2 ${className}`} {...props}>
      {children}
    </View>
  );
}

export function CardTitle({
  className = "",
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <Text className={`text-base font-bold text-navy ${className}`}>
      {children}
    </Text>
  );
}

export function CardDescription({
  className = "",
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <Text className={`mt-0.5 text-xs text-muted-foreground ${className}`}>
      {children}
    </Text>
  );
}

export function CardContent({
  className = "",
  children,
  ...props
}: ViewProps & { className?: string }) {
  return (
    <View className={className} {...props}>
      {children}
    </View>
  );
}

