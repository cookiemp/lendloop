import { describe, expect, it } from "vitest";
import { formatErrorMessage, formatRelativeTime } from "./format";

describe("formatRelativeTime", () => {
  const now = 1_750_000_000_000;

  it("formats seconds, minutes, hours, and days cleanly", () => {
    expect(formatRelativeTime(now - 10_000, now)).toBe("just now");
    expect(formatRelativeTime(now - 60_000, now)).toBe("1 minute ago");
    expect(formatRelativeTime(now - 5 * 60_000, now)).toBe("5 minutes ago");
    expect(formatRelativeTime(now - 3_600_000, now)).toBe("1 hour ago");
    expect(formatRelativeTime(now - 2 * 86_400_000, now)).toBe("2 days ago");
  });
});

describe("formatErrorMessage", () => {
  it("strips Convex request ID and handler stack framing", () => {
    const raw = new Error(
      "[CONVEX M(loans:requestBorrow)] [Request ID: abc123] Server Error Uncaught Error: You already have a pending request for this tool covering overlapping dates at handler (../convex/loans.ts:125:8) Called by client",
    );
    expect(formatErrorMessage(raw, "Fallback")).toBe(
      "You already have a pending request for this tool covering overlapping dates",
    );
  });
});
