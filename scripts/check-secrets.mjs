import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const SCAN_DIRS = ["src", "convex", "n8n", "scripts"];
const SCAN_FILES = ["docker-compose.yml", ".env.example", "README.md", "package.json", "next.config.ts"];

const SECRET_PATTERNS = [
  { name: "Clerk secret key", regex: /\bsk_(?:live|test)_[A-Za-z0-9]{16,}\b/ },
  { name: "Clerk publishable key", regex: /\bpk_(?:live|test)_[A-Za-z0-9]{16,}\b/ },
  { name: "Webhook secret literal", regex: /\bwhsec_[A-Za-z0-9+/=]{16,}\b/ },
  { name: "JWT literal", regex: /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/ },
  { name: "Hardcoded Bearer token", regex: /\bBearer\s+[A-Za-z0-9._-]{20,}\b/ },
  { name: "64-char hex secret literal", regex: /["'=:]([0-9a-f]{64})(?:["'\s,}]|$)/i },
];

const findings = [];

function walk(dir) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === ".next" || entry.name === ".git") {
      continue;
    }
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full);
    } else if (entry.isFile()) {
      scanFile(full);
    }
  }
}

function scanFile(filePath) {
  const rel = path.relative(ROOT, filePath).replace(/\\/g, "/");
  if (rel === "scripts/check-secrets.mjs") return;
  const content = fs.readFileSync(filePath, "utf8");
  for (const pattern of SECRET_PATTERNS) {
    if (pattern.regex.test(content)) {
      findings.push(`${rel}: matched ${pattern.name}`);
    }
  }
}

for (const d of SCAN_DIRS) walk(path.join(ROOT, d));
for (const f of SCAN_FILES) {
  const full = path.join(ROOT, f);
  if (fs.existsSync(full)) scanFile(full);
}

// Dynamically validate all exported n8n workflow JSONs
const workflowsDir = path.join(ROOT, "n8n", "workflows");
const workflowFiles = fs.existsSync(workflowsDir)
  ? fs
      .readdirSync(workflowsDir)
      .filter((f) => f.endsWith(".json"))
      .map((f) => path.join("n8n", "workflows", f).replace(/\\/g, "/"))
  : [];

if (workflowFiles.length < 3) {
  findings.push(`Expected at least 3 n8n workflow JSONs, found ${workflowFiles.length}`);
}

for (const rel of workflowFiles) {
  const full = path.join(ROOT, rel);
  const parsed = JSON.parse(fs.readFileSync(full, "utf8"));
  if (!Array.isArray(parsed.nodes) || parsed.nodes.length === 0) {
    findings.push(`${rel}: missing nodes array`);
    continue;
  }

  const nodeNames = new Set(parsed.nodes.map((n) => n.name));

  for (const node of parsed.nodes) {
    if (node.credentials && Object.keys(node.credentials).length > 0) {
      findings.push(`${rel}: node "${node.name}" contains exported credentials reference`);
    }
    if (node.type === "n8n-nodes-base.crypto") {
      const secretExpr = String(node.parameters?.secret ?? "");
      if (!secretExpr.startsWith("={{")) {
        findings.push(`${rel}: Crypto node "${node.name}" has non-expression/hardcoded secret`);
      }
    }
    if (node.type === "n8n-nodes-base.httpRequest") {
      if (node.retryOnFail !== true) {
        findings.push(`${rel}: HTTP node "${node.name}" missing retryOnFail: true`);
      }
      if (!node.parameters?.options?.timeout) {
        findings.push(`${rel}: HTTP node "${node.name}" missing options.timeout`);
      }
    }
    if (node.type === "n8n-nodes-base.webhook" && node.parameters?.options?.rawBody !== true) {
      findings.push(`${rel}: Webhook node "${node.name}" missing options.rawBody: true`);
    }
  }

  // Verify every connection target resolves to a real node name
  for (const [src, conn] of Object.entries(parsed.connections ?? {})) {
    if (!nodeNames.has(src)) {
      findings.push(`${rel}: connection source "${src}" does not match any node`);
    }
    for (const branch of conn.main ?? []) {
      for (const edge of branch ?? []) {
        if (!nodeNames.has(edge.node)) {
          findings.push(`${rel}: connection target "${edge.node}" from "${src}" does not exist`);
        }
      }
    }
  }
}

if (findings.length > 0) {
  console.error("Secret hygiene / workflow validation FAILED:");
  for (const f of findings) console.error("  -", f);
  process.exit(1);
}

console.log(`Secret hygiene & n8n workflow validation PASSED (0 leaks, ${workflowFiles.length} valid workflows).`);
