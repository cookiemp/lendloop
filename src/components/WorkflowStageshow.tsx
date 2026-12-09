"use client";

import { CheckCircle2, Pause, Play, RotateCcw } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

type Beat = 0 | 1 | 2 | 3;

const BEAT_LABELS: ReadonlyArray<{ beat: Beat; label: string }> = [
  { beat: 0, label: "1. Pending request" },
  { beat: 1, label: "2. Lender approves" },
  { beat: 2, label: "3. HMAC webhook" },
  { beat: 3, label: "4. Audit logged" },
];

export function WorkflowStageshow() {
  const frameRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const approveBtnRef = useRef<HTMLButtonElement>(null);
  const terminalRef = useRef<HTMLDivElement>(null);

  const [beat, setBeat] = useState<Beat>(0);
  const [clicking, setClicking] = useState(false);
  const [paused, setPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [runId, setRunId] = useState(0);
  const [cursorTarget, setCursorTarget] = useState<
    "rest" | "approve" | "terminal"
  >("rest");
  const [cursorPos, setCursorPos] = useState<{ x: number; y: number } | null>(
    null,
  );

  const timersRef = useRef<number[]>([]);

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  const measureTarget = useCallback(
    (target: "rest" | "approve" | "terminal") => {
      const frame = frameRef.current;
      if (!frame) return;
      const fr = frame.getBoundingClientRect();
      const el =
        target === "approve"
          ? approveBtnRef.current
          : target === "terminal"
            ? terminalRef.current
            : cardRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const rx = target === "rest" ? 0.25 : 0.5;
      const ry = target === "rest" ? 0.78 : 0.55;
      setCursorPos({
        x: Math.round(r.left - fr.left + r.width * rx),
        y: Math.round(r.top - fr.top + r.height * ry),
      });
    },
    [],
  );

  // Detect prefers-reduced-motion once on mount (and listen for OS changes)
  useEffect(() => {
    if (
      typeof window === "undefined" ||
      typeof window.matchMedia !== "function"
    ) {
      return;
    }
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (mq.matches) {
      setReducedMotion(true);
      setBeat(3);
      setPaused(true);
    }
    const onChange = (e: MediaQueryListEvent) => {
      setReducedMotion(e.matches);
      if (e.matches) {
        clearTimers();
        setBeat(3);
        setPaused(true);
      }
    };
    mq.addEventListener?.("change", onChange);
    return () => mq.removeEventListener?.("change", onChange);
  }, [clearTimers]);

  // Keep cursor anchored to DOM refs on target change or window resize
  useEffect(() => {
    measureTarget(cursorTarget);
    const onResize = () => measureTarget(cursorTarget);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [cursorTarget, measureTarget]);

  // Single authoritative loop effect — always cleans up its own timers
  useEffect(() => {
    if (paused) {
      clearTimers();
      return;
    }

    clearTimers();
    setBeat(0);
    setClicking(false);
    setCursorTarget("rest");

    const schedule = (ms: number, fn: () => void) => {
      const id = window.setTimeout(fn, ms);
      timersRef.current.push(id);
    };

    schedule(650, () => {
      setCursorTarget("approve");
    });
    schedule(1550, () => {
      setClicking(true);
    });
    schedule(1780, () => {
      setClicking(false);
      setBeat(1);
    });
    schedule(2600, () => {
      setBeat(2);
    });
    schedule(3650, () => {
      setBeat(3);
      setCursorTarget("terminal");
    });
    schedule(8200, () => {
      setRunId((n) => n + 1);
    });

    return clearTimers;
  }, [paused, runId, clearTimers]);

  function handleJumpToBeat(target: Beat) {
    clearTimers();
    setPaused(true);
    setClicking(false);
    setBeat(target);
  }

  const isApproved = beat >= 1;
  const isFiring = beat === 1;
  const isVerified = beat >= 2;
  const isLogged = beat >= 3;
  const progressPct =
    beat === 0 ? 12 : beat === 1 ? 42 : beat === 2 ? 70 : 100;

  return (
    <section
      aria-labelledby="workflow-preview-heading"
      className="mt-14 border-t border-white/[0.08] pt-12"
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-[#4ade80]">
            Live Workflow Preview
          </p>
          <h2
            id="workflow-preview-heading"
            className="mt-2 scroll-mt-24 text-2xl font-semibold tracking-[-0.03em] text-[#f5f6f8] sm:text-[28px]"
          >
            Request, approve, and notify, verified end to end
          </h2>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#9ca3af]">
            Every loan transition dispatches an HMAC-SHA256 signed webhook to
            n8n and writes an idempotent audit event back to the loan record.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setPaused(false);
              setRunId((n) => n + 1);
            }}
            className="surface-bevel inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#171a20] px-3 py-1.5 text-xs font-medium text-[#9ca3af] transition hover:border-white/[0.16] hover:text-[#f5f6f8] cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Replay
          </button>
          <button
            type="button"
            onClick={() => {
              if (paused) {
                setPaused(false);
              } else {
                clearTimers();
                setPaused(true);
              }
            }}
            className="surface-bevel inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#171a20] px-3 py-1.5 text-xs font-medium text-[#9ca3af] transition hover:border-white/[0.16] hover:text-[#f5f6f8] cursor-pointer"
          >
            {paused ? (
              <>
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
                Resume
              </>
            ) : (
              <>
                <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                Pause
              </>
            )}
          </button>
        </div>
      </div>

      {/* Interactive Beat Selector */}
      <div
        role="group"
        aria-label="Workflow preview steps"
        className="mt-5 flex flex-wrap gap-2"
      >
        {BEAT_LABELS.map((item) => {
          const isActive = item.beat === beat;
          return (
            <button
              key={item.beat}
              type="button"
              aria-pressed={isActive}
              onClick={() => handleJumpToBeat(item.beat)}
              className={`rounded-md border px-2.5 py-1 font-mono text-[11px] transition cursor-pointer ${
                isActive
                  ? "border-[#22c55e]/35 bg-[#22c55e]/12 text-[#4ade80]"
                  : "border-white/[0.08] bg-[#111317] text-[#8b93a2] hover:border-white/[0.16] hover:text-[#f5f6f8]"
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Stageshow Framed Stage */}
      <div
        ref={frameRef}
        className="panel-elevated relative mt-5 overflow-hidden rounded-2xl border border-white/[0.12] bg-[#0e1014] px-5 pt-7 sm:px-8 sm:pt-8"
        style={{
          backgroundImage:
            "radial-gradient(60% 90% at 82% 8%, rgba(34, 197, 94, 0.08), transparent 65%)",
        }}
      >
        {/* Choreographed Cursor (hidden when paused or under reduced motion) */}
        {!reducedMotion && !paused && cursorPos && (
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            className="pointer-events-none absolute z-30 hidden h-[22px] w-[22px] drop-shadow-[0_4px_10px_rgba(0,0,0,0.65)] transition-[left,top,transform] duration-700 ease-out md:block"
            style={{
              left: `${cursorPos.x}px`,
              top: `${cursorPos.y}px`,
              transform: clicking ? "scale(0.84)" : "scale(1)",
            }}
          >
            <path
              d="M5 3L19 12L12 13.5L9.5 20L5 3Z"
              fill="#FFFFFF"
              stroke="#090A0C"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
          </svg>
        )}

        <div className="grid items-end gap-5 lg:grid-cols-[1.5fr_0.95fr]">
          {/* Primary App Window (cropped at bottom per stageshow framing) */}
          <div className="surface-bevel min-w-0 overflow-hidden rounded-t-xl border border-b-0 border-white/[0.12] bg-[#111317] shadow-[0_20px_50px_rgba(0,0,0,0.5)]">
            <div className="flex h-9 items-center justify-between gap-2 border-b border-white/[0.08] bg-[#171a20] px-3.5">
              <div className="flex shrink-0 gap-1.5" aria-hidden="true">
                <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
                <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
                <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
              </div>
              <span className="min-w-0 truncate font-mono text-[11px] text-[#8b93a2]">
                lendloop / incoming-requests
              </span>
              <span className="shrink-0 text-[11px] text-[#8b93a2]">
                Sample preview
              </span>
            </div>

            <div className="p-4 pb-6 sm:p-5 sm:pb-7">
              <div className="flex gap-4 border-b border-white/[0.08] pb-2.5 text-xs text-[#8b93a2]">
                <span>All Tools</span>
                <span className="hidden sm:inline">My Listings</span>
                <span className="relative font-medium text-[#f5f6f8]">
                  Incoming Requests (1)
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[11px] h-0.5 bg-[#22c55e]"
                  />
                </span>
              </div>

              <div
                ref={cardRef}
                className="surface-bevel mt-4 rounded-xl border border-white/[0.11] bg-[#171a20] p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-[#f5f6f8]">
                        DeWalt 20V Cordless Drill
                      </span>
                    </div>
                    <p className="mt-1.5 font-mono text-[11.5px] tabular-nums text-[#9ca3af]">
                      Borrower: Maya Lin · 2026-12-09 → 2026-12-10
                    </p>
                    <p className="mt-1.5 text-xs text-[#9ca3af]">
                      Note: Mounting floating shelves, pickup around 2 pm
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors duration-300 ${
                        isApproved
                          ? "border-[#22c55e]/30 bg-[#22c55e]/12 text-[#4ade80]"
                          : "border-amber-500/30 bg-amber-500/12 text-amber-300"
                      }`}
                    >
                      {isApproved ? "Approved" : "Pending"}
                    </span>
                    <button
                      ref={approveBtnRef}
                      type="button"
                      tabIndex={-1}
                      aria-hidden="true"
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all duration-200 ${
                        isApproved
                          ? "border border-white/[0.14] bg-[#1e222a] text-[#f5f6f8]"
                          : "bg-[#22c55e] text-[#03150a]"
                      } ${clicking ? "scale-95" : "scale-100"}`}
                    >
                      {isApproved ? "Mark Returned" : "Approve"}
                    </button>
                  </div>
                </div>

                <div className="mt-3.5 border-t border-white/[0.08] pt-3">
                  <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#8b93a2]">
                    Recent Automation Activity
                  </div>
                  <div
                    className={`overflow-hidden transition-all duration-500 ${
                      isLogged ? "mt-2 max-h-10 opacity-100" : "max-h-0 opacity-0"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs text-[#f5f6f8]">
                      <span className="flex min-w-0 items-center gap-1.5 truncate">
                        <CheckCircle2
                          className="h-3.5 w-3.5 shrink-0 text-[#22c55e]"
                          aria-hidden="true"
                        />
                        <span className="truncate">
                          Notification sent to Maya Lin (approved)
                        </span>
                      </span>
                      <span className="shrink-0 font-mono text-[11px] text-[#8b93a2]">
                        just now
                      </span>
                    </div>
                  </div>
                  <div className="mt-1.5 flex items-center justify-between gap-2 text-xs text-[#9ca3af]">
                    <span className="flex min-w-0 items-center gap-1.5 truncate">
                      <CheckCircle2
                        className="h-3.5 w-3.5 shrink-0 text-[#22c55e]"
                        aria-hidden="true"
                      />
                      <span className="truncate">
                        Notification sent to Lender (pending)
                      </span>
                    </span>
                    <span className="shrink-0 font-mono text-[11px] text-[#8b93a2]">
                      2 min ago
                    </span>
                  </div>
                </div>
              </div>

              {/* Quiet Bar filler row showing list context */}
              <div
                aria-hidden="true"
                className="mt-3 flex items-center justify-between rounded-xl border border-white/[0.06] bg-white/[0.015] px-4 py-3.5"
              >
                <div className="space-y-2">
                  <div className="h-2 w-40 rounded bg-white/[0.08]" />
                  <div className="h-1.5 w-56 rounded bg-white/[0.045]" />
                </div>
                <div className="h-5 w-16 rounded-full bg-white/[0.06]" />
              </div>
            </div>
          </div>

          {/* Satellite n8n Verification Terminal */}
          <div
            ref={terminalRef}
            className="surface-bevel min-w-0 overflow-hidden rounded-t-xl border border-b-0 border-white/[0.12] bg-[#0c0e12] shadow-[0_20px_50px_rgba(0,0,0,0.5)]"
          >
            <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] bg-[#13161c] px-3.5 py-2.5 font-mono text-[11px] text-[#9ca3af]">
              <span className="truncate">n8n · 01-request-notification</span>
              <span
                className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-medium transition-colors ${
                  isVerified
                    ? "border-[#22c55e]/30 bg-[#22c55e]/12 text-[#4ade80]"
                    : isFiring
                      ? "border-amber-500/30 bg-amber-500/12 text-amber-300"
                      : "border-white/[0.08] bg-[#171a20] text-[#8b93a2]"
                }`}
              >
                {isVerified ? "VERIFIED" : isFiring ? "FIRING" : "IDLE"}
              </span>
            </div>

            <div className="overflow-x-auto p-4 pb-8 font-mono text-[11.5px] leading-relaxed">
              <div className="min-w-max space-y-1.5">
                <div
                  className={`transition-opacity duration-300 ${
                    beat >= 1
                      ? "text-[#9ca3af] opacity-100"
                      : "text-[#8b93a2] opacity-45"
                  }`}
                >
                  $ convex.action(&quot;webhooks:notify&quot;)
                </div>
                <div
                  className={`transition-opacity duration-300 ${
                    beat >= 1
                      ? "text-[#9ca3af] opacity-100"
                      : "text-[#8b93a2] opacity-45"
                  }`}
                >
                  → POST /webhook/lendloop-request
                </div>
                <div
                  className={`transition-opacity duration-300 ${
                    beat >= 2
                      ? "text-[#9ca3af] opacity-100"
                      : "text-[#8b93a2] opacity-45"
                  }`}
                >
                  → X-LendLoop-Signature: sha256=9f4a…c81e
                </div>
                <div
                  className={`transition-opacity duration-300 ${
                    beat >= 2
                      ? "text-[#4ade80] opacity-100"
                      : "text-[#8b93a2] opacity-45"
                  }`}
                >
                  ✓ HMAC-SHA256 verified (constant-time)
                </div>
                <div
                  className={`transition-opacity duration-300 ${
                    beat >= 3
                      ? "text-[#4ade80] opacity-100"
                      : "text-[#8b93a2] opacity-45"
                  }`}
                >
                  ✓ Callback POST /webhooks/n8n/activity [200]
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Progress hairline */}
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-0.5 bg-white/[0.05]"
        >
          <div
            className="h-full bg-[#22c55e] transition-[width] duration-500 ease-out"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>
    </section>
  );
}
