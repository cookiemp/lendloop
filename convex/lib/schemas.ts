import { z } from "zod";
import {
  TOOL_CATEGORIES,
  TOOL_CONDITIONS,
  parseUtcDate,
} from "./loanRules";

const isoDateString = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Expected YYYY-MM-DD date")
  .refine((val) => parseUtcDate(val) !== null, "Invalid calendar date");

export const toolInputSchema = z
  .object({
    name: z.string().trim().min(2, "Name must be at least 2 characters").max(100),
    category: z.enum(TOOL_CATEGORIES),
    condition: z.enum(TOOL_CONDITIONS),
    description: z
      .string()
      .trim()
      .min(1, "Description is required")
      .max(500, "Description must be 500 characters or fewer"),
  })
  .strict();

export type ToolInput = z.infer<typeof toolInputSchema>;

export const loanRequestInputSchema = z
  .object({
    startDate: isoDateString,
    endDate: isoDateString,
    note: z.string().trim().max(300).optional(),
  })
  .strict();

export type LoanRequestInput = z.infer<typeof loanRequestInputSchema>;

export const overdueLoansRequestSchema = z
  .object({
    source: z.string().trim().min(1).max(64).optional(),
    asOfDate: isoDateString.optional(),
  })
  .strict();

export type OverdueLoansRequest = z.infer<typeof overdueLoansRequestSchema>;

export const automationEventWritebackSchema = z
  .object({
    idempotencyKey: z
      .string()
      .trim()
      .min(4, "idempotencyKey is too short")
      .max(200, "idempotencyKey is too long"),
    loanId: z.string().trim().min(1).max(128).optional(),
    eventType: z.enum([
      "request_notification_sent",
      "overdue_reminder_sent",
      "workflow_error",
    ]),
    status: z.enum(["delivered", "failed", "skipped"]),
    summary: z.string().trim().min(1).max(2000),
  })
  .strict();

export type AutomationEventWriteback = z.infer<
  typeof automationEventWritebackSchema
>;

export function sanitizeEventSummary(raw: string): string {
  const withoutUrls = raw.replace(/https?:\/\/\S+/gi, "[redacted-url]");
  const singleLine = withoutUrls.replace(/\s+/g, " ").trim();
  const bounded = singleLine.slice(0, 160);
  return bounded.length > 0 ? bounded : "Automation event recorded";
}
