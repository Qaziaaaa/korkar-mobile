import React, { useState } from "react";
import { useRouter } from "expo-router";
import { AlertCircle, CheckCircle2, Lock, Phone, Wrench } from "lucide-react-native";
import { Pressable, Text, View } from "react-native";
import { AuthShell } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  completeWorkerSignup,
  requestWorkerOtp,
  verifyWorkerOtp,
} from "@/features/auth/auth-api";
import { normalizePkPhone } from "@/features/auth/phone";
import { setTokens } from "@/lib/auth-storage";

export default function WorkerSignUpScreen() {
  const router = useRouter();
  const [step, setStep] = useState<"phone" | "otp" | "password">("phone");
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [devOtpHint, setDevOtpHint] = useState<string | null>(null);
  const [verificationId, setVerificationId] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleRequestOtp = async () => {
    const normalized = normalizePkPhone(phone);
    if (!normalized) {
      setError("Enter a valid Pakistani mobile number (03XX-XXXXXXX)");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await requestWorkerOtp(normalized);
      if (res.devOtp) setDevOtpHint(res.devOtp);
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
      const res = await verifyWorkerOtp(normalized, otp.trim());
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
    if (!normalized || password.length < 6) {
      setError("Password must be at least 6 characters");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await completeWorkerSignup({
        phone: normalized,
        verificationId,
        password,
      });
      await setTokens(res.accessToken, res.refreshToken, {
        ...res.user,
        role: "WORKER",
      });
      router.replace("/(worker)/onboarding");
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
          <Wrench size={12} color="#0F766E" />
          <Text className="text-[10px] font-bold uppercase tracking-wider text-teal">
            Worker / Pro Portal
          </Text>
        </View>
        <Text className="mt-3 text-center text-2xl font-extrabold text-navy">
          Join as a Verified Pro
        </Text>
        <Text className="mt-1 text-center text-sm font-medium text-muted-foreground">
          Find nearby jobs and grow your income
        </Text>

        <View className="mt-4 w-full max-w-[280px] flex-row items-center rounded-full bg-slate-200 p-1">
          <Pressable
            onPress={() => router.replace("/(auth)/worker/sign-in")}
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
            <Button size="lg" loading={loading} onPress={handleRequestOtp}>
              Send Verification Code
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
            <Button size="lg" loading={loading} onPress={handleVerifyOtp}>
              Verify Code
            </Button>
          </>
        ) : null}

        {step === "password" ? (
          <>
            <Input
              label="Create Password"
              placeholder="Minimum 6 characters"
              isPassword
              value={password}
              onChangeText={setPassword}
              leftIcon={<Lock size={16} color="#94A3B8" />}
            />
            <Button size="lg" loading={loading} onPress={handleCompleteSignup}>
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

