# LendLoop

Borrow what you need. Lend what you don't.

**Live app:** https://lendloop-rose.vercel.app  
**Repository:** https://github.com/cookiemp/lendloop

LendLoop is a neighborhood tool library built with Next.js (App Router), TypeScript, Clerk, Convex, and n8n. Public visitors see only available tool names and categories. Signed-in members list tools, request borrow date ranges, approve or decline requests on their own listings, and track automated notifications and overdue reminders.

---

## 1. System architecture and data flow

```mermaid
flowchart LR
    U["Browser (Next.js App Router)"] -->|"Clerk JWT"| C["Convex Backend"]
    U -.->|"Public query: _id, name, category only"| C
    C -->|"Signed POST (HMAC-SHA256, timestamp, nonce)\nCONVEX_TO_N8N_SECRET"| N1["n8n: 01 Request Notification"]
    N2["n8n: 02 Daily Overdue Reminders"] -->|"Signed POST /api/n8n/overdue-loans\nN8N_TO_CONVEX_SECRET"| C
    N1 -->|"Signed POST /api/n8n/automation-events"| C
    N2 -->|"Signed POST /api/n8n/automation-events"| C
    N1 -.->|"Unhandled or upstream failure"| N3["n8n: 03 Error Workflow"]
    N2 -.->|"Unhandled failure"| N3
```

The repository splits into three parts:

- **Frontend (`src/`).** Next.js 15 App Router UI with Tailwind CSS and Clerk (`@clerk/nextjs` paired with `ConvexProviderWithClerk`).
- **Backend (`convex/`).** Convex schema, queries, mutations, internal actions, HTTP actions, and an hourly nonce-cleanup cron job.
- **Automations (`n8n/workflows/`).** Three secret-free exported workflow JSON files:
  1. `01-request-notification.json` receives signed Convex borrow-request events, verifies the raw-body HMAC signature and timestamp window, logs a minimal mock notification, and writes an idempotent record back to Convex `automationEvents`.
  2. `02-daily-overdue-reminders.json` runs daily at 09:00 UTC (with a manual trigger for testing), fetches unreminded overdue loans from Convex, logs a minimal reminder per borrower, and writes back deterministic `overdue:<loanId>:<YYYY-MM-DD>` records.
  3. `03-error-workflow.json` listens on an Error Trigger, strips URLs and signatures from error messages, and logs structured non-PII alerts so failed runs never go unnoticed.

---

## 2. Security and data minimization

**Wire-level data minimization.** `tools.listPublic` is an unauthenticated query that returns only active, non-borrowed tools and projects strictly `{ _id, name, category }`. Owner IDs, creation timestamps, conditions, descriptions, and user records never cross the wire to unauthenticated clients. Because notifications default to structured logs, Convex stores zero user email addresses.

**Server-side RBAC.** Convex functions never accept `userId` or `role` from the client. Every protected query and mutation derives caller identity from `ctx.auth.getUserIdentity()` mapped to the Convex `users` table (`convex/lib/auth.ts`). Standard `user` accounts can edit or archive only their own listings and act only on requests involving their own tools or borrowing. `admin` accounts, configured through `ADMIN_CLERK_IDS` or the internal `users:setRole` mutation, can remove any listing, inspect all community loans, mark loans returned, and toggle Trusted Lender status.

**Derived availability and safe archival.** `tools.status` tracks listing lifecycle (`active` or `archived`) only. Current borrowed state is derived from approved loans where `startDate <= todayUtc`, so future bookings do not hide tools available today and unreturned overdue loans continue blocking overlapping bookings until returned. Removing a tool soft-archives it so historical loans and automation events keep valid references, while atomically declining pending requests (and future unstarted approved loans on admin removal).

**Bidirectional HMAC-SHA256 and replay protection.** Outbound and inbound traffic use separate 32+ character secrets (`CONVEX_TO_N8N_SECRET` and `N8N_TO_CONVEX_SECRET`) and fail closed with HTTP 500 if misconfigured. Signatures cover `${timestamp}.${nonce}.${METHOD}.${pathname}.${rawBody}`, which blocks cross-endpoint reflection. Handlers reject timestamps outside `-300s` to `+30s`, compare digests in constant time, and store seen nonces in `webhookNonces` so replays return HTTP 401 `replay_detected`. Inbound JSON payloads pass strict Zod schemas before any database read or write, and stored event summaries strip URLs and cap length at 160 characters.

**Idempotent write-backs.** `POST /api/n8n/overdue-loans` excludes loans that already have a `delivered` `overdue:<loanId>:<asOfDate>` event, preventing duplicate reminders on repeat runs while allowing a prior `failed` attempt to recover to `delivered`. `POST /api/n8n/automation-events` deduplicates by `idempotencyKey` and returns HTTP 200 `duplicate` on repeat `delivered` writes.

**Secret hygiene.** Exported workflow JSON files reference `{{ $vars.SECRET || $env.SECRET }}` inside n8n's native Crypto node and contain zero literal secrets or exported credential objects. `npm run check:secrets` enforces this rule in CI.

---

## 3. Environment variables

Copy `.env.example` to `.env.local` for local runs. Never commit `.env` or `.env.local`.

| Variable | Where set | Purpose |
|---|---|---|
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | `.env.local` / Vercel | Clerk frontend publishable key |
| `CLERK_SECRET_KEY` | `.env.local` / Vercel | Clerk server-side secret key |
| `NEXT_PUBLIC_CONVEX_URL` | `.env.local` / Vercel | Convex deployment client URL |
| `CLERK_JWT_ISSUER_DOMAIN` | Convex env vars | Clerk `convex` JWT template issuer URL |
| `ADMIN_CLERK_IDS` | Convex env vars | Comma-separated Clerk `user_...` IDs granted `admin` role |
| `CONVEX_TO_N8N_SECRET` | Convex and n8n | 64-char hex HMAC secret for Convex to n8n webhooks |
| `N8N_TO_CONVEX_SECRET` | Convex and n8n | 64-char hex HMAC secret for n8n to Convex HTTP actions |
| `N8N_WEBHOOK_URL` | Convex env vars | Full URL to the n8n `01-request-notification` webhook |
| `CONVEX_SITE_URL` | n8n env / variables | Convex HTTP actions base URL (`https://<deployment>.convex.site`) |
| `N8N_ENCRYPTION_KEY` | Docker `.env` | 32+ char hex key for self-hosted n8n encryption |

Generate random 64-character hex secrets with Node:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

---

## 4. Local and remote setup

### 1. Install dependencies

```bash
npm install
```

### 2. Configure Clerk

1. Create a Consumer Clerk application (Email and Google).
2. Copy the publishable and secret keys into `.env.local`.
3. Create a JWT template named `convex` with custom claim `"name": "{{user.full_name}}"` and copy the Issuer URL.

### 3. Deploy the Convex backend

```bash
npx convex login
npx convex dev --once
npx convex env set CLERK_JWT_ISSUER_DOMAIN "https://<your-app>.clerk.accounts.dev"
npx convex env set CONVEX_TO_N8N_SECRET "<64-char-hex>"
npx convex env set N8N_TO_CONVEX_SECRET "<different-64-char-hex>"
npx convex env set ADMIN_CLERK_IDS "user_<your-clerk-id>"
```

### 4. Run n8n

Choose one hosting option:

- **Local Docker (`docker-compose.yml`).** Start n8n with persistent storage:
  ```bash
  docker compose --env-file .env.local up -d
  ```
  Open `http://localhost:5678`, import the three JSON files from `n8n/workflows/`, set `LendLoop - 03 Error Workflow` as the Error Workflow in Settings on `01` and `02`, and activate `01` and `02`. When pairing Convex Cloud with local Docker n8n, expose port `5678` through a tunnel such as `cloudflared tunnel --url http://localhost:5678` and set `N8N_WEBHOOK_URL` to that HTTPS URL.
- **Self-hosted remote Community Edition (Render and PostgreSQL).** Deploy `n8nio/n8n:1.88.0` on Render with `N8N_PORT=10000`, `N8N_BLOCK_ENV_ACCESS_IN_NODE=false`, `N8N_RUNNERS_ENABLED=false`, and a managed PostgreSQL database (`DB_TYPE=postgresdb`, such as Supabase Session Pooler) so workflows and accounts persist across container restarts. Once live, run `npm run n8n:deploy` with `N8N_BASE_URL` and `N8N_API_KEY` in `.env.local` to upload, link, and activate all three workflows automatically.
- **n8n Cloud.** Add `CONVEX_SITE_URL`, `CONVEX_TO_N8N_SECRET`, and `N8N_TO_CONVEX_SECRET` in Workspace Variables, import all three JSON files, link `03` as the Error Workflow on `01` and `02`, activate `01` and `02`, and set `N8N_WEBHOOK_URL` in Convex.

### 5. Run Next.js

```bash
npm run dev
```

---

## 5. Verification, CI, and tests

GitHub Actions (`.github/workflows/ci.yml`) runs strict typechecking, secret-hygiene scanning, all 41 Vitest tests, and a production Next.js build on every push.

```bash
# TypeScript typecheck
npm run typecheck

# Pure crypto/domain unit tests, convex-test RBAC/HTTP/idempotency tests, and React UI tests
npm test

# Secret hygiene and n8n workflow structural check
npm run check:secrets

# Live Convex Cloud and n8n HMAC/replay check
node scripts/verify-live-webhooks.mjs

# Production Next.js build
npm run build
```

---

## 6. What I would change for production

To run LendLoop on an enterprise AWS stack:

- **Frontend and edge.** Serve Next.js behind AWS CloudFront and AWS WAF for TLS termination, rate limiting, and DDoS protection.
- **Compute and automations.** Run self-hosted n8n on AWS ECS/Fargate backed by Amazon RDS (PostgreSQL) instead of local Docker SQLite. Move lightweight webhook ingestion and signature verification to AWS Lambda and API Gateway in private VPC subnets.
- **Auth and data.** For strict enterprise compliance, map authentication to Amazon Cognito with MFA and RBAC groups, store structured records in Amazon RDS or DynamoDB, and store tool photos in Amazon S3 encrypted with customer-managed AWS KMS keys.
- **Secrets and auditability.** Store HMAC secrets and API keys in AWS Secrets Manager with automatic rotation. Enable AWS CloudTrail for immutable audit logs in S3 alongside CloudWatch, Sentry, or Datadog for dead-letter and latency alerts.
- **AI and healthcare compliance.** Execute an AWS BAA via AWS Artifact, route any LLM features through Amazon Bedrock with Bedrock Guardrails and CloudTrail intervention logging, and strip PII or PHI before payloads leave the core database for external webhooks.
