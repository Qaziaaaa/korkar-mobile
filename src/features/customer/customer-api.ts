import { API_BASE_URL, http } from "@/lib/api-client";
import { getAccessToken } from "@/lib/auth-storage";
import { unwrapRows } from "@/lib/unwrap-rows";

export function resolveMediaUrl(url?: string | null): string | undefined {
  if (!url) return undefined;
  if (
    url.startsWith("http://") ||
    url.startsWith("https://") ||
    url.startsWith("file://") ||
    url.startsWith("content://")
  ) {
    return url;
  }
  const origin = API_BASE_URL.replace(/\/api\/v1\/?$/, "");
  return url.startsWith("/") ? `${origin}${url}` : `${origin}/${url}`;
}

export interface CustomerJobItem {
  id: string;
  orderCode?: string;
  title: string;
  description?: string;
  status: string;
  urgency?: string;
  address?: string;
  area?: string;
  city?: string;
  latitude?: number;
  longitude?: number;
  estimatedBudget?: number;
  visitCharge?: number;
  lockedVisitCharge?: number;
  repairCharge?: number;
  totalAmount?: number;
  preferredVisitTime?: string;
  offerCount?: number;
  images?: string[];
  voiceNoteUrl?: string;
  cancelReason?: string;
  hasReviewed?: boolean;
  customerReview?: { rating?: number; comment?: string } | null;
  arrivalOtp?: string;
  securityPin?: string;
  categoryName?: string;
  category?: { id: string; name: string };
  worker?: { id: string; name?: string; phone?: string; avatarUrl?: string; rating?: number };
  selectedWorker?: { id: string; name?: string; phone?: string; avatarUrl?: string; rating?: number | { average?: number } };
  offers?: CustomerOfferItem[];
  repairs?: Array<{
    id: string;
    proposedAmount: number;
    description?: string;
    status: string;
    counterAmount?: number;
  }>;
  createdAt?: string;
}

export interface CustomerOfferItem {
  id: string;
  jobId: string;
  proposedPrice?: number;
  visitCharge?: number;
  distanceKm?: number;
  estimatedArrivalMinutes?: number;
  message?: string;
  status: string;
  createdAt?: string;
  expiresAt?: string;
  worker?: {
    id: string;
    name?: string;
    avatarUrl?: string;
    rating?: number;
    completedJobsCount?: number;
  };
}

export interface CategoryItem {
  id: string;
  name: string;
  nameUrdu?: string;
  slug?: string;
  defaultVisitCharge?: number;
  commonIssues?: string[];
}

export async function fetchCustomerJobsWithMeta(
  tab?: string,
  page = 1,
  limit = 20
): Promise<{
  rows: CustomerJobItem[];
  counts?: { scheduled?: number; offers?: number; completed?: number };
}> {
  const tabQuery = tab ? `&tab=${encodeURIComponent(tab)}` : "";
  const scheduleQuery =
    tab && tab !== "completed" ? "&scheduleType=scheduled" : "";
  const res = await http.get<Record<string, unknown>>(
    `/jobs/customer?page=${page}&limit=${limit}${tabQuery}${scheduleQuery}`
  );
  const rows = unwrapRows<CustomerJobItem>(res);
  const meta = res?.meta as
    | { counts?: { scheduled?: number; offers?: number; completed?: number } }
    | undefined;
  const counts =
    (res?.counts as { scheduled?: number; offers?: number; completed?: number } | undefined) ||
    meta?.counts;
  return { rows, counts };
}

export async function fetchCustomerJobs(
  tab?: string,
  page = 1,
  limit = 50
): Promise<CustomerJobItem[]> {
  const { rows } = await fetchCustomerJobsWithMeta(tab, page, limit);
  return rows;
}

export async function fetchCustomerJobDetail(
  jobId: string
): Promise<CustomerJobItem> {
  return http.get<CustomerJobItem>(`/jobs/${jobId}`);
}

export async function fetchCategories(): Promise<CategoryItem[]> {
  const res = await http.get<unknown>("/categories");
  return unwrapRows<CategoryItem>(res);
}

export async function createCustomerJob(payload: {
  title: string;
  description: string;
  categoryId: string;
  address: string;
  area?: string;
  city?: string;
  urgency?: "LOW" | "NORMAL" | "HIGH" | "EMERGENCY";
  latitude?: number;
  longitude?: number;
  images?: string[];
  voiceNoteUrl?: string;
  preferredVisitTime?: string;
  suggestedVisitCharge?: number;
}): Promise<CustomerJobItem> {
  return http.post<CustomerJobItem>("/jobs", payload);
}

export async function acceptJobOffer(
  offerId: string,
  jobId?: string
): Promise<unknown> {
  if (jobId) {
    return http.put(`/jobs/${jobId}/offers/${offerId}/accept`, {
      scheduledTime: new Date().toISOString(),
    });
  }
  return http.post(`/offers/${offerId}/accept`, {});
}

export async function rejectJobOffer(
  jobId: string,
  offerId: string
): Promise<unknown> {
  return http.put(`/jobs/${jobId}/offers/${offerId}/reject`, {});
}

export async function counterJobOffer(
  jobId: string,
  offerId: string,
  proposedPrice: number,
  message?: string
): Promise<unknown> {
  return http.put(`/jobs/${jobId}/offers/${offerId}/counter`, {
    proposedPrice,
    ...(message ? { message } : {}),
  });
}

export async function fetchCustomerVisits(): Promise<unknown[]> {
  const res = await http.get<unknown>("/visits/my");
  return unwrapRows<unknown>(res);
}

export async function verifyArrivalOtp(
  visitId: string | undefined,
  jobId: string,
  otp: string
): Promise<unknown> {
  if (visitId) {
    try {
      return await http.put(`/visits/${visitId}/verify-arrival-otp`, { otp });
    } catch (err) {
      const status = (err as { status?: number } | null)?.status;
      // Only fall back to the legacy job route when the visit route does not exist.
      // Never swallow wrong/expired OTP errors (400/401/403/422) or double-submit attempts.
      if (status !== 404 && status !== 405) {
        throw err;
      }
      return http.put(`/jobs/${jobId}/verify-arrival-otp`, { otp });
    }
  }
  return http.put(`/jobs/${jobId}/verify-arrival-otp`, { otp });
}

export async function fetchInitialWorkerLocation(
  jobId: string
): Promise<{ latitude?: number; longitude?: number } | null> {
  try {
    return await http.get<{ latitude?: number; longitude?: number }>(
      `/location/track/${jobId}`
    );
  } catch {
    return null;
  }
}

export async function acceptRepairQuote(
  repairId: string,
  paymentMethod = "CASH"
): Promise<unknown> {
  return http.put(`/repairs/${repairId}/accept`, { paymentMethod });
}

export async function rejectRepairQuote(
  repairId: string,
  reason?: string
): Promise<unknown> {
  return http.put(`/repairs/${repairId}/reject`, {
    ...(reason ? { reason } : {}),
  });
}

export async function counterRepairQuote(
  repairId: string,
  counterAmount: number,
  message?: string
): Promise<unknown> {
  return http.put(`/repairs/${repairId}/counter`, {
    amount: counterAmount,
    ...(message ? { note: message } : {}),
  });
}

export async function submitJobReview(
  jobId: string,
  payload: { rating: number; comment?: string; tags?: string[] }
): Promise<unknown> {
  return http.post(`/jobs/${jobId}/review`, payload);
}

export async function fetchConversations(): Promise<unknown[]> {
  const res = await http.get<unknown>("/chat/conversations");
  return unwrapRows<unknown>(res);
}

export async function fetchMessages(
  conversationId: string,
  page = 1,
  limit = 50
): Promise<unknown[]> {
  const res = await http.get<unknown>(
    `/chat/${conversationId}/messages?page=${page}&limit=${limit}`
  );
  return unwrapRows<unknown>(res).reverse();
}

export async function sendChatMessage(
  conversationId: string,
  payload: { text?: string; jobId?: string; imageKey?: string }
): Promise<unknown> {
  if (payload.jobId && !conversationId) {
    return http.post("/chat/send", {
      jobId: payload.jobId,
      text: payload.text || "",
      ...(payload.imageKey ? { imageKey: payload.imageKey } : {}),
    });
  }
  return http.post(`/chat/${conversationId}/messages`, {
    text: payload.text || "",
    ...(payload.imageKey ? { imageKey: payload.imageKey } : {}),
  });
}

export async function markChatRead(targetId: string): Promise<unknown> {
  return http.post(`/chat/${targetId}/read`, {});
}

export async function cancelCustomerJob(
  jobId: string,
  reason = "Cancelled by customer"
): Promise<unknown> {
  return http.put(`/jobs/${jobId}/cancel`, { reason });
}

export async function fetchCustomerNotifications(): Promise<
  Array<{
    id: string;
    title: string;
    body?: string;
    href?: string;
    jobId?: string;
    isRead?: boolean;
    read?: boolean;
    createdAt?: string;
  }>
> {
  const res = await http.get<unknown>("/notifications");
  return unwrapRows(res);
}

export async function markNotificationRead(id: string): Promise<unknown> {
  return http.patch(`/notifications/${id}/read`, {});
}

export async function markAllNotificationsRead(): Promise<unknown> {
  return http.patch("/notifications/read-all", {});
}

export async function fetchNotificationPreferences(): Promise<
  Record<string, boolean>
> {
  return http.get<Record<string, boolean>>("/users/me/notification-preferences");
}

export async function updateNotificationPreferences(
  prefs: Record<string, boolean>
): Promise<unknown> {
  return http.put("/users/me/notification-preferences", prefs);
}

export async function changePassword(
  currentPassword: string,
  newPassword: string
): Promise<unknown> {
  return http.put("/auth/change-password", { currentPassword, newPassword });
}

export async function logoutSession(): Promise<unknown> {
  return http.post("/auth/logout", {});
}

export async function fetchMyDisputes(): Promise<unknown[]> {
  const res = await http.get<unknown>("/disputes/my");
  return unwrapRows<unknown>(res);
}

export async function submitDispute(payload: {
  jobId?: string;
  type: string;
  description: string;
  evidence?: string[];
}): Promise<unknown> {
  return http.post("/disputes", payload);
}

function xhrUploadCustomerFile(
  endpoint: string,
  uri: string,
  fieldName = "file",
  mimeType = "image/jpeg"
): Promise<{ url?: string; fileUrl?: string; key?: string; data?: { url?: string; key?: string } }> {
  const rawName = uri.split("/").pop()?.split("?")[0] || "";
  const hasExt = /\.\w+$/.test(rawName);
  const fallbackExt = mimeType.startsWith("audio/") ? "m4a" : "jpg";
  const filename = hasExt ? rawName : `upload-${Date.now()}.${fallbackExt}`;

  const form = new FormData();
  form.append(fieldName, {
    uri,
    name: filename,
    type: mimeType,
  } as unknown as Blob);

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${API_BASE_URL}${endpoint}`);
    xhr.setRequestHeader("Bypass-Tunnel-Reminder", "true");
    const token = getAccessToken("CUSTOMER");
    if (token) {
      xhr.setRequestHeader("Authorization", `Bearer ${token}`);
    }
    xhr.onload = () => {
      try {
        const parsed = JSON.parse(xhr.responseText || "{}") as {
          message?: string;
          url?: string;
          fileUrl?: string;
          key?: string;
          data?: { url?: string; key?: string };
        };
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve(parsed);
        } else {
          reject(new Error(parsed?.message || `Upload failed (${xhr.status})`));
        }
      } catch {
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve({});
        } else {
          reject(new Error(`Upload failed (${xhr.status})`));
        }
      }
    };
    xhr.onerror = () => reject(new Error("Network error while uploading file."));
    xhr.send(form);
  });
}

export async function uploadMobileFile(
  endpoint: string,
  uri: string,
  fieldName = "file",
  mimeType = "image/jpeg"
): Promise<string | null> {
  const normalizedMime = mimeType === "audio/m4a" ? "audio/mp4" : mimeType;
  const res = await xhrUploadCustomerFile(endpoint, uri, fieldName, normalizedMime);
  return res?.url || res?.fileUrl || res?.data?.url || res?.key || res?.data?.key || null;
}

export async function uploadChatImage(uri: string): Promise<string | null> {
  const rawName = uri.split("/").pop()?.split("?")[0] || "";
  const ext = (/\.(\w+)$/.exec(rawName)?.[1] || "jpg").toLowerCase();
  const mime =
    ext === "png" ? "image/png" : ext === "webp" ? "image/webp" : "image/jpeg";
  const res = await xhrUploadCustomerFile("/uploads/chat-image", uri, "file", mime);
  const key = res?.key || res?.data?.key;
  if (key) return key;
  const rawUrl = res?.url || res?.data?.url;
  if (rawUrl) {
    const idx = rawUrl.indexOf("chat-images/");
    if (idx !== -1) return rawUrl.slice(idx);
  }
  return null;
}
