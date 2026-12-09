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
        className="text-lg font-semibold text-stone-900"
      >
        Incoming Requests
      </h2>

      {feedback && (
        <div
          role={feedback.kind === "error" ? "alert" : "status"}
          className={`mt-4 rounded-lg border px-4 py-2.5 text-sm ${
            feedback.kind === "error"
              ? "border-rose-200 bg-rose-50 text-rose-800"
              : "border-emerald-200 bg-emerald-50 text-emerald-900"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {requests === undefined || requests === null ? (
        <p role="status" className="mt-6 text-sm text-stone-500">
          Loading incoming requests...
        </p>
      ) : requests.length === 0 ? (
        <div className="mt-6 rounded-xl border border-dashed border-stone-300 bg-white p-8 text-center">
          <p className="text-sm font-medium text-stone-700">
            No incoming borrow requests yet.
          </p>
          <p className="mt-1 text-xs text-stone-500">
            Requests on your listed tools will appear here.
          </p>
        </div>
      ) : (
        <div className="mt-6 space-y-3">
          {requests.map((loan) => {
            const isBusy = busyLoanId === loan._id;
            return (
              <article
                key={loan._id}
                className="rounded-xl border border-stone-200 bg-white p-5 shadow-2xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-semibold text-stone-900">
                        {loan.toolName}
                      </h3>
                      <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-xs text-stone-700">
                        {CATEGORY_LABELS[loan.toolCategory]}
                      </span>
                      {loan.toolStatus === "archived" && (
                        <span className="rounded-full bg-stone-200 px-2.5 py-0.5 text-xs text-stone-700">
                          Archived
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-stone-600">
                      Borrower: <strong>{loan.borrowerName}</strong> · Dates:{" "}
                      <strong>{loan.startDate}</strong> →{" "}
                      <strong>{loan.endDate}</strong>
                    </p>
                    {loan.note && (
                      <p className="mt-1.5 text-xs text-stone-500">
                        Note: {loan.note}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {loan.isOverdue && (
                      <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-semibold text-rose-800">
                        Overdue
                      </span>
                    )}
                    <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-medium text-stone-800">
                      {LOAN_STATUS_LABELS[loan.status]}
                    </span>
                    {loan.status === "pending" && (
                      <>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleRespond(loan._id, "approve")}
                          className="rounded-lg bg-emerald-700 px-3 py-1 text-xs font-medium text-white hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleRespond(loan._id, "decline")}
                          className="rounded-lg border border-rose-200 px-3 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50 disabled:opacity-50 cursor-pointer"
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
                        className="rounded-lg bg-stone-900 px-3 py-1 text-xs font-medium text-white hover:bg-stone-800 disabled:opacity-50 cursor-pointer"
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
