"use client";

import { SignInButton } from "@clerk/nextjs";
import { ShieldCheck, Wrench } from "lucide-react";
import { CATEGORY_LABELS } from "@/lib/format";
import type { ToolCategory } from "@convex/lib/loanRules";

export interface PublicToolItem {
  _id: string;
  name: string;
  category: ToolCategory;
}

interface PublicCatalogProps {
  tools: PublicToolItem[] | undefined;
  authLoading?: boolean;
}

export function PublicCatalog({ tools, authLoading = false }: PublicCatalogProps) {
  return (
    <div className="min-h-screen bg-stone-50">
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-700 text-white">
              <Wrench className="h-4 w-4" aria-hidden="true" />
            </div>
            <span className="text-lg font-semibold tracking-tight text-stone-900">
              LendLoop
            </span>
          </div>
          {authLoading ? (
            <span
              role="status"
              aria-live="polite"
              className="text-xs text-stone-500"
            >
              Checking session...
            </span>
          ) : (
            <SignInButton mode="modal">
              <button
                type="button"
                className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white transition hover:bg-emerald-800 cursor-pointer"
              >
                Sign in to lend or borrow
              </button>
            </SignInButton>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-12">
        <section className="max-w-2xl">
          <h1 className="text-3xl font-semibold tracking-tight text-stone-900 sm:text-4xl">
            Borrow what you need. Lend what you don&apos;t.
          </h1>
          <p className="mt-3 text-base text-stone-600">
            A neighborhood tool library built on trust and privacy. Browse
            currently available tools below, then sign in to see full details,
            request a borrow window, or list your own gear.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <SignInButton mode="modal">
              <button
                type="button"
                className="rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-emerald-800 cursor-pointer"
              >
                Sign in to lend or borrow
              </button>
            </SignInButton>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-white px-3 py-1.5 text-xs text-stone-600">
              <ShieldCheck
                className="h-3.5 w-3.5 text-emerald-700"
                aria-hidden="true"
              />
              Public view shows tool name &amp; category only
            </span>
          </div>
        </section>

        <section className="mt-12" aria-labelledby="available-tools-heading">
          <div className="flex items-baseline justify-between border-b border-stone-200 pb-3">
            <h2
              id="available-tools-heading"
              className="text-sm font-semibold uppercase tracking-wider text-stone-500"
            >
              Available Tools
            </h2>
            {tools !== undefined && (
              <span className="text-xs text-stone-500">
                {tools.length} {tools.length === 1 ? "tool" : "tools"} ready to
                borrow
              </span>
            )}
          </div>

          {tools === undefined ? (
            <div
              role="status"
              aria-live="polite"
              className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
            >
              <span className="sr-only">Loading available tools...</span>
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  aria-hidden="true"
                  className="h-20 animate-pulse rounded-xl border border-stone-200 bg-white"
                />
              ))}
            </div>
          ) : tools.length === 0 ? (
            <div className="mt-6 rounded-xl border border-dashed border-stone-300 bg-white p-8 text-center">
              <p className="text-sm font-medium text-stone-700">
                No tools are listed as available right now.
              </p>
              <p className="mt-1 text-xs text-stone-500">
                Sign in to list the first tool in your community.
              </p>
            </div>
          ) : (
            <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {tools.map((tool) => (
                <li
                  key={tool._id}
                  className="flex items-center justify-between rounded-xl border border-stone-200 bg-white px-4 py-4 shadow-2xs"
                >
                  <span className="font-medium text-stone-900">{tool.name}</span>
                  <span className="ml-3 shrink-0 rounded-full bg-stone-100 px-2.5 py-1 text-xs font-medium text-stone-700">
                    {CATEGORY_LABELS[tool.category]}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}
