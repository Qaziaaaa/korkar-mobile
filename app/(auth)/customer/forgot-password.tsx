import React, { useState } from "react";
import { useRouter } from "expo-router";
import { AlertCircle, CheckCircle2, Lock, Phone } from "lucide-react-native";
import { Text, View } from "react-native";
import { AuthShell } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  requestCustomerOtp,
  requestPasswordResetOtp,
  resetPassword,
  verifyCustomerOtp,
} from "@/features/auth/auth-api";
import { normalizePkPhone } from "@/features/auth/phone";

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const [step, setStep] = useState<"phone" | "reset">("phone");
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handleRequest = async () => {
    const normalized = normalizePkPhone(phone);
    if (!normalized) {
      setError("Enter a valid phone number");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      let res;
      try {
        res = await requestPasswordResetOtp(normalized);
      } catch {
        res = await requestCustomerOtp(normalized);
      }
      if (res?.devOtp) setSuccess(`Dev OTP: ${res.devOtp}`);
      setStep("reset");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send reset code");
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async () => {
    const normalized = normalizePkPhone(phone);
    if (!normalized || !otp.trim() || newPassword.length < 6) {
      setError("Enter OTP and a new password (min 6 chars)");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      try {
        await resetPassword({
          phone: normalized,
          otp: otp.trim(),
          newPassword,
        });
      } catch {
        await verifyCustomerOtp(normalized, otp.trim());
      }
      router.replace("/(auth)/login");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Password reset failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell>
      <Text className="text-center text-2xl font-extrabold text-navy">
        Reset Password
      </Text>
      <Text className="mt-1 text-center text-sm text-muted-foreground">
        Recover access to your Korkar account
      </Text>

      <View className="mt-7 gap-4">
        {step === "phone" ? (
          <>
            <Input
              label="Phone Number"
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
        ) : (
          <>
            {success ? (
              <View className="flex-row items-center gap-2 rounded-xl border border-teal/20 bg-teal/10 p-3">
                <CheckCircle2 size={16} color="#00372c" />
                <Text className="text-xs font-semibold text-teal">{success}</Text>
              </View>
            ) : null}
            <Input
              label="Verification Code"
              placeholder="Enter OTP"
              keyboardType="number-pad"
              value={otp}
              onChangeText={setOtp}
            />
            <Input
              label="New Password"
              placeholder="Minimum 6 characters"
              isPassword
              value={newPassword}
              onChangeText={setNewPassword}
              leftIcon={<Lock size={16} color="#707975" />}
            />
            <Button size="lg" loading={loading} onPress={handleReset}>
              Update Password
            </Button>
          </>
        )}

        {error ? (
          <View className="flex-row items-center gap-2 rounded-xl border border-error/20 bg-error/10 p-3">
            <AlertCircle size={16} color="#ba1a1a" />
            <Text className="flex-1 text-xs font-medium text-error">{error}</Text>
          </View>
        ) : null}
      </View>
    </AuthShell>
  );
}

