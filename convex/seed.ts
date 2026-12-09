import { internalMutation } from "./_generated/server";
import type { ToolCategory, ToolCondition } from "./lib/loanRules";

interface SeedToolSpec {
  ownerKey: "elena" | "sam";
  name: string;
  category: ToolCategory;
  condition: ToolCondition;
  description: string;
}

const DEMO_TOOLS: ReadonlyArray<SeedToolSpec> = [
  {
    ownerKey: "elena",
    name: "Bosch Self-Leveling Laser Level",
    category: "power_tools",
    condition: "like_new",
    description:
      "Cross-line laser level with magnetic mounting bracket, tripod thread, and soft carrying pouch.",
  },
  {
    ownerKey: "elena",
    name: "Stihl Electric Hedge Trimmer",
    category: "garden",
    condition: "good",
    description:
      "Lightweight 22-inch blade hedge trimmer. Includes 50ft outdoor-rated extension cord.",
  },
  {
    ownerKey: "sam",
    name: "Sun Joe 2100 PSI Pressure Washer",
    category: "garden",
    condition: "good",
    description:
      "Electric patio and deck washer with 3 quick-connect spray nozzles and 20ft high-pressure hose.",
  },
  {
    ownerKey: "sam",
    name: "KitchenAid Artisan Stand Mixer",
    category: "kitchen",
    condition: "like_new",
    description:
      "5-quart stainless steel bowl with dough hook, flat beater, wire whip, and pouring shield.",
  },
  {
    ownerKey: "elena",
    name: "REI 4-Person Dome Tent",
    category: "camping",
    condition: "good",
    description:
      "Three-season tent with waterproof rainfly, aluminum poles, stakes, and ground footprint.",
  },
  {
    ownerKey: "sam",
    name: "Fluke Digital Multimeter",
    category: "electronics",
    condition: "like_new",
    description:
      "Auto-ranging AC/DC voltage, resistance, and continuity tester with silicone test leads.",
  },
  {
    ownerKey: "elena",
    name: "Werner 6ft Fiberglass Step Ladder",
    category: "other",
    condition: "good",
    description:
      "Non-conductive Type IA fiberglass step ladder with top paint/tool tray. Fits in most hatchbacks.",
  },
];

/**
 * Idempotent internal seed for demo neighborhood tools across all categories.
 * Run once via CLI: `npx convex run seed:seedDemoCatalog`
 */
export const seedDemoCatalog = internalMutation({
  args: {},
  handler: async (ctx) => {
    const now = Date.now();

    async function ensureSeedUser(
      clerkId: string,
      name: string,
      isTrustedLender: boolean,
    ) {
      const existing = await ctx.db
        .query("users")
        .withIndex("by_clerkId", (q) => q.eq("clerkId", clerkId))
        .unique();
      if (existing) return existing._id;
      return await ctx.db.insert("users", {
        clerkId,
        name,
        role: "user",
        isTrustedLender,
        createdAt: now,
      });
    }

    const owners = {
      elena: await ensureSeedUser("seed_neighbor_elena", "Elena Vance", true),
      sam: await ensureSeedUser("seed_neighbor_sam", "Sam Patel", false),
    };

    const existingActive = await ctx.db
      .query("tools")
      .withIndex("by_status", (q) => q.eq("status", "active"))
      .collect();
    const existingNames = new Set(
      existingActive.map((t) => t.name.trim().toLowerCase()),
    );

    let inserted = 0;
    for (const item of DEMO_TOOLS) {
      if (existingNames.has(item.name.trim().toLowerCase())) continue;
      await ctx.db.insert("tools", {
        ownerId: owners[item.ownerKey],
        name: item.name,
        category: item.category,
        condition: item.condition,
        description: item.description,
        status: "active",
        createdAt: now - inserted * 60_000,
        updatedAt: now - inserted * 60_000,
      });
      inserted += 1;
    }

    return { inserted, totalActive: existingActive.length + inserted };
  },
});
