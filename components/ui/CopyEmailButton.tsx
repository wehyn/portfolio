"use client";

import { useEffect, useRef, useState } from "react";
import { CheckIcon, CopyIcon } from "@/components/ui/Icons";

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

    copyTimer.current = window.setTimeout(() => setCopyState("idle"), 2600);
  }

  return (
    <>
      <button
        type="button"
        onClick={copyEmail}
        className="inline-flex items-center gap-2 rounded-full border border-border-bright bg-surface px-4 py-2.5 text-xs font-semibold text-text-primary transition-colors hover:border-accent hover:text-accent"
      >
        {copyState === "copied" ? <CheckIcon /> : <CopyIcon />}
        {copyState === "copied" ? "Copied" : copyState === "failed" ? "Try again" : "Copy email"}
      </button>

      <p
        role="status"
        aria-live="polite"
        className="basis-full pt-1 min-h-4 font-mono text-[9px] uppercase tracking-[0.1em] text-text-muted"
      >
        {copyState === "copied"
          ? "Email copied to clipboard."
          : copyState === "failed"
            ? "Copy unavailable — select the address above."
            : ""}
      </p>
    </>
  );
}
