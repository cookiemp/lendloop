import { describe, expect, it } from "vitest";
import { formatRelativeTime } from "./format";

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
