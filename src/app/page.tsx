"use client";

import { UserButton, useAuth } from "@clerk/nextjs";
import { useConvexAuth, useQuery } from "convex/react";
import { Wrench } from "lucide-react";
import { api } from "@convex/_generated/api";
import { useUserSync } from "@/components/ConvexClientProvider";
import { Dashboard } from "@/components/Dashboard";
import { PublicCatalog } from "@/components/PublicCatalog";

function PublicPageWrapper({ authLoading }: { authLoading: boolean }) {
  const tools = useQuery(api.tools.listPublic, {});
  return <PublicCatalog tools={tools} authLoading={authLoading} />;
}

function SessionMismatchBanner() {
  return (
    <div className="min-h-screen bg-[#f7f7f5]">
      <header className="bg-[#14191c] text-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4 sm:px-10">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-md bg-[#d4a853] text-[#111619]">
              <Wrench className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="text-base font-bold tracking-[-0.02em]">
              LendLoop
            </span>
          </div>
          <UserButton />
        </div>
      </header>
      <main className="mx-auto max-w-xl px-6 py-12">
        <div
          role="alert"
          className="rounded-xl border border-amber-300 bg-amber-50 p-6 text-sm text-amber-950"
        >
          <h1 className="font-semibold">Unable to verify session with Convex</h1>
          <p className="mt-2 text-amber-900">
            You are signed in with Clerk, but the backend rejected the session
            token. Verify that your Clerk <code>convex</code> JWT template and
            Convex <code>CLERK_JWT_ISSUER_DOMAIN</code> match, then refresh.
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
    <div className="min-h-screen bg-[#f7f7f5] text-[#14191c]">
      <header className="sticky top-0 z-20 bg-[#14191c] text-white shadow-xs">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-3.5 sm:px-10">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-md bg-[#d4a853] text-[#111619]">
              <Wrench className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="text-base font-bold tracking-[-0.02em]">
              LendLoop
            </span>
          </div>
          <div className="flex items-center gap-3">
            {me && (
              <div className="flex items-center gap-2 text-sm">
                <span className="font-medium text-[#e3e8eb]">{me.name}</span>
                {me.role === "admin" && (
                  <span className="rounded bg-[#d4a853] px-2 py-0.5 text-xs font-semibold text-[#111619]">
                    Admin
                  </span>
                )}
              </div>
            )}
            <UserButton />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-8 sm:px-10">
        {me === undefined ? (
          <div role="status" aria-live="polite" className="space-y-4">
            <span className="sr-only">Loading your workspace...</span>
            <div className="h-7 w-52 animate-pulse rounded bg-[#e4e5e1]" />
            <div className="h-10 w-full animate-pulse rounded bg-[#e4e5e1]/70" />
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="h-44 animate-pulse rounded-xl border border-[#e4e5e1] bg-white" />
              <div className="h-44 animate-pulse rounded-xl border border-[#e4e5e1] bg-white" />
            </div>
          </div>
        ) : me === null ? (
          status === "error" ? (
            <div
              role="alert"
              className="max-w-md rounded-xl border border-rose-200 bg-white p-5 text-sm shadow-xs"
            >
              <h1 className="font-semibold text-[#14191c]">
                Could not initialize your account
              </h1>
              <p className="mt-1 text-[#525a60]">
                Please retry syncing your profile with LendLoop.
              </p>
              <button
                type="button"
                onClick={retry}
                className="mt-3 rounded-lg bg-[#14191c] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#273036] cursor-pointer"
              >
                Retry sync
              </button>
            </div>
          ) : (
            <p
              role="status"
              aria-live="polite"
              className="text-sm text-[#525a60]"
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
