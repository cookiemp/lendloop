import type { UserIdentity } from "convex/server";
import type { Doc } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";

export function parseAdminClerkIds(): Set<string> {
  const raw = process.env.ADMIN_CLERK_IDS ?? "";
  return new Set(
    raw
      .split(",")
      .map((id) => id.trim())
      .filter((id) => id.length > 0),
  );
}

export function deriveDisplayName(identity: UserIdentity): string {
  const candidates = [identity.name, identity.nickname, identity.givenName];
  for (const candidate of candidates) {
    if (typeof candidate === "string" && candidate.trim().length > 0) {
      return candidate.trim().slice(0, 80);
    }
  }
  return "Community Member";
}

export async function getAuthUserOrNull(
  ctx: QueryCtx | MutationCtx,
): Promise<Doc<"users"> | null> {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) return null;

  return await ctx.db
    .query("users")
    .withIndex("by_clerkId", (q) => q.eq("clerkId", identity.subject))
    .unique();
}

export async function requireAuthUser(
  ctx: QueryCtx | MutationCtx,
): Promise<Doc<"users">> {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) {
    throw new Error("Authentication required");
  }

  const user = await ctx.db
    .query("users")
    .withIndex("by_clerkId", (q) => q.eq("clerkId", identity.subject))
    .unique();

  if (!user) {
    throw new Error("User profile not initialized");
  }

  return user;
}

export async function requireOrCreateAuthUser(
  ctx: MutationCtx,
): Promise<Doc<"users">> {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) {
    throw new Error("Authentication required");
  }

  const existing = await ctx.db
    .query("users")
    .withIndex("by_clerkId", (q) => q.eq("clerkId", identity.subject))
    .unique();

  const displayName = deriveDisplayName(identity);
  const adminIds = parseAdminClerkIds();
  const isBootstrapAdmin = adminIds.has(identity.subject);

  if (existing) {
    // When ADMIN_CLERK_IDS is configured, treat it as authoritative for both promotion and revocation.
    // When unset, preserve the DB role (managed via internal users:setRole).
    const nextRole =
      adminIds.size > 0
        ? isBootstrapAdmin
          ? "admin"
          : "user"
        : existing.role;
    if (existing.name !== displayName || existing.role !== nextRole) {
      await ctx.db.patch(existing._id, {
        name: displayName,
        role: nextRole,
      });
      return {
        ...existing,
        name: displayName,
        role: nextRole,
      };
    }
    return existing;
  }

  const userId = await ctx.db.insert("users", {
    clerkId: identity.subject,
    name: displayName,
    role: isBootstrapAdmin ? "admin" : "user",
    isTrustedLender: false,
    createdAt: Date.now(),
  });

  const created = await ctx.db.get(userId);
  if (!created) {
    throw new Error("Failed to initialize user profile");
  }
  return created;
}

export async function requireAdmin(
  ctx: QueryCtx | MutationCtx,
): Promise<Doc<"users">> {
  const user = await requireAuthUser(ctx);
  if (user.role !== "admin") {
    throw new Error("Admin access required");
  }
  return user;
}
