import React, { useState } from "react";
import { Eye, EyeOff } from "lucide-react-native";
import { Pressable, Text, TextInput, View, type TextInputProps } from "react-native";
import { Shadows } from "@/theme/colors";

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
        <Text className="mb-1.5 px-1 text-xs font-bold text-[#002018]">
          {label}
        </Text>
      ) : null}
      <View
        style={[
          {
            flexDirection: "row",
            alignItems: props.multiline ? "flex-start" : "center",
            minHeight: 50,
            borderRadius: props.multiline ? 16 : 999,
            borderWidth: 1,
            borderColor: error ? "#ba1a1a" : "#c0c8c4",
            backgroundColor: "#FFFFFF",
            paddingHorizontal: 16,
            paddingVertical: props.multiline ? 12 : 0,
          },
          Shadows.innerCard,
        ]}
      >
        {leftIcon ? <View className="mr-2.5">{leftIcon}</View> : null}
        <TextInput
          placeholderTextColor="#707975"
          secureTextEntry={hidden}
          className={`flex-1 text-sm text-[#1a1c1b] ${props.multiline ? "" : "h-[50px]"} ${className}`}
          {...props}
        />
        {isPassword ? (
          <Pressable
            onPress={() => setHidden((prev) => !prev)}
            hitSlop={8}
            className="ml-2 p-1"
          >
            {hidden ? (
              <Eye size={18} color="#404945" />
            ) : (
              <EyeOff size={18} color="#404945" />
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

