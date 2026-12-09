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
        text: formatErrorMessage(err, "Failed to update user"),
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
        text: formatErrorMessage(err, "Failed to update loan"),
      });
    } finally {
      setBusyLoanId(null);
    }
  }

  return (
    <section aria-labelledby="admin-heading" className="space-y-8">
      <div>
        <h2
          id="admin-heading"
          className="text-base font-semibold tracking-tight text-[#14171a]"
        >
          Admin Console
        </h2>
        <p className="mt-1 text-xs text-[#525866]">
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
              : "border-emerald-200 bg-[#ebf6f2] text-[#0b533f]"
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div>
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[#525866]">
          Community Members
        </h3>
        {users === undefined || users === null ? (
          <p role="status" className="mt-3 text-sm text-[#525866]">
            Loading members...
          </p>
        ) : users.length === 0 ? (
          <p className="mt-3 text-sm text-[#525866]">
            No community members synced yet.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-[#efefe9] overflow-hidden rounded-xl border border-[#e2e4e0] bg-white shadow-[0_1px_2px_rgba(20,23,26,0.04)]">
            {users.map((u) => {
              const isBusy = busyUserId === u._id;
              return (
                <li
                  key={u._id}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5"
                >
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-[#14171a]">
                      {u.name}
                    </span>
                    {u.role === "admin" && (
                      <span className="rounded-md bg-[#14171a] px-2 py-0.5 text-[11px] font-semibold text-white">
                        Admin
                      </span>
                    )}
                    {u.isTrustedLender && (
                      <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-[#ebf6f2] px-2 py-0.5 text-[11px] font-medium text-[#0b533f]">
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
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition disabled:opacity-50 cursor-pointer ${
                      u.isTrustedLender
                        ? "border border-[#e2e4e0] text-[#525866] hover:bg-[#f6f6f3] hover:text-[#14171a]"
                        : "bg-[#0f6b52] text-white hover:bg-[#0b533f]"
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
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[#525866]">
          All Community Loans
        </h3>
        {loans === undefined || loans === null ? (
          <p role="status" className="mt-3 text-sm text-[#525866]">
            Loading loans...
          </p>
        ) : loans.length === 0 ? (
          <p className="mt-3 text-sm text-[#525866]">No loans recorded yet.</p>
        ) : (
          <div className="mt-3 space-y-3">
            {loans.map((loan) => {
              const isBusy = busyLoanId === loan._id;
              return (
                <article
                  key={loan._id}
                  className="rounded-xl border border-[#e2e4e0] bg-white p-4 shadow-[0_1px_2px_rgba(20,23,26,0.04)]"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="text-sm font-semibold text-[#14171a]">
                          {loan.toolName}
                        </h4>
                        <span className="rounded-md border border-[#e2e4e0] bg-[#f6f6f3] px-2 py-0.5 text-xs text-[#525866]">
                          {CATEGORY_LABELS[loan.toolCategory]}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[#525866]">
                        Lender:{" "}
                        <strong className="font-semibold text-[#14171a]">
                          {loan.lenderName}
                        </strong>{" "}
                        · Borrower:{" "}
                        <strong className="font-semibold text-[#14171a]">
                          {loan.borrowerName}
                        </strong>{" "}
                        ·{" "}
                        <span className="font-mono tabular-nums font-medium text-[#14171a]">
                          {loan.startDate} → {loan.endDate}
                        </span>
                      </p>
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
      </div>
    </section>
  );
}
