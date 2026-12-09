import type {
  LoanStatus,
  ToolCategory,
  ToolCondition,
} from "@convex/lib/loanRules";

export const CATEGORY_LABELS: Record<ToolCategory, string> = {
  power_tools: "Power Tools",
  garden: "Garden",
  kitchen: "Kitchen",
  camping: "Camping",
  electronics: "Electronics",
  other: "Other",
};

export const CONDITION_LABELS: Record<ToolCondition, string> = {
  like_new: "Like New",
  good: "Good",
  fair: "Fair",
};

export const LOAN_STATUS_LABELS: Record<LoanStatus, string> = {
  pending: "Pending",
  approved: "Approved",
  declined: "Declined",
  returned: "Returned",
  cancelled: "Cancelled",
};

export function formatRelativeTime(timestampMs: number, nowMs: number = Date.now()): string {
  const diffSeconds = Math.max(0, Math.floor((nowMs - timestampMs) / 1000));
  if (diffSeconds < 60) return "just now";
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) {
    return `${diffMinutes} ${diffMinutes === 1 ? "minute" : "minutes"} ago`;
  }
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) {
    return `${diffHours} ${diffHours === 1 ? "hour" : "hours"} ago`;
  }
  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays} ${diffDays === 1 ? "day" : "days"} ago`;
}

/**
 * Strips Convex client/server stack framing so users see clean, actionable messages
 * instead of internal handler file paths or request IDs.
 */
export function formatErrorMessage(err: unknown, fallback: string): string {
  if (!(err instanceof Error) || !err.message) return fallback;
  let msg = err.message;
  const uncaughtIdx = msg.indexOf("Uncaught Error:");
  if (uncaughtIdx !== -1) {
    msg = msg.slice(uncaughtIdx + "Uncaught Error:".length);
  }
  const handlerIdx = msg.indexOf(" at handler ");
  if (handlerIdx !== -1) {
    msg = msg.slice(0, handlerIdx);
  }
  const calledByIdx = msg.indexOf(" Called by client");
  if (calledByIdx !== -1) {
    msg = msg.slice(0, calledByIdx);
  }
  msg = msg.trim();
  return msg.length > 0 ? msg : fallback;
}
