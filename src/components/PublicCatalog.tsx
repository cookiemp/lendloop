"use client";

import { SignInButton } from "@clerk/nextjs";
import { ArrowRight, Clock, Lock, ShieldCheck } from "lucide-react";
import { CATEGORY_LABELS } from "@/lib/format";
import type { ToolCategory } from "@convex/lib/loanRules";
import { CategoryIcon, LendLoopMark } from "./LendLoopMark";
import { WorkflowStageshow } from "./WorkflowStageshow";

export interface PublicToolItem {
  _id: string;
  name: string;
  category: ToolCategory;
}

interface PublicCatalogProps {
  tools: PublicToolItem[] | undefined;
  authLoading?: boolean;
}

export function PublicCatalog({
  tools,
  authLoading = false,
}: PublicCatalogProps) {
  return (
    <div className="min-h-screen text-[#f5f6f8]">
      {/* Sticky Obsidian Glass Top Navigation */}
      <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#090a0c]/85 backdrop-blur-md">
        <div className="mx-auto flex h-[60px] max-w-6xl items-center justify-between gap-4 px-6 sm:px-8">
          <div className="flex items-center gap-2.5">
            <LendLoopMark className="h-[22px] w-[22px] text-[#f5f6f8]" />
            <span className="text-[15px] font-semibold tracking-[-0.02em] text-[#f5f6f8]">
              LendLoop
            </span>
          </div>

          {tools !== undefined && (
            <div className="surface-bevel hidden items-center gap-2 rounded-full border border-white/[0.08] bg-[#111317] px-3 py-1 text-xs text-[#9ca3af] sm:inline-flex">
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 rounded-full bg-[#22c55e] shadow-[0_0_8px_rgba(34,197,94,0.8)]"
              />
              <span className="tabular-nums">
                {tools.length} {tools.length === 1 ? "tool" : "tools"} ready to
                borrow
              </span>
            </div>
          )}

          {authLoading ? (
            <span
              role="status"
              aria-live="polite"
              className="text-xs font-medium text-[#9ca3af]"
            >
              Checking session...
            </span>
          ) : (
            <SignInButton mode="modal">
              <button
                type="button"
                className="surface-bevel inline-flex items-center gap-1.5 rounded-lg border border-white/[0.14] bg-[#171a20] px-3.5 py-1.5 text-xs font-medium text-[#f5f6f8] transition hover:border-white/[0.24] hover:bg-[#1e222a] cursor-pointer"
              >
                Sign in
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </SignInButton>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 pb-8 pt-12 sm:px-8 sm:pb-10 sm:pt-14">
        {/* Asymmetric Dark Precision Split Hero */}
        <section className="grid items-center gap-12 lg:grid-cols-[1fr_1.18fr] lg:gap-14">
          <div>
            <div className="surface-bevel inline-flex items-center gap-2 rounded-full border border-white/[0.08] bg-[#111317] px-3 py-1 font-mono text-[11px] uppercase tracking-[0.06em] text-[#9ca3af]">
              Neighborhood Tool Exchange
            </div>

            <h1 className="mt-6 text-balance text-[clamp(2.35rem,4.6vw,3.4rem)] font-semibold leading-[1.06] tracking-[-0.04em] text-[#f5f6f8]">
              Borrow what you need. Lend what you don&apos;t.
            </h1>

            <p className="mt-5 max-w-md text-[15.5px] leading-relaxed text-[#9ca3af]">
              Share quality tools with neighbors using instant date-range
              requests, server-enforced access control, and automated n8n return
              reminders.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <SignInButton mode="modal">
                <button
                  type="button"
                  className="inline-flex items-center gap-2 rounded-lg bg-[#22c55e] px-5 py-3 text-sm font-semibold text-[#03150a] shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_8px_24px_rgba(34,197,94,0.22)] transition hover:brightness-105 active:scale-[0.99] cursor-pointer"
                >
                  Sign in to lend or borrow
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </SignInButton>

              <a
                href="#workflow-preview-heading"
                className="surface-bevel inline-flex items-center rounded-lg border border-white/[0.08] bg-[#111317] px-4 py-3 text-sm font-medium text-[#9ca3af] transition hover:border-white/[0.16] hover:bg-[#171a20] hover:text-[#f5f6f8]"
              >
                See workflow live
              </a>
            </div>

            <div className="mt-8 flex flex-wrap gap-x-6 gap-y-3 border-t border-white/[0.08] pt-6 text-xs text-[#8b93a2]">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck
                  className="h-3.5 w-3.5 text-[#9ca3af]"
                  aria-hidden="true"
                />
                HMAC-Signed Webhooks
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Lock
                  className="h-3.5 w-3.5 text-[#9ca3af]"
                  aria-hidden="true"
                />
                Privacy-First Catalog
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock
                  className="h-3.5 w-3.5 text-[#9ca3af]"
                  aria-hidden="true"
                />
                Real-Time Availability
              </span>
            </div>
          </div>

          {/* Elevated Read-Only Public Catalog Panel */}
          <section
            aria-labelledby="available-tools-heading"
            className="panel-elevated overflow-hidden rounded-2xl border border-white/[0.12] bg-[#111317]"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] bg-gradient-to-b from-white/[0.025] to-transparent px-5 py-4">
              <div>
                <h2
                  id="available-tools-heading"
                  className="text-sm font-semibold tracking-[-0.01em] text-[#f5f6f8]"
                >
                  Available tools
                </h2>
                <p className="mt-0.5 text-xs text-[#8b93a2]">
                  Read-only public board · Name &amp; category only
                </p>
              </div>
              {tools !== undefined && (
                <span className="rounded-md border border-white/[0.08] bg-[#171a20] px-2.5 py-1 font-mono text-[11px] tabular-nums text-[#9ca3af] sm:hidden">
                  {tools.length} {tools.length === 1 ? "tool" : "tools"}
                </span>
              )}
            </div>

            {tools === undefined ? (
              <div
                role="status"
                aria-live="polite"
                className="divide-y divide-white/[0.07]"
              >
                <span className="sr-only">Loading available tools...</span>
                {[1, 2, 3, 4].map((n) => (
                  <div
                    key={n}
                    aria-hidden="true"
                    className="flex items-center justify-between px-5 py-3.5"
                  >
                    <div className="flex items-center gap-3">
                      <div className="h-7 w-7 animate-pulse rounded-md bg-white/[0.06]" />
                      <div className="h-3.5 w-40 animate-pulse rounded bg-white/[0.07]" />
                    </div>
                    <div className="h-5 w-20 animate-pulse rounded-md bg-white/[0.06]" />
                  </div>
                ))}
              </div>
            ) : tools.length === 0 ? (
              <div className="px-6 py-14 text-center">
                <p className="text-sm font-semibold text-[#f5f6f8]">
                  No tools are listed as available right now.
                </p>
                <p className="mt-1.5 text-xs text-[#9ca3af]">
                  Sign in to list the first tool in your community.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-white/[0.07]">
                {tools.map((tool) => (
                  <li
                    key={tool._id}
                    className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 px-5 py-3.5 transition-colors hover:bg-white/[0.025] sm:grid sm:grid-cols-[1fr_auto_auto]"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-white/[0.08] bg-[#171a20] text-[#9ca3af]">
                        <CategoryIcon
                          category={tool.category}
                          className="h-3.5 w-3.5"
                        />
                      </span>
                      <span className="truncate text-sm font-medium text-[#f5f6f8]">
                        {tool.name}
                      </span>
                    </div>
                    <span className="shrink-0 rounded-md border border-white/[0.08] bg-[#171a20] px-2.5 py-0.5 text-[11.5px] text-[#9ca3af]">
                      {CATEGORY_LABELS[tool.category]}
                    </span>
                    <span className="inline-flex shrink-0 items-center gap-1.5 text-xs font-medium text-[#4ade80]">
                      <span
                        aria-hidden="true"
                        className="h-1.5 w-1.5 rounded-full bg-[#22c55e]"
                      />
                      Available
                    </span>
                  </li>
                ))}
              </ul>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] bg-black/25 px-5 py-3 text-[11.5px] text-[#8b93a2]">
              <span>
                Owner identities &amp; borrowing history stay hidden until sign
                in.
              </span>
              <span className="font-mono text-[10.5px]">tools:listPublic</span>
            </div>
          </section>
        </section>

        {/* Choreographed Stageshow Workflow Preview */}
        <WorkflowStageshow />
      </main>
    </div>
  );
}
