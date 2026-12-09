"use client";

import { useMutation, useQuery } from "convex/react";
import { ShieldCheck, Trash2, Calendar } from "lucide-react";
import { useState, type FormEvent } from "react";
import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import {
  getTodayUtc,
  TOOL_CATEGORIES,
  type ToolCategory,
} from "@convex/lib/loanRules";
import { CATEGORY_LABELS, CONDITION_LABELS } from "@/lib/format";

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
        text: err instanceof Error ? err.message : "Could not submit request",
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
        text: err instanceof Error ? err.message : "Failed to remove tool",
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
          className="text-lg font-semibold text-stone-900"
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
            className={`rounded-full px-3 py-1 text-xs font-medium transition cursor-pointer ${
              selectedCategory === "all"
                ? "bg-emerald-700 text-white"
                : "bg-white border border-stone-200 text-stone-700 hover:bg-stone-100"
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
              className={`rounded-full px-3 py-1 text-xs font-medium transition cursor-pointer ${
                selectedCategory === cat
                  ? "bg-emerald-700 text-white"
                  : "bg-white border border-stone-200 text-stone-700 hover:bg-stone-100"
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
              : "border-emerald-200 bg-emerald-50 text-emerald-900"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {tools === undefined || tools === null ? (
        <p role="status" className="mt-6 text-sm text-stone-500">
          Loading tools...
        </p>
      ) : tools.length === 0 ? (
        <div className="mt-6 rounded-xl border border-dashed border-stone-300 bg-white p-8 text-center">
          <p className="text-sm font-medium text-stone-700">
            No tools match this filter.
          </p>
        </div>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {tools.map((tool) => {
            const isFormOpen = borrowingToolId === tool._id;
            const isConfirmingRemove = confirmRemoveId === tool._id;
            const isRemoving = busyRemoveId === tool._id;
            return (
              <article
                key={tool._id}
                className="flex flex-col justify-between rounded-xl border border-stone-200 bg-white p-5 shadow-2xs"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-semibold text-stone-900">
                        {tool.name}
                      </h3>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
                        <span className="rounded-full bg-stone-100 px-2.5 py-0.5 font-medium text-stone-700">
                          {CATEGORY_LABELS[tool.category]}
                        </span>
                        <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-stone-600">
                          {CONDITION_LABELS[tool.condition]}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 font-medium ${
                            tool.isBorrowedToday
                              ? "bg-amber-100 text-amber-900"
                              : "bg-emerald-100 text-emerald-900"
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
                            className="rounded-lg bg-rose-700 px-2.5 py-1 text-xs font-medium text-white hover:bg-rose-800 disabled:opacity-50 cursor-pointer"
                          >
                            {isRemoving ? "Removing..." : "Confirm"}
                          </button>
                          <button
                            type="button"
                            disabled={isRemoving}
                            onClick={() => setConfirmRemoveId(null)}
                            className="rounded-lg border border-stone-200 px-2 py-1 text-xs text-stone-600 hover:bg-stone-100 cursor-pointer"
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
                          className="rounded-lg border border-rose-200 p-1.5 text-rose-700 hover:bg-rose-50 disabled:opacity-50 cursor-pointer"
                          aria-label={`Remove ${tool.name} as admin`}
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      ))}
                  </div>

                  <p className="mt-3 text-sm text-stone-600">
                    {tool.description}
                  </p>

                  <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-stone-500">
                    <span>
                      Listed by{" "}
                      <strong className="text-stone-700">
                        {tool.ownerName}
                      </strong>
                    </span>
                    {tool.ownerIsTrusted && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 font-medium text-emerald-800">
                        <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                        Trusted Lender
                      </span>
                    )}
                  </div>

                  {tool.bookedRanges.length > 0 && (
                    <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-stone-500">
                      <Calendar className="h-3 w-3" aria-hidden="true" />
                      <span>Booked:</span>
                      {tool.bookedRanges.map((r, i) => (
                        <span
                          key={`${r.startDate}-${r.endDate}-${i}`}
                          className="rounded bg-stone-100 px-1.5 py-0.5"
                        >
                          {r.startDate} → {r.endDate}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="mt-4 border-t border-stone-100 pt-3">
                  {tool.isOwnTool ? (
                    <span className="text-xs text-stone-400">Your listing</span>
                  ) : !isFormOpen ? (
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => openBorrowForm(tool._id)}
                      className="rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-medium text-white transition hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
                    >
                      Request to borrow
                    </button>
                  ) : (
                    <form
                      onSubmit={(e) => handleBorrowSubmit(e, tool._id)}
                      className="space-y-3"
                    >
                      <div className="grid grid-cols-2 gap-2">
                        <label className="block text-xs text-stone-600">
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
                            className="mt-1 w-full rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs text-stone-900"
                          />
                        </label>
                        <label className="block text-xs text-stone-600">
                          End date
                          <input
                            type="date"
                            required
                            value={endDate}
                            min={startDate}
                            onChange={(e) => setEndDate(e.target.value)}
                            className="mt-1 w-full rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs text-stone-900"
                          />
                        </label>
                      </div>
                      <label className="block text-xs text-stone-600">
                        Note (optional)
                        <input
                          type="text"
                          maxLength={300}
                          value={note}
                          onChange={(e) => setNote(e.target.value)}
                          placeholder="Weekend project, pickup time..."
                          className="mt-1 w-full rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs text-stone-900"
                        />
                      </label>
                      <div className="flex items-center gap-2">
                        <button
                          type="submit"
                          disabled={submitting}
                          className="rounded-lg bg-emerald-700 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
                        >
                          {submitting ? "Sending..." : "Send request"}
                        </button>
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={closeBorrowForm}
                          className="rounded-lg border border-stone-200 px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-100 disabled:opacity-50 cursor-pointer"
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
