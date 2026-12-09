"use client";

import { useMutation, useQuery } from "convex/react";
import { Calendar, ShieldCheck, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import {
  getTodayUtc,
  TOOL_CATEGORIES,
  type ToolCategory,
} from "@convex/lib/loanRules";
import {
  CATEGORY_LABELS,
  CONDITION_LABELS,
  formatErrorMessage,
} from "@/lib/format";

interface AllToolsTabProps {
  isAdmin: boolean;
}

export function AllToolsTab({ isAdmin }: AllToolsTabProps) {
  const [selectedCategory, setSelectedCategory] = useState<
    ToolCategory | "all"
  >("all");
  const tools = useQuery(
    api.tools.listAuthenticated,
    selectedCategory === "all" ? {} : { category: selectedCategory },
  );
  const requestBorrow = useMutation(api.loans.requestBorrow);
  const adminRemove = useMutation(api.tools.adminRemove);

  const [borrowingToolId, setBorrowingToolId] = useState<Id<"tools"> | null>(
    null,
  );
  const [startDate, setStartDate] = useState(() => getTodayUtc());
  const [endDate, setEndDate] = useState(() => getTodayUtc());
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [confirmRemoveId, setConfirmRemoveId] = useState<Id<"tools"> | null>(
    null,
  );
  const [busyRemoveId, setBusyRemoveId] = useState<Id<"tools"> | null>(null);

  const [feedback, setFeedback] = useState<{
    kind: "error" | "success";
    text: string;
  } | null>(null);

  function openBorrowForm(toolId: Id<"tools">) {
    const today = getTodayUtc();
    setStartDate(today);
    setEndDate(today);
    setNote("");
    setFeedback(null);
    setBorrowingToolId(toolId);
  }

  function closeBorrowForm() {
    setBorrowingToolId(null);
    setNote("");
    setFeedback(null);
  }

  async function handleBorrowSubmit(e: FormEvent, toolId: Id<"tools">) {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    try {
      await requestBorrow({
        toolId,
        startDate,
        endDate,
        note: note.trim() ? note.trim() : undefined,
      });
      setBorrowingToolId(null);
      setNote("");
      setFeedback({ kind: "success", text: "Borrow request submitted!" });
    } catch (err) {
      setFeedback({
        kind: "error",
        text: formatErrorMessage(err, "Could not submit request"),
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAdminRemove(toolId: Id<"tools">, toolName: string) {
    setBusyRemoveId(toolId);
    setFeedback(null);
    try {
      await adminRemove({ toolId });
      setConfirmRemoveId(null);
      setFeedback({
        kind: "success",
        text: `Removed listing "${toolName}".`,
      });
    } catch (err) {
      setFeedback({
        kind: "error",
        text: formatErrorMessage(err, "Failed to remove tool"),
      });
    } finally {
      setBusyRemoveId(null);
    }
  }

  return (
    <section aria-labelledby="all-tools-heading">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2
          id="all-tools-heading"
          className="text-base font-semibold tracking-tight text-[#14171a]"
        >
          Community Tools
        </h2>
        <div
          role="group"
          aria-label="Filter by category"
          className="flex flex-wrap gap-1.5"
        >
          <button
            type="button"
            aria-pressed={selectedCategory === "all"}
            onClick={() => setSelectedCategory("all")}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition duration-150 cursor-pointer ${
              selectedCategory === "all"
                ? "bg-[#0f6b52] text-white shadow-2xs"
                : "border border-[#e2e4e0] bg-white text-[#525866] hover:border-[#cfd3cd] hover:text-[#14171a]"
            }`}
          >
            All
          </button>
          {TOOL_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              aria-pressed={selectedCategory === cat}
              onClick={() => setSelectedCategory(cat)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition duration-150 cursor-pointer ${
                selectedCategory === cat
                  ? "bg-[#0f6b52] text-white shadow-2xs"
                  : "border border-[#e2e4e0] bg-white text-[#525866] hover:border-[#cfd3cd] hover:text-[#14171a]"
              }`}
            >
              {CATEGORY_LABELS[cat]}
            </button>
          ))}
        </div>
      </div>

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

      {tools === undefined || tools === null ? (
        <div role="status" className="mt-6 grid gap-4 sm:grid-cols-2">
          <span className="sr-only">Loading tools...</span>
          {[1, 2].map((n) => (
            <div
              key={n}
              aria-hidden="true"
              className="h-44 animate-pulse rounded-xl border border-[#e2e4e0] bg-white"
            />
          ))}
        </div>
      ) : tools.length === 0 ? (
        <div className="mt-6 rounded-xl border border-dashed border-[#cfd3cd] bg-white px-6 py-12 text-center">
          <p className="text-sm font-semibold text-[#14171a]">
            No tools match this filter.
          </p>
          <p className="mt-1 text-xs text-[#525866]">
            Try selecting another category or list one of your own tools.
          </p>
        </div>
      ) : (
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          {tools.map((tool) => {
            const isFormOpen = borrowingToolId === tool._id;
            const isConfirmingRemove = confirmRemoveId === tool._id;
            const isRemoving = busyRemoveId === tool._id;
            return (
              <article
                key={tool._id}
                className="flex flex-col justify-between rounded-xl border border-[#e2e4e0] bg-white p-5 shadow-[0_1px_2px_rgba(20,23,26,0.04)] transition-colors duration-150 hover:border-[#cfd3cd]"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-base font-semibold tracking-tight text-[#14171a]">
                        {tool.name}
                      </h3>
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs">
                        <span className="rounded-md border border-[#e2e4e0] bg-[#f6f6f3] px-2 py-0.5 font-medium text-[#525866]">
                          {CATEGORY_LABELS[tool.category]}
                        </span>
                        <span className="rounded-md bg-[#f6f6f3] px-2 py-0.5 text-[#525866]">
                          {CONDITION_LABELS[tool.condition]}
                        </span>
                        <span
                          className={`rounded-md px-2 py-0.5 font-medium ${
                            tool.isBorrowedToday
                              ? "bg-amber-50 text-amber-800 border border-amber-200"
                              : "bg-[#ebf6f2] text-[#0b533f] border border-emerald-200"
                          }`}
                        >
                          {tool.isBorrowedToday
                            ? "Currently Borrowed"
                            : "Available"}
                        </span>
                      </div>
                    </div>
                    {isAdmin &&
                      (isConfirmingRemove ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={isRemoving}
                            onClick={() =>
                              handleAdminRemove(tool._id, tool.name)
                            }
                            className="rounded-md bg-rose-700 px-2.5 py-1 text-xs font-medium text-white hover:bg-rose-800 disabled:opacity-50 cursor-pointer"
                          >
                            {isRemoving ? "Removing..." : "Confirm"}
                          </button>
                          <button
                            type="button"
                            disabled={isRemoving}
                            onClick={() => setConfirmRemoveId(null)}
                            className="rounded-md border border-[#e2e4e0] px-2 py-1 text-xs text-[#525866] hover:bg-[#f6f6f3] cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={busyRemoveId !== null}
                          onClick={() => setConfirmRemoveId(tool._id)}
                          title="Remove listing (Admin)"
                          className="rounded-lg border border-rose-200 p-1.5 text-rose-700 transition hover:bg-rose-50 disabled:opacity-50 cursor-pointer"
                          aria-label={`Remove ${tool.name} as admin`}
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      ))}
                  </div>

                  <p className="mt-3 text-sm leading-relaxed text-[#525866]">
                    {tool.description}
                  </p>

                  <div className="mt-3.5 flex flex-wrap items-center gap-2 text-xs text-[#525866]">
                    <span>
                      Listed by{" "}
                      <strong className="font-semibold text-[#14171a]">
                        {tool.ownerName}
                      </strong>
                    </span>
                    {tool.ownerIsTrusted && (
                      <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-[#ebf6f2] px-2 py-0.5 font-medium text-[#0b533f]">
                        <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                        Trusted Lender
                      </span>
                    )}
                  </div>

                  {tool.bookedRanges.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11px] text-[#525866]">
                      <Calendar className="h-3 w-3" aria-hidden="true" />
                      <span>Booked:</span>
                      {tool.bookedRanges.map((r, i) => (
                        <span
                          key={`${r.startDate}-${r.endDate}-${i}`}
                          className="rounded bg-[#f6f6f3] px-1.5 py-0.5 font-mono tabular-nums text-[#14171a]"
                        >
                          {r.startDate} → {r.endDate}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="mt-4 border-t border-[#efefe9] pt-3.5">
                  {tool.isOwnTool ? (
                    <span className="text-xs font-medium text-[#8a9099]">
                      Your listing
                    </span>
                  ) : tool.myPendingLoan ? (
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="inline-flex items-center gap-1.5 rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1 font-medium text-amber-900">
                        Request pending
                      </span>
                      <span className="font-mono tabular-nums text-[#525866]">
                        {tool.myPendingLoan.startDate} →{" "}
                        {tool.myPendingLoan.endDate}
                      </span>
                    </div>
                  ) : !isFormOpen ? (
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => openBorrowForm(tool._id)}
                      className="rounded-lg bg-[#0f6b52] px-3.5 py-2 text-xs font-semibold text-white shadow-2xs transition duration-150 hover:bg-[#0b533f] disabled:opacity-50 cursor-pointer"
                    >
                      Request to borrow
                    </button>
                  ) : (
                    <form
                      onSubmit={(e) => handleBorrowSubmit(e, tool._id)}
                      className="space-y-3"
                    >
                      <div className="grid grid-cols-2 gap-2.5">
                        <label className="block text-xs font-medium text-[#525866]">
                          Start date
                          <input
                            type="date"
                            required
                            value={startDate}
                            min={getTodayUtc()}
                            onChange={(e) => {
                              const next = e.target.value;
                              setStartDate(next);
                              if (!endDate || next > endDate) {
                                setEndDate(next);
                              }
                            }}
                            className="mt-1 w-full rounded-lg border border-[#cfd3cd] bg-white px-2.5 py-1.5 font-mono text-xs text-[#14171a]"
                          />
                        </label>
                        <label className="block text-xs font-medium text-[#525866]">
                          End date
                          <input
                            type="date"
                            required
                            value={endDate}
                            min={startDate}
                            onChange={(e) => setEndDate(e.target.value)}
                            className="mt-1 w-full rounded-lg border border-[#cfd3cd] bg-white px-2.5 py-1.5 font-mono text-xs text-[#14171a]"
                          />
                        </label>
                      </div>
                      <label className="block text-xs font-medium text-[#525866]">
                        Note (optional)
                        <input
                          type="text"
                          maxLength={300}
                          value={note}
                          onChange={(e) => setNote(e.target.value)}
                          placeholder="Weekend project, pickup time..."
                          className="mt-1 w-full rounded-lg border border-[#cfd3cd] bg-white px-2.5 py-1.5 text-xs text-[#14171a]"
                        />
                      </label>
                      <div className="flex items-center gap-2">
                        <button
                          type="submit"
                          disabled={submitting}
                          className="rounded-lg bg-[#0f6b52] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#0b533f] disabled:opacity-50 cursor-pointer"
                        >
                          {submitting ? "Sending..." : "Send request"}
                        </button>
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={closeBorrowForm}
                          className="rounded-lg border border-[#e2e4e0] px-3 py-1.5 text-xs font-medium text-[#525866] hover:bg-[#f6f6f3] disabled:opacity-50 cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
