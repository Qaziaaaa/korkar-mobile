import { http } from "@/lib/api-client";
import { unwrapRows } from "@/lib/unwrap-rows";

export interface WorkerJobItem {
  id: string;
  orderCode?: string;
  title: string;
  description?: string;
  status: string;
  urgency?: string;
  address?: string;
  area?: string;
  estimatedBudget?: number;
  visitCharge?: number;
  category?: { id: string; name: string };
  customer?: { id: string; name?: string; phone?: string };
}

export async function fetchAvailableJobs(): Promise<WorkerJobItem[]> {
  const res = await http.get<unknown>("/jobs/available?page=1&limit=50");
  return unwrapRows<WorkerJobItem>(res);
}

export async function fetchMyWorkerJobs(): Promise<WorkerJobItem[]> {
  const res = await http.get<unknown>("/jobs/worker?page=1&limit=50");
  return unwrapRows<WorkerJobItem>(res);
}

export async function fetchWorkerJobDetail(jobId: string): Promise<WorkerJobItem> {
  return http.get<WorkerJobItem>(`/jobs/${jobId}`);
}

export async function submitWorkerOffer(payload: {
  jobId: string;
  proposedPrice: number;
  message?: string;
}): Promise<unknown> {
  return http.post("/offers", payload);
}

export async function fetchWorkerWallet(): Promise<{
  balance?: number;
  pendingBalance?: number;
  totalEarned?: number;
  transactions?: Array<{ id: string; amount: number; type: string; status: string; createdAt?: string }>;
}> {
  return http.get("/wallet");
}

export async function fetchWorkerNotifications(): Promise<
  Array<{ id: string; title: string; body?: string; isRead?: boolean; createdAt?: string }>
> {
  const res = await http.get<unknown>("/notifications");
  return unwrapRows(res);
}

export async function fetchWorkerReviews(): Promise<
  Array<{ id: string; rating: number; comment?: string; customer?: { name?: string } }>
> {
  const res = await http.get<unknown>("/reviews/my");
  return unwrapRows(res);
}

export async function fetchWorkerOnboarding(): Promise<{
  workerProfile?: { verificationStatus?: string; fullName?: string; bio?: string };
  progress?: { complete?: boolean };
}> {
  return http.get("/workers/me/onboarding");
}

