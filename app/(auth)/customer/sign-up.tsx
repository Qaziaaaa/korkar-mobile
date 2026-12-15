import React, { useEffect, useState } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Home,
  Lock,
  Phone,
  RotateCcw,
  User,
} from "lucide-react-native";
import { Pressable, Text, View } from "react-native";
import { AuthShell } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  completeCustomerSignup,
  requestCustomerOtp,
  verifyCustomerOtp,
} from "@/features/auth/auth-api";
import { normalizePkPhone } from "@/features/auth/phone";
import { setTokens } from "@/lib/auth-storage";

export default function CustomerSignUpScreen() {
  const router = useRouter();
  const { returnTo } = useLocalSearchParams<{ returnTo?: string }>();
  const [step, setStep] = useState<"phone" | "otp" | "password">("phone");
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [devOtpHint, setDevOtpHint] = useState<string | null>(null);
  const [verificationId, setVerificationId] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [resendSeconds, setResendSeconds] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (resendSeconds <= 0) return;
    const t = setTimeout(() => setResendSeconds((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resendSeconds]);

  const handleRequestOtp = async () => {
    const normalized = normalizePkPhone(phone);
    if (!normalized) {
      setError("Enter a valid Pakistani mobile number (03XX-XXXXXXX)");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await requestCustomerOtp(normalized);
      if (res.devOtp) setDevOtpHint(res.devOtp);
      setResendSeconds(60);
      setStep("otp");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send OTP");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    const normalized = normalizePkPhone(phone);
    if (!normalized || otp.trim().length < 4) {
      setError("Enter the verification code sent to your phone");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await verifyCustomerOtp(normalized, otp.trim());
      setVerificationId(res.verificationId);
      setStep("password");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid OTP code");
    } finally {
      setLoading(false);
    }
  };

  const handleCompleteSignup = async () => {
    const normalized = normalizePkPhone(phone);
    if (!normalized || password.length < 8) {
      setError("Password must be at least 8 characters");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await completeCustomerSignup({
        phone: normalized,
        verificationId,
        password,
        name: name.trim() || undefined,
      });
      await setTokens(res.accessToken, res.refreshToken, {
        ...res.user,
        role: "CUSTOMER",
      });
      router.replace((returnTo || "/(customer)/dashboard") as never);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Signup failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell>
      <View className="items-center">
        <View className="flex-row items-center gap-1.5 rounded-full border border-teal/20 bg-teal/10 px-3 py-1">
          <Home size={12} color="#0F766E" />
          <Text className="text-[10px] font-bold uppercase tracking-wider text-teal">
            Customer Portal
          </Text>
        </View>
        <Text className="mt-3 text-center text-2xl font-extrabold text-navy">
          Create Customer Account
        </Text>
        <Text className="mt-1 text-center text-sm font-medium text-muted-foreground">
          Post jobs and hire verified professionals
        </Text>

        <View className="mt-4 w-full max-w-[280px] flex-row items-center rounded-full bg-slate-200 p-1">
          <Pressable
            onPress={() => router.replace("/(auth)/customer/sign-in")}
            className="flex-1 rounded-full py-1.5"
          >
            <Text className="text-center text-xs font-semibold text-navy">
              Sign In
            </Text>
          </Pressable>
          <View className="flex-1 rounded-full bg-teal py-1.5 shadow-sm">
            <Text className="text-center text-xs font-bold text-white">
              Register
            </Text>
          </View>
        </View>
      </View>

      <View className="mt-7 gap-4">
        {step === "phone" ? (
          <>
            <Input
              label="Phone Number"
              placeholder="0300 1234567"
              keyboardType="phone-pad"
              value={phone}
              onChangeText={setPhone}
              leftIcon={<Phone size={16} color="#94A3B8" />}
            />
            <Button
              size="lg"
              loading={loading}
              onPress={handleRequestOtp}
              className="h-14 rounded-full bg-teal shadow-lg mt-2"
            >
              <Text className="text-base font-semibold text-white">
                Send Verification Code
              </Text>
              <ArrowRight size={18} color="#FFFFFF" />
            </Button>
          </>
        ) : null}

        {step === "otp" ? (
          <>
            {devOtpHint ? (
              <View className="flex-row items-center gap-2 rounded-xl border border-teal/20 bg-teal/10 p-3">
                <CheckCircle2 size={16} color="#0F766E" />
                <Text className="text-xs font-semibold text-teal">
                  Dev OTP: {devOtpHint}
                </Text>
              </View>
            ) : null}
            <Input
              label="Verification Code"
              placeholder="Enter 6-digit OTP"
              keyboardType="number-pad"
              value={otp}
              onChangeText={setOtp}
            />
            <View className="flex-row items-center justify-between">
              <Pressable onPress={() => setStep("phone")}>
                <Text className="text-xs font-semibold text-slate-500">
                  Change Phone
                </Text>
              </Pressable>
              <Pressable
                disabled={resendSeconds > 0 || loading}
                onPress={handleRequestOtp}
                className="flex-row items-center gap-1"
              >
                <RotateCcw
                  size={12}
                  color={resendSeconds > 0 ? "#94A3B8" : "#0F766E"}
                />
                <Text
                  className={`text-xs font-bold ${
                    resendSeconds > 0 ? "text-slate-400" : "text-teal"
                  }`}
                >
                  {resendSeconds > 0
                    ? `Resend in ${resendSeconds}s`
                    : "Resend Code"}
                </Text>
              </Pressable>
            </View>
            <Button
              size="lg"
              loading={loading}
              onPress={handleVerifyOtp}
              className="h-14 rounded-full bg-teal shadow-lg mt-2"
            >
              Verify Code
            </Button>
          </>
        ) : null}

        {step === "password" ? (
          <>
            <Input
              label="Full Name"
              placeholder="e.g. Ali Hassan"
              value={name}
              onChangeText={setName}
              leftIcon={<User size={16} color="#94A3B8" />}
            />
            <Input
              label="Create Password"
              placeholder="Minimum 6 characters"
              isPassword
              value={password}
              onChangeText={setPassword}
              leftIcon={<Lock size={16} color="#94A3B8" />}
            />
            <Button
              size="lg"
              loading={loading}
              onPress={handleCompleteSignup}
              className="h-14 rounded-full bg-teal shadow-lg mt-2"
            >
              Complete Registration
            </Button>
          </>
        ) : null}

        {error ? (
          <View className="flex-row items-center gap-2 rounded-xl border border-error/20 bg-error/10 p-3">
            <AlertCircle size={16} color="#DC2626" />
            <Text className="flex-1 text-xs font-medium text-error">{error}</Text>
          </View>
        ) : null}
      </View>
    </AuthShell>
  );
}
