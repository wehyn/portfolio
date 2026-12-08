"use client";

import { useEffect, useRef, useState } from "react";
import { CopyIcon } from "@/components/ui/Icons";
import { cn } from "@/lib/utils";

type CopyState = "idle" | "copied" | "failed";

export default function CopyEmailButton({ email }: { email: string }) {
  const [copyState, setCopyState] = useState<CopyState>("idle");
  const copyTimer = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimer.current !== null) window.clearTimeout(copyTimer.current);
    };
  }, []);

  async function copyEmail() {
    if (copyTimer.current !== null) window.clearTimeout(copyTimer.current);

    try {
      if (!navigator.clipboard?.writeText) throw new Error("Clipboard unavailable");
      await navigator.clipboard.writeText(email);
      setCopyState("copied");
    } catch {
      setCopyState("failed");
    }

    copyTimer.current = window.setTimeout(() => setCopyState("idle"), 2000);
  }

  const copied = copyState === "copied";

  return (
    <>
      <button
        type="button"
        onClick={copyEmail}
        data-magnetic
        data-press
        data-copied={copied}
        className={cn(
          "btn-quiet inline-flex items-center gap-2 rounded-full border border-border-bright bg-surface px-4 py-2.5 text-xs font-semibold text-text-primary",
          copied && "!border-success/45 !text-success"
        )}
      >
        <span className="inline-grid h-[1em] w-[1em]" aria-hidden="true">
          <CopyIcon
            data-icon="nudge"
            className={cn("[grid-area:1/1]", copied && "scale-[0.6] opacity-0")}
          />
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2.4}
            strokeLinecap="round"
            strokeLinejoin="round"
            className={cn("copy-check h-[1em] w-[1em] [grid-area:1/1]", copied ? "opacity-100" : "opacity-0")}
          >
            <polyline pathLength={1} points="20 6 9 17 4 12" />
          </svg>
        </span>
        {copied ? "Copied" : copyState === "failed" ? "Try again" : "Copy email"}
      </button>

      <p
        role="status"
        aria-live="polite"
        className="basis-full min-h-4 pt-1 font-mono text-[11px] uppercase tracking-[0.1em] text-text-muted"
      >
        {copied
          ? "Email copied to clipboard."
          : copyState === "failed"
            ? "Copy unavailable — select the address above."
            : ""}
      </p>
    </>
  );
}
