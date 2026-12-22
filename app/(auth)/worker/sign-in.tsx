import React, { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "expo-router";
import {
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  Lock,
  Phone,
  ShieldCheck,
  Wrench,
} from "lucide-react-native";
import { Controller, useForm } from "react-hook-form";
import { ActivityIndicator, Pressable, Text, TextInput, View } from "react-native";
import { z } from "zod";
import { AuthShell } from "@/components/auth/auth-shell";
import { workerLogin } from "@/features/auth/auth-api";
import { normalizePkPhone } from "@/features/auth/phone";
import { fetchWorkerMe } from "@/features/worker/worker-api";
import { setTokens } from "@/lib/auth-storage";
import { Shadows } from "@/theme/colors";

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
  const [showPassword, setShowPassword] = useState(false);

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
    <AuthShell brand="workerfix">
      <View style={{ flex: 1, justifyContent: "space-between", paddingTop: 4, paddingBottom: 8 }}>
        <View>
          {/* Portal Badge + Title + Pill Toggle */}
          <View style={{ alignItems: "center" }}>
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 6,
                borderRadius: 999,
                borderWidth: 1,
                borderColor: "rgba(15, 118, 110, 0.2)",
                backgroundColor: "#bbeddc",
                paddingHorizontal: 12,
                paddingVertical: 5,
              }}
            >
              <Wrench size={12} color="#00372c" />
              <Text
                style={{
                  fontSize: 10.5,
                  fontWeight: "700",
                  textTransform: "uppercase",
                  letterSpacing: 0.8,
                  color: "#00372c",
                }}
              >
                WORKER / PRO PORTAL
              </Text>
            </View>

            <Text
              style={{
                marginTop: 14,
                textAlign: "center",
                fontSize: 25,
                fontWeight: "800",
                color: "#002018",
              }}
            >
              Welcome back
            </Text>
            <Text
              style={{
                marginTop: 4,
                textAlign: "center",
                fontSize: 13.5,
                fontWeight: "500",
                color: "#404945",
              }}
            >
              Sign in to your worker account.
            </Text>

            {/* Segmented Pill Toggle */}
            <View
              style={{
                marginTop: 18,
                width: "100%",
                maxWidth: 260,
                flexDirection: "row",
                alignItems: "center",
                borderRadius: 999,
                backgroundColor: "#c0c8c4",
                overflow: "hidden",
              }}
            >
              <View
                style={{
                  flex: 1,
                  backgroundColor: "#00372c",
                  paddingVertical: 9,
                  alignItems: "center",
                }}
              >
                <Text style={{ fontSize: 12.5, fontWeight: "700", color: "#FFFFFF" }}>
                  Sign In
                </Text>
              </View>
              <Pressable
                onPress={() => router.replace("/(auth)/worker/sign-up")}
                style={{
                  flex: 1,
                  paddingVertical: 9,
                  alignItems: "center",
                }}
              >
                <Text style={{ fontSize: 12.5, fontWeight: "600", color: "#002018" }}>
                  Register
                </Text>
              </Pressable>
            </View>
          </View>

          {/* Form Fields */}
          <View style={{ marginTop: 28, gap: 16 }}>
            {/* Phone Number */}
            <View>
              <Text
                style={{
                  marginLeft: 4,
                  marginBottom: 6,
                  fontSize: 12,
                  fontWeight: "700",
                  color: "#002018",
                }}
              >
                Phone Number
              </Text>
              <Controller
                control={control}
                name="phone"
                render={({ field: { onChange, onBlur, value } }) => (
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      height: 50,
                      borderRadius: 999,
                      borderWidth: 1,
                      borderColor: errors.phone ? "#ba1a1a" : "#c0c8c4",
                      backgroundColor: "#FFFFFF",
                      paddingHorizontal: 16,
                      ...Shadows.innerCard,
                    }}
                  >
                    <Phone size={16} color="#707975" style={{ marginRight: 10 }} />
                    <TextInput
                      placeholder="03xx-xxxxxxx"
                      placeholderTextColor="#707975"
                      keyboardType="phone-pad"
                      autoCapitalize="none"
                      value={value}
                      onChangeText={onChange}
                      onBlur={onBlur}
                      style={{
                        flex: 1,
                        fontSize: 14,
                        color: "#1a1c1b",
                      }}
                    />
                  </View>
                )}
              />
              {errors.phone?.message ? (
                <View style={{ flexDirection: "row", alignItems: "center", gap: 4, marginTop: 5, marginLeft: 4 }}>
                  <AlertCircle size={13} color="#ba1a1a" />
                  <Text style={{ fontSize: 11.5, fontWeight: "500", color: "#ba1a1a" }}>
                    {errors.phone.message}
                  </Text>
                </View>
              ) : null}
            </View>

            {/* Password */}
            <View>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  marginBottom: 6,
                  paddingHorizontal: 4,
                }}
              >
                <Text style={{ fontSize: 12, fontWeight: "700", color: "#002018" }}>
                  Password
                </Text>
                <Pressable onPress={() => router.push("/(auth)/worker/forgot-password")}>
                  <Text style={{ fontSize: 12, fontWeight: "700", color: "#00372c" }}>
                    Forgot password?
                  </Text>
                </Pressable>
              </View>
              <Controller
                control={control}
                name="password"
                render={({ field: { onChange, onBlur, value } }) => (
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      height: 50,
                      borderRadius: 999,
                      borderWidth: 1,
                      borderColor: errors.password ? "#ba1a1a" : "#c0c8c4",
                      backgroundColor: "#FFFFFF",
                      paddingHorizontal: 16,
                      ...Shadows.innerCard,
                    }}
                  >
                    <Lock size={16} color="#707975" style={{ marginRight: 10 }} />
                    <TextInput
                      placeholder="Enter your password"
                      placeholderTextColor="#707975"
                      secureTextEntry={!showPassword}
                      value={value}
                      onChangeText={onChange}
                      onBlur={onBlur}
                      style={{
                        flex: 1,
                        fontSize: 14,
                        color: "#1a1c1b",
                      }}
                    />
                    <Pressable
                      onPress={() => setShowPassword((prev) => !prev)}
                      hitSlop={8}
                      style={{ padding: 4, marginLeft: 6 }}
                    >
                      {showPassword ? (
                        <EyeOff size={17} color="#404945" />
                      ) : (
                        <Eye size={17} color="#404945" />
                      )}
                    </Pressable>
                  </View>
                )}
              />
              {errors.password?.message ? (
                <View style={{ flexDirection: "row", alignItems: "center", gap: 4, marginTop: 5, marginLeft: 4 }}>
                  <AlertCircle size={13} color="#ba1a1a" />
                  <Text style={{ fontSize: 11.5, fontWeight: "500", color: "#ba1a1a" }}>
                    {errors.password.message}
                  </Text>
                </View>
              ) : null}
            </View>

            {submitError ? (
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 8,
                  borderRadius: 12,
                  borderWidth: 1,
                  borderColor: "rgba(220, 38, 38, 0.2)",
                  backgroundColor: "rgba(220, 38, 38, 0.08)",
                  paddingHorizontal: 12,
                  paddingVertical: 10,
                }}
              >
                <AlertCircle size={15} color="#ba1a1a" />
                <Text style={{ flex: 1, fontSize: 12, fontWeight: "500", color: "#ba1a1a" }}>
                  {submitError}
                </Text>
              </View>
            ) : null}

            {/* 30-day session banner */}
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 8,
                borderRadius: 12,
                backgroundColor: "#f9f9f7",
                paddingHorizontal: 12,
                paddingVertical: 9,
                ...Shadows.innerCard,
              }}
            >
              <ShieldCheck size={14} color="#00372c" />
              <Text style={{ fontSize: 11.5, color: "#404945" }}>
                30-day secure session with auto-refresh
              </Text>
            </View>
          </View>
        </View>

        {/* Bottom CTA & Create One */}
        <View style={{ paddingTop: 28 }}>
          <Pressable
            onPress={() => {
              void handleSubmit(onSubmit)();
            }}
            disabled={submitting}
            style={{
              height: 54,
              borderRadius: 999,
              backgroundColor: "#00372c",
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
              opacity: submitting ? 0.7 : 1,
              shadowColor: "#002018",
              shadowOffset: { width: 0, height: 6 },
              shadowOpacity: 0.25,
              shadowRadius: 12,
              elevation: 6,
            }}
          >
            {submitting ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <>
                <Text style={{ fontSize: 15.5, fontWeight: "700", color: "#FFFFFF" }}>
                  Sign In
                </Text>
                <ArrowRight size={18} color="#FFFFFF" />
              </>
            )}
          </Pressable>

          <View
            style={{
              marginTop: 14,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 4,
            }}
          >
            <Text style={{ fontSize: 13, color: "#404945" }}>
              Don&apos;t have an account?
            </Text>
            <Pressable onPress={() => router.replace("/(auth)/worker/sign-up")}>
              <Text style={{ fontSize: 13, fontWeight: "700", color: "#00372c" }}>
                Create one
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    </AuthShell>
  );
}

