"use client";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-stone-50 p-6">
      <div
        role="alert"
        className="max-w-md rounded-xl border border-rose-200 bg-white p-6 shadow-xs"
      >
        <h1 className="text-base font-semibold text-stone-900">
          Something went wrong
        </h1>
        <p className="mt-2 text-sm text-stone-600">
          {error.message || "An unexpected error occurred while loading LendLoop."}
        </p>
        <button
          type="button"
          onClick={reset}
          className="mt-4 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white transition hover:bg-emerald-800 cursor-pointer"
        >
          Try again
        </button>
      </div>
    </div>
  );
}
