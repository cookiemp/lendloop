export const HEADER_SIGNATURE = "x-signature-256";
export const HEADER_TIMESTAMP = "x-timestamp";
export const HEADER_NONCE = "x-nonce";

export const MIN_SECRET_LENGTH = 32;
export const MAX_PAST_SKEW_SECONDS = 300;
export const MAX_FUTURE_SKEW_SECONDS = 30;

const TIMESTAMP_PATTERN = /^\d{10}$/;
const NONCE_PATTERN = /^[A-Za-z0-9_-]{8,128}$/;
const SIGNATURE_PATTERN = /^sha256=([0-9a-f]{64})$/;

const encoder = new TextEncoder();

export interface CanonicalPayloadInput {
  timestamp: string;
  nonce: string;
  method: string;
  pathname: string;
  rawBody: string;
}

export function buildCanonicalPayload(input: CanonicalPayloadInput): string {
  return `${input.timestamp}.${input.nonce}.${input.method.toUpperCase()}.${input.pathname}.${input.rawBody}`;
}

function bytesToHex(bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < bytes.length; i += 1) {
    out += bytes[i]!.toString(16).padStart(2, "0");
  }
  return out;
}

function hexToBytes(hex: string): Uint8Array | null {
  if (hex.length % 2 !== 0) return null;
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i += 1) {
    const byte = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
    if (Number.isNaN(byte)) return null;
    out[i] = byte;
  }
  return out;
}

function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a[i]! ^ b[i]!;
  }
  return diff === 0;
}

async function computeHmacSha256Bytes(
  secret: string,
  message: string,
): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sigBuffer = await crypto.subtle.sign(
    "HMAC",
    key,
    encoder.encode(message),
  );
  return new Uint8Array(sigBuffer);
}

export interface SignRequestInput {
  secret: string;
  method: string;
  pathname: string;
  rawBody: string;
  timestamp?: string;
  nonce?: string;
}

export interface SignedRequestHeaders {
  signature: string;
  timestamp: string;
  nonce: string;
  headers: Record<string, string>;
}

export async function signRequest(
  input: SignRequestInput,
): Promise<SignedRequestHeaders> {
  const secret = input.secret.trim();
  if (!secret || secret.length < MIN_SECRET_LENGTH) {
    throw new Error(
      `Webhook secret must be at least ${MIN_SECRET_LENGTH} characters`,
    );
  }

  const timestamp =
    input.timestamp ?? Math.floor(Date.now() / 1000).toString();
  const nonce = input.nonce ?? crypto.randomUUID();

  if (!TIMESTAMP_PATTERN.test(timestamp)) {
    throw new Error("Timestamp must be a 10-digit unix epoch in seconds");
  }
  if (!NONCE_PATTERN.test(nonce)) {
    throw new Error("Nonce must be 8-128 URL-safe characters");
  }

  const canonical = buildCanonicalPayload({
    timestamp,
    nonce,
    method: input.method,
    pathname: input.pathname,
    rawBody: input.rawBody,
  });

  const digestBytes = await computeHmacSha256Bytes(secret, canonical);
  const signature = `sha256=${bytesToHex(digestBytes)}`;

  return {
    signature,
    timestamp,
    nonce,
    headers: {
      [HEADER_SIGNATURE]: signature,
      [HEADER_TIMESTAMP]: timestamp,
      [HEADER_NONCE]: nonce,
    },
  };
}

export interface VerifyRequestInput {
  secret: string | undefined;
  method: string;
  pathname: string;
  rawBody: string;
  signatureHeader: string | null | undefined;
  timestampHeader: string | null | undefined;
  nonceHeader: string | null | undefined;
  nowSeconds?: number;
}

export type VerifyRequestResult =
  | { ok: true; timestamp: number; nonce: string }
  | {
      ok: false;
      code:
        | "misconfigured_secret"
        | "missing_headers"
        | "invalid_timestamp"
        | "timestamp_out_of_window"
        | "invalid_nonce"
        | "invalid_signature_format"
        | "signature_mismatch";
      status: 401 | 500;
      message: string;
    };

export async function verifySignedRequest(
  input: VerifyRequestInput,
): Promise<VerifyRequestResult> {
  const secret = input.secret?.trim();
  if (!secret || secret.length < MIN_SECRET_LENGTH) {
    return {
      ok: false,
      code: "misconfigured_secret",
      status: 500,
      message: "Webhook signing secret is not configured",
    };
  }

  const signatureHeader = input.signatureHeader?.trim();
  const timestampHeader = input.timestampHeader?.trim();
  const nonceHeader = input.nonceHeader?.trim();

  if (!signatureHeader || !timestampHeader || !nonceHeader) {
    return {
      ok: false,
      code: "missing_headers",
      status: 401,
      message: "Missing required authentication headers",
    };
  }

  if (!TIMESTAMP_PATTERN.test(timestampHeader)) {
    return {
      ok: false,
      code: "invalid_timestamp",
      status: 401,
      message: "Invalid timestamp format",
    };
  }

  const timestamp = Number(timestampHeader);
  const nowSeconds = input.nowSeconds ?? Math.floor(Date.now() / 1000);
  if (
    timestamp < nowSeconds - MAX_PAST_SKEW_SECONDS ||
    timestamp > nowSeconds + MAX_FUTURE_SKEW_SECONDS
  ) {
    return {
      ok: false,
      code: "timestamp_out_of_window",
      status: 401,
      message: "Request timestamp is outside the allowed replay window",
    };
  }

  if (!NONCE_PATTERN.test(nonceHeader)) {
    return {
      ok: false,
      code: "invalid_nonce",
      status: 401,
      message: "Invalid nonce format",
    };
  }

  const match = SIGNATURE_PATTERN.exec(signatureHeader);
  if (!match || !match[1]) {
    return {
      ok: false,
      code: "invalid_signature_format",
      status: 401,
      message: "Invalid signature header format",
    };
  }

  const providedBytes = hexToBytes(match[1]);
  if (!providedBytes || providedBytes.length !== 32) {
    return {
      ok: false,
      code: "invalid_signature_format",
      status: 401,
      message: "Invalid signature digest length",
    };
  }

  const canonical = buildCanonicalPayload({
    timestamp: timestampHeader,
    nonce: nonceHeader,
    method: input.method,
    pathname: input.pathname,
    rawBody: input.rawBody,
  });

  const expectedBytes = await computeHmacSha256Bytes(secret, canonical);
  if (!constantTimeEqual(providedBytes, expectedBytes)) {
    return {
      ok: false,
      code: "signature_mismatch",
      status: 401,
      message: "Signature verification failed",
    };
  }

  return { ok: true, timestamp, nonce: nonceHeader };
}
