import { v } from "convex/values";
import { internalMutation, mutation, query } from "./_generated/server";
import {
  getAuthUserOrNull,
  requireAdmin,
  requireOrCreateAuthUser,
} from "./lib/auth";

export const syncCurrentUser = mutation({
  args: {},
  handler: async (ctx) => {
    const user = await requireOrCreateAuthUser(ctx);
    return {
      _id: user._id,
      name: user.name,
      role: user.role,
      isTrustedLender: user.isTrustedLender,
    };
  },
});

export const me = query({
  args: {},
  handler: async (ctx) => {
    const user = await getAuthUserOrNull(ctx);
    if (!user) return null;
    return {
      _id: user._id,
      name: user.name,
      role: user.role,
      isTrustedLender: user.isTrustedLender,
    };
  },
});

export const adminListUsers = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const users = await ctx.db.query("users").collect();
    return users
      .sort((a, b) => b.createdAt - a.createdAt)
      .map((u) => ({
        _id: u._id,
        name: u.name,
        role: u.role,
        isTrustedLender: u.isTrustedLender,
        createdAt: u.createdAt,
      }));
  },
});

export const adminSetTrustedLender = mutation({
  args: {
    userId: v.id("users"),
    isTrustedLender: v.boolean(),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const target = await ctx.db.get(args.userId);
    if (!target) {
      throw new Error("User not found");
    }
    await ctx.db.patch(args.userId, {
      isTrustedLender: args.isTrustedLender,
    });
    return {
      _id: target._id,
      isTrustedLender: args.isTrustedLender,
    };
  },
});

export const setRole = internalMutation({
  args: {
    clerkId: v.string(),
    role: v.union(v.literal("user"), v.literal("admin")),
  },
  handler: async (ctx, args) => {
    const target = await ctx.db
      .query("users")
      .withIndex("by_clerkId", (q) => q.eq("clerkId", args.clerkId))
      .unique();
    if (!target) {
      throw new Error(`No user found for clerkId ${args.clerkId}`);
    }
    await ctx.db.patch(target._id, { role: args.role });
    return { _id: target._id, role: args.role };
  },
});
