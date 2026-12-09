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
          className="text-base font-semibold tracking-[-0.015em] text-[#f5f6f8]"
        >
          Admin Console
        </h2>
        <p className="mt-1 text-xs text-[#9ca3af]">
          Manage Trusted Lender badges and oversee all active community loans.
          You can also remove any listing directly from the All Tools tab.
        </p>
      </div>

      {feedback && (
        <div
          role={feedback.kind === "error" ? "alert" : "status"}
          className={`rounded-lg border px-4 py-2.5 text-sm ${
            feedback.kind === "error"
              ? "border-rose-500/30 bg-rose-500/10 text-rose-200"
              : "border-[#22c55e]/30 bg-[#22c55e]/12 text-[#4ade80]"
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div>
        <h3 className="font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-[#8b93a2]">
          Community Members
        </h3>
        {users === undefined || users === null ? (
          <p role="status" className="mt-3 text-sm text-[#9ca3af]">
            Loading members...
          </p>
        ) : users.length === 0 ? (
          <p className="mt-3 text-sm text-[#9ca3af]">
            No community members synced yet.
          </p>
        ) : (
          <ul className="surface-bevel mt-3 divide-y divide-white/[0.08] overflow-hidden rounded-xl border border-white/[0.09] bg-[#111317]">
            {users.map((u) => {
              const isBusy = busyUserId === u._id;
              return (
                <li
                  key={u._id}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5"
                >
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-[#f5f6f8]">
                      {u.name}
                    </span>
                    {u.role === "admin" && (
                      <span className="rounded-md border border-white/[0.14] bg-[#1e222a] px-2 py-0.5 font-mono text-[10.5px] font-semibold text-[#f5f6f8]">
                        Admin
                      </span>
                    )}
                    {u.isTrustedLender && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#22c55e]/30 bg-[#22c55e]/12 px-2 py-0.5 text-[11px] font-medium text-[#4ade80]">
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
                        ? "border border-white/[0.12] bg-[#171a20] text-[#9ca3af] hover:border-white/[0.22] hover:text-[#f5f6f8]"
                        : "bg-[#22c55e] text-[#03150a] hover:brightness-105"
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
        <h3 className="font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-[#8b93a2]">
          All Community Loans
        </h3>
        {loans === undefined || loans === null ? (
          <p role="status" className="mt-3 text-sm text-[#9ca3af]">
            Loading loans...
          </p>
        ) : loans.length === 0 ? (
          <p className="mt-3 text-sm text-[#9ca3af]">No loans recorded yet.</p>
        ) : (
          <div className="mt-3 space-y-3">
            {loans.map((loan) => {
              const isBusy = busyLoanId === loan._id;
              return (
                <article
                  key={loan._id}
                  className="surface-bevel rounded-xl border border-white/[0.09] bg-[#111317] p-4 transition-colors duration-150 hover:border-white/[0.16]"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="text-sm font-semibold text-[#f5f6f8]">
                          {loan.toolName}
                        </h4>
                        <span className="rounded-md border border-white/[0.08] bg-[#171a20] px-2 py-0.5 text-xs text-[#9ca3af]">
                          {CATEGORY_LABELS[loan.toolCategory]}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[#9ca3af]">
                        Lender:{" "}
                        <strong className="font-semibold text-[#f5f6f8]">
                          {loan.lenderName}
                        </strong>{" "}
                        · Borrower:{" "}
                        <strong className="font-semibold text-[#f5f6f8]">
                          {loan.borrowerName}
                        </strong>{" "}
                        ·{" "}
                        <span className="font-mono tabular-nums font-medium text-[#e5e7eb]">
                          {loan.startDate} → {loan.endDate}
                        </span>
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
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
      </div>
    </section>
  );
}
