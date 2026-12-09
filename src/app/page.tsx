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
          <UserButton />
        </div>
      </header>
      <main className="mx-auto max-w-xl px-6 py-12">
        <div
          role="alert"
          className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-950"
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
          <div className="flex items-center gap-3">
            {me && (
              <span className="text-sm text-stone-600">
                {me.name}
                {me.role === "admin" ? " (Admin)" : ""}
              </span>
            )}
            <UserButton />
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-6 py-10">
        {me === undefined ? (
          <p role="status" aria-live="polite" className="text-sm text-stone-500">
            Loading your workspace...
          </p>
        ) : me === null ? (
          status === "error" ? (
            <div
              role="alert"
              className="max-w-md rounded-xl border border-rose-200 bg-white p-5 text-sm"
            >
              <h1 className="font-semibold text-stone-900">
                Could not initialize your account
              </h1>
              <p className="mt-1 text-stone-600">
                Please retry syncing your profile with LendLoop.
              </p>
              <button
                type="button"
                onClick={retry}
                className="mt-3 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-800 cursor-pointer"
              >
                Retry sync
              </button>
            </div>
          ) : (
            <p
              role="status"
              aria-live="polite"
              className="text-sm text-stone-500"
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
