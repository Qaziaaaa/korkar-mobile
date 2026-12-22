import React, { useState } from "react";
import { useRouter } from "expo-router";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Lock,
  Phone,
  Wrench,
} from "lucide-react-native";
import { Pressable, Text, View } from "react-native";
import { AuthShell } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { requestPasswordResetOtp, resetPassword } from "@/features/auth/auth-api";
import { normalizePkPhone } from "@/features/auth/phone";
import { Shadows } from "@/theme/colors";

export default function WorkerForgotPasswordScreen() {
  const router = useRouter();
  const [step, setStep] = useState<"phone" | "otp" | "password" | "done">("phone");
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [devOtpHint, setDevOtpHint] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleRequest = async () => {
    const normalized = normalizePkPhone(phone);
    if (!normalized) {
      setError("Enter a valid Pakistani phone number (03XX-XXXXXXX)");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await requestPasswordResetOtp(normalized);
      if (res?.devOtp) setDevOtpHint(res.devOtp);
      setStep("otp");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to request reset OTP");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtpStep = () => {
    if (otp.trim().length < 4) {
      setError("Enter the verification code sent to your account");
      return;
    }
    setError(null);
    setStep("password");
  };

  const hasMinLen = newPassword.length >= 8;
  const hasLetterAndNum = /[A-Za-z]/.test(newPassword) && /\d/.test(newPassword);
  const passwordsMatch =
    newPassword.length > 0 && newPassword === confirmPassword;

  const handleReset = async () => {
    const normalized = normalizePkPhone(phone);
    if (!normalized) {
      setError("Invalid phone number.");
      return;
    }
    if (!hasMinLen || !hasLetterAndNum) {
      setError("Password must be 8+ characters with a letter and number");
      return;
    }
    if (!passwordsMatch) {
      setError("Passwords do not match");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await resetPassword({
        phone: normalized,
        otp: otp.trim(),
        newPassword,
      });
      setStep("done");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to reset password");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell>
      <View className="items-center">
        <View className="flex-row items-center gap-1.5 rounded-full border border-teal/20 bg-teal/10 px-3 py-1">
          <Wrench size={12} color="#00372c" />
          <Text className="text-[10px] font-bold uppercase tracking-wider text-teal">
            Worker Support
          </Text>
        </View>
        <Text className="mt-3 text-center text-2xl font-extrabold text-navy">
          Reset Worker Password
        </Text>
        <Text className="mt-1 text-center text-sm font-medium text-muted-foreground">
          Recover access to your Worker / Pro account
        </Text>
      </View>

      <View className="mt-7 gap-4">
        {step === "phone" ? (
          <>
            <Input
              label="Registered Phone Number"
              placeholder="0300 1234567"
              keyboardType="phone-pad"
              value={phone}
              onChangeText={setPhone}
              leftIcon={<Phone size={16} color="#707975" />}
            />
            <Button size="lg" loading={loading} onPress={handleRequest}>
              Send Reset Code
            </Button>
          </>
        ) : null}

        {step === "otp" ? (
          <>
            <Pressable
              onPress={() => {
                setError(null);
                setStep("phone");
              }}
              className="flex-row items-center gap-1 self-start"
            >
              <ArrowLeft size={14} color="#00372c" />
              <Text className="text-xs font-semibold text-teal">Change phone</Text>
            </Pressable>

            {devOtpHint ? (
              <View className="flex-row items-center gap-2 rounded-xl border border-teal/20 bg-teal/10 p-3">
                <CheckCircle2 size={16} color="#00372c" />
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
            <Button size="lg" onPress={handleVerifyOtpStep}>
              Continue
            </Button>
          </>
        ) : null}

        {step === "password" ? (
          <>
            <Input
              label="New Password"
              placeholder="Minimum 8 chars (letter + number)"
              isPassword
              value={newPassword}
              onChangeText={setNewPassword}
              leftIcon={<Lock size={16} color="#707975" />}
            />
            <Input
              label="Confirm New Password"
              placeholder="Re-enter new password"
              isPassword
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              leftIcon={<Lock size={16} color="#707975" />}
            />
            <View style={Shadows.innerCard} className="gap-1.5 rounded-xl border border-slate-200 bg-slate-50 p-3">
              <View className="flex-row items-center gap-2">
                <CheckCircle2 size={14} color={hasMinLen ? "#2a6959" : "#707975"} />
                <Text className="text-xs text-slate-600">At least 8 characters</Text>
              </View>
              <View className="flex-row items-center gap-2">
                <CheckCircle2
                  size={14}
                  color={hasLetterAndNum ? "#2a6959" : "#707975"}
                />
                <Text className="text-xs text-slate-600">
                  Contains a letter & a number
                </Text>
              </View>
              <View className="flex-row items-center gap-2">
                <CheckCircle2
                  size={14}
                  color={passwordsMatch ? "#2a6959" : "#707975"}
                />
                <Text className="text-xs text-slate-600">Passwords match</Text>
              </View>
            </View>
            <Button size="lg" loading={loading} onPress={handleReset}>
              Update Password
            </Button>
          </>
        ) : null}

        {step === "done" ? (
          <View className="items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
            <CheckCircle2 size={32} color="#2a6959" />
            <Text className="text-center text-base font-bold text-navy">
              Password Updated
            </Text>
            <Text className="text-center text-xs text-slate-600">
              You can now sign in to the Worker Portal with your new password.
            </Text>
            <Button
              size="lg"
              onPress={() => router.replace("/(auth)/worker/sign-in")}
              className="w-full"
            >
              Back to Sign In
            </Button>
          </View>
        ) : null}

        {error ? (
          <View className="flex-row items-center gap-2 rounded-xl border border-error/20 bg-error/10 p-3">
            <AlertCircle size={16} color="#ba1a1a" />
            <Text className="flex-1 text-xs font-medium text-error">
              {error}
            </Text>
          </View>
        ) : null}

        {step !== "done" ? (
          <Pressable
            onPress={() => router.replace("/(auth)/worker/sign-in")}
            className="self-center py-2"
          >
            <Text className="text-xs font-semibold text-teal">
              Back to Sign In
            </Text>
          </Pressable>
        ) : null}
      </View>
    </AuthShell>
  );
}
