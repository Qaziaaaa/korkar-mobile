import React, { useEffect, useState } from "react";
import { useRouter } from "expo-router";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  Wrench,
} from "lucide-react-native";
import { Pressable, Text, View } from "react-native";
import { AuthShell } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  completeWorkerSignup,
  requestWorkerEmailOtp,
  verifyWorkerEmailOtp,
} from "@/features/auth/auth-api";
import { normalizePkPhone } from "@/features/auth/phone";
import { setTokens } from "@/lib/auth-storage";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function WorkerSignUpScreen() {
  const router = useRouter();
  const [step, setStep] = useState<"phone" | "otp" | "password">("phone");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [requestId, setRequestId] = useState("");
  const [devOtpHint, setDevOtpHint] = useState<string | null>(null);
  const [verificationId, setVerificationId] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [resendInSec, setResendInSec] = useState(0);
  const [expiresInSec, setExpiresInSec] = useState(0);
  const [attemptsLeft, setAttemptsLeft] = useState(5);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (step !== "otp") return;
    const timer = setInterval(() => {
      setResendInSec((prev) => (prev > 0 ? prev - 1 : 0));
      setExpiresInSec((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [step]);

  const handleRequestOtp = async () => {
    const normalized = normalizePkPhone(phone);
    if (!normalized) {
      setError("Enter a valid Pakistani mobile number (03XX-XXXXXXX)");
      return;
    }
    const cleanEmail = email.trim().toLowerCase();
    if (!EMAIL_RE.test(cleanEmail)) {
      setError("Enter a valid email address for worker OTP verification");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await requestWorkerEmailOtp(normalized, cleanEmail);
      setRequestId(res.requestId);
      setDevOtpHint(res.devOtp ?? null);
      setResendInSec(Math.ceil((res.resendInMs ?? 45_000) / 1000));
      setExpiresInSec(Math.ceil((res.expiresInMs ?? 300_000) / 1000));
      setAttemptsLeft(5);
      setStep("otp");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send OTP");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    const normalized = normalizePkPhone(phone);
    const cleanEmail = email.trim().toLowerCase();
    if (!normalized || !cleanEmail || otp.trim().length < 4) {
      setError("Enter the verification code sent to your email");
      return;
    }
    if (attemptsLeft <= 0) {
      setError("Too many failed attempts. Please request a new code.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await verifyWorkerEmailOtp(
        normalized,
        cleanEmail,
        otp.trim(),
        requestId
      );
      setVerificationId(res.verificationId);
      setStep("password");
    } catch (err) {
      setAttemptsLeft((a) => Math.max(0, a - 1));
      setError(err instanceof Error ? err.message : "Invalid OTP code");
    } finally {
      setLoading(false);
    }
  };

  const hasMinLen = password.length >= 8;
  const hasLetterAndNum = /[A-Za-z]/.test(password) && /\d/.test(password);
  const passwordsMatch = password.length > 0 && password === confirmPassword;

  const handleCompleteSignup = async () => {
    const normalized = normalizePkPhone(phone);
    const cleanEmail = email.trim().toLowerCase();
    if (!normalized) {
      setError("Invalid phone number.");
      return;
    }
    if (!hasMinLen || !hasLetterAndNum) {
      setError("Password must be 8+ characters and include a letter & number");
      return;
    }
    if (!passwordsMatch) {
      setError("Passwords do not match");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await completeWorkerSignup({
        phone: normalized,
        email: cleanEmail,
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

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${String(s).padStart(2, "0")}`;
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
            <Input
              label="Email Address (for OTP)"
              placeholder="worker@example.com"
              keyboardType="email-address"
              autoCapitalize="none"
              value={email}
              onChangeText={setEmail}
              leftIcon={<Mail size={16} color="#94A3B8" />}
            />
            <Button size="lg" loading={loading} onPress={handleRequestOtp}>
              Send Verification Code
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
              <ArrowLeft size={14} color="#0F766E" />
              <Text className="text-xs font-semibold text-teal">
                Edit phone & email
              </Text>
            </Pressable>

            <View className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5">
              <Text className="text-xs text-slate-600">
                Code sent to{" "}
                <Text className="font-bold text-navy">{email.trim()}</Text>
              </Text>
              <Text className="mt-0.5 text-[11px] text-slate-500">
                Expires in {formatTimer(expiresInSec)} · {attemptsLeft} attempts left
              </Text>
            </View>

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

            <Pressable
              disabled={resendInSec > 0 || loading}
              onPress={handleRequestOtp}
              className="self-center py-1"
            >
              <Text
                className={`text-xs font-semibold ${
                  resendInSec > 0 ? "text-slate-400" : "text-teal"
                }`}
              >
                {resendInSec > 0
                  ? `Resend code in ${resendInSec}s`
                  : "Resend Verification Code"}
              </Text>
            </Pressable>
          </>
        ) : null}

        {step === "password" ? (
          <>
            <Input
              label="Create Password"
              placeholder="Minimum 8 chars (letter + number)"
              isPassword
              value={password}
              onChangeText={setPassword}
              leftIcon={<Lock size={16} color="#94A3B8" />}
            />
            <Input
              label="Confirm Password"
              placeholder="Re-enter password"
              isPassword
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              leftIcon={<Lock size={16} color="#94A3B8" />}
            />

            <View className="gap-1.5 rounded-xl border border-slate-200 bg-slate-50 p-3">
              <View className="flex-row items-center gap-2">
                <CheckCircle2
                  size={14}
                  color={hasMinLen ? "#16A34A" : "#94A3B8"}
                />
                <Text className="text-xs text-slate-600">At least 8 characters</Text>
              </View>
              <View className="flex-row items-center gap-2">
                <CheckCircle2
                  size={14}
                  color={hasLetterAndNum ? "#16A34A" : "#94A3B8"}
                />
                <Text className="text-xs text-slate-600">
                  Contains a letter & a number
                </Text>
              </View>
              <View className="flex-row items-center gap-2">
                <CheckCircle2
                  size={14}
                  color={passwordsMatch ? "#16A34A" : "#94A3B8"}
                />
                <Text className="text-xs text-slate-600">Passwords match</Text>
              </View>
            </View>

            <Button size="lg" loading={loading} onPress={handleCompleteSignup}>
              Complete Registration
            </Button>
          </>
        ) : null}

        {error ? (
          <View className="flex-row items-center gap-2 rounded-xl border border-error/20 bg-error/10 p-3">
            <AlertCircle size={16} color="#DC2626" />
            <Text className="flex-1 text-xs font-medium text-error">
              {error}
            </Text>
          </View>
        ) : null}

        <View className="mt-1 flex-row items-center justify-center gap-1.5">
          <ShieldCheck size={14} color="#0F766E" />
          <Text className="text-xs font-medium text-slate-500">
            Verified Pro onboarding starts right after signup
          </Text>
        </View>
      </View>
    </AuthShell>
  );
}
