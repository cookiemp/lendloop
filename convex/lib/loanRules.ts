export const TOOL_CATEGORIES = [
  "power_tools",
  "garden",
  "kitchen",
  "camping",
  "electronics",
  "other",
] as const;

export type ToolCategory = (typeof TOOL_CATEGORIES)[number];

export const TOOL_CONDITIONS = ["like_new", "good", "fair"] as const;
export type ToolCondition = (typeof TOOL_CONDITIONS)[number];

export const TOOL_STATUSES = ["active", "archived"] as const;
export type ToolStatus = (typeof TOOL_STATUSES)[number];

export const LOAN_STATUSES = [
  "pending",
  "approved",
  "declined",
  "returned",
  "cancelled",
] as const;
export type LoanStatus = (typeof LOAN_STATUSES)[number];

export type LoanAction = "approve" | "decline" | "cancel" | "mark_returned";
export type LoanActor = "borrower" | "lender" | "admin";

export const MAX_LOAN_DAYS = 90;

const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 86_400_000;

export function getTodayUtc(nowMs: number = Date.now()): string {
  return new Date(nowMs).toISOString().slice(0, 10);
}

export function parseUtcDate(value: string): Date | null {
  const match = ISO_DATE_PATTERN.exec(value);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  const ms = Date.UTC(year, month - 1, day);
  const date = new Date(ms);

  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }

  return date;
}

export type DateRangeValidationResult =
  | { ok: true; days: number }
  | { ok: false; message: string };

export function validateLoanDateRange(input: {
  startDate: string;
  endDate: string;
  todayUtc: string;
}): DateRangeValidationResult {
  const start = parseUtcDate(input.startDate);
  if (!start) {
    return { ok: false, message: "Start date must be a valid YYYY-MM-DD date" };
  }

  const end = parseUtcDate(input.endDate);
  if (!end) {
    return { ok: false, message: "End date must be a valid YYYY-MM-DD date" };
  }

  const today = parseUtcDate(input.todayUtc);
  if (!today) {
    return { ok: false, message: "Reference date is invalid" };
  }

  if (start.getTime() < today.getTime()) {
    return { ok: false, message: "Start date cannot be in the past" };
  }

  if (end.getTime() < start.getTime()) {
    return { ok: false, message: "End date must be on or after start date" };
  }

  const days = Math.floor((end.getTime() - start.getTime()) / MS_PER_DAY) + 1;
  if (days > MAX_LOAN_DAYS) {
    return {
      ok: false,
      message: `Borrow duration cannot exceed ${MAX_LOAN_DAYS} days`,
    };
  }

  return { ok: true, days };
}

export function rangesOverlap(
  aStart: string,
  aEnd: string,
  bStart: string,
  bEnd: string,
): boolean {
  return aStart <= bEnd && bStart <= aEnd;
}

export interface LoanDateWindow {
  id: string;
  status: LoanStatus;
  startDate: string;
  endDate: string;
}

export function hasOverlappingApprovedLoan(input: {
  startDate: string;
  endDate: string;
  existingLoans: readonly LoanDateWindow[];
  todayUtc?: string;
  excludeLoanId?: string;
}): boolean {
  return input.existingLoans.some((loan) => {
    if (loan.status !== "approved") return false;
    if (input.excludeLoanId && loan.id === input.excludeLoanId) return false;
    // Unreturned overdue approved loans still occupy the tool through at least todayUtc
    const effectiveEnd =
      input.todayUtc && loan.endDate < input.todayUtc
        ? input.todayUtc
        : loan.endDate;
    return rangesOverlap(
      input.startDate,
      input.endDate,
      loan.startDate,
      effectiveEnd,
    );
  });
}

export function isToolCurrentlyBorrowed(input: {
  loans: readonly Pick<LoanDateWindow, "status" | "startDate">[];
  todayUtc: string;
}): boolean {
  return input.loans.some(
    (loan) => loan.status === "approved" && loan.startDate <= input.todayUtc,
  );
}

export function isLoanOverdue(input: {
  status: LoanStatus;
  endDate: string;
  todayUtc: string;
}): boolean {
  return input.status === "approved" && input.endDate < input.todayUtc;
}

export type TransitionResult =
  | { ok: true; nextStatus: LoanStatus }
  | { ok: false; message: string };

export function canTransitionLoan(input: {
  currentStatus: LoanStatus;
  action: LoanAction;
  actor: LoanActor;
}): TransitionResult {
  const { currentStatus, action, actor } = input;

  switch (action) {
    case "approve": {
      if (actor !== "lender") {
        return {
          ok: false,
          message: "Only the tool lender can approve a borrow request",
        };
      }
      if (currentStatus !== "pending") {
        return {
          ok: false,
          message: `Cannot approve a loan in '${currentStatus}' status`,
        };
      }
      return { ok: true, nextStatus: "approved" };
    }
    case "decline": {
      if (actor !== "lender") {
        return {
          ok: false,
          message: "Only the tool lender can decline a borrow request",
        };
      }
      if (currentStatus !== "pending") {
        return {
          ok: false,
          message: `Cannot decline a loan in '${currentStatus}' status`,
        };
      }
      return { ok: true, nextStatus: "declined" };
    }
    case "cancel": {
      if (actor !== "borrower") {
        return {
          ok: false,
          message: "Only the borrower can cancel a pending request",
        };
      }
      if (currentStatus !== "pending") {
        return {
          ok: false,
          message: `Cannot cancel a loan in '${currentStatus}' status`,
        };
      }
      return { ok: true, nextStatus: "cancelled" };
    }
    case "mark_returned": {
      if (actor !== "lender" && actor !== "admin") {
        return {
          ok: false,
          message: "Only the lender or an admin can mark a loan as returned",
        };
      }
      if (currentStatus !== "approved") {
        return {
          ok: false,
          message: `Cannot mark a loan in '${currentStatus}' status as returned`,
        };
      }
      return { ok: true, nextStatus: "returned" };
    }
    default: {
      const _exhaustive: never = action;
      return _exhaustive;
    }
  }
}
