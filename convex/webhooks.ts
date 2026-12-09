import { v } from "convex/values";
import { internal } from "./_generated/api";
import { internalAction } from "./_generated/server";
import { loanStatusValidator } from "./schema";
import { MIN_SECRET_LENGTH, signRequest } from "./lib/hmac";

const MAX_ATTEMPTS = 2;

export const notifyRequestEvent = internalAction({
  args: {
    eventId: v.string(),
    loanId: v.id("loans"),
    eventType: v.union(
      v.literal("request_created"),
      v.literal("request_status_changed"),
    ),
    status: loanStatusValidator,
    toolName: v.string(),
    startDate: v.string(),
    endDate: v.string(),
    recipientName: v.string(),
  },
  handler: async (ctx, args) => {
    const webhookUrl = process.env.N8N_WEBHOOK_URL?.trim();
    const secret = process.env.CONVEX_TO_N8N_SECRET?.trim();
    const idempotencyKey = `notify:${args.eventId}`;

    if (!webhookUrl) {
      return { delivered: false, skipped: true, reason: "webhook_url_unset" };
    }

    if (!secret || secret.length < MIN_SECRET_LENGTH) {
      await ctx.runMutation(internal.automationEvents.recordEventInternal, {
        idempotencyKey,
        loanId: args.loanId,
        eventType: "request_notification_sent",
        status: "failed",
        summary: "Notification delivery temporarily unavailable",
      });
      return { delivered: false, skipped: false, reason: "secret_misconfigured" };
    }

    let parsedUrl: URL;
    try {
      parsedUrl = new URL(webhookUrl);
      if (parsedUrl.protocol !== "https:" && parsedUrl.protocol !== "http:") {
        throw new Error("Unsupported protocol");
      }
    } catch {
      await ctx.runMutation(internal.automationEvents.recordEventInternal, {
        idempotencyKey,
        loanId: args.loanId,
        eventType: "request_notification_sent",
        status: "failed",
        summary: "Notification delivery temporarily unavailable",
      });
      return { delivered: false, skipped: false, reason: "invalid_url" };
    }

    // Minimal payload only: no emails, no descriptions, no user dumps
    const rawBody = JSON.stringify({
      eventId: args.eventId,
      loanId: args.loanId,
      eventType: args.eventType,
      status: args.status,
      toolName: args.toolName,
      startDate: args.startDate,
      endDate: args.endDate,
      recipientName: args.recipientName,
    });

    let lastStatus: number | undefined;
    let lastReason = "network_error";

    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
      const signed = await signRequest({
        secret,
        method: "POST",
        pathname: parsedUrl.pathname,
        rawBody,
      });

      try {
        const response = await fetch(webhookUrl, {
          method: "POST",
          redirect: "error",
          headers: {
            "content-type": "application/json",
            ...signed.headers,
          },
          body: rawBody,
          signal: AbortSignal.timeout(10_000),
        });

        if (response.ok) {
          return { delivered: true, skipped: false, status: response.status };
        }

        lastStatus = response.status;
        lastReason = `http_${response.status}`;

        // Do not retry 4xx caller/auth errors
        if (response.status >= 400 && response.status < 500) {
          break;
        }
      } catch {
        lastStatus = undefined;
        lastReason = "network_error";
      }
    }

    await ctx.runMutation(internal.automationEvents.recordEventInternal, {
      idempotencyKey,
      loanId: args.loanId,
      eventType: "request_notification_sent",
      status: "failed",
      summary: lastStatus
        ? `Notification webhook returned HTTP ${lastStatus}`
        : "Notification webhook unreachable or timed out",
    });

    return {
      delivered: false,
      skipped: false,
      status: lastStatus,
      reason: lastReason,
    };
  },
});
