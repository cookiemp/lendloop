import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AutomationActivityList } from "./AutomationActivityList";
import { Dashboard } from "./Dashboard";

vi.mock("./AllToolsTab", () => ({
  AllToolsTab: ({ isAdmin }: { isAdmin: boolean }) => (
    <div data-testid="all-tools-tab">AllToolsTab (admin={String(isAdmin)})</div>
  ),
}));
vi.mock("./MyListingsTab", () => ({
  MyListingsTab: () => <div data-testid="my-listings-tab">MyListingsTab</div>,
}));
vi.mock("./MyRequestsTab", () => ({
  MyRequestsTab: () => <div data-testid="my-requests-tab">MyRequestsTab</div>,
}));
vi.mock("./IncomingRequestsTab", () => ({
  IncomingRequestsTab: () => (
    <div data-testid="incoming-requests-tab">IncomingRequestsTab</div>
  ),
}));
vi.mock("./AdminTab", () => ({
  AdminTab: () => <div data-testid="admin-tab">AdminTab</div>,
}));

afterEach(() => {
  cleanup();
});

describe("AutomationActivityList", () => {
  it("renders recent automation events with relative timestamps", () => {
    const twoDaysAgo = Date.now() - 2 * 86_400_000;
    render(
      <AutomationActivityList
        events={[
          {
            _id: "ev_1",
            eventType: "overdue_reminder_sent",
            status: "delivered",
            summary: "Reminder sent to borrower",
            createdAt: twoDaysAgo,
          },
        ]}
      />,
    );

    expect(screen.getByText("Recent Automation Activity")).toBeInTheDocument();
    expect(screen.getByText("Reminder sent to borrower")).toBeInTheDocument();
    expect(screen.getByText("2 days ago")).toBeInTheDocument();
  });

  it("renders nothing when event list is empty", () => {
    const { container } = render(<AutomationActivityList events={[]} />);
    expect(container.firstChild).toBeNull();
  });
});

describe("Dashboard RBAC & navigation", () => {
  it("hides Admin tab for regular users and switches across standard views", () => {
    render(
      <Dashboard
        me={{
          _id: "u1",
          name: "Alice",
          role: "user",
          isTrustedLender: true,
        }}
      />,
    );

    expect(screen.getByText("Trusted Lender")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Admin" })).not.toBeInTheDocument();
    expect(screen.getByTestId("all-tools-tab")).toHaveTextContent("admin=false");

    fireEvent.click(screen.getByRole("button", { name: "My Listings" }));
    expect(screen.getByTestId("my-listings-tab")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "My Requests" }));
    expect(screen.getByTestId("my-requests-tab")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Incoming Requests" }));
    expect(screen.getByTestId("incoming-requests-tab")).toBeInTheDocument();
  });

  it("shows Admin tab for admin users and falls back to All Tools on demotion", () => {
    const { rerender } = render(
      <Dashboard
        me={{
          _id: "u_admin",
          name: "Admin Kai",
          role: "admin",
          isTrustedLender: false,
        }}
      />,
    );

    expect(screen.getByTestId("all-tools-tab")).toHaveTextContent("admin=true");
    fireEvent.click(screen.getByRole("button", { name: "Admin" }));
    expect(screen.getByTestId("admin-tab")).toBeInTheDocument();

    // Demote admin while on Admin tab -> gracefully falls back to All Tools
    rerender(
      <Dashboard
        me={{
          _id: "u_admin",
          name: "Admin Kai",
          role: "user",
          isTrustedLender: false,
        }}
      />,
    );
    expect(screen.queryByRole("button", { name: "Admin" })).not.toBeInTheDocument();
    expect(screen.getByTestId("all-tools-tab")).toHaveTextContent("admin=false");
  });
});
