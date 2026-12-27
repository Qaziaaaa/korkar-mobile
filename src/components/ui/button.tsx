import React from "react";
import {
  ActivityIndicator,
  Pressable,
  Text,
  View,
  type PressableProps,
} from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { Colors, Shadows } from "@/theme/colors";

export interface ButtonProps extends Omit<PressableProps, "children"> {
  children: React.ReactNode;
  variant?: "default" | "outline" | "ghost" | "secondary" | "destructive" | "navy";
  size?: "sm" | "md" | "lg";
  loading?: boolean;
  className?: string;
  textClassName?: string;
}

const VARIANT_CLASSES: Record<NonNullable<ButtonProps["variant"]>, string> = {
  default: "bg-teal active:bg-teal-dark",
  navy: "bg-navy active:opacity-90",
  outline: "border border-border bg-card active:bg-muted",
  ghost: "bg-transparent active:bg-muted",
  secondary: "bg-secondary active:opacity-80",
  destructive: "bg-error active:opacity-90",
};

const TEXT_CLASSES: Record<NonNullable<ButtonProps["variant"]>, string> = {
  default: "text-white",
  navy: "text-white",
  outline: "text-foreground",
  ghost: "text-foreground",
  secondary: "text-foreground",
  destructive: "text-white",
};

const SIZE_CLASSES: Record<NonNullable<ButtonProps["size"]>, string> = {
  sm: "h-9 px-3 rounded-xl",
  md: "h-12 px-4 rounded-xl",
  lg: "h-14 px-6 rounded-full",
};

export function Button({
  children,
  variant = "default",
  size = "md",
  loading = false,
  disabled,
  className = "",
  textClassName = "",
  onPressIn,
  onPressOut,
  ...props
}: ButtonProps) {
  const isDisabled = disabled || loading;
  const scale = useSharedValue(1);
  const pressStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const isPrimitiveText =
    typeof children === "string" ||
    typeof children === "number" ||
    (Array.isArray(children) &&
      children.every((c) => typeof c === "string" || typeof c === "number"));

  return (
    <Animated.View style={pressStyle}>
    <Pressable
      disabled={isDisabled}
      onPressIn={(e) => {
        if (!isDisabled) {
          scale.value = withSpring(0.97, { damping: 18, stiffness: 320 });
        }
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        scale.value = withSpring(1, { damping: 18, stiffness: 320 });
        onPressOut?.(e);
      }}
      style={
        variant === "default" || variant === "navy"
          ? Shadows.primaryButton
          : undefined
      }
      className={`flex-row items-center justify-center gap-2 ${SIZE_CLASSES[size]} ${VARIANT_CLASSES[variant]} ${isDisabled ? "opacity-50" : ""} ${className}`}
      {...props}
    >
      {loading ? (
        <ActivityIndicator
          size="small"
          color={
            variant === "outline" || variant === "ghost"
              ? Colors.primaryContainer
              : Colors.onPrimary
          }
        />
      ) : null}
      {isPrimitiveText ? (
        <Text
          className={`text-sm font-semibold ${TEXT_CLASSES[variant]} ${textClassName}`}
        >
          {children}
        </Text>
      ) : (
        <View className="flex-row items-center gap-2">{children}</View>
      )}
    </Pressable>
    </Animated.View>
  );
}

