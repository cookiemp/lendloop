"use client";

import { useMutation, useQuery } from "convex/react";
import { ShieldCheck } from "lucide-react";
import { useState } from "react";
import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import { CATEGORY_LABELS, LOAN_STATUS_LABELS } from "@/lib/format";
import { AutomationActivityList } from "./AutomationActivityList";

export function AdminTab() {
  const users = useQuery(api.users.adminListUsers, {});
  const loans = useQuery(api.loans.adminListAllLoans, {});
  const setTrustedLender = useMutation(api.users.adminSetTrustedLender);
  const markReturned = useMutation(api.loans.markReturned);

  const [busyUserId, setBusyUserId] = useState<Id<"users"> | null>(null);
  const [busyLoanId, setBusyLoanId] = useState<Id<"loans"> | null>(null);
  const [feedback, setFeedback] = useState<{
    kind: "error" | "success";
    text: string;
  } | null>(null);

  async function handleToggleTrusted(userId: Id<"users">, next: boolean) {
    setBusyUserId(userId);
    setFeedback(null);
    try {
      await setTrustedLender({ userId, isTrustedLender: next });
      setFeedback({
        kind: "success",
        text: next
          ? "Marked member as Trusted Lender."
          : "Revoked Trusted Lender badge.",
      });
    } catch (err) {
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Failed to update user",
      });
    } finally {
      setBusyUserId(null);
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
        text: err instanceof Error ? err.message : "Failed to update loan",
      });
    } finally {
      setBusyLoanId(null);
    }
  }

  return (
    <section aria-labelledby="admin-heading" className="space-y-8">
      <div>
        <h2 id="admin-heading" className="text-lg font-semibold text-stone-900">
          Admin Console
        </h2>
        <p className="mt-1 text-xs text-stone-500">
          Manage Trusted Lender badges and oversee all active community loans.
          You can also remove any listing directly from the All Tools tab.
        </p>
      </div>

      {feedback && (
        <div
          role={feedback.kind === "error" ? "alert" : "status"}
          className={`rounded-lg border px-4 py-2.5 text-sm ${
            feedback.kind === "error"
              ? "border-rose-200 bg-rose-50 text-rose-800"
              : "border-emerald-200 bg-emerald-50 text-emerald-900"
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div>
        <h3 className="text-sm font-semibold uppercase tracking-wider text-stone-500">
          Community Members
        </h3>
        {users === undefined || users === null ? (
          <p role="status" className="mt-3 text-sm text-stone-500">
            Loading members...
          </p>
        ) : users.length === 0 ? (
          <p className="mt-3 text-sm text-stone-500">
            No community members synced yet.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-stone-200 rounded-xl border border-stone-200 bg-white">
            {users.map((u) => {
              const isBusy = busyUserId === u._id;
              return (
                <li
                  key={u._id}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                >
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-stone-900">
                      {u.name}
                    </span>
                    {u.role === "admin" && (
                      <span className="rounded-full bg-stone-900 px-2 py-0.5 text-[11px] font-medium text-white">
                        Admin
                      </span>
                    )}
                    {u.isTrustedLender && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[11px] font-medium text-emerald-800">
                        <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                        Trusted Lender
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() =>
                      handleToggleTrusted(u._id, !u.isTrustedLender)
                    }
                    className={`rounded-lg px-3 py-1.5 text-xs font-medium transition disabled:opacity-50 cursor-pointer ${
                      u.isTrustedLender
                        ? "border border-stone-200 text-stone-700 hover:bg-stone-100"
                        : "bg-emerald-700 text-white hover:bg-emerald-800"
                    }`}
                  >
                    {isBusy
                      ? "Updating..."
                      : u.isTrustedLender
                        ? "Revoke Trusted"
                        : "Mark Trusted Lender"}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div>
        <h3 className="text-sm font-semibold uppercase tracking-wider text-stone-500">
          All Community Loans
        </h3>
        {loans === undefined || loans === null ? (
          <p role="status" className="mt-3 text-sm text-stone-500">
            Loading loans...
          </p>
        ) : loans.length === 0 ? (
          <p className="mt-3 text-sm text-stone-500">No loans recorded yet.</p>
        ) : (
          <div className="mt-3 space-y-3">
            {loans.map((loan) => {
              const isBusy = busyLoanId === loan._id;
              return (
                <article
                  key={loan._id}
                  className="rounded-xl border border-stone-200 bg-white p-4 shadow-2xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="font-semibold text-stone-900">
                          {loan.toolName}
                        </h4>
                        <span className="rounded-full bg-stone-100 px-2 py-0.5 text-xs text-stone-700">
                          {CATEGORY_LABELS[loan.toolCategory]}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-stone-600">
                        Lender: <strong>{loan.lenderName}</strong> · Borrower:{" "}
                        <strong>{loan.borrowerName}</strong> ·{" "}
                        <strong>{loan.startDate}</strong> →{" "}
                        <strong>{loan.endDate}</strong>
                      </p>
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
      </div>
    </section>
  );
}
