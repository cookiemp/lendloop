import { describe, expect, it } from "vitest";
import {
  HEADER_NONCE,
  HEADER_SIGNATURE,
  HEADER_TIMESTAMP,
  signRequest,
  verifySignedRequest,
} from "./hmac";

const VALID_SECRET = "a".repeat(32);
const OTHER_SECRET = "b".repeat(32);
const NOW = 1_750_000_000;

describe("hmac signing and verification", () => {
  it("signs and verifies a valid request", async () => {
    const rawBody = JSON.stringify({ loanId: "loan_123", status: "approved" });
    const signed = await signRequest({
      secret: VALID_SECRET,
      method: "POST",
      pathname: "/api/n8n/automation-events",
      rawBody,
      timestamp: String(NOW),
      nonce: "nonce_12345678",
    });

    const result = await verifySignedRequest({
      secret: VALID_SECRET,
      method: "POST",
      pathname: "/api/n8n/automation-events",
      rawBody,
      signatureHeader: signed.headers[HEADER_SIGNATURE],
      timestampHeader: signed.headers[HEADER_TIMESTAMP],
      nonceHeader: signed.headers[HEADER_NONCE],
      nowSeconds: NOW + 10,
    });

    expect(result).toEqual({
      ok: true,
      timestamp: NOW,
      nonce: "nonce_12345678",
    });
  });

  it("fails closed with 500 when secret is missing or shorter than 32 chars", async () => {
    const missing = await verifySignedRequest({
      secret: undefined,
      method: "POST",
      pathname: "/api/n8n/overdue-loans",
      rawBody: "{}",
      signatureHeader: "sha256=" + "0".repeat(64),
      timestampHeader: String(NOW),
      nonceHeader: "nonce_12345678",
      nowSeconds: NOW,
    });
    expect(missing.ok).toBe(false);
    if (!missing.ok) {
      expect(missing.status).toBe(500);
      expect(missing.code).toBe("misconfigured_secret");
    }

    const short = await verifySignedRequest({
      secret: "too-short-secret",
      method: "POST",
      pathname: "/api/n8n/overdue-loans",
      rawBody: "{}",
      signatureHeader: "sha256=" + "0".repeat(64),
      timestampHeader: String(NOW),
      nonceHeader: "nonce_12345678",
      nowSeconds: NOW,
    });
    expect(short.ok).toBe(false);
    if (!short.ok) {
      expect(short.status).toBe(500);
      expect(short.code).toBe("misconfigured_secret");
    }
  });

  it("rejects missing headers with 401", async () => {
    const res = await verifySignedRequest({
      secret: VALID_SECRET,
      method: "POST",
      pathname: "/api/n8n/overdue-loans",
      rawBody: "{}",
      signatureHeader: null,
      timestampHeader: String(NOW),
      nonceHeader: "nonce_12345678",
      nowSeconds: NOW,
    });
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.status).toBe(401);
      expect(res.code).toBe("missing_headers");
    }
  });

  it("rejects malformed timestamps like trailing non-digits", async () => {
    const res = await verifySignedRequest({
      secret: VALID_SECRET,
      method: "POST",
      pathname: "/api/n8n/overdue-loans",
      rawBody: "{}",
      signatureHeader: "sha256=" + "a".repeat(64),
      timestampHeader: `${NOW}abc`,
      nonceHeader: "nonce_12345678",
      nowSeconds: NOW,
    });
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.status).toBe(401);
      expect(res.code).toBe("invalid_timestamp");
    }
  });

  it("enforces replay window boundaries [-300s, +30s]", async () => {
    const rawBody = "{}";
    const signAt = async (ts: number) =>
      signRequest({
        secret: VALID_SECRET,
        method: "POST",
        pathname: "/api/n8n/overdue-loans",
        rawBody,
        timestamp: String(ts),
        nonce: "nonce_12345678",
      });

    // Exactly -300s is accepted
    const atPastEdge = await signAt(NOW - 300);
    const pastEdgeRes = await verifySignedRequest({
      secret: VALID_SECRET,
      method: "POST",
      pathname: "/api/n8n/overdue-loans",
      rawBody,
      signatureHeader: atPastEdge.signature,
      timestampHeader: atPastEdge.timestamp,
      nonceHeader: atPastEdge.nonce,
      nowSeconds: NOW,
    });
    expect(pastEdgeRes.ok).toBe(true);

    // -301s is rejected
    const expired = await signAt(NOW - 301);
    const expiredRes = await verifySignedRequest({
      secret: VALID_SECRET,
      method: "POST",
      pathname: "/api/n8n/overdue-loans",
      rawBody,
      signatureHeader: expired.signature,
      timestampHeader: expired.timestamp,
      nonceHeader: expired.nonce,
      nowSeconds: NOW,
    });
    expect(expiredRes.ok).toBe(false);
    if (!expiredRes.ok) {
      expect(expiredRes.code).toBe("timestamp_out_of_window");
    }

    // +31s is rejected
    const tooFuture = await signAt(NOW + 31);
    const futureRes = await verifySignedRequest({
      secret: VALID_SECRET,
      method: "POST",
      pathname: "/api/n8n/overdue-loans",
      rawBody,
      signatureHeader: tooFuture.signature,
      timestampHeader: tooFuture.timestamp,
      nonceHeader: tooFuture.nonce,
      nowSeconds: NOW,
    });
    expect(futureRes.ok).toBe(false);
    if (!futureRes.ok) {
      expect(futureRes.code).toBe("timestamp_out_of_window");
    }
  });

  it("rejects tampered body, wrong secret, wrong method, and cross-endpoint replay", async () => {
    const rawBody = JSON.stringify({ source: "n8n-cron" });
    const signed = await signRequest({
      secret: VALID_SECRET,
      method: "POST",
      pathname: "/api/n8n/overdue-loans",
      rawBody,
      timestamp: String(NOW),
      nonce: "nonce_12345678",
    });

    const cases = [
      { label: "tampered body", override: { rawBody: JSON.stringify({ source: "tampered" }) } },
      { label: "wrong secret", override: { secret: OTHER_SECRET } },
      { label: "wrong method", override: { method: "GET" } },
      { label: "cross-endpoint path", override: { pathname: "/api/n8n/automation-events" } },
    ];

    for (const c of cases) {
      const res = await verifySignedRequest({
        secret: VALID_SECRET,
        method: "POST",
        pathname: "/api/n8n/overdue-loans",
        rawBody,
        signatureHeader: signed.signature,
        timestampHeader: signed.timestamp,
        nonceHeader: signed.nonce,
        nowSeconds: NOW,
        ...c.override,
      });
      expect(res.ok, `Expected failure for ${c.label}`).toBe(false);
      if (!res.ok) {
        expect(res.status).toBe(401);
        expect(res.code).toBe("signature_mismatch");
      }
    }
  });

  it("rejects malformed signature formats", async () => {
    const res = await verifySignedRequest({
      secret: VALID_SECRET,
      method: "POST",
      pathname: "/api/n8n/overdue-loans",
      rawBody: "{}",
      signatureHeader: "deadbeef",
      timestampHeader: String(NOW),
      nonceHeader: "nonce_12345678",
      nowSeconds: NOW,
    });
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.code).toBe("invalid_signature_format");
    }
  });
});
