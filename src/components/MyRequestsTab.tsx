"use client";

import { useMutation, useQuery } from "convex/react";
import { ShieldCheck } from "lucide-react";
import { useState } from "react";
import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import {
  CATEGORY_LABELS,
  formatErrorMessage,
  LOAN_STATUS_LABELS,
} from "@/lib/format";
import { AutomationActivityList } from "./AutomationActivityList";

export function MyRequestsTab() {
  const requests = useQuery(api.loans.listMyRequests, {});
  const cancelLoan = useMutation(api.loans.cancel);
  const [confirmCancelId, setConfirmCancelId] = useState<Id<"loans"> | null>(
    null,
  );
  const [busyLoanId, setBusyLoanId] = useState<Id<"loans"> | null>(null);
  const [feedback, setFeedback] = useState<{
    kind: "error" | "success";
    text: string;
  } | null>(null);

  async function handleCancel(loanId: Id<"loans">) {
    setBusyLoanId(loanId);
    setFeedback(null);
    try {
      await cancelLoan({ loanId });
      setConfirmCancelId(null);
      setFeedback({ kind: "success", text: "Borrow request cancelled." });
    } catch (err) {
      setFeedback({
        kind: "error",
        text: formatErrorMessage(err, "Could not cancel request"),
      });
    } finally {
      setBusyLoanId(null);
    }
  }

  return (
    <section aria-labelledby="my-requests-heading">
      <h2
        id="my-requests-heading"
        className="text-base font-semibold tracking-tight text-[#14171a]"
      >
        My Borrow Requests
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
          Loading your requests...
        </p>
      ) : requests.length === 0 ? (
        <div className="mt-5 rounded-xl border border-dashed border-[#cfd3cd] bg-white px-6 py-12 text-center">
          <p className="text-sm font-semibold text-[#14171a]">
            No borrow requests yet.
          </p>
          <p className="mt-1 text-xs text-[#525866]">
            Browse Community Tools to request an item.
          </p>
        </div>
      ) : (
        <div className="mt-5 space-y-3">
          {requests.map((loan) => {
            const isBusy = busyLoanId === loan._id;
            const isConfirming = confirmCancelId === loan._id;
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
                          Listing archived
                        </span>
                      )}
                    </div>
                    <p className="mt-1.5 text-xs text-[#525866]">
                      <span className="font-mono tabular-nums font-medium text-[#14171a]">
                        {loan.startDate} → {loan.endDate}
                      </span>{" "}
                      · Lender:{" "}
                      <strong className="font-semibold text-[#14171a]">
                        {loan.lenderName}
                      </strong>
                      {loan.lenderIsTrusted && (
                        <span className="ml-1.5 inline-flex items-center gap-0.5 font-medium text-[#0f6b52]">
                          <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                          Trusted
                        </span>
                      )}
                    </p>
                    {loan.note && (
                      <p className="mt-1.5 text-xs text-[#525866]">
                        Note: {loan.note}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {loan.isOverdue && (
                      <span className="rounded-md border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-800">
                        Overdue
                      </span>
                    )}
                    <span className="rounded-md border border-[#e2e4e0] bg-[#f6f6f3] px-2.5 py-0.5 text-xs font-medium text-[#14171a]">
                      {LOAN_STATUS_LABELS[loan.status]}
                    </span>
                    {loan.status === "pending" &&
                      (isConfirming ? (
                        <>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleCancel(loan._id)}
                            className="rounded-lg bg-rose-700 px-2.5 py-1 text-xs font-medium text-white hover:bg-rose-800 disabled:opacity-50 cursor-pointer"
                          >
                            {isBusy ? "Cancelling..." : "Confirm cancel"}
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setConfirmCancelId(null)}
                            className="rounded-lg border border-[#e2e4e0] px-2.5 py-1 text-xs text-[#525866] hover:bg-[#f6f6f3] cursor-pointer"
                          >
                            Keep
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          disabled={busyLoanId !== null}
                          onClick={() => setConfirmCancelId(loan._id)}
                          className="rounded-lg border border-[#e2e4e0] px-3 py-1 text-xs font-medium text-[#525866] hover:bg-[#f6f6f3] hover:text-[#14171a] disabled:opacity-50 cursor-pointer"
                        >
                          Cancel
                        </button>
                      ))}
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
