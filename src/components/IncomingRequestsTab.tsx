"use client";

import { useMutation, useQuery } from "convex/react";
import { useState } from "react";
import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import { CATEGORY_LABELS, LOAN_STATUS_LABELS } from "@/lib/format";
import { AutomationActivityList } from "./AutomationActivityList";

export function IncomingRequestsTab() {
  const requests = useQuery(api.loans.listIncomingRequests, {});
  const respondLoan = useMutation(api.loans.respond);
  const markReturned = useMutation(api.loans.markReturned);
  const [busyLoanId, setBusyLoanId] = useState<Id<"loans"> | null>(null);
  const [feedback, setFeedback] = useState<{
    kind: "error" | "success";
    text: string;
  } | null>(null);

  async function handleRespond(
    loanId: Id<"loans">,
    action: "approve" | "decline",
  ) {
    setBusyLoanId(loanId);
    setFeedback(null);
    try {
      await respondLoan({ loanId, action });
      setFeedback({
        kind: "success",
        text: action === "approve" ? "Request approved." : "Request declined.",
      });
    } catch (err) {
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Action failed",
      });
    } finally {
      setBusyLoanId(null);
    }
  }

  async function handleMarkReturned(loanId: Id<"loans">) {
    setBusyLoanId(loanId);
    setFeedback(null);
    try {
      await markReturned({ loanId });
      setFeedback({ kind: "success", text: "Loan marked as returned." });
    } catch (err) {
      setFeedback({
        kind: "error",
        text:
          err instanceof Error ? err.message : "Could not mark loan returned",
      });
    } finally {
      setBusyLoanId(null);
    }
  }

  return (
    <section aria-labelledby="incoming-requests-heading">
      <h2
        id="incoming-requests-heading"
        className="text-base font-semibold tracking-tight text-[#14171a]"
      >
        Incoming Requests
      </h2>

      {feedback && (
        <div
          role={feedback.kind === "error" ? "alert" : "status"}
          className={`mt-4 rounded-lg border px-4 py-2.5 text-sm ${
            feedback.kind === "error"
              ? "border-rose-200 bg-rose-50 text-rose-800"
              : "border-emerald-200 bg-[#ebf6f2] text-[#0b533f]"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {requests === undefined || requests === null ? (
        <p role="status" className="mt-6 text-sm text-[#525866]">
          Loading incoming requests...
        </p>
      ) : requests.length === 0 ? (
        <div className="mt-5 rounded-xl border border-dashed border-[#cfd3cd] bg-white px-6 py-12 text-center">
          <p className="text-sm font-semibold text-[#14171a]">
            No incoming borrow requests yet.
          </p>
          <p className="mt-1 text-xs text-[#525866]">
            Requests on your listed tools will appear here.
          </p>
        </div>
      ) : (
        <div className="mt-5 space-y-3">
          {requests.map((loan) => {
            const isBusy = busyLoanId === loan._id;
            return (
              <article
                key={loan._id}
                className="rounded-xl border border-[#e2e4e0] bg-white p-5 shadow-[0_1px_2px_rgba(20,23,26,0.04)]"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-semibold tracking-tight text-[#14171a]">
                        {loan.toolName}
                      </h3>
                      <span className="rounded-md border border-[#e2e4e0] bg-[#f6f6f3] px-2 py-0.5 text-xs font-medium text-[#525866]">
                        {CATEGORY_LABELS[loan.toolCategory]}
                      </span>
                      {loan.toolStatus === "archived" && (
                        <span className="rounded-md bg-[#efefe9] px-2 py-0.5 text-xs text-[#525866]">
                          Archived
                        </span>
                      )}
                    </div>
                    <p className="mt-1.5 text-xs text-[#525866]">
                      Borrower:{" "}
                      <strong className="font-semibold text-[#14171a]">
                        {loan.borrowerName}
                      </strong>{" "}
                      ·{" "}
                      <span className="font-mono tabular-nums font-medium text-[#14171a]">
                        {loan.startDate} → {loan.endDate}
                      </span>
                    </p>
                    {loan.note && (
                      <p className="mt-1.5 text-xs text-[#525866]">
                        Note: {loan.note}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {loan.isOverdue && (
                      <span className="rounded-md border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-800">
                        Overdue
                      </span>
                    )}
                    <span className="rounded-md border border-[#e2e4e0] bg-[#f6f6f3] px-2.5 py-0.5 text-xs font-medium text-[#14171a]">
                      {LOAN_STATUS_LABELS[loan.status]}
                    </span>
                    {loan.status === "pending" && (
                      <>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleRespond(loan._id, "approve")}
                          className="rounded-lg bg-[#0f6b52] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#0b533f] disabled:opacity-50 cursor-pointer"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleRespond(loan._id, "decline")}
                          className="rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-medium text-rose-700 transition hover:bg-rose-50 disabled:opacity-50 cursor-pointer"
                        >
                          Decline
                        </button>
                      </>
                    )}
                    {loan.status === "approved" && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleMarkReturned(loan._id)}
                        className="rounded-lg bg-[#14171a] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#2a2f36] disabled:opacity-50 cursor-pointer"
                      >
                        {isBusy ? "Updating..." : "Mark Returned"}
                      </button>
                    )}
                  </div>
                </div>

                <AutomationActivityList events={loan.recentEvents} />
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
