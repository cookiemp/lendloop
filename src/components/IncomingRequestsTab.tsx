"use client";

import { useMutation, useQuery } from "convex/react";
import { useState } from "react";
import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import {
  CATEGORY_LABELS,
  formatErrorMessage,
  LOAN_STATUS_LABELS,
} from "@/lib/format";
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
        text: formatErrorMessage(err, "Action failed"),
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
        text: formatErrorMessage(err, "Could not mark loan returned"),
      });
    } finally {
      setBusyLoanId(null);
    }
  }

  return (
    <section aria-labelledby="incoming-requests-heading">
      <h2
        id="incoming-requests-heading"
        className="text-base font-semibold tracking-[-0.015em] text-[#f5f6f8]"
      >
        Incoming Requests
      </h2>

      {feedback && (
        <div
          role={feedback.kind === "error" ? "alert" : "status"}
          className={`mt-4 rounded-lg border px-4 py-2.5 text-sm ${
            feedback.kind === "error"
              ? "border-rose-500/30 bg-rose-500/10 text-rose-200"
              : "border-[#22c55e]/30 bg-[#22c55e]/12 text-[#4ade80]"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {requests === undefined || requests === null ? (
        <p role="status" className="mt-6 text-sm text-[#9ca3af]">
          Loading incoming requests...
        </p>
      ) : requests.length === 0 ? (
        <div className="mt-5 rounded-xl border border-dashed border-white/[0.12] bg-[#111317] px-6 py-12 text-center">
          <p className="text-sm font-semibold text-[#f5f6f8]">
            No incoming borrow requests yet.
          </p>
          <p className="mt-1 text-xs text-[#9ca3af]">
            Requests on your listed tools will appear here.
          </p>
        </div>
      ) : (
        <div className="mt-5 space-y-3.5">
          {requests.map((loan) => {
            const isBusy = busyLoanId === loan._id;
            return (
              <article
                key={loan._id}
                className="surface-bevel rounded-xl border border-white/[0.09] bg-[#111317] p-5 transition-colors duration-150 hover:border-white/[0.16]"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-semibold tracking-[-0.015em] text-[#f5f6f8]">
                        {loan.toolName}
                      </h3>
                      <span className="rounded-md border border-white/[0.08] bg-[#171a20] px-2 py-0.5 text-xs font-medium text-[#9ca3af]">
                        {CATEGORY_LABELS[loan.toolCategory]}
                      </span>
                      {loan.toolStatus === "archived" && (
                        <span className="rounded-md bg-white/[0.06] px-2 py-0.5 text-xs text-[#9ca3af]">
                          Listing archived
                        </span>
                      )}
                    </div>
                    <p className="mt-1.5 text-xs text-[#9ca3af]">
                      Borrower:{" "}
                      <strong className="font-semibold text-[#f5f6f8]">
                        {loan.borrowerName}
                      </strong>{" "}
                      ·{" "}
                      <span className="font-mono tabular-nums font-medium text-[#e5e7eb]">
                        {loan.startDate} → {loan.endDate}
                      </span>
                    </p>
                    {loan.note && (
                      <p className="mt-1.5 text-xs text-[#9ca3af]">
                        Note: {loan.note}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {loan.isOverdue && (
                      <span className="rounded-full border border-rose-500/35 bg-rose-500/15 px-2.5 py-0.5 text-xs font-semibold text-rose-300">
                        Overdue
                      </span>
                    )}
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                        loan.status === "approved"
                          ? "border-[#22c55e]/30 bg-[#22c55e]/12 text-[#4ade80]"
                          : loan.status === "pending"
                            ? "border-amber-500/30 bg-amber-500/12 text-amber-300"
                            : "border-white/[0.1] bg-[#171a20] text-[#9ca3af]"
                      }`}
                    >
                      {LOAN_STATUS_LABELS[loan.status]}
                    </span>
                    {loan.status === "pending" && (
                      <>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleRespond(loan._id, "approve")}
                          className="rounded-lg bg-[#22c55e] px-3 py-1.5 text-xs font-semibold text-[#03150a] transition hover:brightness-105 disabled:opacity-50 cursor-pointer"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleRespond(loan._id, "decline")}
                          className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs font-medium text-rose-300 transition hover:bg-rose-500/20 disabled:opacity-50 cursor-pointer"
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
                        className="surface-bevel rounded-lg border border-white/[0.14] bg-[#1e222a] px-3 py-1.5 text-xs font-semibold text-[#f5f6f8] transition hover:border-white/[0.24] hover:bg-[#262b35] disabled:opacity-50 cursor-pointer"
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
