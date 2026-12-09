"use client";

import { useMutation, useQuery } from "convex/react";
import { ShieldCheck } from "lucide-react";
import { useState } from "react";
import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import { CATEGORY_LABELS, LOAN_STATUS_LABELS } from "@/lib/format";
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
        text: err instanceof Error ? err.message : "Could not cancel request",
      });
    } finally {
      setBusyLoanId(null);
    }
  }

  return (
    <section aria-labelledby="my-requests-heading">
      <h2
        id="my-requests-heading"
        className="text-lg font-semibold text-stone-900"
      >
        My Borrow Requests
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
          Loading your requests...
        </p>
      ) : requests.length === 0 ? (
        <div className="mt-6 rounded-xl border border-dashed border-stone-300 bg-white p-8 text-center">
          <p className="text-sm font-medium text-stone-700">
            No borrow requests yet.
          </p>
          <p className="mt-1 text-xs text-stone-500">
            Browse Community Tools to request an item.
          </p>
        </div>
      ) : (
        <div className="mt-6 space-y-3">
          {requests.map((loan) => {
            const isBusy = busyLoanId === loan._id;
            const isConfirming = confirmCancelId === loan._id;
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
                          Listing archived
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-stone-600">
                      Dates: <strong>{loan.startDate}</strong> →{" "}
                      <strong>{loan.endDate}</strong> · Lender:{" "}
                      <strong>{loan.lenderName}</strong>
                      {loan.lenderIsTrusted && (
                        <span className="ml-1.5 inline-flex items-center gap-0.5 text-emerald-700 font-medium">
                          <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                          Trusted
                        </span>
                      )}
                    </p>
                    {loan.note && (
                      <p className="mt-1.5 text-xs text-stone-500">
                        Note: {loan.note}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {loan.isOverdue && (
                      <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-semibold text-rose-800">
                        Overdue
                      </span>
                    )}
                    <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-medium text-stone-800">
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
                            className="rounded-lg border border-stone-200 px-2.5 py-1 text-xs text-stone-600 hover:bg-stone-100 cursor-pointer"
                          >
                            Keep
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          disabled={busyLoanId !== null}
                          onClick={() => setConfirmCancelId(loan._id)}
                          className="rounded-lg border border-stone-200 px-3 py-1 text-xs font-medium text-stone-700 hover:bg-stone-100 disabled:opacity-50 cursor-pointer"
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
