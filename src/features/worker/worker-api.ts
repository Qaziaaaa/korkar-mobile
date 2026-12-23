import { API_BASE_URL, http } from "@/lib/api-client";
import { getAccessToken } from "@/lib/auth-storage";
import { unwrapRows } from "@/lib/unwrap-rows";

const WORKER_OPT = { roleHint: "WORKER" as const };
const API_ORIGIN = API_BASE_URL.replace(/\/api\/v1\/?$/, "");

export function resolveWorkerMediaUrl(url?: string | null): string | undefined {
  if (!url) return undefined;
  const trimmed = String(url).trim();
  if (!trimmed) return undefined;
  if (
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("file://") ||
    trimmed.startsWith("data:")
  ) {
    return trimmed;
  }
  if (trimmed.startsWith("/")) {
    return `${API_ORIGIN}${trimmed}`;
  }
  return `${API_ORIGIN}/${trimmed}`;
}

export interface WorkerCategory {
  id: string;
  name: string;
  slug?: string;
}

export interface WorkerCustomerSummary {
  id: string;
  name?: string;
  phone?: string;
  avatarUrl?: string;
  rating?: number;
  reviewCount?: number;
  totalOrders?: number;
  isVerified?: boolean;
  memberSince?: string;
}

export interface WorkerJobItem {
  id: string;
  orderCode?: string;
  title: string;
  description?: string;
  status: string;
  urgency?: string;
  timing?: string;
  address?: string;
  area?: string;
  city?: string;
  latitude?: number;
  longitude?: number;
  distanceKm?: number;
  estimatedBudget?: number;
  suggestedVisitCharge?: number;
  lockedVisitCharge?: number;
  visitCharge?: number;
  repairCharge?: number;
  totalAmount?: number;
  preferredVisitTime?: string;
  preferredDate?: string;
  preferredTimeSlot?: string;
  images?: string[];
  voiceNoteUrl?: string;
  voiceNoteDuration?: number;
  createdAt?: string;
  postedTime?: string;
  updatedAt?: string;
  completedAt?: string;
  visitId?: string;
  arrivalOtp?: string;
  categoryId?: string;
  categoryName?: string;
  category?: { id: string; name: string };
  customer?: WorkerCustomerSummary;
  customerReview?: { rating?: number; comment?: string; tags?: string[] };
  myOffer?: WorkerOffer | null;
}

export interface WorkerOffer {
  id: string;
  jobId: string;
  workerId?: string;
  visitCharge: number;
  proposedPrice?: number;
  message?: string;
  status: string;
  createdAt?: string;
  expiresAt?: string;
  serverTime?: string;
}

export interface WorkerProfileMe {
  id: string;
  name?: string;
  phone?: string;
  email?: string;
  avatarUrl?: string;
  workerProfile?: {
    id?: string;
    verificationStatus?: string;
    rejectionReason?: string;
    adminNotes?: string;
    requestedChanges?: string[];
    isAvailable?: boolean;
    bio?: string;
    experienceYears?: number;
    yearsExperience?: number;
    workshopLocation?: string;
    city?: string;
    defaultVisitCharge?: number;
    skills?: string[];
    skillCategories?: Array<{ id?: string; name?: string } | string>;
    serviceAreas?: Array<{ label?: string; address?: string } | string>;
    rating?: number;
    reviewsCount?: number;
    completedJobs?: number;
    cnicFront?: string;
    cnicBack?: string;
    certificate?: string;
    cnicNumber?: string;
    onboardingStep?: number;
    isComplete?: boolean;
  };
  progress?: { complete?: boolean };
}

export interface WorkerWalletLedgerItem {
  id: string;
  amount: number;
  type: string;
  status?: string;
  description?: string;
  jobId?: string;
  resultingBalance?: number;
  createdAt?: string;
}

export interface WorkerEarningsResponse {
  grossEarnings: number;
  commissionsPaid: number;
  commissionsHeld?: number;
  commissionsReversed?: number;
  netEarnings: number;
  topupsCredited?: number;
  balance?: number;
  completedJobsCount: number;
  records: Array<{
    id?: string;
    jobId: string;
    orderCode?: string;
    date?: string;
    jobTitle?: string;
    category?: string;
    categoryUrdu?: string;
    amount: number;
    grossAmount?: number;
    visitCharge?: number;
    repairCharge?: number;
    commission?: number;
    netAmount?: number;
  }>;
}

export interface WorkerReviewItem {
  id: string;
  rating: number;
  comment?: string;
  reviewerName?: string;
  customer?: { name?: string; avatarUrl?: string };
  tags?: string[];
  jobId?: string;
  job?: { id?: string; title?: string; orderCode?: string };
  createdAt?: string;
}

export interface WorkerNotificationItem {
  id: string;
  title: string;
  body?: string;
  message?: string;
  type?: string;
  isRead?: boolean;
  resourceId?: string;
  href?: string;
  createdAt?: string;
}

export interface WorkerConversation {
  id: string;
  jobId?: string;
  jobTitle?: string;
  jobStatus?: string;
  orderCode?: string;
  customerId?: string;
  customerName?: string;
  customerAvatar?: string;
  customerPhone?: string;
  customerOnline?: boolean;
  lastMessage?: string;
  lastMessageAt?: string;
  unreadCount?: number;
}

export interface WorkerChatMessage {
  id: string;
  conversationId?: string;
  senderId?: string;
  senderRole?: string;
  content?: string;
  messageType?: string;
  imageUrl?: string;
  audioUrl?: string;
  durationSeconds?: number;
  isRead?: boolean;
  createdAt?: string;
}

export interface RepairNegotiationRecord {
  id: string;
  jobId: string;
  visitId?: string;
  status: string;
  proposedAmount?: number;
  repairCharge?: number;
  lockedAmount?: number;
  description?: string;
  currentRound?: number;
  maxRounds?: number;
  itemsBreakdown?: Array<{ label: string; amount: number }>;
  history?: Array<{
    id?: string;
    actor?: string;
    action?: string;
    amount?: number;
    note?: string;
    createdAt?: string;
  }>;
  startedAt?: string;
  completedAt?: string;
  updatedAt?: string;
}

// ---------------------------------------------------------------------------
// Profile, Onboarding, Verification & Availability
// ---------------------------------------------------------------------------

export async function fetchWorkerMe(): Promise<WorkerProfileMe> {
  return http.get<WorkerProfileMe>("/users/worker/me", WORKER_OPT);
}

export async function fetchWorkerOnboarding(): Promise<WorkerProfileMe> {
  return fetchWorkerMe();
}

export async function setWorkerAvailability(isAvailable: boolean): Promise<unknown> {
  return http.put("/users/worker/availability", { isAvailable }, WORKER_OPT);
}

export async function fetchCategories(): Promise<WorkerCategory[]> {
  const res = await http.get<unknown>("/categories", WORKER_OPT);
  return unwrapRows<WorkerCategory>(res);
}

export async function saveWorkerBasicProfile(payload: {
  name: string;
  avatarUrl?: string;
  skills: string[];
  experienceYears: number;
  bio: string;
}): Promise<unknown> {
  return http.put("/users/worker/me", payload, WORKER_OPT);
}

export async function saveWorkerServiceAreas(payload: {
  serviceAreas: Array<{ label: string; address: string }>;
}): Promise<unknown> {
  return http.put("/users/worker/service-areas", payload, WORKER_OPT);
}

export async function saveWorkerDocuments(payload: {
  cnicFront: string;
  cnicBack: string;
  certificate?: string;
}): Promise<unknown> {
  const toDocObj = (url: string, defaultName: string) => ({
    url,
    fileName: defaultName,
    mimeType: url.toLowerCase().endsWith(".pdf") ? "application/pdf" : "image/jpeg",
  });
  const body: Record<string, unknown> = {
    cnicFront: toDocObj(payload.cnicFront, "cnic-front.jpg"),
    cnicBack: toDocObj(payload.cnicBack, "cnic-back.jpg"),
  };
  if (payload.certificate?.trim()) {
    body.certificate = toDocObj(payload.certificate.trim(), "certificate.jpg");
  }
  return http.put("/users/worker/documents", body, WORKER_OPT);
}

export async function submitWorkerOnboarding(): Promise<unknown> {
  return http.post("/users/worker/submit", {}, WORKER_OPT);
}

export async function updateWorkerProfile(payload: Record<string, unknown>): Promise<unknown> {
  return http.patch("/users/me", payload, WORKER_OPT);
}

async function uploadFile(endpoint: string, uri: string, fieldName = "file", prefix = "upload"): Promise<{ url?: string; key?: string }> {
  const isVoice = endpoint.includes("voice-note");
  const rawName = uri.split("/").pop()?.split("?")[0] || "";
  const match = /\.(\w+)$/.exec(rawName);
  const rawExt = (match?.[1] || "").toLowerCase();

  let ext = rawExt;
  let mime: string;
  if (isVoice) {
    if (ext === "mp3") mime = "audio/mpeg";
    else if (ext === "wav") mime = "audio/wav";
    else if (ext === "ogg") mime = "audio/ogg";
    else if (ext === "webm") mime = "audio/webm";
    else {
      ext = ext === "m4a" || ext === "mp4" || ext === "aac" ? ext : "m4a";
      mime = "audio/mp4";
    }
  } else {
    if (ext === "png") mime = "image/png";
    else if (ext === "webp") mime = "image/webp";
    else {
      ext = ext === "jpg" || ext === "jpeg" ? ext : "jpg";
      mime = "image/jpeg";
    }
  }
  const filename = rawName && match ? rawName : `${prefix}-${Date.now()}.${ext}`;

  const formData = new FormData();
  formData.append(fieldName, {
    uri,
    name: filename,
    type: mime,
  } as unknown as Blob);

  const res = await new Promise<{ url?: string; key?: string; data?: { url?: string; key?: string }; message?: string }>(
    (resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open("POST", `${API_BASE_URL}${endpoint}`);
      xhr.setRequestHeader("Bypass-Tunnel-Reminder", "true");
      const token = getAccessToken("WORKER");
      if (token) {
        xhr.setRequestHeader("Authorization", `Bearer ${token}`);
      }
      xhr.onload = () => {
        try {
          const parsed = JSON.parse(xhr.responseText || "{}") as {
            success?: boolean;
            message?: string;
            url?: string;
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
      xhr.send(formData);
    }
  );
  const data = res?.data ?? res;
  const resolvedUrl =
    resolveWorkerMediaUrl(data?.url) ||
    (data?.key ? resolveWorkerMediaUrl(`/uploads/${data.key}`) : undefined);
  return {
    url: resolvedUrl,
    key: data?.key,
  };
}

export async function uploadWorkerProfilePhoto(uri: string) {
  return uploadFile("/uploads/profile-photo", uri, "file", "profile");
}

export async function uploadWorkerCnicDocument(uri: string) {
  return uploadFile("/uploads/cnic-document", uri, "file", "cnic");
}

export async function uploadWorkerCertificate(uri: string) {
  return uploadFile("/uploads/worker-document", uri, "file", "cert");
}

export async function uploadInspectionPhoto(uri: string) {
  return uploadFile("/uploads/inspection-photo", uri, "file", "inspection");
}

export async function uploadWorkerChatImage(uri: string) {
  return uploadFile("/uploads/chat-image", uri, "file", "chat-img");
}

export async function uploadWorkerVoiceNote(uri: string) {
  return uploadFile("/uploads/voice-note", uri, "file", "voice");
}

// ---------------------------------------------------------------------------
// Jobs & Offers
// ---------------------------------------------------------------------------

export async function fetchAvailableJobs(params?: {
  lat?: number;
  lng?: number;
  radiusKm?: number;
  onlyRelevant?: boolean;
}): Promise<WorkerJobItem[]> {
  const lat = params?.lat ?? 33.98;
  const lng = params?.lng ?? 71.43;
  const radiusKm = params?.radiusKm ?? 25;
  const q = new URLSearchParams({
    lat: String(lat),
    lng: String(lng),
    radiusKm: String(radiusKm),
    page: "1",
    limit: "50",
  });
  if (params?.onlyRelevant) q.set("onlyRelevant", "true");
  const res = await http.get<unknown>(`/jobs/available?${q.toString()}`, WORKER_OPT);
  return unwrapRows<WorkerJobItem>(res);
}

export async function fetchMyWorkerJobs(): Promise<WorkerJobItem[]> {
  const res = await http.get<unknown>("/workers/me/jobs/active?page=1&limit=50", WORKER_OPT);
  return unwrapRows<WorkerJobItem>(res);
}

export async function fetchWorkerHistoryJobs(page = 1, limit = 50): Promise<WorkerJobItem[]> {
  const res = await http.get<unknown>(`/workers/me/jobs/history?page=${page}&limit=${limit}`, WORKER_OPT);
  return unwrapRows<WorkerJobItem>(res);
}

export async function fetchWorkerJobDetail(jobId: string): Promise<WorkerJobItem> {
  return http.get<WorkerJobItem>(`/jobs/${jobId}`, WORKER_OPT);
}

export async function submitWorkerOffer(payload: {
  jobId: string;
  visitCharge: number;
  message?: string;
}): Promise<WorkerOffer> {
  const note = payload.message?.trim() || "";
  return http.post<WorkerOffer>(
    `/jobs/${payload.jobId}/offers`,
    {
      visitCharge: payload.visitCharge,
      message: note,
      note,
    },
    WORKER_OPT
  );
}

export async function withdrawWorkerOffer(offerId: string): Promise<unknown> {
  return http.put(`/offers/${offerId}/withdraw`, {}, WORKER_OPT);
}

export async function fetchMyOffers(): Promise<WorkerOffer[]> {
  const res = await http.get<unknown>("/offers/my?limit=100", WORKER_OPT);
  return unwrapRows<WorkerOffer>(res);
}

export async function cancelWorkerJob(jobId: string, reason: string): Promise<unknown> {
  return http.put(`/jobs/${jobId}/cancel`, { reason }, WORKER_OPT);
}

// ---------------------------------------------------------------------------
// Journey, Arrival OTP, Inspection, Negotiation, Repair & Review
// ---------------------------------------------------------------------------

export async function startWorkerVisit(visitOrJobId: string, useJobRoute = false): Promise<unknown> {
  const path = useJobRoute ? `/jobs/${visitOrJobId}/start` : `/visits/${visitOrJobId}/start`;
  return http.put(path, {}, WORKER_OPT);
}

export async function arriveAtDoorstep(visitId: string): Promise<{ otp?: string; arrivalOtp?: string; visitId?: string }> {
  return http.put(`/visits/${visitId}/arrived`, {}, WORKER_OPT);
}

export async function trackWorkerLocation(jobId: string, lat: number, lng: number): Promise<unknown> {
  return http.post(`/location/track?jobId=${encodeURIComponent(jobId)}`, { lat, lng }, WORKER_OPT);
}

export async function submitVisitInspection(
  visitId: string,
  payload: {
    diagnosis: string;
    repairPlan?: string;
    repairEstimate: number;
    inspectionPhotos: string[];
    estimatedRepairTimeMin?: number;
  }
): Promise<unknown> {
  return http.put(`/visits/${visitId}/inspection`, payload, WORKER_OPT);
}

export async function submitRepairEstimate(
  visitId: string,
  payload: {
    description: string;
    amount: number;
    itemsBreakdown?: Array<{ label: string; amount: number }>;
  }
): Promise<RepairNegotiationRecord> {
  return http.post<RepairNegotiationRecord>(`/visits/${visitId}/estimate`, payload, WORKER_OPT);
}

export async function fetchMyRepairs(): Promise<RepairNegotiationRecord[]> {
  const res = await http.get<unknown>("/repairs/my", WORKER_OPT);
  return unwrapRows<RepairNegotiationRecord>(res);
}

export async function fetchVisitDetail(visitId: string): Promise<Record<string, unknown>> {
  return http.get<Record<string, unknown>>(`/visits/${visitId}`, WORKER_OPT);
}

export async function acceptRepairOffer(repairId: string): Promise<unknown> {
  return http.put(`/repairs/${repairId}/accept`, {}, WORKER_OPT);
}

export async function rejectRepairOffer(repairId: string, reason?: string): Promise<unknown> {
  return http.put(`/repairs/${repairId}/reject`, { reason }, WORKER_OPT);
}

export async function counterRepairOffer(
  repairId: string,
  payload: { amount: number; note?: string }
): Promise<unknown> {
  return http.put(`/repairs/${repairId}/counter`, payload, WORKER_OPT);
}

export async function requestRepairRevision(
  repairId: string,
  payload: { amount: number; reason: string }
): Promise<unknown> {
  return http.post(`/repairs/${repairId}/revision`, payload, WORKER_OPT);
}

export async function startRepairWork(repairId: string): Promise<unknown> {
  return http.put(`/repairs/${repairId}/start`, {}, WORKER_OPT);
}

export async function completeRepairWork(repairId: string): Promise<unknown> {
  return http.put(`/repairs/${repairId}/complete`, {}, WORKER_OPT);
}

export async function completeWorkerJob(jobId: string): Promise<unknown> {
  return http.put(`/jobs/${jobId}/complete`, {}, WORKER_OPT);
}

export async function submitCustomerReview(
  jobId: string,
  payload: { rating: number; comment?: string; tags?: string[] }
): Promise<unknown> {
  return http.post(`/jobs/${jobId}/review`, payload, WORKER_OPT);
}

// ---------------------------------------------------------------------------
// Wallet, Earnings, Reviews, Notifications, Settings & Chat
// ---------------------------------------------------------------------------

export async function fetchWorkerWalletBalance(): Promise<{
  balance: number;
  totalTopUps?: number;
  totalDeductions?: number;
}> {
  const res = await http.get<{ balance?: number; totalTopUps?: number; totalDeductions?: number }>(
    "/wallet/balance",
    WORKER_OPT
  );
  return {
    balance: Number(res?.balance ?? 0),
    totalTopUps: res?.totalTopUps,
    totalDeductions: res?.totalDeductions,
  };
}

interface BackendLedgerEntry {
  id: string;
  type: string;
  amount: number;
  balanceAfter?: number;
  resultingBalance?: number;
  referenceType?: string | null;
  referenceId?: string | null;
  idempotencyKey?: string | null;
  description?: string | null;
  note?: string | null;
  createdAt: string;
}

export async function fetchWorkerWalletLedger(): Promise<WorkerWalletLedgerItem[]> {
  const res = await http.get<unknown>("/wallet/ledger", WORKER_OPT);
  const items = unwrapRows<BackendLedgerEntry>(res);

  const finalizedJobIds = new Set<string>();
  for (const item of items) {
    if (item.type === "COMMISSION_DEDUCTED") {
      if (item.referenceId) finalizedJobIds.add(item.referenceId);
      if (item.idempotencyKey && item.idempotencyKey.includes(":")) {
        finalizedJobIds.add(item.idempotencyKey.split(":")[1]);
      }
    }
  }

  const filtered = items.filter((item) => {
    if (item.type === "COMMISSION_HELD") {
      const keyJob = item.idempotencyKey?.includes(":")
        ? item.idempotencyKey.split(":")[1]
        : null;
      if (
        (item.referenceId && finalizedJobIds.has(item.referenceId)) ||
        (keyJob && finalizedJobIds.has(keyJob))
      ) {
        return false;
      }
    }
    return true;
  });

  return filtered.map((entry) => {
    const amount = Number(entry.amount);
    const isHold = entry.type === "COMMISSION_HELD";
    const isDeduction =
      amount < 0 || String(entry.type || "").includes("DEDUCT") || isHold;

    let cleanJobId = entry.referenceId ?? undefined;
    if (entry.idempotencyKey && entry.idempotencyKey.includes(":")) {
      const keyJob = entry.idempotencyKey.split(":")[1];
      if (keyJob && (!cleanJobId || cleanJobId.length > 10)) {
        cleanJobId = keyJob;
      }
    }

    const resulting =
      entry.balanceAfter !== undefined
        ? Number(entry.balanceAfter)
        : entry.resultingBalance !== undefined
        ? Number(entry.resultingBalance)
        : undefined;

    return {
      id: entry.id,
      type: isHold ? "COMMISSION_HELD" : isDeduction ? "DEDUCTION" : "TOP_UP",
      status: entry.type,
      amount: Math.abs(amount),
      jobId: cleanJobId,
      description:
        entry.description ??
        entry.note ??
        (isHold
          ? "Commission Held"
          : isDeduction
          ? "Platform Commission"
          : "Admin Wallet Top-Up"),
      resultingBalance: resulting,
      createdAt: entry.createdAt,
    };
  });
}

export async function fetchWorkerEarnings(): Promise<WorkerEarningsResponse> {
  return http.get<WorkerEarningsResponse>("/workers/me/earnings", WORKER_OPT);
}

export async function fetchWorkerReviewsByWorkerId(
  workerId: string,
  page = 1,
  limit = 20
): Promise<{
  reviews: WorkerReviewItem[];
  averageRating?: number;
  totalReviews?: number;
  breakdown?: Record<number, number>;
}> {
  const res = await http.get<unknown>(`/reviews/worker/${workerId}?page=${page}&limit=${limit}`, WORKER_OPT);
  if (Array.isArray(res)) {
    return { reviews: res as WorkerReviewItem[] };
  }
  const obj = (res ?? {}) as Record<string, unknown>;
  const reviews = unwrapRows<WorkerReviewItem>(obj.reviews ?? obj.items ?? obj.data ?? res);
  return {
    reviews,
    averageRating: typeof obj.averageRating === "number" ? obj.averageRating : undefined,
    totalReviews: typeof obj.totalReviews === "number" ? obj.totalReviews : reviews.length,
    breakdown: (obj.breakdown as Record<number, number> | undefined) ?? undefined,
  };
}

export async function fetchWorkerNotifications(): Promise<WorkerNotificationItem[]> {
  const res = await http.get<unknown>("/notifications", WORKER_OPT);
  return unwrapRows<WorkerNotificationItem>(res);
}

export async function markWorkerNotificationRead(id: string): Promise<unknown> {
  return http.patch(`/notifications/${id}/read`, {}, WORKER_OPT);
}

export async function markAllWorkerNotificationsRead(): Promise<unknown> {
  return http.put("/notifications/read", {}, WORKER_OPT);
}

export async function fetchNotificationPreferences(): Promise<Record<string, boolean>> {
  return http.get<Record<string, boolean>>("/notifications/preferences", WORKER_OPT);
}

export async function updateNotificationPreferences(prefs: Record<string, boolean>): Promise<unknown> {
  return http.put("/notifications/preferences", prefs, WORKER_OPT);
}

export async function fetchWorkerPrivacy(): Promise<{ profileVisible?: boolean; showVisitCharge?: boolean }> {
  return http.get("/users/me/privacy", WORKER_OPT);
}

export async function updateWorkerPrivacy(payload: {
  profileVisible?: boolean;
  showVisitCharge?: boolean;
}): Promise<unknown> {
  return http.patch("/users/me/privacy", payload, WORKER_OPT);
}

export async function changeWorkerPassword(payload: {
  currentPassword: string;
  newPassword: string;
}): Promise<unknown> {
  return http.put("/auth/change-password", payload, WORKER_OPT);
}

export async function deleteWorkerAccount(confirmation: string): Promise<unknown> {
  return http.delete(`/users/me?confirmation=${encodeURIComponent(confirmation)}`, WORKER_OPT);
}

export async function fetchWorkerConversations(): Promise<WorkerConversation[]> {
  const res = await http.get<unknown>("/chat/conversations", WORKER_OPT);
  return unwrapRows<WorkerConversation>(res);
}

export async function fetchWorkerChatMessages(
  conversationOrJobId: string,
  page = 1,
  limit = 40,
  isJobId = false
): Promise<WorkerChatMessage[]> {
  const normalizeRows = (res: unknown): WorkerChatMessage[] =>
    unwrapRows<WorkerChatMessage & { text?: string }>(res)
      .map((m) => ({
        ...m,
        content: m.content ?? m.text,
      }))
      .reverse();

  if (isJobId) {
    const res = await http.get<unknown>(`/chat/${conversationOrJobId}`, WORKER_OPT);
    return normalizeRows(res);
  }

  try {
    const res = await http.get<unknown>(
      `/chat/${conversationOrJobId}/messages?page=${page}&limit=${limit}`,
      WORKER_OPT
    );
    return normalizeRows(res);
  } catch {
    const res = await http.get<unknown>(`/chat/${conversationOrJobId}`, WORKER_OPT);
    return normalizeRows(res);
  }
}

export async function sendWorkerChatMessage(
  conversationOrJobId: string,
  payload: {
    text?: string;
    content?: string;
    imageUrl?: string;
    imageKey?: string;
    messageType?: string;
    isJobId?: boolean;
  }
): Promise<WorkerChatMessage & { conversationId?: string }> {
  const body: Record<string, unknown> = {};
  const textVal = (payload.text ?? payload.content)?.trim();
  if (textVal) body.text = textVal;
  if (payload.imageKey) body.imageKey = payload.imageKey;
  if (payload.imageUrl && !payload.imageKey) body.imageUrl = payload.imageUrl;

  if (payload.isJobId) {
    return http.post<WorkerChatMessage & { conversationId?: string }>(
      "/chat/send",
      { jobId: conversationOrJobId, ...body },
      WORKER_OPT
    );
  }
  return http.post<WorkerChatMessage & { conversationId?: string }>(
    `/chat/${conversationOrJobId}/messages`,
    body,
    WORKER_OPT
  );
}
