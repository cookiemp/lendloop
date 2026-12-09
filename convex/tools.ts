import { v } from "convex/values";
import { internal } from "./_generated/api";
import { mutation, query } from "./_generated/server";
import {
  toolCategoryValidator,
  toolConditionValidator,
} from "./schema";
import {
  getAuthUserOrNull,
  requireAdmin,
  requireAuthUser,
  requireOrCreateAuthUser,
} from "./lib/auth";
import { getTodayUtc, isToolCurrentlyBorrowed } from "./lib/loanRules";
import { toolInputSchema } from "./lib/schemas";

/**
 * Unauthenticated public catalog query.
 * True data minimization: projects strictly { _id, name, category }
 * and excludes archived or currently borrowed tools.
 */
export const listPublic = query({
  args: {},
  handler: async (ctx) => {
    const todayUtc = getTodayUtc();
    const activeTools = await ctx.db
      .query("tools")
      .withIndex("by_status", (q) => q.eq("status", "active"))
      .collect();

    const available: Array<{
      _id: (typeof activeTools)[number]["_id"];
      name: string;
      category: (typeof activeTools)[number]["category"];
    }> = [];

    for (const tool of activeTools) {
      const approvedLoans = await ctx.db
        .query("loans")
        .withIndex("by_toolId_status", (q) =>
          q.eq("toolId", tool._id).eq("status", "approved"),
        )
        .collect();

      if (!isToolCurrentlyBorrowed({ loans: approvedLoans, todayUtc })) {
        available.push({
          _id: tool._id,
          name: tool.name,
          category: tool.category,
        });
      }
    }

    return available;
  },
});

export const listAuthenticated = query({
  args: {
    category: v.optional(toolCategoryValidator),
  },
  handler: async (ctx, args) => {
    const user = await getAuthUserOrNull(ctx);
    if (!user) return null;

    const todayUtc = getTodayUtc();
    const activeTools = await ctx.db
      .query("tools")
      .withIndex("by_status", (q) => q.eq("status", "active"))
      .collect();

    const filtered = args.category
      ? activeTools.filter((t) => t.category === args.category)
      : activeTools;

    const results = await Promise.all(
      filtered.map(async (tool) => {
        const [owner, approvedLoans, pendingLoans] = await Promise.all([
          ctx.db.get(tool.ownerId),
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

        const myPending = pendingLoans.find((l) => l.borrowerId === user._id);

        return {
          _id: tool._id,
          name: tool.name,
          category: tool.category,
          condition: tool.condition,
          description: tool.description,
          ownerName: owner?.name ?? "Community Member",
          ownerIsTrusted: owner?.isTrustedLender ?? false,
          isOwnTool: tool.ownerId === user._id,
          isBorrowedToday: isToolCurrentlyBorrowed({
            loans: approvedLoans,
            todayUtc,
          }),
          myPendingLoan: myPending
            ? { startDate: myPending.startDate, endDate: myPending.endDate }
            : null,
          bookedRanges: approvedLoans.map((l) => ({
            startDate: l.startDate,
            endDate: l.endDate,
          })),
          createdAt: tool.createdAt,
        };
      }),
    );

    return results.sort((a, b) => b.createdAt - a.createdAt);
  },
});

export const listMine = query({
  args: {},
  handler: async (ctx) => {
    const user = await getAuthUserOrNull(ctx);
    if (!user) return null;

    const todayUtc = getTodayUtc();
    const ownedTools = await ctx.db
      .query("tools")
      .withIndex("by_ownerId", (q) => q.eq("ownerId", user._id))
      .collect();

    const activeOwned = ownedTools.filter((t) => t.status === "active");

    const results = await Promise.all(
      activeOwned.map(async (tool) => {
        const loans = await ctx.db
          .query("loans")
          .withIndex("by_toolId", (q) => q.eq("toolId", tool._id))
          .collect();

        const approvedLoans = loans.filter((l) => l.status === "approved");
        const pendingLoans = loans.filter((l) => l.status === "pending");

        return {
          _id: tool._id,
          name: tool.name,
          category: tool.category,
          condition: tool.condition,
          description: tool.description,
          isBorrowedToday: isToolCurrentlyBorrowed({
            loans: approvedLoans,
            todayUtc,
          }),
          activeLoanCount: approvedLoans.length,
          pendingLoanCount: pendingLoans.length,
          createdAt: tool.createdAt,
        };
      }),
    );

    return results.sort((a, b) => b.createdAt - a.createdAt);
  },
});

export const create = mutation({
  args: {
    name: v.string(),
    category: toolCategoryValidator,
    condition: toolConditionValidator,
    description: v.string(),
  },
  handler: async (ctx, args) => {
    const user = await requireOrCreateAuthUser(ctx);
    const parsed = toolInputSchema.safeParse(args);
    if (!parsed.success) {
      throw new Error(parsed.error.issues[0]?.message ?? "Invalid tool input");
    }

    const now = Date.now();
    return await ctx.db.insert("tools", {
      ownerId: user._id,
      name: parsed.data.name,
      category: parsed.data.category,
      condition: parsed.data.condition,
      description: parsed.data.description,
      status: "active",
      createdAt: now,
      updatedAt: now,
    });
  },
});

export const update = mutation({
  args: {
    toolId: v.id("tools"),
    name: v.string(),
    category: toolCategoryValidator,
    condition: toolConditionValidator,
    description: v.string(),
  },
  handler: async (ctx, args) => {
    const user = await requireAuthUser(ctx);
    const tool = await ctx.db.get(args.toolId);
    if (!tool || tool.status !== "active") {
      throw new Error("Tool not found");
    }
    if (tool.ownerId !== user._id) {
      throw new Error("You can only edit your own listings");
    }

    const parsed = toolInputSchema.safeParse({
      name: args.name,
      category: args.category,
      condition: args.condition,
      description: args.description,
    });
    if (!parsed.success) {
      throw new Error(parsed.error.issues[0]?.message ?? "Invalid tool input");
    }

    await ctx.db.patch(tool._id, {
      name: parsed.data.name,
      category: parsed.data.category,
      condition: parsed.data.condition,
      description: parsed.data.description,
      updatedAt: Date.now(),
    });

    return { _id: tool._id };
  },
});

export const remove = mutation({
  args: {
    toolId: v.id("tools"),
  },
  handler: async (ctx, args) => {
    const user = await requireAuthUser(ctx);
    const tool = await ctx.db.get(args.toolId);
    if (!tool || tool.status !== "active") {
      throw new Error("Tool not found");
    }
    if (tool.ownerId !== user._id) {
      throw new Error("You can only remove your own listings");
    }

    const approvedLoans = await ctx.db
      .query("loans")
      .withIndex("by_toolId_status", (q) =>
        q.eq("toolId", tool._id).eq("status", "approved"),
      )
      .collect();

    if (approvedLoans.length > 0) {
      throw new Error(
        "Cannot remove a listing with active approved loans; mark them returned first",
      );
    }

    const pendingLoans = await ctx.db
      .query("loans")
      .withIndex("by_toolId_status", (q) =>
        q.eq("toolId", tool._id).eq("status", "pending"),
      )
      .collect();

    const now = Date.now();
    for (const loan of pendingLoans) {
      await ctx.db.patch(loan._id, { status: "declined", updatedAt: now });
      const borrower = await ctx.db.get(loan.borrowerId);
      await ctx.scheduler.runAfter(0, internal.webhooks.notifyRequestEvent, {
        eventId: `decline-archive-${loan._id}-${now}`,
        loanId: loan._id,
        eventType: "request_status_changed",
        status: "declined",
        toolName: tool.name,
        startDate: loan.startDate,
        endDate: loan.endDate,
        recipientName: borrower?.name ?? "Borrower",
      });
    }

    await ctx.db.patch(tool._id, {
      status: "archived",
      updatedAt: now,
    });

    return { _id: tool._id, declinedPendingCount: pendingLoans.length };
  },
});

export const adminRemove = mutation({
  args: {
    toolId: v.id("tools"),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const tool = await ctx.db.get(args.toolId);
    if (!tool || tool.status !== "active") {
      throw new Error("Tool not found");
    }

    const [pendingLoans, approvedLoans] = await Promise.all([
      ctx.db
        .query("loans")
        .withIndex("by_toolId_status", (q) =>
          q.eq("toolId", tool._id).eq("status", "pending"),
        )
        .collect(),
      ctx.db
        .query("loans")
        .withIndex("by_toolId_status", (q) =>
          q.eq("toolId", tool._id).eq("status", "approved"),
        )
        .collect(),
    ]);

    const todayUtc = getTodayUtc();
    const futureApprovedLoans = approvedLoans.filter(
      (loan) => loan.startDate > todayUtc,
    );

    const now = Date.now();
    for (const loan of [...pendingLoans, ...futureApprovedLoans]) {
      await ctx.db.patch(loan._id, { status: "declined", updatedAt: now });
      const borrower = await ctx.db.get(loan.borrowerId);
      await ctx.scheduler.runAfter(0, internal.webhooks.notifyRequestEvent, {
        eventId: `admin-decline-${loan._id}-${now}`,
        loanId: loan._id,
        eventType: "request_status_changed",
        status: "declined",
        toolName: tool.name,
        startDate: loan.startDate,
        endDate: loan.endDate,
        recipientName: borrower?.name ?? "Borrower",
      });
    }

    await ctx.db.patch(tool._id, {
      status: "archived",
      updatedAt: now,
    });

    return {
      _id: tool._id,
      declinedPendingCount: pendingLoans.length,
      declinedFutureApprovedCount: futureApprovedLoans.length,
    };
  },
});
