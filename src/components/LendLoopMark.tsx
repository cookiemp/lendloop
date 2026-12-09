"use client";

import {
  ChefHat,
  Cpu,
  Leaf,
  Package,
  Tent,
  Wrench,
} from "lucide-react";
import type { ToolCategory } from "@convex/lib/loanRules";

export function LendLoopMark({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d="M10 13a5 5 0 0 0 7.54.54l2-2a5 5 0 0 0-7.07-7.07l-1.15 1.15" />
      <path
        d="M14 11a5 5 0 0 0-7.54-.54l-2 2a5 5 0 0 0 7.07 7.07l1.14-1.14"
        stroke="#22c55e"
      />
    </svg>
  );
}

export function CategoryIcon({
  category,
  className = "h-4 w-4",
}: {
  category: ToolCategory;
  className?: string;
}) {
  switch (category) {
    case "power_tools":
      return <Wrench className={className} aria-hidden="true" />;
    case "garden":
      return <Leaf className={className} aria-hidden="true" />;
    case "kitchen":
      return <ChefHat className={className} aria-hidden="true" />;
    case "camping":
      return <Tent className={className} aria-hidden="true" />;
    case "electronics":
      return <Cpu className={className} aria-hidden="true" />;
    default:
      return <Package className={className} aria-hidden="true" />;
  }
}
