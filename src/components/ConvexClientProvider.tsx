"use client";

import { ClerkProvider, useAuth, useUser } from "@clerk/nextjs";
import { ConvexReactClient, useConvexAuth, useMutation } from "convex/react";
import { ConvexProviderWithClerk } from "convex/react-clerk";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { api } from "@convex/_generated/api";

function createSafeConvexClient(): ConvexReactClient | null {
  const raw = process.env.NEXT_PUBLIC_CONVEX_URL?.trim();
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return null;
    }
    return new ConvexReactClient(raw);
  } catch {
    return null;
  }
}

const convex = createSafeConvexClient();

export interface UserSyncState {
  status: "idle" | "syncing" | "synced" | "error";
  retry: () => void;
}

const UserSyncContext = createContext<UserSyncState>({
  status: "idle",
  retry: () => {},
});

export function useUserSync(): UserSyncState {
  return useContext(UserSyncContext);
}

function EnsureUserSync({ children }: { children: ReactNode }) {
  const { isAuthenticated } = useConvexAuth();
  const { userId } = useAuth();
  const { user } = useUser();
  const syncCurrentUser = useMutation(api.users.syncCurrentUser);

  const [status, setStatus] = useState<UserSyncState["status"]>("idle");
  const [attemptNonce, setAttemptNonce] = useState(0);
  const lastSyncedKeyRef = useRef<string | null>(null);

  const displayName = user?.fullName ?? user?.firstName ?? "";
  const syncKey = isAuthenticated && userId ? `${userId}:${displayName}` : null;

  const retry = useCallback(() => {
    lastSyncedKeyRef.current = null;
    setAttemptNonce((n) => n + 1);
  }, []);

  useEffect(() => {
    if (!syncKey) {
      lastSyncedKeyRef.current = null;
      setStatus("idle");
      return;
    }

    if (lastSyncedKeyRef.current === syncKey) {
      return;
    }

    let active = true;
    setStatus("syncing");

    void syncCurrentUser({})
      .then(() => {
        if (!active) return;
        lastSyncedKeyRef.current = syncKey;
        setStatus("synced");
      })
      .catch(() => {
        if (!active) return;
        lastSyncedKeyRef.current = null;
        setStatus("error");
      });

    return () => {
      active = false;
    };
  }, [syncKey, attemptNonce, syncCurrentUser]);

  return (
    <UserSyncContext.Provider value={{ status, retry }}>
      {children}
    </UserSyncContext.Provider>
  );
}

export function ConvexClientProvider({ children }: { children: ReactNode }) {
  const clerkPublishableKey =
    process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY?.trim();

  if (!convex || !clerkPublishableKey) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="max-w-md rounded-xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-900">
          <p className="font-semibold">Configuration Required</p>
          <p className="mt-1 text-rose-700">
            Configure valid <code>NEXT_PUBLIC_CONVEX_URL</code> and{" "}
            <code>NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY</code> values in{" "}
            <code>.env.local</code> and restart the app.
          </p>
        </div>
      </div>
    );
  }

  return (
    <ClerkProvider publishableKey={clerkPublishableKey}>
      <ConvexProviderWithClerk client={convex} useAuth={useAuth}>
        <EnsureUserSync>{children}</EnsureUserSync>
      </ConvexProviderWithClerk>
    </ClerkProvider>
  );
}
