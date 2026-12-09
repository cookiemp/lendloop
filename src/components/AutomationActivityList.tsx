"use client";

import { AlertTriangle, Bell, CheckCircle2, MinusCircle } from "lucide-react";
import { formatRelativeTime } from "@/lib/format";

export interface AutomationEventView {
  _id: string;
  eventType:
    | "request_notification_sent"
    | "overdue_reminder_sent"
    | "workflow_error";
  status: "delivered" | "failed" | "skipped";
  summary: string;
  createdAt: number;
}

export function AutomationActivityList({
  events,
}: {
  events: AutomationEventView[];
}) {
  if (events.length === 0) return null;

  return (
    <div className="mt-4 border-t border-white/[0.08] pt-3.5">
      <div className="flex items-center gap-1.5 font-mono text-[10.5px] font-medium uppercase tracking-[0.08em] text-[#8b93a2]">
        <Bell className="h-3 w-3 text-[#22c55e]" aria-hidden="true" />
        <span>Recent Automation Activity</span>
      </div>
      <ul className="mt-2.5 space-y-1.5">
        {events.map((event) => (
          <li
            key={event._id}
            className="flex items-center justify-between gap-3 text-xs text-[#e5e7eb]"
          >
            <span className="flex min-w-0 items-center gap-2">
              {event.status === "failed" ? (
                <AlertTriangle
                  className="h-3.5 w-3.5 shrink-0 text-rose-400"
                  aria-hidden="true"
                />
              ) : event.status === "skipped" ? (
                <MinusCircle
                  className="h-3.5 w-3.5 shrink-0 text-[#8b93a2]"
                  aria-hidden="true"
                />
              ) : (
                <CheckCircle2
                  className="h-3.5 w-3.5 shrink-0 text-[#22c55e]"
                  aria-hidden="true"
                />
              )}
              <span className="sr-only">{event.status}: </span>
              <span className="truncate">{event.summary}</span>
            </span>
            <span className="shrink-0 font-mono text-[11px] tabular-nums text-[#8b93a2]">
              {formatRelativeTime(event.createdAt)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
