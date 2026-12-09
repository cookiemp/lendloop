import { v } from "convex/values";
import { internal } from "./_generated/api";
import type { Doc } from "./_generated/dataModel";
import { mutation, query, type QueryCtx } from "./_generated/server";
import {
  getAuthUserOrNull,
  requireAdmin,
  requireAuthUser,
  requireOrCreateAuthUser,
} from "./lib/auth";
import {
  canTransitionLoan,
  getTodayUtc,
  hasOverlappingApprovedLoan,
  isLoanOverdue,
  rangesOverlap,
  validateLoanDateRange,
  type LoanActor,
} from "./lib/loanRules";
import { loanRequestInputSchema } from "./lib/schemas";

async function getRecentEventsForLoan(
  ctx: QueryCtx,
  loanId: Doc<"loans">["_id"],
) {
  const events = await ctx.db
    .query("automationEvents")
    .withIndex("by_loanId", (q) => q.eq("loanId", loanId))
    .collect();

  return events
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, 3)
    .map((e) => ({
      _id: e._id,
      eventType: e.eventType,
      status: e.status,
      summary: e.summary,
      createdAt: e.createdAt,
    }));
}

export const requestBorrow = mutation({
  args: {
    toolId: v.id("tools"),
    startDate: v.string(),
    endDate: v.string(),
    note: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const borrower = await requireOrCreateAuthUser(ctx);

    const parsed = loanRequestInputSchema.safeParse({
      startDate: args.startDate,
      endDate: args.endDate,
      note: args.note,
    });
    if (!parsed.success) {
      throw new Error(
        parsed.error.issues[0]?.message ?? "Invalid borrow request input",
      );
    }

    const todayUtc = getTodayUtc();
    const rangeCheck = validateLoanDateRange({
      startDate: parsed.data.startDate,
      endDate: parsed.data.endDate,
      todayUtc,
    });
    if (!rangeCheck.ok) {
      throw new Error(rangeCheck.message);
    }

    const tool = await ctx.db.get(args.toolId);
    if (!tool || tool.status !== "active") {
      throw new Error("Tool is not available for borrowing");
    }

    if (tool.ownerId === borrower._id) {
      throw new Error("You cannot borrow your own tool");
    }

    const [existingApproved, existingPending] = await Promise.all([
      ctx.db
        .query("loans")
        .withIndex("by_toolId_status", (q) =>
          q.eq("toolId", tool._id).eq("status", "approved"),
        )
        .collect(),
      ctx.db
        .query("loans")
        .withIndex("by_toolId_status", (q) =>
          q.eq("toolId", tool._id).eq("status", "pending"),
        )
        .collect(),
    ]);

    const overlaps = hasOverlappingApprovedLoan({
      startDate: parsed.data.startDate,
      endDate: parsed.data.endDate,
      todayUtc,
      existingLoans: existingApproved.map((l) => ({
        id: l._id,
        status: l.status,
        startDate: l.startDate,
        endDate: l.endDate,
      })),
    });

    if (overlaps) {
      throw new Error("Selected dates overlap with an existing approved loan");
    }

    const duplicatePending = existingPending.some(
      (l) =>
        l.borrowerId === borrower._id &&
        rangesOverlap(
          parsed.data.startDate,
          parsed.data.endDate,
          l.startDate,
          l.endDate,
        ),
    );
    if (duplicatePending) {
      throw new Error(
        "You already have a pending request for this tool covering overlapping dates",
      );
    }

    const now = Date.now();
    const loanId = await ctx.db.insert("loans", {
      toolId: tool._id,
      lenderId: tool.ownerId,
      borrowerId: borrower._id,
      startDate: parsed.data.startDate,
      endDate: parsed.data.endDate,
      status: "pending",
      note: parsed.data.note && parsed.data.note.length > 0 ? parsed.data.note : undefined,
      createdAt: now,
      updatedAt: now,
    });

    const lender = await ctx.db.get(tool.ownerId);
    await ctx.scheduler.runAfter(0, internal.webhooks.notifyRequestEvent, {
      eventId: `created-${loanId}-${now}`,
      loanId,
      eventType: "request_created",
      status: "pending",
      toolName: tool.name,
      startDate: parsed.data.startDate,
      endDate: parsed.data.endDate,
      recipientName: lender?.name ?? "Lender",
    });

    return loanId;
  },
});

export const respond = mutation({
  args: {
    loanId: v.id("loans"),
    action: v.union(v.literal("approve"), v.literal("decline")),
  },
  handler: async (ctx, args) => {
    const user = await requireAuthUser(ctx);
    const loan = await ctx.db.get(args.loanId);
    if (!loan) {
      throw new Error("Loan request not found");
    }

    const actor: LoanActor =
      loan.lenderId === user._id
        ? "lender"
        : loan.borrowerId === user._id
          ? "borrower"
          : user.role === "admin"
            ? "admin"
            : "borrower";

    if (loan.lenderId !== user._id) {
      throw new Error("Only the tool lender can respond to this request");
    }

    const transition = canTransitionLoan({
      currentStatus: loan.status,
      action: args.action,
      actor,
    });
    if (!transition.ok) {
      throw new Error(transition.message);
    }

    const tool = await ctx.db.get(loan.toolId);
    if (!tool) {
      throw new Error("Associated tool not found");
    }

    if (args.action === "approve") {
      if (tool.status !== "active") {
        throw new Error("Cannot approve a request for an archived tool");
      }

      const todayUtc = getTodayUtc();
      if (loan.endDate < todayUtc) {
        throw new Error("Cannot approve an expired borrow request");
      }

      const existingApproved = await ctx.db
        .query("loans")
        .withIndex("by_toolId_status", (q) =>
          q.eq("toolId", loan.toolId).eq("status", "approved"),
        )
        .collect();

      const overlaps = hasOverlappingApprovedLoan({
        startDate: loan.startDate,
        endDate: loan.endDate,
        todayUtc,
        excludeLoanId: loan._id,
        existingLoans: existingApproved.map((l) => ({
          id: l._id,
          status: l.status,
          startDate: l.startDate,
          endDate: l.endDate,
        })),
      });

      if (overlaps) {
        throw new Error("Cannot approve: dates overlap another approved loan");
      }
    }

    const now = Date.now();
    await ctx.db.patch(loan._id, {
      status: transition.nextStatus,
      updatedAt: now,
    });

    const borrower = await ctx.db.get(loan.borrowerId);
    await ctx.scheduler.runAfter(0, internal.webhooks.notifyRequestEvent, {
      eventId: `${transition.nextStatus}-${loan._id}-${now}`,
      loanId: loan._id,
      eventType: "request_status_changed",
      status: transition.nextStatus,
      toolName: tool.name,
      startDate: loan.startDate,
      endDate: loan.endDate,
      recipientName: borrower?.name ?? "Borrower",
    });

    return { _id: loan._id, status: transition.nextStatus };
  },
});

export const cancel = mutation({
  args: {
    loanId: v.id("loans"),
  },
  handler: async (ctx, args) => {
    const user = await requireAuthUser(ctx);
    const loan = await ctx.db.get(args.loanId);
    if (!loan) {
      throw new Error("Loan request not found");
    }

    if (loan.borrowerId !== user._id) {
      throw new Error("Only the borrower can cancel this request");
    }

    const transition = canTransitionLoan({
      currentStatus: loan.status,
      action: "cancel",
      actor: "borrower",
    });
    if (!transition.ok) {
      throw new Error(transition.message);
    }

    const now = Date.now();
    await ctx.db.patch(loan._id, {
      status: transition.nextStatus,
      updatedAt: now,
    });

    const [tool, lender] = await Promise.all([
      ctx.db.get(loan.toolId),
      ctx.db.get(loan.lenderId),
    ]);

    await ctx.scheduler.runAfter(0, internal.webhooks.notifyRequestEvent, {
      eventId: `cancelled-${loan._id}-${now}`,
      loanId: loan._id,
      eventType: "request_status_changed",
      status: "cancelled",
      toolName: tool?.name ?? "Tool",
      startDate: loan.startDate,
      endDate: loan.endDate,
      recipientName: lender?.name ?? "Lender",
    });

    return { _id: loan._id, status: transition.nextStatus };
  },
});

export const markReturned = mutation({
  args: {
    loanId: v.id("loans"),
  },
  handler: async (ctx, args) => {
    const user = await requireAuthUser(ctx);
    const loan = await ctx.db.get(args.loanId);
    if (!loan) {
      throw new Error("Loan not found");
    }

    const actor: LoanActor =
      loan.lenderId === user._id
        ? "lender"
        : user.role === "admin"
          ? "admin"
          : "borrower";

    const transition = canTransitionLoan({
      currentStatus: loan.status,
      action: "mark_returned",
      actor,
    });
    if (!transition.ok) {
      throw new Error(transition.message);
    }

    const now = Date.now();
    await ctx.db.patch(loan._id, {
      status: transition.nextStatus,
      returnedAt: now,
      updatedAt: now,
    });

    const [tool, borrower] = await Promise.all([
      ctx.db.get(loan.toolId),
      ctx.db.get(loan.borrowerId),
    ]);

    await ctx.scheduler.runAfter(0, internal.webhooks.notifyRequestEvent, {
      eventId: `returned-${loan._id}-${now}`,
      loanId: loan._id,
      eventType: "request_status_changed",
      status: "returned",
      toolName: tool?.name ?? "Tool",
      startDate: loan.startDate,
      endDate: loan.endDate,
      recipientName: borrower?.name ?? "Borrower",
    });

    return { _id: loan._id, status: transition.nextStatus };
  },
});

export const listMyRequests = query({
  args: {},
  handler: async (ctx) => {
    const user = await getAuthUserOrNull(ctx);
    if (!user) return null;

    const todayUtc = getTodayUtc();
    const loans = await ctx.db
      .query("loans")
      .withIndex("by_borrowerId", (q) => q.eq("borrowerId", user._id))
      .collect();

    const hydrated = await Promise.all(
      loans.map(async (loan) => {
        const [tool, lender, recentEvents] = await Promise.all([
          ctx.db.get(loan.toolId),
          ctx.db.get(loan.lenderId),
          getRecentEventsForLoan(ctx, loan._id),
        ]);

        return {
          _id: loan._id,
          toolId: loan.toolId,
          toolName: tool?.name ?? "Removed tool",
          toolCategory: tool?.category ?? "other",
          toolStatus: tool?.status ?? "archived",
          lenderName: lender?.name ?? "Community Member",
          lenderIsTrusted: lender?.isTrustedLender ?? false,
          startDate: loan.startDate,
          endDate: loan.endDate,
          status: loan.status,
          note: loan.note,
          isOverdue: isLoanOverdue({
            status: loan.status,
            endDate: loan.endDate,
            todayUtc,
          }),
          createdAt: loan.createdAt,
          returnedAt: loan.returnedAt,
          recentEvents,
        };
      }),
    );

    return hydrated.sort((a, b) => b.createdAt - a.createdAt);
  },
});

export const listIncomingRequests = query({
  args: {},
  handler: async (ctx) => {
    const user = await getAuthUserOrNull(ctx);
    if (!user) return null;

    const todayUtc = getTodayUtc();
    const loans = await ctx.db
      .query("loans")
      .withIndex("by_lenderId", (q) => q.eq("lenderId", user._id))
      .collect();

    const hydrated = await Promise.all(
      loans.map(async (loan) => {
        const [tool, borrower, recentEvents] = await Promise.all([
          ctx.db.get(loan.toolId),
          ctx.db.get(loan.borrowerId),
          getRecentEventsForLoan(ctx, loan._id),
        ]);

        return {
          _id: loan._id,
          toolId: loan.toolId,
          toolName: tool?.name ?? "Removed tool",
          toolCategory: tool?.category ?? "other",
          toolStatus: tool?.status ?? "archived",
          borrowerName: borrower?.name ?? "Community Member",
          startDate: loan.startDate,
          endDate: loan.endDate,
          status: loan.status,
          note: loan.note,
          isOverdue: isLoanOverdue({
            status: loan.status,
            endDate: loan.endDate,
            todayUtc,
          }),
          createdAt: loan.createdAt,
          returnedAt: loan.returnedAt,
          recentEvents,
        };
      }),
    );

    return hydrated.sort((a, b) => b.createdAt - a.createdAt);
  },
});

export const adminListAllLoans = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);

    const todayUtc = getTodayUtc();
    const loans = await ctx.db.query("loans").collect();

    const hydrated = await Promise.all(
      loans.map(async (loan) => {
        const [tool, lender, borrower, recentEvents] = await Promise.all([
          ctx.db.get(loan.toolId),
          ctx.db.get(loan.lenderId),
          ctx.db.get(loan.borrowerId),
          getRecentEventsForLoan(ctx, loan._id),
        ]);

        return {
          _id: loan._id,
          toolId: loan.toolId,
          toolName: tool?.name ?? "Removed tool",
          toolCategory: tool?.category ?? "other",
          toolStatus: tool?.status ?? "archived",
          lenderId: loan.lenderId,
          lenderName: lender?.name ?? "Community Member",
          lenderIsTrusted: lender?.isTrustedLender ?? false,
          borrowerName: borrower?.name ?? "Community Member",
          startDate: loan.startDate,
          endDate: loan.endDate,
          status: loan.status,
          isOverdue: isLoanOverdue({
            status: loan.status,
            endDate: loan.endDate,
            todayUtc,
          }),
          createdAt: loan.createdAt,
          returnedAt: loan.returnedAt,
          recentEvents,
        };
      }),
    );

    return hydrated.sort((a, b) => b.createdAt - a.createdAt);
  },
});
