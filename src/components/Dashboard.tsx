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
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-stone-900">
            LendLoop Workspace
          </h1>
          <p className="mt-0.5 text-sm text-stone-600">
            Borrow what you need. Lend what you don&apos;t.
          </p>
        </div>
        {me.isTrustedLender && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-800">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Trusted Lender
          </span>
        )}
      </div>

      <nav
        aria-label="Workspace views"
        className="flex flex-wrap gap-1 border-b border-stone-200 pb-2"
      >
        {tabs.map((tab) => (
          <button
            key={tab.key}
            type="button"
            aria-current={effectiveTab === tab.key ? "page" : undefined}
            onClick={() => setActiveTab(tab.key)}
            className={`rounded-lg px-3.5 py-2 text-sm font-medium transition cursor-pointer ${
              effectiveTab === tab.key
                ? "bg-stone-900 text-white"
                : "text-stone-600 hover:bg-stone-100 hover:text-stone-900"
            }`}
          >
            {tab.label}
          </button>
        ))}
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
