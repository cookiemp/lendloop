"use client";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-screen items-center justify-center p-6 text-[#f5f6f8]">
      <div
        role="alert"
        className="panel-elevated max-w-md rounded-xl border border-rose-500/30 bg-[#111317] p-6"
      >
        <h1 className="text-base font-semibold text-[#f5f6f8]">
          Something went wrong
        </h1>
        <p className="mt-2 text-sm text-[#9ca3af]">
          {error.message ||
            "An unexpected error occurred while loading LendLoop."}
        </p>
        <button
          type="button"
          onClick={reset}
          className="mt-4 rounded-lg bg-[#22c55e] px-4 py-2 text-sm font-semibold text-[#03150a] transition hover:brightness-105 cursor-pointer"
        >
          Try again
        </button>
      </div>
    </div>
  );
}
