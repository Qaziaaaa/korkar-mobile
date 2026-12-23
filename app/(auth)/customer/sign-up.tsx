import React, { useEffect, useRef, useState } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  AlertCircle,
  ArrowRight,
  Clock,
  Home,
  Lock,
  Pencil,
  Phone,
  Send,
  ShieldCheck,
  Check,
  User,
} from "lucide-react-native";
import { Pressable, Text, TextInput, View } from "react-native";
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
import { Shadows } from "@/theme/colors";

export default function CustomerSignUpScreen() {
  const router = useRouter();
  const { returnTo } = useLocalSearchParams<{ returnTo?: string }>();
  const [step, setStep] = useState<"phone" | "otp" | "password">("phone");
  const [phone, setPhone] = useState("");
  const [otpDigits, setOtpDigits] = useState(["", "", "", "", "", ""]);
  const otpRefs = useRef<Array<React.ElementRef<typeof TextInput> | null>>([
    null,
    null,
    null,
    null,
    null,
    null,
  ]);
  const [devOtpHint, setDevOtpHint] = useState<string | null>(null);
  const [verificationId, setVerificationId] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [resendSeconds, setResendSeconds] = useState(0);
  const [expirySeconds, setExpirySeconds] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const otp = otpDigits.join("");

  useEffect(() => {
    if (resendSeconds <= 0) return;
    const t = setTimeout(() => setResendSeconds((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resendSeconds]);

  useEffect(() => {
    if (expirySeconds <= 0) return;
    const t = setTimeout(() => setExpirySeconds((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [expirySeconds]);

  const formatMmSs = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  const formatDisplayPhone = (raw: string) => {
    const norm = normalizePkPhone(raw) || raw.trim();
    const digits = norm.replace(/\D/g, "");
    if (digits.startsWith("92") && digits.length === 12) {
      return `+92 ${digits.slice(2, 5)} ${digits.slice(5)}`;
    }
    return norm;
  };

  const handleOtpDigitChange = (idx: number, val: string) => {
    const clean = val.replace(/\D/g, "");
    if (clean.length > 1) {
      const chars = clean.slice(0, 6).split("");
      const next = ["", "", "", "", "", ""];
      chars.forEach((c, i) => {
        next[i] = c;
      });
      setOtpDigits(next);
      const focusIdx = Math.min(chars.length, 5);
      otpRefs.current[focusIdx]?.focus();
      return;
    }
    const next = [...otpDigits];
    next[idx] = clean;
    setOtpDigits(next);
    if (clean && idx < 5) {
      otpRefs.current[idx + 1]?.focus();
    }
  };

  const handleRequestOtp = async () => {
    if (name.trim().length < 2) {
      setError("Enter your full name");
      return;
    }
    const normalized = normalizePkPhone(phone);
    if (!normalized) {
      setError("Enter a valid Pakistani mobile number (03xx-xxxxxxx)");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await requestCustomerOtp(normalized);
      if (res.devOtp) setDevOtpHint(res.devOtp);
      setOtpDigits(["", "", "", "", "", ""]);
      setResendSeconds(900);
      setExpirySeconds(300);
      setStep("otp");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send OTP");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    const normalized = normalizePkPhone(phone);
    if (!normalized || otp.trim().length < 6) {
      setError("Enter the 6-digit verification code sent to your phone");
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

  const hasMinLen = password.length >= 8;
  const hasLetter = /[A-Za-z]/.test(password);
  const hasNumber = /\d/.test(password);
  const passwordsMatch = password.length > 0 && password === confirmPassword;
  const canCreateAccount = hasMinLen && hasLetter && hasNumber && passwordsMatch;

  const handleCompleteSignup = async () => {
    const normalized = normalizePkPhone(phone);
    if (!normalized || !hasMinLen || !hasLetter || !hasNumber) {
      setError("Password must be at least 8 characters and include a letter & number");
      return;
    }
    if (!passwordsMatch) {
      setError("Passwords do not match");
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
    <AuthShell brand="workerfix">
      <View>
        {step === "otp" ? (
        <View className="items-center pt-1">
          <Text className="text-center text-2xl font-extrabold text-[#002018]">
            Verify Phone Number
          </Text>
          <Text className="mt-1.5 text-center text-xs font-medium text-[#404945]">
            We have sent a 6-digit verification code to
          </Text>
          <View className="mt-1 flex-row items-center gap-2">
            <Text className="text-sm font-extrabold text-[#002018]">
              {formatDisplayPhone(phone)}
            </Text>
            <Pressable
              onPress={() => {
                setError(null);
                setStep("phone");
              }}
              className="flex-row items-center gap-1"
            >
              <Text className="text-xs font-bold text-[#00372c] underline">
                Edit
              </Text>
              <Pencil size={11} color="#00372c" />
            </Pressable>
          </View>
        </View>
      ) : step === "password" ? (
        <View className="items-center pt-1">
          <Text className="text-center text-2xl font-extrabold text-[#002018]">
            Create your password
          </Text>
          <Text className="mt-1.5 text-center text-xs font-medium text-[#404945] leading-4 px-2">
            Set a strong password to protect your customer account.
          </Text>
        </View>
      ) : (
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
            Create Customer Account
          </Text>
          <View className="mt-1 flex-row items-center justify-center gap-1">
            <Text className="text-xs font-medium text-[#404945]">
              Already have an account?
            </Text>
            <Pressable
              onPress={() =>
                router.replace({
                  pathname: "/(auth)/customer/sign-in",
                  params: returnTo ? { returnTo } : undefined,
                })
              }
            >
              <Text className="text-xs font-bold text-[#00372c]">Sign In</Text>
            </Pressable>
          </View>

          <View
            style={Shadows.innerCard}
            className="mt-4 w-full max-w-[270px] flex-row items-center rounded-full bg-[#e6ebe9] overflow-hidden"
          >
            <Pressable
              onPress={() =>
                router.replace({
                  pathname: "/(auth)/customer/sign-in",
                  params: returnTo ? { returnTo } : undefined,
                })
              }
              className="flex-1 py-2.5"
            >
              <Text className="text-center text-xs font-semibold text-[#002018]">
                Sign In
              </Text>
            </Pressable>
            <View className="flex-1 rounded-full bg-[#00372c] py-2.5">
              <Text className="text-center text-xs font-bold text-white">
                Register
              </Text>
            </View>
          </View>
        </View>
      )}

      <View className="mt-6 gap-4">
        {step === "phone" ? (
          <>
            <Input
              label="Full Name"
              placeholder="e.g. Muhammad Ahmad"
              value={name}
              onChangeText={setName}
              leftIcon={<User size={16} color="#707975" />}
            />
            <View>
              <Input
                label="Phone Number"
                placeholder="03xx-xxxxxxx"
                keyboardType="phone-pad"
                value={phone}
                onChangeText={setPhone}
                leftIcon={<Phone size={16} color="#707975" />}
              />
              <Text className="mt-1.5 px-1 text-[11px] text-[#707975]">
                Pakistani mobile number, e.g. 03xx-xxxxxxx
              </Text>
            </View>

            {/* OTP RULES Box */}
            <View
              style={[
                {
                  backgroundColor: "#fff4e4",
                  borderColor: "#ffb95d",
                },
                Shadows.innerCard,
              ]}
              className="rounded-2xl border p-3.5 gap-1"
            >
              <View className="flex-row items-center gap-1.5">
                <AlertCircle size={13} color="#855400" />
                <Text className="text-[11px] font-extrabold uppercase tracking-wider text-[#855400]">
                  OTP RULES
                </Text>
              </View>
              <Text className="text-[11.5px] leading-4 text-[#653e00]">
                Code is valid for 5 minutes · Resend after 15 minutes · Maximum 3 attempts.
              </Text>
            </View>
          </>
        ) : null}

        {step === "otp" ? (
          <>
            {/* 6-Digit OTP Boxes */}
            <View className="flex-row items-center justify-between gap-2 pt-2">
              {otpDigits.map((digit, idx) => (
                <View
                  key={idx}
                  style={Shadows.innerCard}
                  className={`flex-1 h-14 rounded-xl border bg-white items-center justify-center ${
                    digit ? "border-[#00372c]" : "border-[#c0c8c4]"
                  }`}
                >
                  <TextInput
                    ref={(el) => {
                      otpRefs.current[idx] = el;
                    }}
                    value={digit}
                    onChangeText={(val) => handleOtpDigitChange(idx, val)}
                    onKeyPress={({ nativeEvent }) => {
                      if (nativeEvent.key === "Backspace" && !digit && idx > 0) {
                        otpRefs.current[idx - 1]?.focus();
                      }
                    }}
                    keyboardType="number-pad"
                    maxLength={6}
                    textAlign="center"
                    className="w-full h-full text-center text-lg font-extrabold text-[#002018]"
                  />
                </View>
              ))}
            </View>

            {devOtpHint ? (
              <View
                style={[
                  {
                    backgroundColor: "#e6f7f1",
                    borderColor: "#9fd1c1",
                  },
                  Shadows.innerCard,
                ]}
                className="flex-row items-center justify-center gap-2 rounded-xl border px-3 py-2.5"
              >
                <Text className="text-xs font-bold text-[#00372c]">
                  Your OTP:
                </Text>
                <View className="rounded-md bg-[#9fd1c1] px-2 py-0.5">
                  <Text className="text-xs font-extrabold text-[#002018]">
                    {devOtpHint}
                  </Text>
                </View>
                <Text className="text-[11px] text-[#404945]">
                  (no SMS gateway connected yet)
                </Text>
              </View>
            ) : null}

            <View className="items-center gap-2 pt-1">
              {resendSeconds > 0 ? (
                <View className="flex-row items-center gap-1.5 rounded-full bg-[#fff4e4] border border-[#ffb95d]/60 px-4 py-1.5">
                  <Clock size={12} color="#855400" />
                  <Text className="text-xs font-semibold text-[#855400]">
                    Resend code in{" "}
                    <Text className="font-extrabold">
                      {formatMmSs(resendSeconds)}
                    </Text>
                  </Text>
                </View>
              ) : (
                <Pressable
                  onPress={handleRequestOtp}
                  className="rounded-full bg-[#bbeddc]/60 px-4 py-1.5"
                >
                  <Text className="text-xs font-bold text-[#00372c]">
                    Resend Code
                  </Text>
                </Pressable>
              )}

              <Text className="text-[11px] text-[#404945]">
                Code expires in{" "}
                <Text className="font-extrabold text-[#002018]">
                  {formatMmSs(expirySeconds)}
                </Text>
              </Text>
            </View>
          </>
        ) : null}

        {step === "password" ? (
          <>
            <Input
              label="Password"
              placeholder="At least 8 characters"
              isPassword
              value={password}
              onChangeText={setPassword}
              leftIcon={<Lock size={16} color="#707975" />}
            />
            <Input
              label="Confirm Password"
              placeholder="Re-enter your password"
              isPassword
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              leftIcon={<Lock size={16} color="#707975" />}
            />

            <View
              style={Shadows.innerCard}
              className="rounded-2xl border border-[#c0c8c4]/50 bg-[#f4f4f2] p-3.5 gap-2"
            >
              <View className="flex-row items-center gap-2">
                <Check size={14} color={hasMinLen ? "#2a6959" : "#9aa39f"} />
                <Text
                  className={`text-xs ${
                    hasMinLen ? "font-semibold text-[#002018]" : "text-[#707975]"
                  }`}
                >
                  At least 8 characters
                </Text>
              </View>
              <View className="flex-row items-center gap-2">
                <Check size={14} color={hasLetter ? "#2a6959" : "#9aa39f"} />
                <Text
                  className={`text-xs ${
                    hasLetter ? "font-semibold text-[#002018]" : "text-[#707975]"
                  }`}
                >
                  Contains a letter
                </Text>
              </View>
              <View className="flex-row items-center gap-2">
                <Check size={14} color={hasNumber ? "#2a6959" : "#9aa39f"} />
                <Text
                  className={`text-xs ${
                    hasNumber ? "font-semibold text-[#002018]" : "text-[#707975]"
                  }`}
                >
                  Contains a number
                </Text>
              </View>
            </View>
          </>
        ) : null}

        {error ? (
          <View className="flex-row items-center gap-2 rounded-xl border border-error/20 bg-error/10 p-3">
            <AlertCircle size={16} color="#ba1a1a" />
            <Text className="flex-1 text-xs font-medium text-error">{error}</Text>
          </View>
        ) : null}
      </View>
      </View>

      {/* Bottom Pinned CTA */}
      <View className="pt-6 gap-2.5">
        {step === "phone" ? (
          <Button
            size="lg"
            loading={loading}
            onPress={handleRequestOtp}
            style={Shadows.primaryButton}
            className="h-14 rounded-full bg-[#00372c]"
          >
            <Text className="text-base font-bold text-white">Get OTP</Text>
            <Send size={16} color="#FFFFFF" />
          </Button>
        ) : null}

        {step === "otp" ? (
          <>
            <Button
              size="lg"
              loading={loading}
              disabled={otp.length < 6}
              onPress={handleVerifyOtp}
              style={otp.length >= 6 ? Shadows.primaryButton : undefined}
              className={`h-14 rounded-full ${
                otp.length >= 6 ? "bg-[#00372c]" : "bg-[#85a39b]"
              }`}
            >
              <Text className="text-base font-bold text-white">
                Verify &amp; Proceed
              </Text>
              <ArrowRight size={17} color="#FFFFFF" />
            </Button>
            <View className="flex-row items-center justify-center gap-1.5">
              <Lock size={12} color="#00372c" />
              <Text className="text-[11px] font-medium text-[#404945]">
                256-bit encrypted &amp; secure verification
              </Text>
            </View>
          </>
        ) : null}

        {step === "password" ? (
          <>
            <Button
              size="lg"
              loading={loading}
              disabled={!canCreateAccount}
              onPress={handleCompleteSignup}
              style={canCreateAccount ? Shadows.primaryButton : undefined}
              className={`h-14 rounded-full ${
                canCreateAccount ? "bg-[#00372c]" : "bg-[#85a39b]"
              }`}
            >
              <ShieldCheck size={17} color="#FFFFFF" />
              <Text className="text-base font-bold text-white">
                Create my account
              </Text>
            </Button>
            <Text className="text-center text-[11px] text-[#707975]">
              Your account will be created with the CUSTOMER role.
            </Text>
          </>
        ) : null}
      </View>
    </AuthShell>
  );
}
