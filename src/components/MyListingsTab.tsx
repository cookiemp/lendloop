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
import { CATEGORY_LABELS, CONDITION_LABELS } from "@/lib/format";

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
        text: err instanceof Error ? err.message : "Could not save tool",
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
        text: err instanceof Error ? err.message : "Could not remove tool",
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
          className="text-lg font-semibold text-stone-900"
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
          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-medium text-white transition hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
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
              ? "border-rose-200 bg-rose-50 text-rose-800"
              : "border-emerald-200 bg-emerald-50 text-emerald-900"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {(showCreateForm || editingId) && (
        <form
          onSubmit={handleSubmit}
          className="mt-4 space-y-4 rounded-xl border border-stone-200 bg-white p-5 shadow-2xs"
        >
          <h3 className="text-sm font-semibold text-stone-900">
            {editingId ? "Edit tool listing" : "List a new tool"}
          </h3>
          <div className="grid gap-4 sm:grid-cols-3">
            <label className="block text-xs font-medium text-stone-700 sm:col-span-1">
              Tool name
              <input
                type="text"
                required
                minLength={2}
                maxLength={100}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Cordless Drill"
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-900"
              />
            </label>
            <label className="block text-xs font-medium text-stone-700">
              Category
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ToolCategory)}
                className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900"
              >
                {TOOL_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {CATEGORY_LABELS[c]}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-xs font-medium text-stone-700">
              Condition
              <select
                value={condition}
                onChange={(e) => setCondition(e.target.value as ToolCondition)}
                className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900"
              >
                {TOOL_CONDITIONS.map((c) => (
                  <option key={c} value={c}>
                    {CONDITION_LABELS[c]}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="block text-xs font-medium text-stone-700">
            Short description
            <textarea
              required
              rows={2}
              maxLength={500}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Include accessories, battery notes, or pickup preferences..."
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-900"
            />
          </label>
          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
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
              className="rounded-lg border border-stone-200 px-3.5 py-2 text-xs font-medium text-stone-700 hover:bg-stone-100 disabled:opacity-50 cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {myTools === undefined || myTools === null ? (
        <p role="status" className="mt-6 text-sm text-stone-500">
          Loading your listings...
        </p>
      ) : myTools.length === 0 ? (
        <div className="mt-6 rounded-xl border border-dashed border-stone-300 bg-white p-8 text-center">
          <p className="text-sm font-medium text-stone-700">
            You haven&apos;t listed any tools yet.
          </p>
          <p className="mt-1 text-xs text-stone-500">
            Click &ldquo;List a tool&rdquo; above to share gear with your
            neighbors.
          </p>
        </div>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {myTools.map((tool) => {
            const isConfirming = confirmRemoveId === tool._id;
            const isRemoving = busyRemoveId === tool._id;
            return (
              <article
                key={tool._id}
                className="rounded-xl border border-stone-200 bg-white p-5 shadow-2xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-semibold text-stone-900">
                      {tool.name}
                    </h3>
                    <div className="mt-1 flex flex-wrap gap-1.5 text-xs">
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
                        {tool.isBorrowedToday ? "On Loan" : "Available"}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    {isConfirming ? (
                      <>
                        <button
                          type="button"
                          disabled={isRemoving}
                          onClick={() => handleRemove(tool._id, tool.name)}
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
                          className="rounded-lg border border-stone-200 p-1.5 text-stone-600 hover:bg-stone-100 disabled:opacity-50 cursor-pointer"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          disabled={saving || busyRemoveId !== null}
                          onClick={() => setConfirmRemoveId(tool._id)}
                          aria-label={`Remove ${tool.name}`}
                          className="rounded-lg border border-rose-200 p-1.5 text-rose-700 hover:bg-rose-50 disabled:opacity-50 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
                <p className="mt-3 text-sm text-stone-600">
                  {tool.description}
                </p>
                <p className="mt-3 text-xs text-stone-500">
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
