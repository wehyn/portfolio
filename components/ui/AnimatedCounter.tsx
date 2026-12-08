"use client";

import { useEffect, useRef, useState } from "react";

interface ExtensionStats {
  users: number;
  rating: number;
  ratingCount: number;
}

const FALLBACK_STATS: ExtensionStats = { users: 841, rating: 5.0, ratingCount: 8 };
const statsCache = new Map<string, ExtensionStats>();
const inFlight = new Map<string, Promise<ExtensionStats>>();

function loadExtensionStats(storeId: string): Promise<ExtensionStats> {
  const cached = statsCache.get(storeId);
  if (cached) return Promise.resolve(cached);

  const pending = inFlight.get(storeId);
  if (pending) return pending;

  const request = fetch(`/api/extension-stats?id=${encodeURIComponent(storeId)}`)
    .then((response) => {
      if (!response.ok) throw new Error("Unable to load extension stats");
      return response.json() as Promise<ExtensionStats>;
    })
    .then((data) => {
      statsCache.set(storeId, data);
      return data;
    })
    .catch(() => FALLBACK_STATS)
    .finally(() => {
      inFlight.delete(storeId);
    });

  inFlight.set(storeId, request);
  return request;
}

export function prefetchExtensionStats(storeId: string) {
  if (statsCache.has(storeId) || inFlight.has(storeId)) return;
  void loadExtensionStats(storeId);
}

export default function AnimatedCounter({ storeId }: { storeId: string }) {
  const [loaded, setLoaded] = useState<{ storeId: string; data: ExtensionStats } | null>(null);
  const countRef = useRef<HTMLSpanElement>(null);

  const stats =
    statsCache.get(storeId) ?? (loaded?.storeId === storeId ? loaded.data : null);

  useEffect(() => {
    if (statsCache.has(storeId)) return;

    let cancelled = false;
    loadExtensionStats(storeId).then((data) => {
      if (!cancelled) setLoaded({ storeId, data });
    });

    return () => {
      cancelled = true;
    };
  }, [storeId]);

  useEffect(() => {
    const el = countRef.current;
    if (!stats || !el) return;

    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReducedMotion) {
      el.textContent = stats.users.toLocaleString();
      return;
    }

    const duration = 900;
    const start = performance.now();
    let frameId = 0;

    const step = (now: number) => {
      const progress = Math.min((now - start) / duration, 1);
      // Smooth cubic ease-out matching the site's deceleration curve
      const eased = 1 - Math.pow(1 - progress, 3);
      el.textContent = Math.round(eased * stats.users).toLocaleString();

      if (progress < 1) {
        frameId = window.requestAnimationFrame(step);
      }
    };

    frameId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(frameId);
  }, [stats]);

  if (!stats) {
    return (
      <div className="flex items-center gap-2" aria-label="Loading extension statistics">
        <span className="h-1.5 w-1.5 rounded-full bg-accent/50" aria-hidden="true" />
        <div className="h-3 w-36 animate-pulse rounded bg-background" />
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="h-1.5 w-1.5 rounded-full bg-success" aria-hidden="true" />
      <span className="font-mono text-[11px] uppercase tracking-[0.1em] text-text-secondary">
        <span ref={countRef} className="font-medium text-text-primary">
          {stats.users.toLocaleString()}
        </span>
        {" installed users · "}
        {stats.rating.toFixed(1)}
        {" ★ · "}
        {stats.ratingCount} ratings
      </span>
    </div>
  );
}
