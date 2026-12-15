import { http } from "@/lib/api-client";
import { clearTokens, type StoredUser } from "@/lib/auth-storage";

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  user: StoredUser;
}

export interface OtpRequestResponse {
  requestId: string;
  phone: string;
  email?: string;
  expiresInMs?: number;
  resendInMs?: number;
  devOtp?: string;
}

export interface OtpVerifyResponse {
  verificationId: string;
}

export async function customerLogin(
  phone: string,
  password: string
): Promise<AuthResponse> {
  const res = await http.post<AuthResponse>("/auth/customer/login", {
    phone,
    password,
  });
  if (res?.accessToken) return res;
  throw new Error("Invalid phone or password. Please try again.");
}

export async function workerLogin(
  phone: string,
  password: string
): Promise<AuthResponse> {
  const res = await http.post<AuthResponse>("/auth/login", { phone, password });
  if (res?.accessToken) return res;
  throw new Error("Invalid phone or password. Please try again.");
}

export async function requestCustomerOtp(
  phone: string
): Promise<OtpRequestResponse> {
  const res = await http.post<{ expiresInSeconds?: number; devOtp?: string }>(
    "/auth/customer/otp/request",
    { phone }
  );
  return {
    requestId: `cust-req-${Date.now()}`,
    phone,
    expiresInMs: (res?.expiresInSeconds ?? 300) * 1000,
    devOtp: res?.devOtp,
  };
}

export async function verifyCustomerOtp(
  phone: string,
  otp: string
): Promise<OtpVerifyResponse> {
  const res = await http.post<{ verificationToken: string }>(
    "/auth/customer/otp/verify",
    { phone, otp }
  );
  if (res?.verificationToken) {
    return { verificationId: res.verificationToken };
  }
  throw new Error("Invalid verification code. Please check and try again.");
}

export async function completeCustomerSignup(params: {
  phone: string;
  verificationId: string;
  password: string;
  name?: string;
}): Promise<AuthResponse> {
  const res = await http.post<AuthResponse>("/auth/customer/signup/complete", {
    phone: params.phone,
    verificationToken: params.verificationId,
    password: params.password,
    name: params.name,
  });
  if (res?.accessToken) return res;
  throw new Error("Registration failed. Please try again.");
}

export async function requestWorkerEmailOtp(
  phone: string,
  email: string
): Promise<OtpRequestResponse> {
  const res = await http.post<{
    requestId?: string;
    expiresInSeconds?: number;
    resendAfterSeconds?: number;
    devOtp?: string;
  }>("/auth/worker/otp/send", { phone, email });
  return {
    requestId: res?.requestId || `otp-req-${Date.now()}`,
    phone,
    email,
    expiresInMs: (res?.expiresInSeconds ?? 300) * 1000,
    resendInMs: (res?.resendAfterSeconds ?? 45) * 1000,
    devOtp: res?.devOtp,
  };
}

export async function verifyWorkerEmailOtp(
  phone: string,
  email: string,
  otp: string,
  requestId?: string
): Promise<OtpVerifyResponse> {
  const res = await http.post<{ verificationToken?: string; verificationId?: string }>(
    "/auth/worker/otp/verify",
    { phone, email, otp, requestId }
  );
  const token = res?.verificationToken || res?.verificationId;
  if (token) {
    return { verificationId: token };
  }
  throw new Error("Invalid verification code. Please check and try again.");
}

export async function requestWorkerOtp(
  phone: string
): Promise<OtpRequestResponse> {
  const res = await http.post<{ expiresInSeconds?: number; devOtp?: string }>(
    "/auth/otp/send",
    { phone }
  );
  return {
    requestId: `otp-req-${Date.now()}`,
    phone,
    expiresInMs: (res?.expiresInSeconds ?? 300) * 1000,
    devOtp: res?.devOtp,
  };
}

export async function verifyWorkerOtp(
  phone: string,
  otp: string
): Promise<OtpVerifyResponse> {
  const res = await http.post<{ verificationToken: string }>(
    "/auth/otp/verify",
    { phone, otp }
  );
  if (res?.verificationToken) {
    return { verificationId: res.verificationToken };
  }
  throw new Error("Invalid verification code. Please check and try again.");
}

export async function completeWorkerSignup(params: {
  phone: string;
  email?: string;
  verificationId: string;
  password: string;
}): Promise<AuthResponse> {
  const res = await http.post<AuthResponse>("/auth/register", {
    phone: params.phone,
    email: params.email,
    password: params.password,
    verificationToken: params.verificationId,
  });
  if (res?.accessToken) return res;
  throw new Error("Registration failed. Please try again.");
}

export async function logoutUser(role?: "CUSTOMER" | "WORKER"): Promise<void> {
  try {
    await http.post("/auth/logout", {}, { roleHint: role });
  } catch {
    // Best-effort server logout before local clear
  } finally {
    await clearTokens(role);
  }
}

export async function requestPasswordResetOtp(phone: string) {
  return http.post<{ message?: string; devOtp?: string }>(
    "/auth/forgot-password",
    { phone }
  );
}

export async function resetPassword(params: {
  phone: string;
  otp: string;
  newPassword: string;
}) {
  return http.post<{ message?: string }>("/auth/reset-password", params);
}

export { clearTokens };

