import React, { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "expo-router";
import { AlertCircle, ArrowRight, Lock, Phone, ShieldCheck, Wrench } from "lucide-react-native";
import { Controller, useForm } from "react-hook-form";
import { Pressable, Text, View } from "react-native";
import { z } from "zod";
import { AuthShell } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { workerLogin } from "@/features/auth/auth-api";
import { normalizePkPhone } from "@/features/auth/phone";
import { fetchWorkerMe } from "@/features/worker/worker-api";
import { setTokens } from "@/lib/auth-storage";

const signInSchema = z.object({
  phone: z
    .string()
    .refine((v) => normalizePkPhone(v) !== null, "Enter a valid 03XX-XXXXXXX phone"),
  password: z.string().min(1, "Enter your password"),
});

type SignInValues = z.infer<typeof signInSchema>;

export default function WorkerSignInScreen() {
  const router = useRouter();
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
      const response = await workerLogin(normalized, values.password);
      await setTokens(response.accessToken, response.refreshToken, {
        ...response.user,
        role: "WORKER",
      });

      try {
        const onboarding = await fetchWorkerMe();
        const wp = onboarding?.workerProfile;
        const vStatus = wp?.verificationStatus;
        const isComplete =
          onboarding?.progress?.complete ??
          wp?.isComplete ??
          Boolean(wp?.cnicFront && wp?.cnicBack);

        if (!wp || vStatus === "NOT_SUBMITTED" || !isComplete) {
          router.replace("/(worker)/onboarding");
        } else if (vStatus === "APPROVED") {
          router.replace("/(worker)/dashboard");
        } else {
          router.replace("/(worker)/verification-status");
        }
      } catch {
        router.replace("/(worker)/onboarding");
      }
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : "Failed to sign in. Try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell>
      <View className="items-center">
        <View className="flex-row items-center gap-1.5 rounded-full border border-teal/20 bg-teal/10 px-3 py-1">
          <Wrench size={12} color="#0F766E" />
          <Text className="text-[10px] font-bold uppercase tracking-wider text-teal">
            Worker / Pro Portal
          </Text>
        </View>

        <Text className="mt-3 text-center text-2xl font-extrabold text-navy">
          Sign In as Worker
        </Text>
        <Text className="mt-1 text-center text-sm font-medium text-muted-foreground">
          Accept jobs, manage visits, and track earnings
        </Text>

        {/* Segmented Pill Toggle */}
        <View className="mt-4 w-full max-w-[280px] flex-row items-center rounded-full bg-slate-200 p-1">
          <View className="flex-1 rounded-full bg-teal py-1.5 shadow-sm">
            <Text className="text-center text-xs font-bold text-white">
              Sign In
            </Text>
          </View>
          <Pressable
            onPress={() => router.replace("/(auth)/worker/sign-up")}
            className="flex-1 rounded-full py-1.5"
          >
            <Text className="text-center text-xs font-semibold text-navy">
              Register
            </Text>
          </Pressable>
        </View>
      </View>

      <View className="mt-7 gap-4">
        <Controller
          control={control}
          name="phone"
          render={({ field: { onChange, onBlur, value } }) => (
            <Input
              label="Phone Number"
              placeholder="0300 1234567"
              keyboardType="phone-pad"
              autoCapitalize="none"
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              error={errors.phone?.message}
              leftIcon={<Phone size={16} color="#94A3B8" />}
            />
          )}
        />

        <Controller
          control={control}
          name="password"
          render={({ field: { onChange, onBlur, value } }) => (
            <Input
              label="Password"
              placeholder="Enter your password"
              isPassword
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              error={errors.password?.message}
              leftIcon={<Lock size={16} color="#94A3B8" />}
            />
          )}
        />

        <Pressable
          onPress={() => router.push("/(auth)/worker/forgot-password")}
          className="self-end"
        >
          <Text className="text-xs font-semibold text-teal">
            Forgot password?
          </Text>
        </Pressable>

        {submitError ? (
          <View className="flex-row items-center gap-2 rounded-xl border border-error/20 bg-error/10 p-3">
            <AlertCircle size={16} color="#DC2626" />
            <Text className="flex-1 text-xs font-medium text-error">
              {submitError}
            </Text>
          </View>
        ) : null}

        <Button
          size="lg"
          loading={submitting}
          onPress={() => {
            void handleSubmit(onSubmit)();
          }}
          className="mt-2 shadow-md"
        >
          <Text className="text-sm font-semibold text-white">Sign In</Text>
          <ArrowRight size={16} color="#FFFFFF" />
        </Button>

        <View className="mt-1 flex-row items-center justify-center gap-1.5">
          <ShieldCheck size={14} color="#0F766E" />
          <Text className="text-xs font-medium text-slate-500">
            Encrypted & verified worker session
          </Text>
        </View>

        <View className="flex-row items-center justify-center gap-1">
          <Text className="text-xs text-slate-500">Don&apos;t have an account?</Text>
          <Pressable onPress={() => router.replace("/(auth)/worker/sign-up")}>
            <Text className="text-xs font-bold text-teal">Create one</Text>
          </Pressable>
        </View>

        <Pressable
          onPress={() => router.replace("/(auth)/login")}
          className="self-center py-1"
        >
          <Text className="text-xs font-medium text-muted-foreground">
            Switch to Customer Portal
          </Text>
        </Pressable>
      </View>
    </AuthShell>
  );
}

