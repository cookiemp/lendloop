import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PublicCatalog } from "./PublicCatalog";

vi.mock("@clerk/nextjs", () => ({
  SignInButton: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

afterEach(() => {
  cleanup();
});

describe("PublicCatalog", () => {
  it("renders LendLoop branding, tagline, CTA, and all tool categories with name & category only", () => {
    render(
      <PublicCatalog
        tools={[
          { _id: "t1", name: "Cordless Drill", category: "power_tools" },
          { _id: "t2", name: "Hedge Trimmer", category: "garden" },
          { _id: "t3", name: "Stand Mixer", category: "kitchen" },
          { _id: "t4", name: "2-Person Tent", category: "camping" },
          { _id: "t5", name: "Multimeter", category: "electronics" },
          { _id: "t6", name: "Step Ladder", category: "other" },
        ]}
      />,
    );

    expect(screen.getByText("LendLoop")).toBeInTheDocument();
    expect(
      screen.getByText("Borrow what you need. Lend what you don't."),
    ).toBeInTheDocument();
    expect(
      screen.getAllByRole("button", { name: "Sign in to lend or borrow" })
        .length,
    ).toBeGreaterThanOrEqual(1);

    expect(screen.getByText("Power Tools")).toBeInTheDocument();
    expect(screen.getByText("Garden")).toBeInTheDocument();
    expect(screen.getByText("Kitchen")).toBeInTheDocument();
    expect(screen.getByText("Camping")).toBeInTheDocument();
    expect(screen.getByText("Electronics")).toBeInTheDocument();
    expect(screen.getByText("Other")).toBeInTheDocument();
    expect(screen.getByText("6 tools ready to borrow")).toBeInTheDocument();
  });

  it("renders singular count grammar when 1 tool is available", () => {
    render(
      <PublicCatalog
        tools={[{ _id: "t1", name: "Cordless Drill", category: "power_tools" }]}
      />,
    );
    expect(screen.getByText("1 tool ready to borrow")).toBeInTheDocument();
  });

  it("renders accessible loading skeleton when tools are undefined", () => {
    render(<PublicCatalog tools={undefined} authLoading />);
    expect(screen.getByText("Loading available tools...")).toBeInTheDocument();
    expect(screen.getByText("Checking session...")).toBeInTheDocument();
    expect(screen.queryByText(/ready to borrow/)).not.toBeInTheDocument();
  });

  it("renders empty state cleanly when no tools are available", () => {
    render(<PublicCatalog tools={[]} />);
    expect(
      screen.getByText("No tools are listed as available right now."),
    ).toBeInTheDocument();
  });
});
