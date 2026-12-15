import React, { useState } from "react";
import { Eye, EyeOff } from "lucide-react-native";
import { Pressable, Text, TextInput, View, type TextInputProps } from "react-native";

export interface InputProps extends TextInputProps {
  label?: string;
  error?: string;
  leftIcon?: React.ReactNode;
  isPassword?: boolean;
  containerClassName?: string;
}

export function Input({
  label,
  error,
  leftIcon,
  isPassword = false,
  containerClassName = "",
  className = "",
  ...props
}: InputProps) {
  const [hidden, setHidden] = useState(isPassword);

  return (
    <View className={`w-full ${containerClassName}`}>
      {label ? (
        <Text className="mb-1.5 text-xs font-semibold text-foreground">
          {label}
        </Text>
      ) : null}
      <View
        className={`flex-row items-center rounded-xl border bg-white px-3.5 ${
          error ? "border-error" : "border-border"
        }`}
      >
        {leftIcon ? <View className="mr-2.5">{leftIcon}</View> : null}
        <TextInput
          placeholderTextColor="#94A3B8"
          secureTextEntry={hidden}
          className={`h-12 flex-1 text-sm text-foreground ${className}`}
          {...props}
        />
        {isPassword ? (
          <Pressable
            onPress={() => setHidden((prev) => !prev)}
            hitSlop={8}
            className="ml-2 p-1"
          >
            {hidden ? (
              <Eye size={18} color="#64748B" />
            ) : (
              <EyeOff size={18} color="#64748B" />
            )}
          </Pressable>
        ) : null}
      </View>
      {error ? (
        <Text className="mt-1 text-xs font-medium text-error">{error}</Text>
      ) : null}
    </View>
  );
}

