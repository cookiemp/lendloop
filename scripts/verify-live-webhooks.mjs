import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

function loadEnvLocal() {
  const envPath = path.join(process.cwd(), ".env.local");
  const env = { ...process.env };
  if (fs.existsSync(envPath)) {
    for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
      const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
      if (m && !env[m[1]]) {
        env[m[1]] = m[2].trim();
      }
    }
  }
  return env;
}

function sign(secret, method, pathname, rawBody, timestamp, nonce) {
  const canonical = `${timestamp}.${nonce}.${method.toUpperCase()}.${pathname}.${rawBody}`;
  const hex = crypto.createHmac("sha256", secret).update(canonical).digest("hex");
  return {
    "content-type": "application/json",
    "x-signature-256": `sha256=${hex}`,
    "x-timestamp": timestamp,
    "x-nonce": nonce,
  };
}

function assert(cond, msg) {
  if (!cond) {
    console.error(`FAIL: ${msg}`);
    process.exit(1);
  }
  console.log(`PASS: ${msg}`);
}

async function main() {
  const env = loadEnvLocal();
  const convexSite = (env.CONVEX_SITE_URL || "").replace(/\/$/, "");
  const n8nToConvexSecret = (env.N8N_TO_CONVEX_SECRET || "").trim();
  const convexToN8nSecret = (env.CONVEX_TO_N8N_SECRET || "").trim();
  const n8nWebhookUrl = (env.N8N_WEBHOOK_URL || "").trim();

  if (!convexSite || !n8nToConvexSecret) {
    console.error("Missing CONVEX_SITE_URL or N8N_TO_CONVEX_SECRET in .env.local");
    process.exit(1);
  }

  console.log(`\n--- Testing live Convex HTTP Actions (${convexSite}) ---`);

  // 1. Unsigned -> 401
  const unsigned = await fetch(`${convexSite}/api/n8n/overdue-loans`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ source: "verify-script" }),
  });
  assert(unsigned.status === 401, `Unsigned /api/n8n/overdue-loans rejected (${unsigned.status})`);

  // 2. Valid signed -> 200
  const body = JSON.stringify({ source: "verify-script" });
  const ts = String(Math.floor(Date.now() / 1000));
  const nonce = `live_${Date.now()}_${crypto.randomBytes(6).toString("hex")}`;
  const headers = sign(n8nToConvexSecret, "POST", "/api/n8n/overdue-loans", body, ts, nonce);

  const valid = await fetch(`${convexSite}/api/n8n/overdue-loans`, {
    method: "POST",
    headers,
    body,
  });
  assert(valid.status === 200, `Signed /api/n8n/overdue-loans accepted (${valid.status})`);
  const overduePayload = await valid.json();
  assert(Array.isArray(overduePayload.loans), "Response contains loans array");

  // 3. Replay exact same signed request -> 401 replay_detected
  const replay = await fetch(`${convexSite}/api/n8n/overdue-loans`, {
    method: "POST",
    headers,
    body,
  });
  assert(replay.status === 401, `Replayed nonce rejected (${replay.status})`);

  // 4. Optional live n8n webhook test if N8N_WEBHOOK_URL is set
  if (n8nWebhookUrl && convexToN8nSecret) {
    console.log(`\n--- Testing live n8n Request Notification Webhook ---`);
    const u = new URL(n8nWebhookUrl);
    const badRes = await fetch(n8nWebhookUrl, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ test: true }),
    });
    assert(badRes.status === 401, `Unsigned n8n webhook rejected (${badRes.status})`);

    const expiredTs = String(Math.floor(Date.now() / 1000) - 600);
    const expiredBody = JSON.stringify({
      eventId: "verify-expired",
      loanId: "fake",
      eventType: "request_created",
      status: "pending",
      toolName: "Drill",
      startDate: "2026-12-08",
      endDate: "2026-12-09",
      recipientName: "Test",
    });
    const expHeaders = sign(
      convexToN8nSecret,
      "POST",
      u.pathname,
      expiredBody,
      expiredTs,
      `exp_${crypto.randomBytes(6).toString("hex")}`,
    );
    const expRes = await fetch(n8nWebhookUrl, {
      method: "POST",
      headers: expHeaders,
      body: expiredBody,
    });
    assert(expRes.status === 401, `Expired timestamp rejected by n8n (${expRes.status})`);
  } else {
    console.log("\n(Skipping live n8n webhook check: N8N_WEBHOOK_URL not set yet.)");
  }

  console.log("\nAll live webhook security checks PASSED.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
