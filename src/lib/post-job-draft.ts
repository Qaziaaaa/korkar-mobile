import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

const DRAFT_KEY = "workerfix.customer.post_job_draft";

export interface PostJobDraft {
  categoryId: string;
  categoryName: string;
  title: string;
  description: string;
  photos: string[];
  voiceUri?: string;
  voiceDuration: number;
  area: string;
  address: string;
  landmark: string;
  coords: { latitude: number; longitude: number };
  scheduleType: "asap" | "scheduled";
  preferredDate: string;
  preferredTimeSlot: string;
  specificTime: string;
}

let memoryDraft: PostJobDraft | null = null;

export async function savePostJobDraft(draft: PostJobDraft): Promise<void> {
  memoryDraft = draft;
  const raw = JSON.stringify(draft);
  if (Platform.OS === "web") {
    try {
      localStorage.setItem(DRAFT_KEY, raw);
    } catch {}
    return;
  }
  try {
    await SecureStore.setItemAsync(DRAFT_KEY, raw);
  } catch {}
}

export async function getPostJobDraft(): Promise<PostJobDraft | null> {
  if (memoryDraft) return memoryDraft;
  try {
    const raw =
      Platform.OS === "web"
        ? localStorage.getItem(DRAFT_KEY)
        : await SecureStore.getItemAsync(DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PostJobDraft;
    memoryDraft = parsed;
    return parsed;
  } catch {
    return null;
  }
}

export async function clearPostJobDraft(): Promise<void> {
  memoryDraft = null;
  if (Platform.OS === "web") {
    try {
      localStorage.removeItem(DRAFT_KEY);
    } catch {}
    return;
  }
  try {
    await SecureStore.deleteItemAsync(DRAFT_KEY);
  } catch {}
}

const ACTIVE_ASAP_KEY = "workerfix.customer.active_asap_job";

export interface ActiveAsapJob {
  jobId: string;
  categoryName: string;
  area: string;
}

let cachedActiveAsapJob: ActiveAsapJob | null = null;

export function getCachedActiveAsapJob(): ActiveAsapJob | null {
  return cachedActiveAsapJob;
}

export async function hydrateActiveAsapJob(): Promise<ActiveAsapJob | null> {
  cachedActiveAsapJob = await getActiveAsapJob();
  return cachedActiveAsapJob;
}

export async function saveActiveAsapJob(data: ActiveAsapJob): Promise<void> {
  cachedActiveAsapJob = data;
  const raw = JSON.stringify(data);
  if (Platform.OS === "web") {
    try {
      sessionStorage.setItem(ACTIVE_ASAP_KEY, raw);
    } catch {}
    return;
  }
  try {
    await SecureStore.setItemAsync(ACTIVE_ASAP_KEY, raw);
  } catch {}
}

export async function getActiveAsapJob(): Promise<ActiveAsapJob | null> {
  try {
    const raw =
      Platform.OS === "web"
        ? sessionStorage.getItem(ACTIVE_ASAP_KEY)
        : await SecureStore.getItemAsync(ACTIVE_ASAP_KEY);
    return raw ? (JSON.parse(raw) as ActiveAsapJob) : null;
  } catch {
    return null;
  }
}

export async function clearActiveAsapJob(): Promise<void> {
  cachedActiveAsapJob = null;
  if (Platform.OS === "web") {
    try {
      sessionStorage.removeItem(ACTIVE_ASAP_KEY);
    } catch {}
    return;
  }
  try {
    await SecureStore.deleteItemAsync(ACTIVE_ASAP_KEY);
  } catch {}
}

