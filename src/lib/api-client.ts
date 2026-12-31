import {
  clearTokens,
  getAccessToken,
  getActivePortalRole,
  getRefreshToken,
  getStoredUser,
  setTokens,
  type UserRole,
} from "./auth-storage";

export const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL || "http://localhost:4000/api/v1";

export class ApiError extends Error {
  status: number;
  payload?: unknown;

  constructor(message: string, status: number, payload?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.payload = payload;
  }
}

export interface ApiClientOptions extends RequestInit {
  timeoutMs?: number;
  roleHint?: UserRole;
}

const DEFAULT_TIMEOUT_MS = 20_000;
const refreshPromises = new Map<string, Promise<string | null>>();

function shouldSendTunnelBypassHeader(baseUrl: string): boolean {
  return (
    baseUrl.includes("loca.lt") ||
    baseUrl.includes("ngrok") ||
    baseUrl.includes("trycloudflare")
  );
}

async function executeSilentRefresh(roleHint?: UserRole): Promise<string | null> {
  const refreshToken = getRefreshToken(roleHint);
  if (!refreshToken) return null;

  try {
    const res = await fetch(`${API_BASE_URL}/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken }),
    });
    if (!res.ok) {
      // Only clear stored credentials when the server explicitly rejects the refresh token.
      // Transient 5xx errors or rate limits should not force-logout users.
      if (res.status === 401 || res.status === 403) {
        await clearTokens(roleHint);
      }
      return null;
    }
    const json = await res.json();
    const data = json?.data ?? json;
    if (data?.accessToken) {
      const existing = getStoredUser(roleHint);
      if (existing) {
        await setTokens(data.accessToken, data.refreshToken ?? refreshToken, existing);
      }
      return data.accessToken as string;
    }
    return null;
  } catch {
    // Do not wipe tokens on transient network errors (e.g., weak 3G/4G drops).
    return null;
  }
}

function silentRefreshToken(roleHint?: UserRole): Promise<string | null> {
  const key = roleHint || "DEFAULT";
  const existing = refreshPromises.get(key);
  if (existing) return existing;
  const p = executeSilentRefresh(roleHint).finally(() => {
    refreshPromises.delete(key);
  });
  refreshPromises.set(key, p);
  return p;
}

export async function apiClient<T>(
  path: string,
  options: ApiClientOptions = {},
  isRetry = false
): Promise<T> {
  const headers = new Headers(options.headers);
  if (shouldSendTunnelBypassHeader(API_BASE_URL)) {
    headers.set("Bypass-Tunnel-Reminder", "true");
  }
  if (!headers.has("Content-Type") && !(options.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }

  let roleHint = options.roleHint;
  if (!roleHint) {
    if (path.startsWith("/auth/customer") || path.startsWith("/jobs/customer")) {
      roleHint = "CUSTOMER";
    } else if (
      path.startsWith("/auth/worker") ||
      path.startsWith("/users/worker") ||
      path.startsWith("/workers/me") ||
      path.startsWith("/jobs/available") ||
      path.startsWith("/commissions")
    ) {
      roleHint = "WORKER";
    } else {
      roleHint = getActivePortalRole() ?? undefined;
    }
  }

  const isAuthEndpoint =
    path.includes("/auth/login") ||
    path.includes("/auth/customer/login") ||
    path.includes("/auth/register") ||
    path.includes("/auth/customer/signup") ||
    path.includes("/auth/otp/") ||
    path.includes("/auth/customer/otp/") ||
    path.includes("/auth/worker/otp/") ||
    path.includes("/auth/refresh");

  let token = getAccessToken(roleHint);
  if (!token && !isAuthEndpoint && getRefreshToken(roleHint)) {
    token = await silentRefreshToken(roleHint);
  }
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers,
      signal: controller.signal,
    });
  } catch (err) {
    if (timedOut) {
      throw new ApiError(`REQUEST_TIMEOUT: no response within ${timeoutMs}ms`, 0);
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }

  if (res.status === 401 && !isRetry && !isAuthEndpoint && getRefreshToken(roleHint)) {
    const newToken = await silentRefreshToken(roleHint);
    if (newToken) {
      headers.set("Authorization", `Bearer ${newToken}`);
      return apiClient<T>(path, { ...options, headers }, true);
    }
  }

  if (res.status === 401) {
    await clearTokens(roleHint);
  }

  if (!res.ok) {
    let payload: unknown;
    try {
      payload = await res.json();
    } catch {
      payload = null;
    }
    const rawMessage = (payload as { message?: string | string[] } | null)?.message;
    const message =
      (Array.isArray(rawMessage) ? rawMessage.join(", ") : rawMessage)?.trim() ||
      res.statusText?.trim() ||
      `Server error (HTTP ${res.status}). Check your connection or backend URL.`;
    throw new ApiError(message, res.status, payload);
  }

  if (res.status === 204) return undefined as T;

  const rawText = await res.text();
  if (!rawText || !rawText.trim()) return undefined as T;

  let raw: T | { success: boolean; data?: T; meta?: unknown };
  try {
    raw = JSON.parse(rawText);
  } catch {
    return rawText as unknown as T;
  }

  if (raw && typeof raw === "object" && "success" in raw) {
    if ("meta" in raw && (raw as { meta?: unknown }).meta) {
      const envelope = raw as { data?: T; meta?: unknown; [k: string]: unknown };
      return {
        ...envelope,
        data: envelope.data,
        items: envelope.data,
        meta: envelope.meta,
      } as unknown as T;
    }
    return (raw as { data?: T }).data as T;
  }
  return raw as T;
}

export const http = {
  get: <T,>(path: string, options?: ApiClientOptions) =>
    apiClient<T>(path, options),
  post: <T,>(path: string, body?: unknown, options?: ApiClientOptions) =>
    apiClient<T>(path, {
      method: "POST",
      body: body === undefined ? undefined : JSON.stringify(body),
      ...options,
    }),
  patch: <T,>(path: string, body?: unknown, options?: ApiClientOptions) =>
    apiClient<T>(path, {
      method: "PATCH",
      body: body === undefined ? undefined : JSON.stringify(body),
      ...options,
    }),
  put: <T,>(path: string, body?: unknown, options?: ApiClientOptions) =>
    apiClient<T>(path, {
      method: "PUT",
      body: body === undefined ? undefined : JSON.stringify(body),
      ...options,
    }),
  delete: <T,>(path: string, options?: ApiClientOptions) =>
    apiClient<T>(path, { method: "DELETE", ...options }),
  upload: <T,>(path: string, formData: FormData, options?: ApiClientOptions) =>
    apiClient<T>(path, {
      method: "POST",
      body: formData,
      ...options,
    }),
};

