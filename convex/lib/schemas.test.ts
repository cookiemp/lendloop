import { describe, expect, it } from "vitest";
import {
  automationEventWritebackSchema,
  loanRequestInputSchema,
  overdueLoansRequestSchema,
  sanitizeEventSummary,
  toolInputSchema,
} from "./schemas";

describe("boundary Zod schemas", () => {
  it("validates toolInputSchema and rejects unknown keys", () => {
    const valid = toolInputSchema.safeParse({
      name: "  Cordless Drill  ",
      category: "power_tools",
      condition: "good",
      description: "18V drill with two batteries",
    });
    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.name).toBe("Cordless Drill");
    }

    const extraKey = toolInputSchema.safeParse({
      name: "Cordless Drill",
      category: "power_tools",
      condition: "good",
      description: "18V drill",
      ownerId: "injected_owner",
    });
    expect(extraKey.success).toBe(false);
  });

  it("rejects rollover dates in loanRequestInputSchema", () => {
    expect(
      loanRequestInputSchema.safeParse({
        startDate: "2026-02-31",
        endDate: "2026-03-02",
      }).success,
    ).toBe(false);
  });

  it("validates overdueLoansRequestSchema strictly", () => {
    expect(overdueLoansRequestSchema.safeParse({}).success).toBe(true);
    expect(
      overdueLoansRequestSchema.safeParse({
        source: "n8n-cron",
        asOfDate: "2026-12-08",
      }).success,
    ).toBe(true);
    expect(
      overdueLoansRequestSchema.safeParse({ unexpected: true }).success,
    ).toBe(false);
  });

  it("allows optional loanId on automationEventWritebackSchema for workflow errors", () => {
    expect(
      automationEventWritebackSchema.safeParse({
        idempotencyKey: "workflow_error:exec_42",
        eventType: "workflow_error",
        status: "failed",
        summary: "Overdue reminder workflow failed on upstream fetch",
      }).success,
    ).toBe(true);

    expect(
      automationEventWritebackSchema.safeParse({
        idempotencyKey: "bad",
        eventType: "overdue_reminder_sent",
        status: "delivered",
        summary: "Reminder sent",
      }).success,
    ).toBe(false);
  });

  it("sanitizes event summaries by stripping URLs and bounding length", () => {
    const cleaned = sanitizeEventSummary(
      "Failed calling https://secret-internal.example.com/hook?token=abc\nnext line",
    );
    expect(cleaned).toBe("Failed calling [redacted-url] next line");
    expect(cleaned).not.toContain("https://");
    expect(sanitizeEventSummary("a".repeat(300)).length).toBe(160);
  });
});
