import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "expo-router";
import {
  AlertCircle,
  ArrowRight,
  Check,
  Clock,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Pencil,
  Phone,
  Send,
  ShieldCheck,
  Wrench,
} from "lucide-react-native";
import { ActivityIndicator, Pressable, Text, TextInput, View } from "react-native";
import { AuthShell } from "@/components/auth/auth-shell";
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
  const [showPass, setShowPass] = useState(false);
  const [showConfirmPass, setShowConfirmPass] = useState(false);
  const otpRefs = useRef<(React.ElementRef<typeof TextInput> | null)[]>([]);

  const handleOtpDigitChange = (idx: number, val: string) => {
    const cleaned = val.replace(/\D/g, "");
    if (cleaned.length > 1) {
      const next = cleaned.slice(0, 6);
      setOtp(next);
      const focusIdx = Math.min(5, next.length - 1);
      if (focusIdx >= 0) otpRefs.current[focusIdx]?.focus();
      return;
    }
    const chars = Array.from({ length: 6 }, (_, i) => otp[i] || "");
    chars[idx] = cleaned;
    setOtp(chars.join(""));
    if (cleaned && idx < 5) {
      otpRefs.current[idx + 1]?.focus();
    }
  };

  const handleOtpKeyPress = (idx: number, key: string) => {
    if (key === "Backspace" && !otp[idx] && idx > 0) {
      const chars = Array.from({ length: 6 }, (_, i) => otp[i] || "");
      chars[idx - 1] = "";
      setOtp(chars.join(""));
      otpRefs.current[idx - 1]?.focus();
    }
  };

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
    <AuthShell brand="workerfix">
      <View style={{ flex: 1, justifyContent: "space-between", paddingTop: 4, paddingBottom: 8 }}>
        <View>
          {/* Portal Badge + Title + Pill Toggle (only on phone step, matching web) */}
          {step === "phone" ? (
            <View style={{ alignItems: "center" }}>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 6,
                  borderRadius: 999,
                  borderWidth: 1,
                  borderColor: "rgba(15, 118, 110, 0.2)",
                  backgroundColor: "#E6F4F1",
                  paddingHorizontal: 12,
                  paddingVertical: 5,
                }}
              >
                <Wrench size={12} color="#0F766E" />
                <Text
                  style={{
                    fontSize: 10.5,
                    fontWeight: "700",
                    textTransform: "uppercase",
                    letterSpacing: 0.8,
                    color: "#0F766E",
                  }}
                >
                  WORKER / PRO PORTAL
                </Text>
              </View>

              <Text
                style={{
                  marginTop: 14,
                  textAlign: "center",
                  fontSize: 24,
                  fontWeight: "800",
                  color: "#123B5D",
                }}
              >
                Create your Pro account
              </Text>
              <View
                style={{
                  marginTop: 4,
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 4,
                }}
              >
                <Text style={{ fontSize: 13.5, fontWeight: "500", color: "#64748B" }}>
                  Already have a worker account?
                </Text>
                <Pressable onPress={() => router.replace("/(auth)/worker/sign-in")}>
                  <Text style={{ fontSize: 13.5, fontWeight: "700", color: "#0F766E" }}>
                    Sign In
                  </Text>
                </Pressable>
              </View>

              {/* Segmented Pill Toggle */}
              <View
                style={{
                  marginTop: 18,
                  width: "100%",
                  maxWidth: 260,
                  flexDirection: "row",
                  alignItems: "center",
                  borderRadius: 999,
                  backgroundColor: "#E2E8F0",
                  padding: 4,
                }}
              >
                <Pressable
                  onPress={() => router.replace("/(auth)/worker/sign-in")}
                  style={{
                    flex: 1,
                    borderRadius: 999,
                    paddingVertical: 7,
                    alignItems: "center",
                  }}
                >
                  <Text style={{ fontSize: 12.5, fontWeight: "600", color: "#123B5D" }}>
                    Sign In
                  </Text>
                </Pressable>
                <View
                  style={{
                    flex: 1,
                    borderRadius: 999,
                    backgroundColor: "#0F766E",
                    paddingVertical: 7,
                    alignItems: "center",
                  }}
                >
                  <Text style={{ fontSize: 12.5, fontWeight: "700", color: "#FFFFFF" }}>
                    Register
                  </Text>
                </View>
              </View>
            </View>
          ) : null}

          <View style={{ marginTop: 24, gap: 16 }}>
            {step === "phone" ? (
              <>
                {/* Phone Number */}
                <View>
                  <Text
                    style={{
                      marginLeft: 4,
                      marginBottom: 6,
                      fontSize: 12,
                      fontWeight: "700",
                      color: "#123B5D",
                    }}
                  >
                    Phone Number
                  </Text>
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      height: 50,
                      borderRadius: 999,
                      borderWidth: 1,
                      borderColor: "#E2E8F0",
                      backgroundColor: "#FFFFFF",
                      paddingHorizontal: 16,
                    }}
                  >
                    <Phone size={16} color="#94A3B8" style={{ marginRight: 10 }} />
                    <TextInput
                      placeholder="03xx-xxxxxxx"
                      placeholderTextColor="#94A3B8"
                      keyboardType="phone-pad"
                      value={phone}
                      onChangeText={setPhone}
                      style={{ flex: 1, fontSize: 14, color: "#0F172A" }}
                    />
                  </View>
                  <Text
                    style={{
                      marginLeft: 4,
                      marginTop: 5,
                      fontSize: 11.5,
                      color: "#64748B",
                    }}
                  >
                    Pakistani mobile number, e.g. 03xx-xxxxxxx
                  </Text>
                </View>

                {/* Email Address */}
                <View>
                  <Text
                    style={{
                      marginLeft: 4,
                      marginBottom: 6,
                      fontSize: 12,
                      fontWeight: "700",
                      color: "#123B5D",
                    }}
                  >
                    Email Address
                  </Text>
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      height: 50,
                      borderRadius: 999,
                      borderWidth: 1,
                      borderColor: "#E2E8F0",
                      backgroundColor: "#FFFFFF",
                      paddingHorizontal: 16,
                    }}
                  >
                    <Mail size={16} color="#94A3B8" style={{ marginRight: 10 }} />
                    <TextInput
                      placeholder="you@example.com"
                      placeholderTextColor="#94A3B8"
                      keyboardType="email-address"
                      autoCapitalize="none"
                      value={email}
                      onChangeText={setEmail}
                      style={{ flex: 1, fontSize: 14, color: "#0F172A" }}
                    />
                  </View>
                  <Text
                    style={{
                      marginLeft: 4,
                      marginTop: 5,
                      fontSize: 11.5,
                      color: "#64748B",
                    }}
                  >
                    We&apos;ll send your verification code to this email
                  </Text>
                </View>

                {/* OTP Rules Banner */}
                <View
                  style={{
                    borderRadius: 16,
                    borderWidth: 1,
                    borderColor: "#FDE68A",
                    backgroundColor: "#FFF7E6",
                    paddingHorizontal: 14,
                    paddingVertical: 12,
                    gap: 4,
                  }}
                >
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                    <AlertCircle size={14} color="#B45309" />
                    <Text
                      style={{
                        fontSize: 11,
                        fontWeight: "800",
                        color: "#B45309",
                        letterSpacing: 0.5,
                      }}
                    >
                      OTP RULES
                    </Text>
                  </View>
                  <Text
                    style={{
                      fontSize: 11.5,
                      lineHeight: 17,
                      color: "#92400E",
                    }}
                  >
                    Code is valid for 5 minutes · Resend after 15 minutes · Maximum 3 attempts.
                  </Text>
                </View>
              </>
            ) : null}

            {step === "otp" ? (
              <View style={{ alignItems: "center", gap: 18, paddingTop: 4 }}>
                <View style={{ alignItems: "center", gap: 4 }}>
                  <Text
                    style={{
                      fontSize: 23,
                      fontWeight: "800",
                      color: "#123B5D",
                      textAlign: "center",
                    }}
                  >
                    Verify Email Address
                  </Text>
                  <Text
                    style={{
                      fontSize: 13,
                      color: "#64748B",
                      textAlign: "center",
                      marginTop: 2,
                    }}
                  >
                    We have sent a 6-digit verification code to
                  </Text>
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 6,
                      marginTop: 2,
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 13,
                        fontWeight: "800",
                        color: "#123B5D",
                      }}
                    >
                      {email.trim()}
                    </Text>
                    <Pressable
                      onPress={() => {
                        setError(null);
                        setStep("phone");
                      }}
                      hitSlop={6}
                      style={{ flexDirection: "row", alignItems: "center", gap: 3 }}
                    >
                      <Text
                        style={{
                          fontSize: 12.5,
                          fontWeight: "700",
                          color: "#0F766E",
                          textDecorationLine: "underline",
                        }}
                      >
                        Edit
                      </Text>
                      <Pencil size={11} color="#0F766E" />
                    </Pressable>
                  </View>
                </View>

                {/* 6 Individual Rounded OTP Boxes */}
                <View
                  style={{
                    flexDirection: "row",
                    justifyContent: "center",
                    gap: 8,
                    marginTop: 6,
                  }}
                >
                  {[0, 1, 2, 3, 4, 5].map((idx) => {
                    const digit = otp[idx] || "";
                    return (
                      <TextInput
                        key={idx}
                        ref={(el) => {
                          otpRefs.current[idx] = el;
                        }}
                        value={digit}
                        onChangeText={(val) => handleOtpDigitChange(idx, val)}
                        onKeyPress={({ nativeEvent }) =>
                          handleOtpKeyPress(idx, nativeEvent.key)
                        }
                        keyboardType="number-pad"
                        maxLength={6}
                        textAlign="center"
                        style={{
                          width: 44,
                          height: 54,
                          borderRadius: 16,
                          borderWidth: 1.5,
                          borderColor: digit ? "#0F766E" : "#E2E8F0",
                          backgroundColor: "#FFFFFF",
                          fontSize: 20,
                          fontWeight: "800",
                          color: "#123B5D",
                        }}
                      />
                    );
                  })}
                </View>

                {/* Dev OTP Pill Banner */}
                {devOtpHint ? (
                  <View
                    style={{
                      width: "100%",
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "center",
                      flexWrap: "wrap",
                      gap: 6,
                      borderRadius: 999,
                      backgroundColor: "#CCFBF1",
                      paddingHorizontal: 14,
                      paddingVertical: 8,
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 12,
                        fontWeight: "800",
                        color: "#0F766E",
                      }}
                    >
                      Your OTP:
                    </Text>
                    <View
                      style={{
                        borderRadius: 6,
                        backgroundColor: "#99F6E4",
                        paddingHorizontal: 8,
                        paddingVertical: 2,
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 12,
                          fontWeight: "800",
                          color: "#0F766E",
                          letterSpacing: 1,
                        }}
                      >
                        {devOtpHint}
                      </Text>
                    </View>
                    <Text style={{ fontSize: 11, color: "#0F766E" }}>
                      (no SMS gateway connected yet)
                    </Text>
                  </View>
                ) : null}

                {/* Resend & Expiry Timers */}
                <View style={{ alignItems: "center", gap: 10 }}>
                  {resendInSec > 0 ? (
                    <View
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 6,
                        borderRadius: 999,
                        backgroundColor: "#FEF3C7",
                        paddingHorizontal: 14,
                        paddingVertical: 6,
                      }}
                    >
                      <Clock size={13} color="#D97706" />
                      <Text
                        style={{
                          fontSize: 12,
                          fontWeight: "700",
                          color: "#B45309",
                        }}
                      >
                        Resend code in {formatTimer(resendInSec)}
                      </Text>
                    </View>
                  ) : (
                    <Pressable
                      disabled={loading}
                      onPress={handleRequestOtp}
                      style={{ paddingVertical: 4 }}
                    >
                      <Text
                        style={{
                          fontSize: 12.5,
                          fontWeight: "700",
                          color: "#0F766E",
                        }}
                      >
                        Resend Verification Code
                      </Text>
                    </Pressable>
                  )}

                  <Text style={{ fontSize: 12, color: "#64748B" }}>
                    Code expires in{" "}
                    <Text style={{ fontWeight: "800", color: "#123B5D" }}>
                      {formatTimer(expiresInSec)}
                    </Text>
                  </Text>
                </View>
              </View>
            ) : null}

            {step === "password" ? (
              <>
                <View style={{ alignItems: "center", gap: 6, marginBottom: 4 }}>
                  <Text
                    style={{
                      fontSize: 23,
                      fontWeight: "800",
                      color: "#123B5D",
                      textAlign: "center",
                    }}
                  >
                    Create your password
                  </Text>
                  <Text
                    style={{
                      fontSize: 13,
                      color: "#64748B",
                      textAlign: "center",
                      lineHeight: 19,
                      maxWidth: 280,
                    }}
                  >
                    Set a strong password to protect your worker account.
                  </Text>
                </View>

                <View>
                  <Text
                    style={{
                      marginLeft: 4,
                      marginBottom: 6,
                      fontSize: 12,
                      fontWeight: "700",
                      color: "#123B5D",
                    }}
                  >
                    Password
                  </Text>
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      height: 50,
                      borderRadius: 999,
                      borderWidth: 1,
                      borderColor: "#E2E8F0",
                      backgroundColor: "#FFFFFF",
                      paddingHorizontal: 16,
                    }}
                  >
                    <Lock size={16} color="#94A3B8" style={{ marginRight: 10 }} />
                    <TextInput
                      placeholder="Minimum 8 chars (letter + number)"
                      placeholderTextColor="#94A3B8"
                      secureTextEntry={!showPass}
                      value={password}
                      onChangeText={setPassword}
                      style={{ flex: 1, fontSize: 14, color: "#0F172A" }}
                    />
                    <Pressable onPress={() => setShowPass((p) => !p)} hitSlop={8}>
                      {showPass ? (
                        <EyeOff size={17} color="#64748B" />
                      ) : (
                        <Eye size={17} color="#64748B" />
                      )}
                    </Pressable>
                  </View>
                </View>

                <View>
                  <Text
                    style={{
                      marginLeft: 4,
                      marginBottom: 6,
                      fontSize: 12,
                      fontWeight: "700",
                      color: "#123B5D",
                    }}
                  >
                    Confirm Password
                  </Text>
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      height: 50,
                      borderRadius: 999,
                      borderWidth: 1,
                      borderColor: "#E2E8F0",
                      backgroundColor: "#FFFFFF",
                      paddingHorizontal: 16,
                    }}
                  >
                    <Lock size={16} color="#94A3B8" style={{ marginRight: 10 }} />
                    <TextInput
                      placeholder="Re-enter password"
                      placeholderTextColor="#94A3B8"
                      secureTextEntry={!showConfirmPass}
                      value={confirmPassword}
                      onChangeText={setConfirmPassword}
                      style={{ flex: 1, fontSize: 14, color: "#0F172A" }}
                    />
                    <Pressable onPress={() => setShowConfirmPass((p) => !p)} hitSlop={8}>
                      {showConfirmPass ? (
                        <EyeOff size={17} color="#64748B" />
                      ) : (
                        <Eye size={17} color="#64748B" />
                      )}
                    </Pressable>
                  </View>
                </View>

                <View
                  style={{
                    gap: 8,
                    borderRadius: 16,
                    backgroundColor: "#F8FAFC",
                    paddingHorizontal: 16,
                    paddingVertical: 14,
                  }}
                >
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                    <Check size={14} color={hasMinLen ? "#16A34A" : "#94A3B8"} />
                    <Text
                      style={{
                        fontSize: 12,
                        fontWeight: hasMinLen ? "600" : "500",
                        color: hasMinLen ? "#16A34A" : "#64748B",
                      }}
                    >
                      At least 8 characters
                    </Text>
                  </View>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                    <Check
                      size={14}
                      color={/[a-zA-Z]/.test(password) ? "#16A34A" : "#94A3B8"}
                    />
                    <Text
                      style={{
                        fontSize: 12,
                        fontWeight: /[a-zA-Z]/.test(password) ? "600" : "500",
                        color: /[a-zA-Z]/.test(password) ? "#16A34A" : "#64748B",
                      }}
                    >
                      Contains a letter
                    </Text>
                  </View>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                    <Check
                      size={14}
                      color={/\d/.test(password) ? "#16A34A" : "#94A3B8"}
                    />
                    <Text
                      style={{
                        fontSize: 12,
                        fontWeight: /\d/.test(password) ? "600" : "500",
                        color: /\d/.test(password) ? "#16A34A" : "#64748B",
                      }}
                    >
                      Contains a number
                    </Text>
                  </View>
                </View>
              </>
            ) : null}

            {error ? (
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
                <AlertCircle size={15} color="#DC2626" />
                <Text style={{ flex: 1, fontSize: 12, fontWeight: "500", color: "#DC2626" }}>
                  {error}
                </Text>
              </View>
            ) : null}
          </View>
        </View>

        {/* Bottom Primary Pill CTA */}
        <View style={{ paddingTop: 24, gap: 10 }}>
          <Pressable
            onPress={() => {
              if (step === "phone") void handleRequestOtp();
              else if (step === "otp") void handleVerifyOtp();
              else void handleCompleteSignup();
            }}
            disabled={loading || (step === "otp" && otp.trim().length < 6)}
            style={{
              height: 54,
              borderRadius: 999,
              backgroundColor:
                step === "otp" && otp.trim().length < 6 ? "#80B5B1" : "#0F766E",
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
              opacity: loading ? 0.7 : 1,
              shadowColor: "#0F766E",
              shadowOffset: { width: 0, height: 6 },
              shadowOpacity: step === "otp" && otp.trim().length < 6 ? 0.1 : 0.25,
              shadowRadius: 12,
              elevation: 6,
            }}
          >
            {loading ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <>
                {step === "password" ? (
                  <ShieldCheck size={17} color="#FFFFFF" />
                ) : null}
                <Text style={{ fontSize: 15.5, fontWeight: "700", color: "#FFFFFF" }}>
                  {step === "phone"
                    ? "Get OTP"
                    : step === "otp"
                    ? "Verify & Proceed"
                    : "Create my account"}
                </Text>
                {step === "phone" ? (
                  <Send size={16} color="#FFFFFF" />
                ) : step === "otp" ? (
                  <ArrowRight size={17} color="#FFFFFF" />
                ) : null}
              </>
            )}
          </Pressable>

          {step === "otp" ? (
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                gap: 6,
              }}
            >
              <Lock size={12} color="#0F766E" />
              <Text style={{ fontSize: 11.5, color: "#64748B" }}>
                256-bit encrypted &amp; secure verification
              </Text>
            </View>
          ) : step === "password" ? (
            <Text
              style={{
                fontSize: 11,
                color: "#64748B",
                textAlign: "center",
              }}
            >
              Your account will be created with the WORKER (Pro) role.
            </Text>
          ) : null}
        </View>
      </View>
    </AuthShell>
  );
}
