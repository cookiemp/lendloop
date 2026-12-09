"use client";

import { useMutation, useQuery } from "convex/react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import {
  TOOL_CATEGORIES,
  TOOL_CONDITIONS,
  type ToolCategory,
  type ToolCondition,
} from "@convex/lib/loanRules";
import {
  CATEGORY_LABELS,
  CONDITION_LABELS,
  formatErrorMessage,
} from "@/lib/format";
import { CategoryIcon } from "./LendLoopMark";

export function MyListingsTab() {
  const myTools = useQuery(api.tools.listMine, {});
  const createTool = useMutation(api.tools.create);
  const updateTool = useMutation(api.tools.update);
  const removeTool = useMutation(api.tools.remove);

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingId, setEditingId] = useState<Id<"tools"> | null>(null);

  const [name, setName] = useState("");
  const [category, setCategory] = useState<ToolCategory>("power_tools");
  const [condition, setCondition] = useState<ToolCondition>("good");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);

  const [confirmRemoveId, setConfirmRemoveId] = useState<Id<"tools"> | null>(
    null,
  );
  const [busyRemoveId, setBusyRemoveId] = useState<Id<"tools"> | null>(null);

  const [feedback, setFeedback] = useState<{
    kind: "error" | "success";
    text: string;
  } | null>(null);

  function resetForm(clearFeedback = false) {
    setName("");
    setCategory("power_tools");
    setCondition("good");
    setDescription("");
    setEditingId(null);
    setShowCreateForm(false);
    if (clearFeedback) setFeedback(null);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmedName = name.trim();
    const trimmedDescription = description.trim();
    if (trimmedName.length < 2) {
      setFeedback({
        kind: "error",
        text: "Tool name must be at least 2 non-space characters.",
      });
      return;
    }
    if (trimmedDescription.length < 1) {
      setFeedback({ kind: "error", text: "Description is required." });
      return;
    }

    setSaving(true);
    setFeedback(null);
    try {
      if (editingId) {
        await updateTool({
          toolId: editingId,
          name: trimmedName,
          category,
          condition,
          description: trimmedDescription,
        });
        setFeedback({ kind: "success", text: "Listing updated." });
      } else {
        await createTool({
          name: trimmedName,
          category,
          condition,
          description: trimmedDescription,
        });
        setFeedback({ kind: "success", text: "Tool listed!" });
      }
      resetForm(false);
    } catch (err) {
      setFeedback({
        kind: "error",
        text: formatErrorMessage(err, "Could not save tool"),
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleRemove(toolId: Id<"tools">, toolName: string) {
    setBusyRemoveId(toolId);
    setFeedback(null);
    try {
      await removeTool({ toolId });
      setConfirmRemoveId(null);
      if (editingId === toolId) {
        resetForm(false);
      }
      setFeedback({ kind: "success", text: `Removed "${toolName}".` });
    } catch (err) {
      setFeedback({
        kind: "error",
        text: formatErrorMessage(err, "Could not remove tool"),
      });
    } finally {
      setBusyRemoveId(null);
    }
  }

  return (
    <section aria-labelledby="my-listings-heading">
      <div className="flex items-center justify-between gap-3">
        <h2
          id="my-listings-heading"
          className="text-base font-semibold tracking-[-0.015em] text-[#f5f6f8]"
        >
          My Listings
        </h2>
        <button
          type="button"
          disabled={saving}
          onClick={() => {
            if (showCreateForm || editingId) {
              resetForm(true);
            } else {
              setFeedback(null);
              setShowCreateForm(true);
            }
          }}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#22c55e] px-3.5 py-2 text-xs font-semibold text-[#03150a] shadow-[inset_0_1px_0_rgba(255,255,255,0.25)] transition duration-150 hover:brightness-105 disabled:opacity-50 cursor-pointer"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          {showCreateForm || editingId ? "Close form" : "List a tool"}
        </button>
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

      {(showCreateForm || editingId) && (
        <form
          onSubmit={handleSubmit}
          className="surface-bevel mt-4 space-y-4 rounded-xl border border-white/[0.12] bg-[#111317] p-5"
        >
          <h3 className="text-sm font-semibold text-[#f5f6f8]">
            {editingId ? "Edit tool listing" : "List a new tool"}
          </h3>
          <div className="grid gap-4 sm:grid-cols-3">
            <label className="block text-xs font-medium text-[#9ca3af] sm:col-span-1">
              Tool name
              <input
                type="text"
                required
                minLength={2}
                maxLength={100}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Cordless Drill"
                className="mt-1 w-full rounded-lg border border-white/[0.12] bg-[#0b0c0e] px-3 py-2 text-sm text-[#f5f6f8] placeholder:text-[#8b93a2]"
              />
            </label>
            <label className="block text-xs font-medium text-[#9ca3af]">
              Category
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ToolCategory)}
                className="mt-1 w-full rounded-lg border border-white/[0.12] bg-[#0b0c0e] px-3 py-2 text-sm text-[#f5f6f8]"
              >
                {TOOL_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {CATEGORY_LABELS[c]}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-xs font-medium text-[#9ca3af]">
              Condition
              <select
                value={condition}
                onChange={(e) => setCondition(e.target.value as ToolCondition)}
                className="mt-1 w-full rounded-lg border border-white/[0.12] bg-[#0b0c0e] px-3 py-2 text-sm text-[#f5f6f8]"
              >
                {TOOL_CONDITIONS.map((c) => (
                  <option key={c} value={c}>
                    {CONDITION_LABELS[c]}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="block text-xs font-medium text-[#9ca3af]">
            Short description
            <textarea
              required
              rows={2}
              maxLength={500}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Include accessories, battery notes, or pickup preferences..."
              className="mt-1 w-full rounded-lg border border-white/[0.12] bg-[#0b0c0e] px-3 py-2 text-sm text-[#f5f6f8] placeholder:text-[#8b93a2]"
            />
          </label>
          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-[#22c55e] px-4 py-2 text-xs font-semibold text-[#03150a] hover:brightness-105 disabled:opacity-50 cursor-pointer"
            >
              {saving
                ? "Saving..."
                : editingId
                  ? "Save changes"
                  : "Publish listing"}
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => resetForm(true)}
              className="rounded-lg border border-white/[0.12] px-3.5 py-2 text-xs font-medium text-[#9ca3af] hover:bg-[#171a20] hover:text-[#f5f6f8] disabled:opacity-50 cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {myTools === undefined || myTools === null ? (
        <p role="status" className="mt-6 text-sm text-[#9ca3af]">
          Loading your listings...
        </p>
      ) : myTools.length === 0 ? (
        <div className="mt-5 rounded-xl border border-dashed border-white/[0.12] bg-[#111317] px-6 py-12 text-center">
          <p className="text-sm font-semibold text-[#f5f6f8]">
            You haven&apos;t listed any tools yet.
          </p>
          <p className="mt-1 text-xs text-[#9ca3af]">
            Click &ldquo;List a tool&rdquo; above to share gear with your
            neighbors.
          </p>
        </div>
      ) : (
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          {myTools.map((tool) => {
            const isConfirming = confirmRemoveId === tool._id;
            const isRemoving = busyRemoveId === tool._id;
            return (
              <article
                key={tool._id}
                className="surface-bevel rounded-xl border border-white/[0.09] bg-[#111317] p-5 transition-colors duration-150 hover:border-white/[0.16]"
              >
                <div className="flex items-start justify-between gap-2">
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
                      <div className="mt-1.5 flex flex-wrap gap-1.5 text-xs">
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
                          {tool.isBorrowedToday ? "On Loan" : "Available"}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {isConfirming ? (
                      <>
                        <button
                          type="button"
                          disabled={isRemoving}
                          onClick={() => handleRemove(tool._id, tool.name)}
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
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          disabled={saving || busyRemoveId !== null}
                          onClick={() => {
                            setFeedback(null);
                            setEditingId(tool._id);
                            setShowCreateForm(false);
                            setName(tool.name);
                            setCategory(tool.category);
                            setCondition(tool.condition);
                            setDescription(tool.description);
                          }}
                          aria-label={`Edit ${tool.name}`}
                          className="rounded-lg border border-white/[0.1] bg-[#171a20] p-1.5 text-[#9ca3af] transition hover:border-white/[0.2] hover:text-[#f5f6f8] disabled:opacity-50 cursor-pointer"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          disabled={saving || busyRemoveId !== null}
                          onClick={() => setConfirmRemoveId(tool._id)}
                          aria-label={`Remove ${tool.name}`}
                          className="rounded-lg border border-rose-500/25 bg-rose-500/10 p-1.5 text-rose-300 transition hover:bg-rose-500/20 disabled:opacity-50 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
                <p className="mt-3.5 text-sm leading-relaxed text-[#9ca3af]">
                  {tool.description}
                </p>
                <p className="mt-4 border-t border-white/[0.08] pt-3 font-mono text-xs tabular-nums text-[#8b93a2]">
                  {tool.activeLoanCount} active{" "}
                  {tool.activeLoanCount === 1 ? "loan" : "loans"} ·{" "}
                  {tool.pendingLoanCount} pending{" "}
                  {tool.pendingLoanCount === 1 ? "request" : "requests"}
                </p>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
