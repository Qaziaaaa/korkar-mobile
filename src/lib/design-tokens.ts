export const DESIGN_TOKENS = {
  colors: {
    navy: "#002018",
    teal: "#00372c",
    orange: "#fcaa33",
    background: "#f9f9f7",
    card: "#FFFFFF",
    text: "#1a1c1b",
    textSecondary: "#404945",
    success: "#2a6959",
    error: "#ba1a1a",
  },
  status: {
    pending: "#fcaa33",
    accepted: "#00372c",
    active: "#00372c",
    inProgress: "#002018",
    completed: "#2a6959",
    paid: "#2a6959",
    cancelled: "#ba1a1a",
    rejected: "#ba1a1a",
  },
} as const;

export type WorkerFixStatus =
  | "pending"
  | "accepted"
  | "active"
  | "inProgress"
  | "completed"
  | "paid"
  | "cancelled"
  | "rejected";

export type HunarStatus = WorkerFixStatus;

export function statusColor(status: WorkerFixStatus): string {
  return DESIGN_TOKENS.status[status] ?? DESIGN_TOKENS.status.pending;
}

const CURRENCY = "Rs.";

export function formatRs(amount: number): string {
  const formatted = new Intl.NumberFormat("en-PK", {
    maximumFractionDigits: 0,
  }).format(amount);
  return `${CURRENCY} ${formatted}`;
}

