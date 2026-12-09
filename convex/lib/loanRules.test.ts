import { describe, expect, it } from "vitest";
import {
  canTransitionLoan,
  hasOverlappingApprovedLoan,
  isLoanOverdue,
  isToolCurrentlyBorrowed,
  parseUtcDate,
  validateLoanDateRange,
  type LoanDateWindow,
} from "./loanRules";

describe("parseUtcDate", () => {
  it("accepts valid calendar dates including leap days", () => {
    expect(parseUtcDate("2026-12-08")).not.toBeNull();
    expect(parseUtcDate("2028-02-29")).not.toBeNull();
  });

  it("rejects calendar rollover and malformed dates", () => {
    expect(parseUtcDate("2026-02-29")).toBeNull();
    expect(parseUtcDate("2026-02-31")).toBeNull();
    expect(parseUtcDate("2026-04-31")).toBeNull();
    expect(parseUtcDate("2026-13-01")).toBeNull();
    expect(parseUtcDate("2026-00-10")).toBeNull();
    expect(parseUtcDate("2026-12-8")).toBeNull();
    expect(parseUtcDate("not-a-date")).toBeNull();
  });
});

describe("validateLoanDateRange", () => {
  const todayUtc = "2026-12-08";

  it("accepts same-day and multi-day ranges up to 90 days", () => {
    expect(
      validateLoanDateRange({
        startDate: "2026-12-08",
        endDate: "2026-12-08",
        todayUtc,
      }),
    ).toEqual({ ok: true, days: 1 });

    expect(
      validateLoanDateRange({
        startDate: "2026-12-10",
        endDate: "2027-03-09",
        todayUtc,
      }),
    ).toEqual({ ok: true, days: 90 });
  });

  it("rejects past start dates, inverted ranges, invalid dates, and >90 days", () => {
    expect(
      validateLoanDateRange({
        startDate: "2026-12-07",
        endDate: "2026-12-10",
        todayUtc,
      }).ok,
    ).toBe(false);

    expect(
      validateLoanDateRange({
        startDate: "2026-12-12",
        endDate: "2026-12-10",
        todayUtc,
      }).ok,
    ).toBe(false);

    expect(
      validateLoanDateRange({
        startDate: "2026-02-31",
        endDate: "2026-03-02",
        todayUtc,
      }).ok,
    ).toBe(false);

    expect(
      validateLoanDateRange({
        startDate: "2026-12-10",
        endDate: "2027-03-10",
        todayUtc,
      }).ok,
    ).toBe(false);
  });
});

describe("overlap, borrowed, and overdue rules", () => {
  const existingLoans: LoanDateWindow[] = [
    { id: "l1", status: "approved", startDate: "2026-12-10", endDate: "2026-12-15" },
    { id: "l2", status: "pending", startDate: "2026-12-18", endDate: "2026-12-20" },
    { id: "l3", status: "returned", startDate: "2026-12-01", endDate: "2026-12-05" },
  ];

  it("detects overlaps against approved loans only", () => {
    // Exact boundary overlap
    expect(
      hasOverlappingApprovedLoan({
        startDate: "2026-12-15",
        endDate: "2026-12-17",
        existingLoans,
      }),
    ).toBe(true);

    // Adjacent day after approved loan is allowed
    expect(
      hasOverlappingApprovedLoan({
        startDate: "2026-12-16",
        endDate: "2026-12-19",
        existingLoans,
      }),
    ).toBe(false);

    // Overlapping a pending loan is allowed until one is approved
    expect(
      hasOverlappingApprovedLoan({
        startDate: "2026-12-18",
        endDate: "2026-12-20",
        existingLoans,
      }),
    ).toBe(false);

    // Excluding self loan ID prevents self-conflict
    expect(
      hasOverlappingApprovedLoan({
        startDate: "2026-12-10",
        endDate: "2026-12-15",
        existingLoans,
        excludeLoanId: "l1",
      }),
    ).toBe(false);
  });

  it("derives currently borrowed status dynamically including unreturned overdue loans", () => {
    // Future approved loan does not mark tool borrowed today
    expect(
      isToolCurrentlyBorrowed({
        loans: [{ status: "approved", startDate: "2026-12-10" }],
        todayUtc: "2026-12-08",
      }),
    ).toBe(false);

    // Active approved loan marks tool borrowed today
    expect(
      isToolCurrentlyBorrowed({
        loans: [{ status: "approved", startDate: "2026-12-08" }],
        todayUtc: "2026-12-08",
      }),
    ).toBe(true);

    // Unreturned overdue approved loan still marks tool borrowed
    expect(
      isToolCurrentlyBorrowed({
        loans: [{ status: "approved", startDate: "2026-11-20" }],
        todayUtc: "2026-12-08",
      }),
    ).toBe(true);
  });

  it("marks approved loans overdue strictly after endDate (UTC)", () => {
    expect(
      isLoanOverdue({
        status: "approved",
        endDate: "2026-12-08",
        todayUtc: "2026-12-08",
      }),
    ).toBe(false);

    expect(
      isLoanOverdue({
        status: "approved",
        endDate: "2026-12-07",
        todayUtc: "2026-12-08",
      }),
    ).toBe(true);

    expect(
      isLoanOverdue({
        status: "returned",
        endDate: "2026-12-01",
        todayUtc: "2026-12-08",
      }),
    ).toBe(false);
  });
});

describe("canTransitionLoan actor-state matrix", () => {
  it("allows valid transitions for authorized actors", () => {
    expect(
      canTransitionLoan({
        currentStatus: "pending",
        action: "approve",
        actor: "lender",
      }),
    ).toEqual({ ok: true, nextStatus: "approved" });

    expect(
      canTransitionLoan({
        currentStatus: "pending",
        action: "decline",
        actor: "lender",
      }),
    ).toEqual({ ok: true, nextStatus: "declined" });

    expect(
      canTransitionLoan({
        currentStatus: "pending",
        action: "cancel",
        actor: "borrower",
      }),
    ).toEqual({ ok: true, nextStatus: "cancelled" });

    expect(
      canTransitionLoan({
        currentStatus: "approved",
        action: "mark_returned",
        actor: "lender",
      }),
    ).toEqual({ ok: true, nextStatus: "returned" });

    expect(
      canTransitionLoan({
        currentStatus: "approved",
        action: "mark_returned",
        actor: "admin",
      }),
    ).toEqual({ ok: true, nextStatus: "returned" });
  });

  it("blocks unauthorized actors and illegal state transitions", () => {
    expect(
      canTransitionLoan({
        currentStatus: "pending",
        action: "approve",
        actor: "borrower",
      }).ok,
    ).toBe(false);

    expect(
      canTransitionLoan({
        currentStatus: "pending",
        action: "cancel",
        actor: "lender",
      }).ok,
    ).toBe(false);

    expect(
      canTransitionLoan({
        currentStatus: "approved",
        action: "mark_returned",
        actor: "borrower",
      }).ok,
    ).toBe(false);

    expect(
      canTransitionLoan({
        currentStatus: "returned",
        action: "mark_returned",
        actor: "lender",
      }).ok,
    ).toBe(false);

    expect(
      canTransitionLoan({
        currentStatus: "declined",
        action: "approve",
        actor: "lender",
      }).ok,
    ).toBe(false);
  });
});
