import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

export type UserRole = "WORKER" | "CUSTOMER" | "ADMIN";

export interface StoredUser {
  id: string;
  phone: string;
  name?: string;
  email?: string;
  avatarUrl?: string;
  role: UserRole;
  isVerified?: boolean;
}

const KEYS = {
  CUSTOMER: {
    access: "workerfix.customer.access_token",
    refresh: "workerfix.customer.refresh_token",
    user: "workerfix.customer.auth_user",
  },
  WORKER: {
    access: "workerfix.worker.access_token",
    refresh: "workerfix.worker.refresh_token",
    user: "workerfix.worker.auth_user",
  },
  ACTIVE_ROLE: "workerfix.active_role",
} as const;

type PortalRole = "CUSTOMER" | "WORKER";

const memoryCache = new Map<string, string>();
let activeRole: PortalRole | null = null;
const listeners = new Set<() => void>();

async function writeItem(key: string, value: string): Promise<void> {
  memoryCache.set(key, value);
  if (Platform.OS === "web") {
    try {
      localStorage.setItem(key, value);
    } catch {}
    return;
  }
  try {
    await SecureStore.setItemAsync(key, value);
  } catch {}
}

async function readItem(key: string): Promise<string | null> {
  if (memoryCache.has(key)) {
    return memoryCache.get(key) ?? null;
  }
  if (Platform.OS === "web") {
    try {
      const val = localStorage.getItem(key);
      if (val !== null) memoryCache.set(key, val);
      return val;
    } catch {
      return null;
    }
  }
  try {
    const val = await SecureStore.getItemAsync(key);
    if (val !== null) memoryCache.set(key, val);
    return val;
  } catch {
    return null;
  }
}

async function deleteItem(key: string): Promise<void> {
  memoryCache.delete(key);
  if (Platform.OS === "web") {
    try {
      localStorage.removeItem(key);
    } catch {}
    return;
  }
  try {
    await SecureStore.deleteItemAsync(key);
  } catch {}
}

export function subscribeAuthChanges(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function notifyAuthChanged(): void {
  listeners.forEach((fn) => fn());
}

export async function hydrateAuthStorage(): Promise<void> {
  const allKeys = [
    KEYS.CUSTOMER.access,
    KEYS.CUSTOMER.refresh,
    KEYS.CUSTOMER.user,
    KEYS.WORKER.access,
    KEYS.WORKER.refresh,
    KEYS.WORKER.user,
    KEYS.ACTIVE_ROLE,
  ];
  await Promise.all(allKeys.map((k) => readItem(k)));
  const roleVal = memoryCache.get(KEYS.ACTIVE_ROLE);
  if (roleVal === "CUSTOMER" || roleVal === "WORKER") {
    activeRole = roleVal;
  }
}

export function getActivePortalRole(): PortalRole | null {
  return activeRole;
}

export async function setActivePortalRole(role: PortalRole | null): Promise<void> {
  activeRole = role;
  if (role) {
    await writeItem(KEYS.ACTIVE_ROLE, role);
  } else {
    await deleteItem(KEYS.ACTIVE_ROLE);
  }
  notifyAuthChanged();
}

function isJwtExpired(token: string): boolean {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return false;
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), "=");
    const decoded =
      typeof atob === "function"
        ? atob(padded)
        : Buffer.from(padded, "base64").toString("utf8");
    const payload = JSON.parse(decoded) as { exp?: number };
    if (typeof payload.exp === "number") {
      return Date.now() >= payload.exp * 1000 - 15_000;
    }
    return false;
  } catch {
    return false;
  }
}

export function getAccessToken(roleHint?: UserRole): string | null {
  const role: PortalRole | null =
    roleHint === "CUSTOMER" || roleHint === "WORKER" ? roleHint : activeRole;
  if (!role) return null;
  const token = memoryCache.get(KEYS[role].access) ?? null;
  if (!token || isJwtExpired(token)) return null;
  return token;
}

export function getRefreshToken(roleHint?: UserRole): string | null {
  const role: PortalRole | null =
    roleHint === "CUSTOMER" || roleHint === "WORKER" ? roleHint : activeRole;
  if (!role) return null;
  return memoryCache.get(KEYS[role].refresh) ?? null;
}

export function getStoredUser(roleHint?: UserRole): StoredUser | null {
  const role: PortalRole | null =
    roleHint === "CUSTOMER" || roleHint === "WORKER" ? roleHint : activeRole;
  if (!role) return null;
  const raw = memoryCache.get(KEYS[role].user);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as StoredUser;
  } catch {
    return null;
  }
}

export async function setTokens(
  accessToken: string,
  refreshToken: string,
  user: StoredUser
): Promise<void> {
  const role: PortalRole = user.role === "WORKER" ? "WORKER" : "CUSTOMER";
  activeRole = role;
  await Promise.all([
    writeItem(KEYS[role].access, accessToken),
    refreshToken ? writeItem(KEYS[role].refresh, refreshToken) : Promise.resolve(),
    writeItem(KEYS[role].user, JSON.stringify({ ...user, role })),
    writeItem(KEYS.ACTIVE_ROLE, role),
  ]);
  notifyAuthChanged();
}

export async function clearTokens(roleHint?: UserRole): Promise<void> {
  const role: PortalRole | null =
    roleHint === "CUSTOMER" || roleHint === "WORKER" ? roleHint : activeRole;
  if (!role) return;
  await Promise.all([
    deleteItem(KEYS[role].access),
    deleteItem(KEYS[role].refresh),
    deleteItem(KEYS[role].user),
  ]);
  if (activeRole === role) {
    activeRole = null;
    await deleteItem(KEYS.ACTIVE_ROLE);
  }
  notifyAuthChanged();
}

