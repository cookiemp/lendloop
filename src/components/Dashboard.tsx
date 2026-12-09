"use client";

import { ShieldCheck } from "lucide-react";
import { useState } from "react";
import { AdminTab } from "./AdminTab";
import { AllToolsTab } from "./AllToolsTab";
import { IncomingRequestsTab } from "./IncomingRequestsTab";
import { MyListingsTab } from "./MyListingsTab";
import { MyRequestsTab } from "./MyRequestsTab";

export interface CurrentUserProfile {
  _id: string;
  name: string;
  role: "user" | "admin";
  isTrustedLender: boolean;
}

type TabKey = "all" | "listings" | "requests" | "incoming" | "admin";

export function Dashboard({ me }: { me: CurrentUserProfile }) {
  const [activeTab, setActiveTab] = useState<TabKey>("all");
  const isAdmin = me.role === "admin";
  const effectiveTab: TabKey =
    activeTab === "admin" && !isAdmin ? "all" : activeTab;

  const tabs: Array<{ key: TabKey; label: string }> = [
    { key: "all", label: "All Tools" },
    { key: "listings", label: "My Listings" },
    { key: "requests", label: "My Requests" },
    { key: "incoming", label: "Incoming Requests" },
    ...(isAdmin ? [{ key: "admin" as const, label: "Admin" }] : []),
  ];

  return (
    <div className="space-y-7">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-[-0.02em] text-[#14171a]">
            LendLoop Workspace
          </h1>
          <p className="mt-1 text-sm text-[#525866]">
            Borrow what you need. Lend what you don&apos;t.
          </p>
        </div>
        {me.isTrustedLender && (
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-[#ebf6f2] px-3 py-1.5 text-xs font-semibold text-[#0b533f]">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Trusted Lender
          </span>
        )}
      </div>

      <nav
        aria-label="Workspace views"
        className="flex flex-wrap gap-6 border-b border-[#e2e4e0]"
      >
        {tabs.map((tab) => {
          const isCurrent = effectiveTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              aria-current={isCurrent ? "page" : undefined}
              onClick={() => setActiveTab(tab.key)}
              className={`relative pb-3 text-sm font-medium transition-colors duration-150 cursor-pointer ${
                isCurrent
                  ? "text-[#14171a]"
                  : "text-[#525866] hover:text-[#14171a]"
              }`}
            >
              {tab.label}
              {isCurrent && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-[#0f6b52]"
                />
              )}
            </button>
          );
        })}
      </nav>

      <div>
        {effectiveTab === "all" && <AllToolsTab isAdmin={isAdmin} />}
        {effectiveTab === "listings" && <MyListingsTab />}
        {effectiveTab === "requests" && <MyRequestsTab />}
        {effectiveTab === "incoming" && <IncomingRequestsTab />}
        {effectiveTab === "admin" && isAdmin && <AdminTab />}
      </div>
    </div>
  );
}
