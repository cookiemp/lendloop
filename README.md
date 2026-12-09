# LendLoop — Community Tool Lending Platform

**Borrow what you need. Lend what you don't.**

LendLoop is a privacy-first neighborhood tool library built with **Next.js (App Router) + TypeScript**, **Clerk**, **Convex**, and **n8n**. It demonstrates strict server-side data minimization, server-enforced RBAC, bidirectional HMAC-SHA256 webhook authentication with replay protection, and idempotent automation workflows.

---

## 1. System Architecture & Data Flow

```mermaid
flowchart LR
    U["Browser (Next.js App Router)"] -->|"Clerk JWT"| C["Convex Backend"]
    U -.->|"Public Query: {_id, name, category} only"| C
    C -->|"Signed POST (HMAC-SHA256 + Timestamp + Nonce)\nCONVEX_TO_N8N_SECRET"| N1["n8n: 01 Request Notification"]
    N2["n8n: 02 Daily Overdue Reminders"] -->|"Signed POST /api/n8n/overdue-loans\nN8N_TO_CONVEX_SECRET"| C
    N1 -->|"Signed POST /api/n8n/automation-events"| C
    N2 -->|"Signed POST /api/n8n/automation-events"| C
    N1 -.->|"On Unhandled / Upstream Failure"| N3["n8n: 03 Error Workflow"]
    N2 -.->|"On Unhandled Failure"| N3
```

### Core Components
- **Frontend (`src/`):** Minimal Next.js 15 App Router UI with Tailwind CSS and Clerk authentication (`@clerk/nextjs` + `ConvexProviderWithClerk`).
- **Backend (`convex/`):** Convex schema, queries, mutations, internal actions, HTTP actions, and hourly nonce-cleanup cron.
- **Automations (`n8n/workflows/`):** Three secret-free exported workflows:
  1. `01-request-notification.json` — Receives signed Convex borrow-request events, verifies raw-body HMAC + timestamp window, logs a minimal notification, and writes back an idempotent `automationEvents` record.
  2. `02-daily-overdue-reminders.json` — Runs daily at `09:00 UTC` (plus Manual Trigger), queries Convex for unreminded overdue loans, logs minimal borrower reminders, and writes back deterministic `overdue:${loanId}:${YYYY-MM-DD}` records.
  3. `03-error-workflow.json` — Dedicated Error Trigger workflow that redacts URLs/signatures and logs structured non-PII failure alerts visibly so errors never fail silently.

---

## 2. Security & Data-Minimization Decisions

1. **True Data Minimization (Wire-Level, Not UI Hiding):**
   - `tools.listPublic` (unauthenticated) returns only active, non-borrowed tools and explicitly projects strictly `{ _id, name, category }`. No `ownerId`, `_creationTime`, `description`, `condition`, or user metadata ever crosses the wire to unauthenticated clients.
   - Because notifications use structured minimal logs by default, **zero user email addresses are stored in Convex**.
2. **Server-Side RBAC & Ownership Enforcement (`convex/lib/auth.ts`):**
   - Client-supplied `userId` or `role` arguments are never trusted. Every protected query and mutation derives caller identity from `ctx.auth.getUserIdentity()` mapped to Convex `users`.
   - Regular `user` accounts can edit/remove only their own listings and act only on loans involving their own tools or borrowing.
   - `admin` accounts (configured via immutable `ADMIN_CLERK_IDS` or internal `users:setRole`) can remove any listing, view all community loans, mark loans returned, and toggle **Trusted Lender** status.
3. **Consistent Loan & Availability State Machine (`convex/lib/loanRules.ts`):**
   - `tools.status` models listing lifecycle (`"active" | "archived"`) only; current borrowed state is derived dynamically from `loans` (`status === "approved" && startDate <= todayUtc`), preventing future bookings from hiding currently available tools or desyncing on return.
   - Unreturned overdue loans continue blocking overlapping bookings until marked returned.
   - Tool removal uses soft-archiving so historical loans and automation activity never crash on dangling foreign keys, while atomically declining pending requests (and future unstarted approved loans on admin removal).
4. **Bidirectional HMAC-SHA256 & Replay Protection (`convex/lib/hmac.ts`):**
   - Separate directional signing keys (`CONVEX_TO_N8N_SECRET` and `N8N_TO_CONVEX_SECRET`, minimum 32 chars, fail-closed `500` if misconfigured).
   - Canonical payload binds `${timestamp}.${nonce}.${METHOD}.${pathname}.${rawBody}` (preventing cross-endpoint and reflection replays).
   - Tight skew window (`-300s` to `+30s`), constant-time digest comparison, and a Convex `webhookNonces` table that rejects in-window replays with `401 replay_detected` (purged hourly in bounded batches).
   - Explicit Zod validation (`.strict()`) on all inbound JSON payloads after signature verification, with URL redaction and length bounding on stored event summaries.
5. **Idempotent Write-Backs & Zero-Double-Send Overdue Reminders:**
   - `POST /api/n8n/overdue-loans` pre-filters loans that already have a `"delivered"` `overdue:${loanId}:${asOfDate}` record, preventing duplicate reminders on repeat runs while allowing `"failed" → "delivered"` retry recovery.
   - `POST /api/n8n/automation-events` deduplicates by `idempotencyKey` (`200 duplicate` on repeat `"delivered"` writes).
6. **Zero Hardcoded Secrets:**
   - Exported n8n workflow JSONs reference `{{ $vars.SECRET || $env.SECRET }}` via n8n's native Crypto node — zero literal secrets or exported credential blobs. Verified automatically via `npm run check:secrets`.

---

## 3. Environment Variables

Copy `.env.example` to `.env.local` (never commit `.env` or `.env.local`):

| Variable | Where Set | Purpose |
|---|---|---|
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | `.env.local` / Vercel | Clerk frontend publishable key |
| `CLERK_SECRET_KEY` | `.env.local` / Vercel | Clerk server-side secret key |
| `NEXT_PUBLIC_CONVEX_URL` | `.env.local` / Vercel | Convex deployment client URL |
| `CLERK_JWT_ISSUER_DOMAIN` | Convex Env Vars | Clerk `convex` JWT template issuer URL |
| `ADMIN_CLERK_IDS` | Convex Env Vars | Comma-separated Clerk `user_...` IDs granted `admin` role |
| `CONVEX_TO_N8N_SECRET` | Convex + n8n | 64-char hex HMAC secret for Convex → n8n webhooks |
| `N8N_TO_CONVEX_SECRET` | Convex + n8n | 64-char hex HMAC secret for n8n → Convex HTTP actions |
| `N8N_WEBHOOK_URL` | Convex Env Vars | Full URL to n8n `01-request-notification` webhook |
| `CONVEX_SITE_URL` | n8n Env / Variables | Convex HTTP Actions base URL (`https://<deployment>.convex.site`) |
| `N8N_ENCRYPTION_KEY` | Docker `.env` | 32+ char hex key for self-hosted n8n credential encryption |

Generate strong secrets locally:
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

---

## 4. Local & Remote Setup

### Step 1: Install Dependencies
```bash
npm install
```

### Step 2: Configure Clerk
1. Create a Clerk application (Consumer, Email + Google).
2. Copy Publishable & Secret keys into `.env.local`.
3. Create a **JWT Template** named `convex` with custom claim `"name": "{{user.full_name}}"` and copy the **Issuer** URL.

### Step 3: Push Convex Backend
```bash
npx convex login
npx convex dev --once
npx convex env set CLERK_JWT_ISSUER_DOMAIN "https://<your-app>.clerk.accounts.dev"
npx convex env set CONVEX_TO_N8N_SECRET "<64-char-hex>"
npx convex env set N8N_TO_CONVEX_SECRET "<different-64-char-hex>"
npx convex env set ADMIN_CLERK_IDS "user_<your-clerk-id>"
```

### Step 4: Run n8n (Choose One Option)

- **Option A — n8n Cloud (Zero Local RAM):**
  1. In n8n Cloud **Settings → Variables**, set `CONVEX_SITE_URL`, `CONVEX_TO_N8N_SECRET`, and `N8N_TO_CONVEX_SECRET`.
  2. Import all 3 JSONs from `n8n/workflows/`.
  3. Activate `03-error-workflow` first, link it in **Workflow Settings → Error Workflow** on `01` and `02`, then activate `01` and `02`.
  4. Copy `01`'s Production Webhook URL into Convex: `npx convex env set N8N_WEBHOOK_URL "<url>"`.

- **Option B — Free Remote Community Edition (Render Free Web Service):**
  - Deploy the official `n8nio/n8n:1.88.0` image on Render's free Web Service (`N8N_PORT=10000`, `N8N_BLOCK_ENV_ACCESS_IN_NODE=false`, `N8N_RUNNERS_ENABLED=false`, plus the secrets above). Note that Render's free tier spins down after 15 minutes of inactivity, so pair with a free external Postgres DB (`DB_TYPE=postgresdb`) for persistence if keeping it live long-term.

- **Option C — Self-Hosted Docker (`docker-compose.yml`):**
  ```bash
  docker compose --env-file .env.local up -d
  ```
  Open `http://localhost:5678`, import the 3 JSONs from `n8n/workflows/`, activate `03-error-workflow`, link it as Error Workflow on `01` and `02`, and activate `01` and `02`. *(If pairing Convex Cloud with local Docker n8n, expose port `5678` via `cloudflared tunnel --url http://localhost:5678` and set `N8N_WEBHOOK_URL` to the HTTPS tunnel URL.)*

### Step 5: Run Next.js
```bash
npm run dev
```

---

## 5. Verification, CI & Test Suite

GitHub Actions (`.github/workflows/ci.yml`) automatically runs strict typechecking, secret-hygiene scanning, all **41 Vitest tests** (pure crypto/domain rules, `convex-test` RBAC/data-minimization/HMAC/nonce-replay/idempotency tests, and React UI tests), and a full production Next.js build on every push.

```bash
# TypeScript strict typecheck
npm run typecheck

# Full Vitest suite (pure crypto/domain unit tests, convex-test RBAC/HTTP/idempotency tests, React UI tests)
npm test

# Secret hygiene & n8n workflow structural validation
npm run check:secrets

# Live Convex Cloud (+ n8n if N8N_WEBHOOK_URL is set) HMAC & replay verification
node scripts/verify-live-webhooks.mjs

# Production Next.js build
npm run build
```

---

## 6. What I Would Change for Production

To align LendLoop with an enterprise AWS production architecture:

- **Frontend & Edge:** Host Next.js behind **AWS CloudFront** + **AWS WAF** for TLS termination, rate limiting, and DDoS/edge protection.
- **Compute & Automations:** Run self-hosted **n8n** on **AWS ECS/Fargate** backed by managed **Amazon RDS (PostgreSQL)** instead of local Docker SQLite; move lightweight webhook ingestion/verification to **AWS Lambda + API Gateway** behind private VPC subnets.
- **Auth & Data:** If migrating off Clerk/Convex for strict enterprise compliance, map auth to **Amazon Cognito** (with MFA and RBAC groups), structured records to **RDS / DynamoDB**, and tool/file uploads to **Amazon S3** encrypted with customer-managed **AWS KMS** keys.
- **Secrets & Auditability:** Move HMAC webhook secrets and API keys into **AWS Secrets Manager** with automatic rotation; enable **AWS CloudTrail** (immutable audit logs to S3) alongside **CloudWatch** + **Sentry / Datadog** for dead-letter and latency alerts.
- **AI / Healthcare Compliance:** Execute an **AWS BAA** via AWS Artifact, route any LLM features through **Amazon Bedrock** with **Bedrock Guardrails** (HIPAA-eligible with CloudTrail intervention logging), and strip PII/PHI before payloads ever hit external n8n webhooks.
