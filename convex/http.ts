import { httpRouter } from "convex/server";
import { internal } from "./_generated/api";
import { httpAction, type ActionCtx } from "./_generated/server";
import {
  HEADER_NONCE,
  HEADER_SIGNATURE,
  HEADER_TIMESTAMP,
  MAX_PAST_SKEW_SECONDS,
  verifySignedRequest,
} from "./lib/hmac";
import {
  automationEventWritebackSchema,
  overdueLoansRequestSchema,
} from "./lib/schemas";

const http = httpRouter();

function jsonResponse(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

const MAX_BODY_BYTES = 64 * 1024;

async function authenticateInboundN8nRequest(
  ctx: ActionCtx,
  request: Request,
  expectedPath: string,
): Promise<
  | { ok: true; rawBody: string }
  | { ok: false; response: Response }
> {
  const signatureHeader = request.headers.get(HEADER_SIGNATURE);
  const timestampHeader = request.headers.get(HEADER_TIMESTAMP);
  const nonceHeader = request.headers.get(HEADER_NONCE);

  if (!signatureHeader || !timestampHeader || !nonceHeader) {
    return {
      ok: false,
      response: jsonResponse(
        {
          error: "missing_headers",
          message: "Missing required authentication headers",
        },
        401,
      ),
    };
  }

  const contentLength = request.headers.get("content-length");
  if (contentLength && Number(contentLength) > MAX_BODY_BYTES) {
    return {
      ok: false,
      response: jsonResponse(
        { error: "payload_too_large", message: "Request body exceeds 64 KB limit" },
        413,
      ),
    };
  }

  const rawBody = await request.text();
  if (new TextEncoder().encode(rawBody).length > MAX_BODY_BYTES) {
    return {
      ok: false,
      response: jsonResponse(
        { error: "payload_too_large", message: "Request body exceeds 64 KB limit" },
        413,
      ),
    };
  }

  const verification = await verifySignedRequest({
    secret: process.env.N8N_TO_CONVEX_SECRET,
    method: request.method,
    pathname: expectedPath,
    rawBody,
    signatureHeader,
    timestampHeader,
    nonceHeader,
  });

  if (!verification.ok) {
    return {
      ok: false,
      response: jsonResponse(
        { error: verification.code, message: verification.message },
        verification.status,
      ),
    };
  }

  const nonceResult = await ctx.runMutation(
    internal.automationEvents.consumeNonceInternal,
    {
      nonce: verification.nonce,
      expiresAt: Date.now() + (MAX_PAST_SKEW_SECONDS + 60) * 1000,
    },
  );

  if (!nonceResult.ok) {
    return {
      ok: false,
      response: jsonResponse(
        { error: "replay_detected", message: "Nonce has already been used" },
        401,
      ),
    };
  }

  return { ok: true, rawBody };
}

http.route({
  path: "/api/n8n/overdue-loans",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const auth = await authenticateInboundN8nRequest(
      ctx,
      request,
      "/api/n8n/overdue-loans",
    );
    if (!auth.ok) return auth.response;

    let parsedJson: unknown;
    try {
      parsedJson = auth.rawBody.trim().length === 0 ? {} : JSON.parse(auth.rawBody);
    } catch {
      return jsonResponse(
        { error: "invalid_json", message: "Request body must be valid JSON" },
        400,
      );
    }

    const validated = overdueLoansRequestSchema.safeParse(parsedJson);
    if (!validated.success) {
      return jsonResponse(
        {
          error: "validation_error",
          message: validated.error.issues[0]?.message ?? "Invalid request body",
        },
        400,
      );
    }

    const result = await ctx.runQuery(
      internal.automationEvents.getOverdueLoansInternal,
      { asOfDate: validated.data.asOfDate },
    );

    return jsonResponse(result, 200);
  }),
});

http.route({
  path: "/api/n8n/automation-events",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const auth = await authenticateInboundN8nRequest(
      ctx,
      request,
      "/api/n8n/automation-events",
    );
    if (!auth.ok) return auth.response;

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(auth.rawBody);
    } catch {
      return jsonResponse(
        { error: "invalid_json", message: "Request body must be valid JSON" },
        400,
      );
    }

    const validated = automationEventWritebackSchema.safeParse(parsedJson);
    if (!validated.success) {
      return jsonResponse(
        {
          error: "validation_error",
          message: validated.error.issues[0]?.message ?? "Invalid request body",
        },
        400,
      );
    }

    const result = await ctx.runMutation(
      internal.automationEvents.recordEventInternal,
      validated.data,
    );

    switch (result.outcome) {
      case "recorded":
        return jsonResponse(
          { status: "recorded", eventId: result.eventId },
          201,
        );
      case "duplicate":
        return jsonResponse(
          { status: "duplicate", eventId: result.eventId },
          200,
        );
      case "updated":
        return jsonResponse(
          { status: "updated", eventId: result.eventId },
          200,
        );
      case "invalid_loan_id":
        return jsonResponse(
          { error: "invalid_loan_id", message: "Malformed loanId" },
          400,
        );
      case "loan_not_found":
        return jsonResponse(
          { error: "not_found", message: "Referenced loan does not exist" },
          404,
        );
      default: {
        const _exhaustive: never = result;
        return _exhaustive;
      }
    }
  }),
});

export default http;
