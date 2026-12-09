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
          <h1 className="text-2xl font-semibold tracking-[-0.03em] text-[#f5f6f8]">
            LendLoop Workspace
          </h1>
          <p className="mt-1 text-sm text-[#9ca3af]">
            Borrow what you need. Lend what you don&apos;t.
          </p>
        </div>
        {me.isTrustedLender && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#22c55e]/30 bg-[#22c55e]/12 px-3 py-1 text-xs font-medium text-[#4ade80]">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Trusted Lender
          </span>
        )}
      </div>

      <nav
        aria-label="Workspace views"
        className="flex flex-wrap gap-1.5 border-b border-white/[0.08] pb-3.5"
      >
        {tabs.map((tab) => {
          const isCurrent = effectiveTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              aria-current={isCurrent ? "page" : undefined}
              onClick={() => setActiveTab(tab.key)}
              className={`rounded-lg border px-3.5 py-2 text-xs font-medium transition duration-150 cursor-pointer ${
                isCurrent
                  ? "surface-bevel border-white/[0.14] bg-[#171a20] text-[#f5f6f8]"
                  : "border-transparent text-[#9ca3af] hover:bg-[#111317] hover:text-[#f5f6f8]"
              }`}
            >
              {tab.label}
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
