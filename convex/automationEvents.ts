import { v } from "convex/values";
import { internal } from "./_generated/api";
import { internalMutation, internalQuery } from "./_generated/server";
import {
  automationEventStatusValidator,
  automationEventTypeValidator,
} from "./schema";
import { getTodayUtc } from "./lib/loanRules";
import { sanitizeEventSummary } from "./lib/schemas";

export const getOverdueLoansInternal = internalQuery({
  args: {
    asOfDate: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const asOfDate = args.asOfDate ?? getTodayUtc();
    const overdueLoans = await ctx.db
      .query("loans")
      .withIndex("by_status_endDate", (q) =>
        q.eq("status", "approved").lt("endDate", asOfDate),
      )
      .collect();

    const unreminded: Array<{
      loanId: (typeof overdueLoans)[number]["_id"];
      toolName: string;
      borrowerName: string;
      lenderName: string;
      startDate: string;
      endDate: string;
      idempotencyKey: string;
    }> = [];

    for (const loan of overdueLoans) {
      const idempotencyKey = `overdue:${loan._id}:${asOfDate}`;
      const existingEvent = await ctx.db
        .query("automationEvents")
        .withIndex("by_idempotencyKey", (q) =>
          q.eq("idempotencyKey", idempotencyKey),
        )
        .unique();

      // Skip loans already successfully reminded today to prevent double-sends
      if (existingEvent && existingEvent.status === "delivered") {
        continue;
      }

      const [tool, borrower, lender] = await Promise.all([
        ctx.db.get(loan.toolId),
        ctx.db.get(loan.borrowerId),
        ctx.db.get(loan.lenderId),
      ]);

      unreminded.push({
        loanId: loan._id,
        toolName: tool?.name ?? "Borrowed tool",
        borrowerName: borrower?.name ?? "Borrower",
        lenderName: lender?.name ?? "Lender",
        startDate: loan.startDate,
        endDate: loan.endDate,
        idempotencyKey,
      });
    }

    return {
      asOfDate,
      loans: unreminded,
    };
  },
});

export const recordEventInternal = internalMutation({
  args: {
    idempotencyKey: v.string(),
    loanId: v.optional(v.string()),
    eventType: automationEventTypeValidator,
    status: automationEventStatusValidator,
    summary: v.string(),
  },
  handler: async (ctx, args) => {
    let normalizedLoanId = undefined;
    if (args.loanId !== undefined) {
      const candidateId = ctx.db.normalizeId("loans", args.loanId);
      if (!candidateId) {
        return { outcome: "invalid_loan_id" as const };
      }
      const loan = await ctx.db.get(candidateId);
      if (!loan) {
        return { outcome: "loan_not_found" as const };
      }
      normalizedLoanId = candidateId;
    }

    const sanitizedSummary = sanitizeEventSummary(args.summary);

    const existing = await ctx.db
      .query("automationEvents")
      .withIndex("by_idempotencyKey", (q) =>
        q.eq("idempotencyKey", args.idempotencyKey),
      )
      .unique();

    if (existing) {
      if (existing.status === "delivered") {
        return {
          outcome: "duplicate" as const,
          eventId: existing._id,
        };
      }

      if (
        (existing.status === "failed" || existing.status === "skipped") &&
        (args.status === "delivered" || args.status === "failed")
      ) {
        await ctx.db.patch(existing._id, {
          status: args.status,
          summary: sanitizedSummary,
          createdAt: Date.now(),
        });
        return {
          outcome: "updated" as const,
          eventId: existing._id,
        };
      }

      return {
        outcome: "duplicate" as const,
        eventId: existing._id,
      };
    }

    const eventId = await ctx.db.insert("automationEvents", {
      idempotencyKey: args.idempotencyKey,
      loanId: normalizedLoanId,
      eventType: args.eventType,
      status: args.status,
      summary: sanitizedSummary,
      createdAt: Date.now(),
    });

    return {
      outcome: "recorded" as const,
      eventId,
    };
  },
});

export const consumeNonceInternal = internalMutation({
  args: {
    nonce: v.string(),
    expiresAt: v.number(),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("webhookNonces")
      .withIndex("by_nonce", (q) => q.eq("nonce", args.nonce))
      .unique();

    if (existing) {
      return { ok: false as const };
    }

    await ctx.db.insert("webhookNonces", {
      nonce: args.nonce,
      expiresAt: args.expiresAt,
    });

    return { ok: true as const };
  },
});

export const purgeExpiredNoncesInternal = internalMutation({
  args: {},
  handler: async (ctx) => {
    const now = Date.now();
    const BATCH_SIZE = 500;
    const expired = await ctx.db
      .query("webhookNonces")
      .withIndex("by_expiresAt", (q) => q.lt("expiresAt", now))
      .take(BATCH_SIZE);

    for (const doc of expired) {
      await ctx.db.delete(doc._id);
    }

    if (expired.length === BATCH_SIZE) {
      await ctx.scheduler.runAfter(
        0,
        internal.automationEvents.purgeExpiredNoncesInternal,
        {},
      );
    }

    return { deleted: expired.length };
  },
});
