"use client";

import { SignInButton } from "@clerk/nextjs";
import { ArrowRight, Wrench } from "lucide-react";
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
    <div className="min-h-screen bg-[#f7f7f5] text-[#14191c]">
      {/* Full-bleed dark workshop hero bleeding to y = 0 */}
      <section className="relative overflow-hidden bg-[#14191c] text-white">
        <img
          src="/hero-workshop.jpg"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-right opacity-95 select-none"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#111619]/92 via-[#111619]/72 to-transparent"
        />

        {/* Borderless top navigation */}
        <header className="relative z-10 mx-auto flex max-w-6xl items-center justify-between px-6 py-6 sm:px-10">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-md bg-[#d4a853] text-[#111619]">
              <Wrench className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="text-lg font-bold tracking-[-0.02em] text-white">
              LendLoop
            </span>
          </div>

          {authLoading ? (
            <span
              role="status"
              aria-live="polite"
              className="text-sm text-[#b8c2c8]"
            >
              Checking session...
            </span>
          ) : (
            <SignInButton mode="modal">
              <button
                type="button"
                className="text-sm font-medium text-[#e3e8eb] transition-colors duration-150 hover:text-[#d4a853] cursor-pointer"
              >
                Sign in
              </button>
            </SignInButton>
          )}
        </header>

        {/* Monumental Hero Content */}
        <div className="relative z-10 mx-auto max-w-6xl px-6 pb-20 pt-14 sm:px-10 sm:pb-28 sm:pt-20">
          <div className="max-w-2xl">
            <h1 className="text-balance text-[clamp(2.75rem,6vw,4.75rem)] font-bold leading-[0.98] tracking-[-0.04em] text-white">
              Borrow what you need. Lend what you don&apos;t.
            </h1>
            <p className="mt-6 max-w-md text-base leading-relaxed text-[#c6cfd4]">
              A neighborhood tool library with private member details and
              conflict-free date booking.
            </p>
            <div className="mt-9">
              <SignInButton mode="modal">
                <button
                  type="button"
                  className="inline-flex items-center gap-2.5 rounded-lg bg-[#d4a853] px-6 py-3.5 text-sm font-semibold text-[#111619] shadow-md transition-colors duration-150 hover:bg-[#e1b967] active:scale-[0.99] cursor-pointer"
                >
                  Sign in to lend or borrow
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </SignInButton>
            </div>
          </div>
        </div>
      </section>

      {/* Architectural Available Tools Index */}
      <main className="mx-auto max-w-6xl px-6 py-14 sm:px-10 sm:py-16">
        <section aria-labelledby="available-tools-heading">
          <div className="flex flex-wrap items-baseline justify-between gap-4 border-b border-[#d8dbd6] pb-4">
            <div>
              <h2
                id="available-tools-heading"
                className="text-xl font-semibold tracking-[-0.02em] text-[#14191c]"
              >
                Available tools
              </h2>
              <p className="mt-1 text-sm text-[#525a60]">
                Public view lists tool name and category only. Sign in to see
                condition, lender, and book dates.
              </p>
            </div>
            {tools !== undefined && (
              <span className="text-sm font-medium tabular-nums text-[#525a60]">
                {tools.length} {tools.length === 1 ? "tool" : "tools"} ready to
                borrow
              </span>
            )}
          </div>

          {tools === undefined ? (
            <div
              role="status"
              aria-live="polite"
              className="divide-y divide-[#e4e5e1] border-b border-[#e4e5e1]"
            >
              <span className="sr-only">Loading available tools...</span>
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  aria-hidden="true"
                  className="flex items-center justify-between py-4"
                >
                  <div className="h-4 w-48 animate-pulse rounded bg-[#e4e5e1]" />
                  <div className="h-4 w-24 animate-pulse rounded bg-[#e4e5e1]" />
                </div>
              ))}
            </div>
          ) : tools.length === 0 ? (
            <div className="py-16 text-center">
              <p className="text-base font-semibold text-[#14191c]">
                No tools are listed as available right now.
              </p>
              <p className="mt-1.5 text-sm text-[#525a60]">
                Sign in to list the first tool in your community.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-[#e4e5e1] border-b border-[#e4e5e1]">
              {tools.map((tool) => (
                <li
                  key={tool._id}
                  className="flex items-center justify-between gap-6 py-4 transition-colors duration-150 hover:bg-white/70 sm:px-2"
                >
                  <span className="text-base font-medium text-[#14191c]">
                    {tool.name}
                  </span>
                  <span className="shrink-0 text-sm text-[#525a60]">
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
