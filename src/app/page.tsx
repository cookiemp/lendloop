"use client";

import { UserButton, useAuth } from "@clerk/nextjs";
import { useConvexAuth, useQuery } from "convex/react";
import { api } from "@convex/_generated/api";
import { useUserSync } from "@/components/ConvexClientProvider";
import { Dashboard } from "@/components/Dashboard";
import { LendLoopMark } from "@/components/LendLoopMark";
import { PublicCatalog } from "@/components/PublicCatalog";

function PublicPageWrapper({ authLoading }: { authLoading: boolean }) {
  const tools = useQuery(api.tools.listPublic, {});
  return <PublicCatalog tools={tools} authLoading={authLoading} />;
}

function SessionMismatchBanner() {
  return (
    <div className="min-h-screen text-[#f5f6f8]">
      <header className="border-b border-white/[0.08] bg-[#090a0c]/85 backdrop-blur-md">
        <div className="mx-auto flex h-[60px] max-w-6xl items-center justify-between px-6 sm:px-8">
          <div className="flex items-center gap-2.5">
            <LendLoopMark className="h-[22px] w-[22px] text-[#f5f6f8]" />
            <span className="text-[15px] font-semibold tracking-[-0.02em]">
              LendLoop
            </span>
          </div>
          <UserButton />
        </div>
      </header>
      <main className="mx-auto max-w-xl px-6 py-14">
        <div
          role="alert"
          className="surface-bevel rounded-xl border border-amber-500/30 bg-amber-500/10 p-6 text-sm text-amber-200"
        >
          <h1 className="font-semibold text-amber-100">
            Unable to verify session with Convex
          </h1>
          <p className="mt-2 leading-relaxed text-amber-200/85">
            You are signed in with Clerk, but the backend rejected the session
            token. Verify that your Clerk{" "}
            <code className="rounded bg-black/30 px-1.5 py-0.5 font-mono text-xs">
              convex
            </code>{" "}
            JWT template and Convex{" "}
            <code className="rounded bg-black/30 px-1.5 py-0.5 font-mono text-xs">
              CLERK_JWT_ISSUER_DOMAIN
            </code>{" "}
            match, then refresh.
          </p>
        </div>
      </main>
    </div>
  );
}

function AuthenticatedShell() {
  const me = useQuery(api.users.me, {});
  const { status, retry } = useUserSync();

  return (
    <div className="min-h-screen text-[#f5f6f8]">
      <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#090a0c]/85 backdrop-blur-md">
        <div className="mx-auto flex h-[60px] max-w-6xl items-center justify-between px-6 sm:px-8">
          <div className="flex items-center gap-2.5">
            <LendLoopMark className="h-[22px] w-[22px] text-[#f5f6f8]" />
            <span className="text-[15px] font-semibold tracking-[-0.02em] text-[#f5f6f8]">
              LendLoop
            </span>
          </div>
          <div className="flex items-center gap-3">
            {me && (
              <div className="flex items-center gap-2 text-sm">
                <span className="font-medium text-[#e5e7eb]">{me.name}</span>
                {me.role === "admin" && (
                  <span className="rounded-md border border-white/[0.14] bg-[#1e222a] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#f5f6f8]">
                    Admin
                  </span>
                )}
              </div>
            )}
            <UserButton />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-9 sm:px-8">
        {me === undefined ? (
          <div role="status" aria-live="polite" className="space-y-4">
            <span className="sr-only">Loading your workspace...</span>
            <div className="h-7 w-52 animate-pulse rounded-md bg-white/[0.07]" />
            <div className="h-10 w-full animate-pulse rounded-lg bg-white/[0.05]" />
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="h-44 animate-pulse rounded-xl border border-white/[0.08] bg-[#111317]" />
              <div className="h-44 animate-pulse rounded-xl border border-white/[0.08] bg-[#111317]" />
            </div>
          </div>
        ) : me === null ? (
          status === "error" ? (
            <div
              role="alert"
              className="surface-bevel max-w-md rounded-xl border border-rose-500/30 bg-rose-500/10 p-5 text-sm"
            >
              <h1 className="font-semibold text-rose-100">
                Could not initialize your account
              </h1>
              <p className="mt-1 text-rose-200/80">
                Please retry syncing your profile with LendLoop.
              </p>
              <button
                type="button"
                onClick={retry}
                className="mt-3 rounded-lg bg-[#22c55e] px-3.5 py-2 text-xs font-semibold text-[#03150a] transition hover:brightness-105 cursor-pointer"
              >
                Retry sync
              </button>
            </div>
          ) : (
            <p
              role="status"
              aria-live="polite"
              className="text-sm text-[#9ca3af]"
            >
              Syncing your account...
            </p>
          )
        ) : (
          <Dashboard me={me} />
        )}
      </main>
    </div>
  );
}

export default function HomePage() {
  const { isLoaded: clerkLoaded, isSignedIn: clerkSignedIn } = useAuth();
  const { isLoading: convexLoading, isAuthenticated: convexAuthenticated } =
    useConvexAuth();

  if (convexAuthenticated) {
    return <AuthenticatedShell />;
  }

  if (clerkLoaded && clerkSignedIn && !convexLoading && !convexAuthenticated) {
    return <SessionMismatchBanner />;
  }

  return <PublicPageWrapper authLoading={convexLoading} />;
}
