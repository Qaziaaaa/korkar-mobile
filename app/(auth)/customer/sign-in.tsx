import React, { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  AlertCircle,
  ArrowRight,
  Home,
  Lock,
  Phone,
  ShieldCheck,
} from "lucide-react-native";
import { Controller, useForm } from "react-hook-form";
import { Pressable, Text, View } from "react-native";
import { z } from "zod";
import { AuthShell } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { customerLogin } from "@/features/auth/auth-api";
import { normalizePkPhone } from "@/features/auth/phone";
import { setTokens } from "@/lib/auth-storage";
import { Shadows } from "@/theme/colors";

const signInSchema = z.object({
  phone: z
    .string()
    .refine(
      (v) => normalizePkPhone(v) !== null,
      "Enter a valid 03XX-XXXXXXX phone"
    ),
  password: z.string().min(1, "Enter your password"),
});

type SignInValues = z.infer<typeof signInSchema>;

export default function CustomerSignInScreen() {
  const router = useRouter();
  const { returnTo } = useLocalSearchParams<{ returnTo?: string }>();
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<SignInValues>({
    resolver: zodResolver(signInSchema),
    defaultValues: { phone: "", password: "" },
  });

  const onSubmit = async (values: SignInValues) => {
    const normalized = normalizePkPhone(values.phone);
    if (!normalized) return;

    setSubmitting(true);
    setSubmitError(null);
    try {
      const response = await customerLogin(normalized, values.password);
      await setTokens(response.accessToken, response.refreshToken, {
        ...response.user,
        role: "CUSTOMER",
      });
      router.replace((returnTo || "/(customer)/dashboard") as never);
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : "Failed to sign in. Try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell brand="workerfix">
      <View className="items-center">
        <View
          style={Shadows.innerCard}
          className="flex-row items-center gap-1.5 rounded-full border border-[#00372c]/25 bg-[#bbeddc]/40 px-3.5 py-1"
        >
          <Home size={12} color="#00372c" />
          <Text className="text-[10px] font-bold uppercase tracking-wider text-[#00372c]">
            CUSTOMER PORTAL
          </Text>
        </View>

        <Text className="mt-3.5 text-center text-2xl font-extrabold text-[#002018]">
          Sign In as Customer
        </Text>
        <Text className="mt-1 text-center text-xs font-medium text-[#404945]">
          Manage your job posts, quotes, and home repairs
        </Text>

        {/* Segmented Pill Toggle */}
        <View
          style={Shadows.innerCard}
          className="mt-4 w-full max-w-[270px] flex-row items-center rounded-full bg-[#e6ebe9] overflow-hidden"
        >
          <View className="flex-1 rounded-full bg-[#00372c] py-2.5">
            <Text className="text-center text-xs font-bold text-white">
              Sign In
            </Text>
          </View>
          <Pressable
            onPress={() =>
              router.replace({
                pathname: "/(auth)/customer/sign-up",
                params: returnTo ? { returnTo } : undefined,
              })
            }
            className="flex-1 py-2.5"
          >
            <Text className="text-center text-xs font-semibold text-[#002018]">
              Register
            </Text>
          </Pressable>
        </View>
      </View>

      <View className="mt-6 gap-4">
        <Controller
          control={control}
          name="phone"
          render={({ field: { onChange, onBlur, value } }) => (
            <Input
              label="Phone Number"
              placeholder="03xx-xxxxxxx"
              keyboardType="phone-pad"
              autoCapitalize="none"
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              error={errors.phone?.message}
              leftIcon={<Phone size={16} color="#707975" />}
            />
          )}
        />

        <View>
          <View className="mb-1.5 flex-row items-center justify-between px-1">
            <Text className="text-xs font-bold text-[#002018]">Password</Text>
            <Pressable
              onPress={() => router.push("/(auth)/customer/forgot-password")}
            >
              <Text className="text-xs font-semibold text-teal">
                Forgot password?
              </Text>
            </Pressable>
          </View>
          <Controller
            control={control}
            name="password"
            render={({ field: { onChange, onBlur, value } }) => (
              <Input
                placeholder="Enter your password"
                isPassword
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                error={errors.password?.message}
                leftIcon={<Lock size={16} color="#707975" />}
              />
            )}
          />
        </View>

        {submitError ? (
          <View className="flex-row items-center gap-2 rounded-xl bg-error/10 px-3 py-2.5">
            <AlertCircle size={15} color="#ba1a1a" />
            <Text className="flex-1 text-xs font-medium text-error">
              {submitError}
            </Text>
          </View>
        ) : null}

        <View
          style={Shadows.innerCard}
          className="flex-row items-center gap-2 rounded-xl border border-[#c0c8c4]/40 bg-[#f4f4f2] px-3.5 py-2.5"
        >
          <ShieldCheck size={14} color="#00372c" />
          <Text className="flex-1 text-[11px] font-medium text-[#404945]">
            30-day secure session with auto-refresh
          </Text>
        </View>
      </View>

      <View className="pt-7">
        <Button
          size="lg"
          loading={submitting}
          onPress={() => {
            void handleSubmit(onSubmit)();
          }}
          style={Shadows.primaryButton}
          className="h-14 rounded-full bg-teal"
        >
          <Text className="text-base font-semibold text-white">Sign In</Text>
          <ArrowRight size={18} color="#FFFFFF" />
        </Button>

        <View className="mt-3 flex-row items-center justify-center gap-1">
          <Text className="text-sm text-muted-foreground">
            Don&apos;t have an account?
          </Text>
          <Pressable
            onPress={() => router.replace("/(auth)/customer/sign-up")}
          >
            <Text className="text-sm font-semibold text-teal">Create one</Text>
          </Pressable>
        </View>

        <Pressable
          onPress={() => router.replace("/(auth)/worker/sign-in")}
          className="mt-3 self-center py-1"
        >
          <Text className="text-xs font-semibold text-[#002018]">
            Are you a technician? <Text className="text-teal font-bold">Worker / Pro Sign In →</Text>
          </Text>
        </Pressable>
      </View>
    </AuthShell>
  );
}
