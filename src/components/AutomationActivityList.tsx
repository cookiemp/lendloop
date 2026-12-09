"use client";

import { Bell, AlertTriangle, CheckCircle2, MinusCircle } from "lucide-react";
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
    <div className="mt-3 rounded-lg border border-stone-200 bg-stone-50 px-3 py-2">
      <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-stone-500">
        <Bell className="h-3 w-3" aria-hidden="true" />
        <span>Recent Automation Activity</span>
      </div>
      <ul className="mt-1.5 space-y-1">
        {events.map((event) => (
          <li
            key={event._id}
            className="flex items-center justify-between gap-2 text-xs text-stone-700"
          >
            <span className="flex items-center gap-1.5 min-w-0">
              {event.status === "failed" ? (
                <AlertTriangle
                  className="h-3.5 w-3.5 shrink-0 text-rose-600"
                  aria-hidden="true"
                />
              ) : event.status === "skipped" ? (
                <MinusCircle
                  className="h-3.5 w-3.5 shrink-0 text-stone-400"
                  aria-hidden="true"
                />
              ) : (
                <CheckCircle2
                  className="h-3.5 w-3.5 shrink-0 text-emerald-600"
                  aria-hidden="true"
                />
              )}
              <span className="sr-only">{event.status}: </span>
              <span className="truncate">{event.summary}</span>
            </span>
            <span className="shrink-0 text-[11px] text-stone-500">
              {formatRelativeTime(event.createdAt)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
