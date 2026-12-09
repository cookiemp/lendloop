"use client";

import { SignInButton } from "@clerk/nextjs";
import { ArrowRight, Lock, ShieldCheck, Wrench } from "lucide-react";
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
    <div className="min-h-screen bg-[#f6f6f3] text-[#14171a]">
      <header className="sticky top-0 z-20 border-b border-[#e2e4e0] bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0f6b52] text-white shadow-xs">
              <Wrench className="h-4 w-4" aria-hidden="true" />
            </div>
            <span className="text-base font-bold tracking-tight text-[#14171a]">
              LendLoop
            </span>
          </div>

          {authLoading ? (
            <span
              role="status"
              aria-live="polite"
              className="text-xs font-medium text-[#525866]"
            >
              Checking session...
            </span>
          ) : (
            <SignInButton mode="modal">
              <button
                type="button"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0f6b52] px-4 py-2 text-sm font-medium text-white shadow-xs transition duration-150 hover:bg-[#0b533f] active:scale-[0.99] cursor-pointer"
              >
                Sign in to lend or borrow
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </SignInButton>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-14 sm:py-16">
        {/* Editorial Hero */}
        <section className="grid gap-10 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-8">
            <h1 className="text-balance text-4xl font-bold tracking-[-0.03em] text-[#14171a] sm:text-5xl sm:leading-[1.08]">
              Borrow what you need. Lend what you don&apos;t.
            </h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-[#525866]">
              A neighborhood tool library built on trust and strict privacy.
              Browse available tools below, then sign in to inspect condition,
              reserve dates, or share gear from your own shelf.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <SignInButton mode="modal">
                <button
                  type="button"
                  className="inline-flex items-center gap-2 rounded-lg bg-[#0f6b52] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition duration-150 hover:bg-[#0b533f] active:scale-[0.99] cursor-pointer"
                >
                  Sign in to lend or borrow
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </SignInButton>
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#e2e4e0] bg-white px-3 py-2 text-xs font-medium text-[#525866]">
                <ShieldCheck
                  className="h-3.5 w-3.5 text-[#0f6b52]"
                  aria-hidden="true"
                />
                Public view shows tool name &amp; category only
              </span>
            </div>
          </div>

          <div className="lg:col-span-4">
            <div className="rounded-xl border border-[#e2e4e0] bg-white p-4 shadow-[0_1px_2px_rgba(20,23,26,0.04)]">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#14171a]">
                <Lock className="h-3.5 w-3.5 text-[#0f6b52]" aria-hidden="true" />
                <span>Privacy by design</span>
              </div>
              <dl className="mt-3 divide-y divide-[#efefe9] text-xs">
                <div className="flex items-center justify-between py-2">
                  <dt className="text-[#525866]">Public catalog</dt>
                  <dd className="font-medium text-[#14171a]">
                    Name &amp; category only
                  </dd>
                </div>
                <div className="flex items-center justify-between py-2">
                  <dt className="text-[#525866]">Owner details</dt>
                  <dd className="font-medium text-[#14171a]">
                    Sign-in required
                  </dd>
                </div>
                <div className="flex items-center justify-between pt-2">
                  <dt className="text-[#525866]">Booking conflicts</dt>
                  <dd className="font-medium text-[#14171a]">
                    Blocked automatically
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        </section>

        {/* Available Tools Ledger */}
        <section
          className="mt-14"
          aria-labelledby="available-tools-heading"
        >
          <div className="flex items-baseline justify-between pb-3">
            <h2
              id="available-tools-heading"
              className="text-sm font-semibold tracking-tight text-[#14171a]"
            >
              Available Tools
            </h2>
            {tools !== undefined && (
              <span className="font-mono text-xs tabular-nums text-[#525866]">
                {tools.length} {tools.length === 1 ? "tool" : "tools"} ready to
                borrow
              </span>
            )}
          </div>

          {tools === undefined ? (
            <div
              role="status"
              aria-live="polite"
              className="overflow-hidden rounded-xl border border-[#e2e4e0] bg-white divide-y divide-[#efefe9]"
            >
              <span className="sr-only">Loading available tools...</span>
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  aria-hidden="true"
                  className="flex items-center justify-between px-5 py-4"
                >
                  <div className="h-4 w-44 animate-pulse rounded bg-[#efefe9]" />
                  <div className="h-5 w-20 animate-pulse rounded-full bg-[#efefe9]" />
                </div>
              ))}
            </div>
          ) : tools.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#cfd3cd] bg-white px-6 py-12 text-center">
              <p className="text-sm font-semibold text-[#14171a]">
                No tools are listed as available right now.
              </p>
              <p className="mt-1.5 text-xs text-[#525866]">
                Sign in to list the first tool in your community.
              </p>
            </div>
          ) : (
            <ul className="overflow-hidden rounded-xl border border-[#e2e4e0] bg-white shadow-[0_1px_2px_rgba(20,23,26,0.04)] divide-y divide-[#efefe9]">
              {tools.map((tool) => (
                <li
                  key={tool._id}
                  className="flex items-center justify-between gap-4 px-5 py-3.5 transition-colors duration-150 hover:bg-[#fafaf8]"
                >
                  <span className="text-sm font-medium text-[#14171a]">
                    {tool.name}
                  </span>
                  <span className="shrink-0 rounded-md border border-[#e2e4e0] bg-[#f6f6f3] px-2.5 py-0.5 text-xs font-medium text-[#525866]">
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
