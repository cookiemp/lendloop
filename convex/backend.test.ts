/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, internal } from "./_generated/api";
import schema from "./schema";
import {
  HEADER_NONCE,
  HEADER_SIGNATURE,
  HEADER_TIMESTAMP,
  signRequest,
  verifySignedRequest,
} from "./lib/hmac";
import { getTodayUtc } from "./lib/loanRules";

const modules = import.meta.glob("./**/*.{ts,js}");

const OUTBOUND_SECRET = "outbound-secret-key-at-least-32-chars-long";
const INBOUND_SECRET = "inbound-secret-key-at-least-32-chars-long!";

function addDays(baseIso: string, days: number): string {
  const ms = Date.parse(`${baseIso}T00:00:00Z`) + days * 86_400_000;
  return new Date(ms).toISOString().slice(0, 10);
}

describe("LendLoop Convex backend (data minimization, RBAC, loans, HMAC HTTP)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubEnv("ADMIN_CLERK_IDS", "clerk_admin_1");
    vi.stubEnv("CONVEX_TO_N8N_SECRET", OUTBOUND_SECRET);
    vi.stubEnv("N8N_TO_CONVEX_SECRET", INBOUND_SECRET);
    vi.stubEnv("N8N_WEBHOOK_URL", "");
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("enforces true data minimization on public tools query and dynamic availability", async () => {
    const t = convexTest(schema, modules);
    const today = getTodayUtc();
    const tomorrow = addDays(today, 1);
    const nextWeek = addDays(today, 7);
    const nextWeekEnd = addDays(today, 9);

    const lender = t.withIdentity({ subject: "clerk_lender_1", name: "Alice Lender" });
    const borrower = t.withIdentity({ subject: "clerk_borrower_1", name: "Bob Borrower" });

    await lender.mutation(api.users.syncCurrentUser, {});
    await borrower.mutation(api.users.syncCurrentUser, {});

    const drillId = await lender.mutation(api.tools.create, {
      name: "Cordless Drill",
      category: "power_tools",
      condition: "like_new",
      description: "Private owner notes and details",
    });

    const tentId = await lender.mutation(api.tools.create, {
      name: "2-Person Tent",
      category: "camping",
      condition: "good",
      description: "Waterproof dome tent",
    });

    const mixerId = await lender.mutation(api.tools.create, {
      name: "Stand Mixer",
      category: "kitchen",
      condition: "fair",
      description: "Heavy duty mixer",
    });

    // Archive mixer
    await lender.mutation(api.tools.remove, { toolId: mixerId });

    // Borrow tent starting TODAY (currently borrowed)
    const todayLoanId = await borrower.mutation(api.loans.requestBorrow, {
      toolId: tentId,
      startDate: today,
      endDate: tomorrow,
    });
    await lender.mutation(api.loans.respond, { loanId: todayLoanId, action: "approve" });

    // Borrow drill starting NEXT WEEK (future booking — still available today!)
    const futureLoanId = await borrower.mutation(api.loans.requestBorrow, {
      toolId: drillId,
      startDate: nextWeek,
      endDate: nextWeekEnd,
    });
    await lender.mutation(api.loans.respond, { loanId: futureLoanId, action: "approve" });

    // Unauthenticated public query
    const publicTools = await t.query(api.tools.listPublic, {});
    expect(publicTools).toHaveLength(1);
    expect(publicTools[0]).toEqual({
      _id: drillId,
      name: "Cordless Drill",
      category: "power_tools",
    });
    // Strict key check: zero ownerId, description, condition, _creationTime
    expect(Object.keys(publicTools[0]!).sort()).toEqual(["_id", "category", "name"]);

    // Returning the tent makes it publicly available again
    await lender.mutation(api.loans.markReturned, { loanId: todayLoanId });
    const publicAfterReturn = await t.query(api.tools.listPublic, {});
    expect(publicAfterReturn.map((x) => x.name).sort()).toEqual([
      "2-Person Tent",
      "Cordless Drill",
    ]);
  });

  it("handles unauthenticated calls and first-login query safety gracefully", async () => {
    const t = convexTest(schema, modules);

    // Unauthenticated mutations fail
    await expect(
      t.mutation(api.tools.create, {
        name: "Saw",
        category: "power_tools",
        condition: "good",
        description: "Hand saw",
      }),
    ).rejects.toThrow("Authentication required");

    // First-login before syncCurrentUser: queries return null instead of crashing
    const newUser = t.withIdentity({ subject: "clerk_new_1", name: "New User" });
    expect(await newUser.query(api.users.me, {})).toBeNull();
    expect(await newUser.query(api.tools.listAuthenticated, {})).toBeNull();
    expect(await newUser.query(api.loans.listMyRequests, {})).toBeNull();
  });

  it("enforces server-side RBAC for users, lenders, borrowers, and admins", async () => {
    const t = convexTest(schema, modules);
    const today = getTodayUtc();
    const tomorrow = addDays(today, 1);

    const lender = t.withIdentity({ subject: "clerk_lender_2", name: "Lender Sam" });
    const borrower = t.withIdentity({ subject: "clerk_borrower_2", name: "Borrower Pat" });
    const bystander = t.withIdentity({ subject: "clerk_bystander_2", name: "Bystander Jo" });
    const admin = t.withIdentity({ subject: "clerk_admin_1", name: "Admin Kai" });

    const lenderProfile = await lender.mutation(api.users.syncCurrentUser, {});
    await borrower.mutation(api.users.syncCurrentUser, {});
    await bystander.mutation(api.users.syncCurrentUser, {});
    const adminProfile = await admin.mutation(api.users.syncCurrentUser, {});

    expect(lenderProfile.role).toBe("user");
    expect(adminProfile.role).toBe("admin");

    const toolId = await lender.mutation(api.tools.create, {
      name: "Hedge Trimmer",
      category: "garden",
      condition: "good",
      description: "Electric trimmer",
    });

    // Bystander cannot edit or remove lender's tool
    await expect(
      bystander.mutation(api.tools.update, {
        toolId,
        name: "Hacked",
        category: "garden",
        condition: "fair",
        description: "Nope",
      }),
    ).rejects.toThrow("own listings");
    await expect(bystander.mutation(api.tools.remove, { toolId })).rejects.toThrow(
      "own listings",
    );

    // Lender cannot self-borrow
    await expect(
      lender.mutation(api.loans.requestBorrow, {
        toolId,
        startDate: today,
        endDate: tomorrow,
      }),
    ).rejects.toThrow("own tool");

    // Borrower requests tool
    const loanId = await borrower.mutation(api.loans.requestBorrow, {
      toolId,
      startDate: today,
      endDate: tomorrow,
      note: "Trimming front yard",
    });

    // Borrower and bystander cannot approve
    await expect(
      borrower.mutation(api.loans.respond, { loanId, action: "approve" }),
    ).rejects.toThrow("Only the tool lender");
    await expect(
      bystander.mutation(api.loans.respond, { loanId, action: "approve" }),
    ).rejects.toThrow("Only the tool lender");

    // Lender cannot cancel borrower's request
    await expect(lender.mutation(api.loans.cancel, { loanId })).rejects.toThrow(
      "Only the borrower",
    );

    // Regular user cannot call admin mutations or queries
    await expect(
      lender.mutation(api.users.adminSetTrustedLender, {
        userId: lenderProfile._id,
        isTrustedLender: true,
      }),
    ).rejects.toThrow("Admin access required");
    await expect(lender.query(api.loans.adminListAllLoans, {})).rejects.toThrow(
      "Admin access required",
    );
    await expect(
      bystander.mutation(api.tools.adminRemove, { toolId }),
    ).rejects.toThrow("Admin access required");

    // Admin marks lender as Trusted Lender & views all loans
    await admin.mutation(api.users.adminSetTrustedLender, {
      userId: lenderProfile._id,
      isTrustedLender: true,
    });
    const authTools = await borrower.query(api.tools.listAuthenticated, {});
    expect(authTools?.[0]?.ownerIsTrusted).toBe(true);

    const allLoans = await admin.query(api.loans.adminListAllLoans, {});
    expect(allLoans).toHaveLength(1);

    // Admin removes tool — atomically declines pending loan
    const removal = await admin.mutation(api.tools.adminRemove, { toolId });
    expect(removal.declinedPendingCount).toBe(1);

    const myRequests = await borrower.query(api.loans.listMyRequests, {});
    expect(myRequests?.[0]?.status).toBe("declined");
  });

  it("prevents overlapping approvals and blocks owner archive during active loans", async () => {
    const t = convexTest(schema, modules);
    const today = getTodayUtc();
    const d2 = addDays(today, 2);
    const d3 = addDays(today, 3);
    const d5 = addDays(today, 5);

    const lender = t.withIdentity({ subject: "clerk_l3", name: "Lender" });
    const b1 = t.withIdentity({ subject: "clerk_b3a", name: "Borrower A" });
    const b2 = t.withIdentity({ subject: "clerk_b3b", name: "Borrower B" });

    await lender.mutation(api.users.syncCurrentUser, {});
    await b1.mutation(api.users.syncCurrentUser, {});
    await b2.mutation(api.users.syncCurrentUser, {});

    const toolId = await lender.mutation(api.tools.create, {
      name: "Pressure Washer",
      category: "garden",
      condition: "like_new",
      description: "2000 PSI washer",
    });

    const loan1 = await b1.mutation(api.loans.requestBorrow, {
      toolId,
      startDate: today,
      endDate: d3,
    });
    const loan2 = await b2.mutation(api.loans.requestBorrow, {
      toolId,
      startDate: d2,
      endDate: d5,
    });

    await lender.mutation(api.loans.respond, { loanId: loan1, action: "approve" });

    // Second overlapping approval must fail
    await expect(
      lender.mutation(api.loans.respond, { loanId: loan2, action: "approve" }),
    ).rejects.toThrow("overlap");

    // Owner cannot archive while loan1 is approved
    await expect(lender.mutation(api.tools.remove, { toolId })).rejects.toThrow(
      "active approved loans",
    );

    // After marking returned, owner can archive (and pending loan2 is declined)
    await lender.mutation(api.loans.markReturned, { loanId: loan1 });
    const res = await lender.mutation(api.tools.remove, { toolId });
    expect(res.declinedPendingCount).toBe(1);
  });

  it("signs outbound webhooks with minimal fields and logs failures visibly", async () => {
    const captured: Array<{ url: string; init: RequestInit }> = [];
    vi.stubEnv("N8N_WEBHOOK_URL", "https://n8n.example.com/webhook/lendloop-request");
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string | URL, init?: RequestInit) => {
        captured.push({ url: String(url), init: init ?? {} });
        return new Response(JSON.stringify({ ok: true }), { status: 200 });
      }),
    );

    const t = convexTest(schema, modules);
    const today = getTodayUtc();
    const lender = t.withIdentity({ subject: "clerk_lw", name: "Lender W" });
    const borrower = t.withIdentity({ subject: "clerk_bw", name: "Borrower W" });
    await lender.mutation(api.users.syncCurrentUser, {});
    await borrower.mutation(api.users.syncCurrentUser, {});

    const toolId = await lender.mutation(api.tools.create, {
      name: "Laser Level",
      category: "power_tools",
      condition: "good",
      description: "Super secret description that must not leak",
    });

    const loanId = await borrower.mutation(api.loans.requestBorrow, {
      toolId,
      startDate: today,
      endDate: addDays(today, 1),
      note: "Private note that must not leak",
    });

    await t.finishAllScheduledFunctions(vi.runAllTimers);

    expect(captured).toHaveLength(1);
    const req = captured[0]!;
    expect(req.url).toBe("https://n8n.example.com/webhook/lendloop-request");
    const headers = req.init.headers as Record<string, string>;
    const rawBody = String(req.init.body);

    const verified = await verifySignedRequest({
      secret: OUTBOUND_SECRET,
      method: "POST",
      pathname: "/webhook/lendloop-request",
      rawBody,
      signatureHeader: headers[HEADER_SIGNATURE],
      timestampHeader: headers[HEADER_TIMESTAMP],
      nonceHeader: headers[HEADER_NONCE],
    });
    expect(verified.ok).toBe(true);

    const payload = JSON.parse(rawBody) as Record<string, unknown>;
    expect(Object.keys(payload).sort()).toEqual([
      "endDate",
      "eventId",
      "eventType",
      "loanId",
      "recipientName",
      "startDate",
      "status",
      "toolName",
    ]);
    expect(rawBody).not.toContain("Super secret description");
    expect(rawBody).not.toContain("Private note");

    // Simulate downstream 502 failure -> must record visible failed automationEvent
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("Bad Gateway", { status: 502 })),
    );
    await lender.mutation(api.loans.respond, { loanId, action: "approve" });
    await t.finishAllScheduledFunctions(vi.runAllTimers);

    const incoming = await lender.query(api.loans.listIncomingRequests, {});
    expect(incoming?.[0]?.recentEvents[0]?.status).toBe("failed");
    expect(incoming?.[0]?.recentEvents[0]?.summary).toContain("HTTP 502");
  });

  it("enforces HMAC, nonce replay protection, Zod validation, and idempotency on HTTP endpoints", async () => {
    const t = convexTest(schema, modules);
    const today = getTodayUtc();
    const twoDaysAgo = addDays(today, -2);
    const yesterday = addDays(today, -1);

    const lender = t.withIdentity({ subject: "clerk_lh", name: "Lender H" });
    const borrower = t.withIdentity({ subject: "clerk_bh", name: "Borrower H" });
    const lenderDoc = await lender.mutation(api.users.syncCurrentUser, {});
    const borrowerDoc = await borrower.mutation(api.users.syncCurrentUser, {});

    const toolId = await lender.mutation(api.tools.create, {
      name: "Torque Wrench",
      category: "power_tools",
      condition: "good",
      description: "1/2 inch drive",
    });

    // Seed an overdue approved loan directly
    const overdueLoanId = await t.run(async (ctx) => {
      return await ctx.db.insert("loans", {
        toolId,
        lenderId: lenderDoc._id,
        borrowerId: borrowerDoc._id,
        startDate: twoDaysAgo,
        endDate: yesterday,
        status: "approved",
        createdAt: Date.now() - 200_000,
        updatedAt: Date.now() - 200_000,
      });
    });

    // 1. Unsigned request -> 401
    const unsignedRes = await t.fetch("/api/n8n/overdue-loans", {
      method: "POST",
      body: JSON.stringify({ source: "test" }),
    });
    expect(unsignedRes.status).toBe(401);

    // 2. Valid signed request -> 200 with overdue loan
    const overdueBody = JSON.stringify({ source: "n8n-cron", asOfDate: today });
    const signedOverdue = await signRequest({
      secret: INBOUND_SECRET,
      method: "POST",
      pathname: "/api/n8n/overdue-loans",
      rawBody: overdueBody,
    });
    const overdueRes = await t.fetch("/api/n8n/overdue-loans", {
      method: "POST",
      headers: { "content-type": "application/json", ...signedOverdue.headers },
      body: overdueBody,
    });
    expect(overdueRes.status).toBe(200);
    const overdueData = (await overdueRes.json()) as {
      asOfDate: string;
      loans: Array<{ loanId: string; idempotencyKey: string }>;
    };
    expect(overdueData.loans).toHaveLength(1);
    expect(overdueData.loans[0]?.loanId).toBe(overdueLoanId);

    // 3. Exact replay of the same signed request -> 401 replay_detected
    const replayRes = await t.fetch("/api/n8n/overdue-loans", {
      method: "POST",
      headers: { "content-type": "application/json", ...signedOverdue.headers },
      body: overdueBody,
    });
    expect(replayRes.status).toBe(401);
    const replayJson = (await replayRes.json()) as { error: string };
    expect(replayJson.error).toBe("replay_detected");

    // 4. Invalid Zod payload with valid signature -> 400
    const badBody = JSON.stringify({ unexpectedField: true });
    const signedBad = await signRequest({
      secret: INBOUND_SECRET,
      method: "POST",
      pathname: "/api/n8n/automation-events",
      rawBody: badBody,
    });
    const badRes = await t.fetch("/api/n8n/automation-events", {
      method: "POST",
      headers: { "content-type": "application/json", ...signedBad.headers },
      body: badBody,
    });
    expect(badRes.status).toBe(400);

    // 5. Failed attempt write-back -> 201 recorded
    const idempotencyKey = overdueData.loans[0]!.idempotencyKey;
    const failedBody = JSON.stringify({
      idempotencyKey,
      loanId: overdueLoanId,
      eventType: "overdue_reminder_sent",
      status: "failed",
      summary: "Temporary notification error",
    });
    const signedFailed = await signRequest({
      secret: INBOUND_SECRET,
      method: "POST",
      pathname: "/api/n8n/automation-events",
      rawBody: failedBody,
    });
    const failedRes = await t.fetch("/api/n8n/automation-events", {
      method: "POST",
      headers: { "content-type": "application/json", ...signedFailed.headers },
      body: failedBody,
    });
    expect(failedRes.status).toBe(201);

    // 6. Retry recovery: failed -> delivered upgrades cleanly (200 updated)
    const deliveredBody = JSON.stringify({
      idempotencyKey,
      loanId: overdueLoanId,
      eventType: "overdue_reminder_sent",
      status: "delivered",
      summary: "Overdue reminder sent to Borrower H",
    });
    const signedDelivered = await signRequest({
      secret: INBOUND_SECRET,
      method: "POST",
      pathname: "/api/n8n/automation-events",
      rawBody: deliveredBody,
    });
    const deliveredRes = await t.fetch("/api/n8n/automation-events", {
      method: "POST",
      headers: { "content-type": "application/json", ...signedDelivered.headers },
      body: deliveredBody,
    });
    expect(deliveredRes.status).toBe(200);
    expect((await deliveredRes.json()).status).toBe("updated");

    // 7. Duplicate delivered write-back -> 200 duplicate (no second row!)
    const signedDup = await signRequest({
      secret: INBOUND_SECRET,
      method: "POST",
      pathname: "/api/n8n/automation-events",
      rawBody: deliveredBody,
    });
    const dupRes = await t.fetch("/api/n8n/automation-events", {
      method: "POST",
      headers: { "content-type": "application/json", ...signedDup.headers },
      body: deliveredBody,
    });
    expect(dupRes.status).toBe(200);
    expect((await dupRes.json()).status).toBe("duplicate");

    // 8. Second call to /api/n8n/overdue-loans pre-filters already-reminded loan (zero double-send!)
    const signedOverdue2 = await signRequest({
      secret: INBOUND_SECRET,
      method: "POST",
      pathname: "/api/n8n/overdue-loans",
      rawBody: overdueBody,
    });
    const overdueRes2 = await t.fetch("/api/n8n/overdue-loans", {
      method: "POST",
      headers: { "content-type": "application/json", ...signedOverdue2.headers },
      body: overdueBody,
    });
    expect(overdueRes2.status).toBe(200);
    const overdueData2 = (await overdueRes2.json()) as { loans: unknown[] };
    expect(overdueData2.loans).toHaveLength(0);

    // 9. Workflow-level error without loanId succeeds (201)
    const wfErrorBody = JSON.stringify({
      idempotencyKey: "workflow-error:exec-999",
      eventType: "workflow_error",
      status: "failed",
      summary: "Daily overdue workflow failed at fetch step",
    });
    const signedWfError = await signRequest({
      secret: INBOUND_SECRET,
      method: "POST",
      pathname: "/api/n8n/automation-events",
      rawBody: wfErrorBody,
    });
    const wfErrorRes = await t.fetch("/api/n8n/automation-events", {
      method: "POST",
      headers: { "content-type": "application/json", ...signedWfError.headers },
      body: wfErrorBody,
    });
    expect(wfErrorRes.status).toBe(201);

    // 10. >160-char URL-containing summary is sanitized (not 400-rejected!)
    const longErrorSummary =
      "Failed calling https://internal.secret.local/hook?key=12345 " +
      "detail ".repeat(40);
    const longSummaryBody = JSON.stringify({
      idempotencyKey: "workflow-error:exec-long-summary",
      eventType: "workflow_error",
      status: "failed",
      summary: longErrorSummary,
    });
    const signedLongSummary = await signRequest({
      secret: INBOUND_SECRET,
      method: "POST",
      pathname: "/api/n8n/automation-events",
      rawBody: longSummaryBody,
    });
    const longSummaryRes = await t.fetch("/api/n8n/automation-events", {
      method: "POST",
      headers: { "content-type": "application/json", ...signedLongSummary.headers },
      body: longSummaryBody,
    });
    expect(longSummaryRes.status).toBe(201);

    // 11. Malformed JSON -> 400 invalid_json, invalid loanId -> 400, cross-endpoint replay -> 401
    const malformedBody = "{not-json";
    const signedMalformed = await signRequest({
      secret: INBOUND_SECRET,
      method: "POST",
      pathname: "/api/n8n/automation-events",
      rawBody: malformedBody,
    });
    const malformedRes = await t.fetch("/api/n8n/automation-events", {
      method: "POST",
      headers: { "content-type": "application/json", ...signedMalformed.headers },
      body: malformedBody,
    });
    expect(malformedRes.status).toBe(400);

    const invalidLoanBody = JSON.stringify({
      idempotencyKey: "bad-loan-id-key",
      loanId: "not-a-valid-convex-id",
      eventType: "overdue_reminder_sent",
      status: "delivered",
      summary: "Reminder sent",
    });
    const signedInvalidLoan = await signRequest({
      secret: INBOUND_SECRET,
      method: "POST",
      pathname: "/api/n8n/automation-events",
      rawBody: invalidLoanBody,
    });
    const invalidLoanRes = await t.fetch("/api/n8n/automation-events", {
      method: "POST",
      headers: { "content-type": "application/json", ...signedInvalidLoan.headers },
      body: invalidLoanBody,
    });
    expect(invalidLoanRes.status).toBe(400);

    // Cross-endpoint signature replay -> 401
    const signedForOverdue = await signRequest({
      secret: INBOUND_SECRET,
      method: "POST",
      pathname: "/api/n8n/overdue-loans",
      rawBody: invalidLoanBody,
    });
    const crossEndpointRes = await t.fetch("/api/n8n/automation-events", {
      method: "POST",
      headers: { "content-type": "application/json", ...signedForOverdue.headers },
      body: invalidLoanBody,
    });
    expect(crossEndpointRes.status).toBe(401);

    // 12. Advance time past nonce expiry and assert purge actually deletes nonces
    vi.advanceTimersByTime(400_000);
    const purged = await t.mutation(
      internal.automationEvents.purgeExpiredNoncesInternal,
      {},
    );
    expect(purged.deleted).toBeGreaterThan(0);
  });

  it("blocks overdue double-booking, expired approvals, duplicate pending spam, and revokes admin role", async () => {
    const t = convexTest(schema, modules);
    const today = getTodayUtc();
    const yesterday = addDays(today, -1);
    const twoDaysAgo = addDays(today, -2);
    const tomorrow = addDays(today, 1);
    const nextWeek = addDays(today, 7);
    const nextWeekEnd = addDays(today, 9);

    const lender = t.withIdentity({ subject: "clerk_adv_l", name: "Lender Adv" });
    const b1 = t.withIdentity({ subject: "clerk_adv_b1", name: "Borrower 1" });
    const b2 = t.withIdentity({ subject: "clerk_adv_b2", name: "Borrower 2" });
    const admin = t.withIdentity({ subject: "clerk_admin_1", name: "Admin" });

    const lenderDoc = await lender.mutation(api.users.syncCurrentUser, {});
    const b1Doc = await b1.mutation(api.users.syncCurrentUser, {});
    await b2.mutation(api.users.syncCurrentUser, {});
    const adminDoc = await admin.mutation(api.users.syncCurrentUser, {});
    expect(adminDoc.role).toBe("admin");

    // Admin list users works for admin
    const allUsers = await admin.query(api.users.adminListUsers, {});
    expect(allUsers.length).toBeGreaterThanOrEqual(4);

    // Removing clerk_admin_1 from ADMIN_CLERK_IDS revokes admin role on sync
    vi.stubEnv("ADMIN_CLERK_IDS", "clerk_other_admin");
    const demoted = await admin.mutation(api.users.syncCurrentUser, {});
    expect(demoted.role).toBe("user");
    await expect(admin.query(api.users.adminListUsers, {})).rejects.toThrow(
      "Admin access required",
    );
    vi.stubEnv("ADMIN_CLERK_IDS", "clerk_admin_1");
    await admin.mutation(api.users.syncCurrentUser, {});

    // Create + update + listMine
    const toolId = await lender.mutation(api.tools.create, {
      name: "Miter Saw",
      category: "power_tools",
      condition: "good",
      description: "10-inch saw",
    });
    await lender.mutation(api.tools.update, {
      toolId,
      name: "Compound Miter Saw",
      category: "power_tools",
      condition: "like_new",
      description: "Updated description",
    });
    const mine = await lender.query(api.tools.listMine, {});
    expect(mine?.[0]?.name).toBe("Compound Miter Saw");

    // Duplicate pending request from same borrower on overlapping dates is blocked
    const req1 = await b1.mutation(api.loans.requestBorrow, {
      toolId,
      startDate: nextWeek,
      endDate: nextWeekEnd,
    });
    await expect(
      b1.mutation(api.loans.requestBorrow, {
        toolId,
        startDate: nextWeek,
        endDate: nextWeekEnd,
      }),
    ).rejects.toThrow("already have a pending request");

    // Borrower cancels pending request cleanly
    await b1.mutation(api.loans.cancel, { loanId: req1 });

    // Seed an expired pending loan -> lender cannot approve it
    const expiredPendingId = await t.run(async (ctx) => {
      return await ctx.db.insert("loans", {
        toolId,
        lenderId: lenderDoc._id,
        borrowerId: b1Doc._id,
        startDate: twoDaysAgo,
        endDate: yesterday,
        status: "pending",
        createdAt: Date.now() - 200_000,
        updatedAt: Date.now() - 200_000,
      });
    });
    await expect(
      lender.mutation(api.loans.respond, {
        loanId: expiredPendingId,
        action: "approve",
      }),
    ).rejects.toThrow("expired");

    // Seed an unreturned overdue approved loan -> blocks new current request!
    const overdueApprovedId = await t.run(async (ctx) => {
      return await ctx.db.insert("loans", {
        toolId,
        lenderId: lenderDoc._id,
        borrowerId: b1Doc._id,
        startDate: twoDaysAgo,
        endDate: yesterday,
        status: "approved",
        createdAt: Date.now() - 200_000,
        updatedAt: Date.now() - 200_000,
      });
    });

    await expect(
      b2.mutation(api.loans.requestBorrow, {
        toolId,
        startDate: today,
        endDate: tomorrow,
      }),
    ).rejects.toThrow("overlap");

    // Borrower cannot markReturned; admin CAN markReturned
    await expect(
      b1.mutation(api.loans.markReturned, { loanId: overdueApprovedId }),
    ).rejects.toThrow("lender or an admin");
    await admin.mutation(api.loans.markReturned, { loanId: overdueApprovedId });

    // Future approved loan is declined when admin removes tool
    const futureReq = await b2.mutation(api.loans.requestBorrow, {
      toolId,
      startDate: nextWeek,
      endDate: nextWeekEnd,
    });
    await lender.mutation(api.loans.respond, {
      loanId: futureReq,
      action: "approve",
    });
    const adminRemoval = await admin.mutation(api.tools.adminRemove, { toolId });
    expect(adminRemoval.declinedFutureApprovedCount).toBe(1);
  });
});
