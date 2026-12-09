import cp from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const ENV_PATH = path.join(ROOT, ".env.local");

function loadEnvLocal() {
  const env = { ...process.env };
  if (fs.existsSync(ENV_PATH)) {
    for (const line of fs.readFileSync(ENV_PATH, "utf8").split(/\r?\n/)) {
      const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
      if (m) {
        env[m[1]] = m[2].trim();
      }
    }
  }
  return env;
}

function updateEnvLocal(key, value) {
  let content = fs.existsSync(ENV_PATH) ? fs.readFileSync(ENV_PATH, "utf8") : "";
  const regex = new RegExp(`^${key}=.*$`, "m");
  if (regex.test(content)) {
    content = content.replace(regex, `${key}=${value}`);
  } else {
    content = content.trimEnd() + `\n${key}=${value}\n`;
  }
  fs.writeFileSync(ENV_PATH, content, "utf8");
}

async function n8nFetch(baseUrl, apiKey, endpoint, options = {}) {
  const res = await fetch(`${baseUrl}/api/v1${endpoint}`, {
    ...options,
    headers: {
      "X-N8N-API-KEY": apiKey,
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });
  const text = await res.text();
  let json;
  try {
    json = text ? JSON.parse(text) : {};
  } catch {
    json = { raw: text };
  }
  if (!res.ok) {
    throw new Error(
      `n8n API ${options.method || "GET"} ${endpoint} failed (${res.status}): ${JSON.stringify(json).slice(0, 300)}`,
    );
  }
  return json;
}

async function upsertVariable(baseUrl, apiKey, existingVars, key, value) {
  const found = existingVars.find((v) => v.key === key);
  if (found) {
    await n8nFetch(baseUrl, apiKey, `/variables/${found.id}`, {
      method: "PUT",
      body: JSON.stringify({ key, value }),
    });
    console.log(`Updated n8n variable: ${key}`);
  } else {
    await n8nFetch(baseUrl, apiKey, "/variables", {
      method: "POST",
      body: JSON.stringify({ key, value }),
    });
    console.log(`Created n8n variable: ${key}`);
  }
}

async function upsertWorkflow(
  baseUrl,
  apiKey,
  existingWorkflows,
  workflowPayload,
  { activate = true } = {},
) {
  const found = existingWorkflows.find((w) => w.name === workflowPayload.name);
  let workflowId;
  const payload = {
    name: workflowPayload.name,
    nodes: workflowPayload.nodes,
    connections: workflowPayload.connections,
    settings: workflowPayload.settings || { executionOrder: "v1", timezone: "UTC" },
  };

  if (found) {
    const updated = await n8nFetch(baseUrl, apiKey, `/workflows/${found.id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
    workflowId = updated.id || found.id;
    console.log(`Updated workflow: ${payload.name} (${workflowId})`);
  } else {
    const created = await n8nFetch(baseUrl, apiKey, "/workflows", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    workflowId = created.id;
    console.log(`Created workflow: ${payload.name} (${workflowId})`);
  }

  if (activate) {
    await n8nFetch(baseUrl, apiKey, `/workflows/${workflowId}/activate`, {
      method: "POST",
    });
    console.log(`Activated workflow: ${payload.name} (${workflowId})`);
  }
  return workflowId;
}

async function main() {
  const env = loadEnvLocal();
  const baseUrl = (env.N8N_BASE_URL || "").replace(/\/$/, "");
  const apiKey = (env.N8N_API_KEY || "").trim();
  const convexSiteUrl = (env.CONVEX_SITE_URL || "").replace(/\/$/, "");
  const convexToN8n = (env.CONVEX_TO_N8N_SECRET || "").trim();
  const n8nToConvex = (env.N8N_TO_CONVEX_SECRET || "").trim();

  if (!baseUrl || !apiKey) {
    console.error("Missing N8N_BASE_URL or N8N_API_KEY in .env.local");
    process.exit(1);
  }
  if (!convexSiteUrl || !convexToN8n || !n8nToConvex) {
    console.error("Missing CONVEX_SITE_URL, CONVEX_TO_N8N_SECRET, or N8N_TO_CONVEX_SECRET in .env.local");
    process.exit(1);
  }

  // 1. Upsert n8n Variables
  console.log("Syncing n8n Variables...");
  try {
    const varsRes = await n8nFetch(baseUrl, apiKey, "/variables");
    const existingVars = Array.isArray(varsRes.data) ? varsRes.data : [];
    await upsertVariable(baseUrl, apiKey, existingVars, "CONVEX_SITE_URL", convexSiteUrl);
    await upsertVariable(baseUrl, apiKey, existingVars, "CONVEX_TO_N8N_SECRET", convexToN8n);
    await upsertVariable(baseUrl, apiKey, existingVars, "N8N_TO_CONVEX_SECRET", n8nToConvex);
  } catch (err) {
    console.warn("Note: Could not sync /variables via API (may be Community Edition using env vars):", err.message);
  }

  // 2. Fetch existing workflows for idempotent upsert
  const wfRes = await n8nFetch(baseUrl, apiKey, "/workflows?limit=100");
  const existingWorkflows = Array.isArray(wfRes.data) ? wfRes.data : [];

  // 3. Deploy 03-error-workflow FIRST (Error Trigger workflows do not need /activate in n8n 1.x)
  const wf03 = JSON.parse(
    fs.readFileSync(path.join(ROOT, "n8n", "workflows", "03-error-workflow.json"), "utf8"),
  );
  const errorWorkflowId = await upsertWorkflow(
    baseUrl,
    apiKey,
    existingWorkflows,
    wf03,
    { activate: false },
  );

  // 4. Deploy & activate 01 & 02 with errorWorkflow linked automatically!
  for (const file of [
    "01-request-notification.json",
    "02-daily-overdue-reminders.json",
  ]) {
    const wf = JSON.parse(
      fs.readFileSync(path.join(ROOT, "n8n", "workflows", file), "utf8"),
    );
    wf.settings = {
      ...(wf.settings || {}),
      errorWorkflow: errorWorkflowId,
    };
    await upsertWorkflow(baseUrl, apiKey, existingWorkflows, wf, {
      activate: true,
    });
  }

  // 5. Save N8N_WEBHOOK_URL to .env.local and push to Convex Cloud
  const webhookUrl = `${baseUrl}/webhook/lendloop-request`;
  updateEnvLocal("N8N_WEBHOOK_URL", webhookUrl);
  console.log(`Saved N8N_WEBHOOK_URL=${webhookUrl} to .env.local`);

  const setEnv = cp.spawnSync("npx.cmd", ["convex", "env", "set", "N8N_WEBHOOK_URL", webhookUrl], {
    cwd: ROOT,
    stdio: "inherit",
    shell: true,
  });
  if (setEnv.status !== 0) {
    throw new Error("Failed to set N8N_WEBHOOK_URL on Convex Cloud");
  }
  console.log("Pushed N8N_WEBHOOK_URL to Convex Cloud!");
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
