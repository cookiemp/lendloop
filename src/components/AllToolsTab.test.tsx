import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getFunctionName, type FunctionReference } from "convex/server";
import { AllToolsTab } from "./AllToolsTab";

const mockRequestBorrow = vi.fn();
const mockAdminRemove = vi.fn();
const mockUseQuery = vi.fn();

vi.mock("convex/react", () => ({
  useQuery: (...args: unknown[]) => mockUseQuery(...args),
  useMutation: (ref: FunctionReference<"mutation">) =>
    getFunctionName(ref) === "tools:adminRemove"
      ? mockAdminRemove
      : mockRequestBorrow,
}));

beforeEach(() => {
  mockRequestBorrow.mockReset().mockResolvedValue("loan_1");
  mockAdminRemove.mockReset().mockResolvedValue({ _id: "tool_1" });
  mockUseQuery.mockReset().mockReturnValue([
    {
      _id: "tool_1",
      name: "Cordless Drill",
      category: "power_tools",
      condition: "good",
      description: "18V drill",
      ownerName: "Alice",
      ownerIsTrusted: true,
      isOwnTool: false,
      isBorrowedToday: false,
      myPendingLoan: null,
      bookedRanges: [],
      createdAt: 1000,
    },
  ]);
});

afterEach(() => {
  cleanup();
});

describe("AllToolsTab", () => {
  it("clamps endDate when startDate moves past it and submits borrow request", async () => {
    render(<AllToolsTab isAdmin={false} />);

    expect(screen.getByText("Trusted Lender")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "All" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    fireEvent.click(screen.getByRole("button", { name: "Request to borrow" }));

    const startInput = screen.getByLabelText("Start date") as HTMLInputElement;
    const endInput = screen.getByLabelText("End date") as HTMLInputElement;

    fireEvent.change(startInput, { target: { value: "2027-01-15" } });
    expect(endInput.value).toBe("2027-01-15");

    fireEvent.change(endInput, { target: { value: "2027-01-18" } });
    fireEvent.click(screen.getByRole("button", { name: "Send request" }));

    await waitFor(() => {
      expect(mockRequestBorrow).toHaveBeenCalledWith({
        toolId: "tool_1",
        startDate: "2027-01-15",
        endDate: "2027-01-18",
        note: undefined,
      });
    });
  });

  it("requires 2-step confirmation before adminRemove fires", async () => {
    render(<AllToolsTab isAdmin={true} />);

    fireEvent.click(
      screen.getByRole("button", { name: "Remove Cordless Drill as admin" }),
    );
    expect(mockAdminRemove).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
    await waitFor(() => {
      expect(mockAdminRemove).toHaveBeenCalledWith({ toolId: "tool_1" });
    });
  });

  it("shows Request pending indicator and hides borrow button when requester has a pending loan", () => {
    mockUseQuery.mockReturnValue([
      {
        _id: "tool_1",
        name: "Cordless Drill",
        category: "power_tools",
        condition: "good",
        description: "18V drill",
        ownerName: "Alice",
        ownerIsTrusted: true,
        isOwnTool: false,
        isBorrowedToday: false,
        myPendingLoan: { startDate: "2026-12-09", endDate: "2026-12-10" },
        bookedRanges: [],
        createdAt: 1000,
      },
    ]);

    render(<AllToolsTab isAdmin={false} />);
    expect(screen.getByText("Request pending")).toBeInTheDocument();
    expect(screen.getByText(/2026-12-09 → 2026-12-10/)).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Request to borrow" }),
    ).not.toBeInTheDocument();
  });
});
