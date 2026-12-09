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
import { CategoryIcon } from "./LendLoopMark";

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
          className="text-base font-semibold tracking-[-0.015em] text-[#f5f6f8]"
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
            className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition duration-150 cursor-pointer ${
              selectedCategory === "all"
                ? "surface-bevel border-[#22c55e]/35 bg-[#22c55e]/15 text-[#4ade80]"
                : "border-white/[0.08] bg-[#111317] text-[#9ca3af] hover:border-white/[0.16] hover:text-[#f5f6f8]"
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
              className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition duration-150 cursor-pointer ${
                selectedCategory === cat
                  ? "surface-bevel border-[#22c55e]/35 bg-[#22c55e]/15 text-[#4ade80]"
                  : "border-white/[0.08] bg-[#111317] text-[#9ca3af] hover:border-white/[0.16] hover:text-[#f5f6f8]"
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
              ? "border-rose-500/30 bg-rose-500/10 text-rose-200"
              : "border-[#22c55e]/30 bg-[#22c55e]/12 text-[#4ade80]"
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
              className="h-44 animate-pulse rounded-xl border border-white/[0.08] bg-[#111317]"
            />
          ))}
        </div>
      ) : tools.length === 0 ? (
        <div className="mt-6 rounded-xl border border-dashed border-white/[0.12] bg-[#111317] px-6 py-12 text-center">
          <p className="text-sm font-semibold text-[#f5f6f8]">
            No tools match this filter.
          </p>
          <p className="mt-1 text-xs text-[#9ca3af]">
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
                className="surface-bevel flex flex-col justify-between rounded-xl border border-white/[0.09] bg-[#111317] p-5 transition-colors duration-150 hover:border-white/[0.16]"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-start gap-3">
                      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/[0.08] bg-[#171a20] text-[#9ca3af]">
                        <CategoryIcon
                          category={tool.category}
                          className="h-4 w-4"
                        />
                      </span>
                      <div className="min-w-0">
                        <h3 className="text-base font-semibold tracking-[-0.015em] text-[#f5f6f8]">
                          {tool.name}
                        </h3>
                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs">
                          <span className="rounded-md border border-white/[0.08] bg-[#171a20] px-2 py-0.5 font-medium text-[#9ca3af]">
                            {CATEGORY_LABELS[tool.category]}
                          </span>
                          <span className="rounded-md bg-[#171a20] px-2 py-0.5 text-[#9ca3af]">
                            {CONDITION_LABELS[tool.condition]}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 font-medium ${
                              tool.isBorrowedToday
                                ? "border-amber-500/30 bg-amber-500/12 text-amber-300"
                                : "border-[#22c55e]/30 bg-[#22c55e]/12 text-[#4ade80]"
                            }`}
                          >
                            <span
                              aria-hidden="true"
                              className={`h-1.5 w-1.5 rounded-full ${
                                tool.isBorrowedToday
                                  ? "bg-amber-400"
                                  : "bg-[#22c55e]"
                              }`}
                            />
                            {tool.isBorrowedToday
                              ? "Currently Borrowed"
                              : "Available"}
                          </span>
                        </div>
                      </div>
                    </div>
                    {isAdmin &&
                      (isConfirmingRemove ? (
                        <div className="flex shrink-0 items-center gap-1.5">
                          <button
                            type="button"
                            disabled={isRemoving}
                            onClick={() =>
                              handleAdminRemove(tool._id, tool.name)
                            }
                            className="rounded-md bg-rose-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-rose-500 disabled:opacity-50 cursor-pointer"
                          >
                            {isRemoving ? "Removing..." : "Confirm"}
                          </button>
                          <button
                            type="button"
                            disabled={isRemoving}
                            onClick={() => setConfirmRemoveId(null)}
                            className="rounded-md border border-white/[0.12] px-2 py-1 text-xs text-[#9ca3af] hover:bg-[#171a20] cursor-pointer"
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
                          className="shrink-0 rounded-lg border border-rose-500/25 bg-rose-500/10 p-1.5 text-rose-300 transition hover:bg-rose-500/20 disabled:opacity-50 cursor-pointer"
                          aria-label={`Remove ${tool.name} as admin`}
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      ))}
                  </div>

                  <p className="mt-3.5 text-sm leading-relaxed text-[#9ca3af]">
                    {tool.description}
                  </p>

                  <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-[#9ca3af]">
                    <span>
                      Listed by{" "}
                      <strong className="font-semibold text-[#f5f6f8]">
                        {tool.ownerName}
                      </strong>
                    </span>
                    {tool.ownerIsTrusted && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#22c55e]/30 bg-[#22c55e]/12 px-2 py-0.5 font-medium text-[#4ade80]">
                        <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                        Trusted Lender
                      </span>
                    )}
                  </div>

                  {tool.bookedRanges.length > 0 && (
                    <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px] text-[#9ca3af]">
                      <Calendar className="h-3 w-3" aria-hidden="true" />
                      <span>Booked:</span>
                      {tool.bookedRanges.map((r, i) => (
                        <span
                          key={`${r.startDate}-${r.endDate}-${i}`}
                          className="rounded border border-white/[0.08] bg-[#171a20] px-1.5 py-0.5 font-mono tabular-nums text-[#e5e7eb]"
                        >
                          {r.startDate} → {r.endDate}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="mt-4 border-t border-white/[0.08] pt-3.5">
                  {tool.isOwnTool ? (
                    <span className="font-mono text-xs text-[#8b93a2]">
                      Your listing
                    </span>
                  ) : tool.myPendingLoan ? (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-500/25 bg-amber-500/10 px-3 py-2 text-xs">
                      <span className="font-medium text-amber-300">
                        Request pending
                      </span>
                      <span className="font-mono tabular-nums text-amber-200/85">
                        {tool.myPendingLoan.startDate} →{" "}
                        {tool.myPendingLoan.endDate}
                      </span>
                    </div>
                  ) : !isFormOpen ? (
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => openBorrowForm(tool._id)}
                      className="surface-bevel rounded-lg border border-white/[0.14] bg-[#171a20] px-3.5 py-2 text-xs font-semibold text-[#f5f6f8] transition duration-150 hover:border-[#22c55e] hover:bg-[#22c55e] hover:text-[#03150a] disabled:opacity-50 cursor-pointer"
                    >
                      Request to borrow
                    </button>
                  ) : (
                    <form
                      onSubmit={(e) => handleBorrowSubmit(e, tool._id)}
                      className="space-y-3"
                    >
                      <div className="grid grid-cols-1 gap-2.5 lg:grid-cols-2">
                        <label className="block text-xs font-medium text-[#9ca3af]">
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
                            className="mt-1 w-full rounded-lg border border-white/[0.12] bg-[#0b0c0e] px-2.5 py-1.5 font-mono text-xs text-[#f5f6f8] [color-scheme:dark]"
                          />
                        </label>
                        <label className="block text-xs font-medium text-[#9ca3af]">
                          End date
                          <input
                            type="date"
                            required
                            value={endDate}
                            min={startDate}
                            onChange={(e) => setEndDate(e.target.value)}
                            className="mt-1 w-full rounded-lg border border-white/[0.12] bg-[#0b0c0e] px-2.5 py-1.5 font-mono text-xs text-[#f5f6f8] [color-scheme:dark]"
                          />
                        </label>
                      </div>
                      <label className="block text-xs font-medium text-[#9ca3af]">
                        Note (optional)
                        <input
                          type="text"
                          maxLength={300}
                          value={note}
                          onChange={(e) => setNote(e.target.value)}
                          placeholder="Weekend project, pickup time..."
                          className="mt-1 w-full rounded-lg border border-white/[0.12] bg-[#0b0c0e] px-2.5 py-1.5 text-xs text-[#f5f6f8] placeholder:text-[#8b93a2]"
                        />
                      </label>
                      <div className="flex items-center gap-2">
                        <button
                          type="submit"
                          disabled={submitting}
                          className="rounded-lg bg-[#22c55e] px-3.5 py-1.5 text-xs font-semibold text-[#03150a] transition hover:brightness-105 disabled:opacity-50 cursor-pointer"
                        >
                          {submitting ? "Sending..." : "Send request"}
                        </button>
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={closeBorrowForm}
                          className="rounded-lg border border-white/[0.12] px-3 py-1.5 text-xs font-medium text-[#9ca3af] hover:bg-[#171a20] hover:text-[#f5f6f8] disabled:opacity-50 cursor-pointer"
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
