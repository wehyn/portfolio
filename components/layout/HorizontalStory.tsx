"use client";

import type Lenis from "lenis";
import { useEffect, useRef, useState, type ReactNode } from "react";

const DESKTOP_BREAKPOINT = 1024;
const EPSILON = 0.05;

interface HorizontalStoryProps {
  children: ReactNode;
}

interface StoryMetrics {
  viewportWidth: number;
  maxTranslate: number;
  rootTop: number;
  stageLeft: number;
  stageCount: number;
  maxStagePin: number;
}

interface StoryNavigationDetail {
  id: string;
}

type LenisWithInternalTime = Lenis & { time?: number };

export default function HorizontalStory({ children }: HorizontalStoryProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const [stageEnabled, setStageEnabled] = useState(false);

  useEffect(() => {
    const root = rootRef.current;
    const viewport = viewportRef.current;
    const track = trackRef.current;

    if (!root || !viewport || !track) return;

    const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const enabledRef = { current: false };
    const metrics: StoryMetrics = {
      viewportWidth: window.innerWidth || 1,
      maxTranslate: 0,
      rootTop: 0,
      stageLeft: 0,
      stageCount: 0,
      maxStagePin: 0,
    };

    let lenis: LenisWithInternalTime | null = null;
    let enableToken = 0;
    let animationFrame: number | null = null;
    let nativeScrollFrame: number | null = null;
    let measureFrame: number | null = null;
    let initialHashTimeout: number | null = null;
    let initialHashHandled = false;

    let stageWrap: HTMLElement | null = null;
    let stagePinned: HTMLElement | null = null;
    let lastOffset = -1;
    let lastPinnedX = -1;
    let lastProjectIndex = -1;

    const resolveStageElements = () => {
      if (!stageWrap || !stageWrap.isConnected) {
        stageWrap = track.querySelector<HTMLElement>(".stage-wrap");
      }
      if (stageWrap && (!stagePinned || !stagePinned.isConnected)) {
        stagePinned = stageWrap.querySelector<HTMLElement>(".stage-pinned");
      }
    };

    const updatePosition = (scrollY = window.scrollY, force = false) => {
      if (!enabledRef.current) return;

      const offset = Math.min(
        Math.max(scrollY - metrics.rootTop, 0),
        metrics.maxTranslate
      );

      if (!force && Math.abs(offset - lastOffset) < EPSILON) return;
      lastOffset = offset;

      track.style.transform = `translate3d(${-offset}px, 0, 0)`;

      resolveStageElements();
      if (stageWrap && metrics.stageCount > 0) {
        const pinnedX = Math.min(
          Math.max(offset - metrics.stageLeft, 0),
          metrics.maxStagePin
        );

        if (stagePinned && (force || Math.abs(pinnedX - lastPinnedX) >= EPSILON)) {
          lastPinnedX = pinnedX;
          stagePinned.style.transform = `translate3d(${pinnedX}px, 0, 0)`;
        }

        const nextIndex = Math.min(
          metrics.stageCount - 1,
          Math.max(0, Math.round((offset - metrics.stageLeft) / metrics.viewportWidth))
        );

        if (nextIndex !== lastProjectIndex) {
          lastProjectIndex = nextIndex;
          root.dispatchEvent(
            new CustomEvent("portfolio:project-index", {
              detail: { index: nextIndex },
            })
          );
        }
      }
    };

    const stopAnimationLoop = () => {
      if (animationFrame !== null) {
        window.cancelAnimationFrame(animationFrame);
        animationFrame = null;
      }
      if (lenis) {
        lenis.time = 0;
      }
    };

    const animationTick = (time: number) => {
      animationFrame = null;
      if (!enabledRef.current || !lenis) return;

      lenis.raf(time);
      updatePosition(lenis.scroll);

      if (lenis.isScrolling) {
        animationFrame = window.requestAnimationFrame(animationTick);
      } else {
        lenis.time = 0;
      }
    };

    const wakeLenisLoop = () => {
      if (!enabledRef.current || !lenis || animationFrame !== null) return;
      lenis.time = performance.now();
      animationFrame = window.requestAnimationFrame(animationTick);
    };

    const handleNativeScroll = () => {
      if (!enabledRef.current) return;
      // If Lenis is actively animating smooth scroll, animationTick already updates position
      if (animationFrame !== null) return;
      if (nativeScrollFrame !== null) return;

      nativeScrollFrame = window.requestAnimationFrame(() => {
        nativeScrollFrame = null;
        updatePosition(window.scrollY);
      });
    };

    const measure = () => {
      measureFrame = null;
      if (!enabledRef.current) return;

      const viewportWidth = viewport.clientWidth || window.innerWidth || 1;
      const maxTranslate = Math.max(0, track.scrollWidth - viewportWidth);
      const rootRect = root.getBoundingClientRect();

      resolveStageElements();

      const stageCount = stageWrap
        ? Number(stageWrap.dataset.stageCount) || 0
        : 0;
      const stageLeft = stageWrap ? stageWrap.offsetLeft : 0;

      metrics.viewportWidth = viewportWidth;
      metrics.maxTranslate = maxTranslate;
      metrics.rootTop = rootRect.top + window.scrollY;
      metrics.stageLeft = stageLeft;
      metrics.stageCount = stageCount;
      metrics.maxStagePin = Math.max(0, (stageCount - 1) * viewportWidth);

      const vh = `${window.innerHeight}px`;
      if (root.style.getPropertyValue("--story-vh") !== vh) {
        root.style.setProperty("--story-vh", vh);
      }

      const nextHeight = `${window.innerHeight + maxTranslate}px`;
      if (root.style.height !== nextHeight) {
        root.style.height = nextHeight;
      }

      updatePosition(lenis ? lenis.scroll : window.scrollY, true);

      if (!initialHashHandled && window.location.hash) {
        initialHashHandled = true;
        const id = decodeURIComponent(window.location.hash.slice(1));
        const target = document.getElementById(id);
        if (target) {
          initialHashTimeout = window.setTimeout(() => navigateToTarget(id), 0);
        }
      }
    };

    const scheduleMeasure = () => {
      if (measureFrame !== null) return;
      measureFrame = window.requestAnimationFrame(measure);
    };

    const navigateToTarget = (id: string) => {
      if (!enabledRef.current) return;

      const target = document.getElementById(id);
      if (!target) return;

      measure();

      const trackRect = track.getBoundingClientRect();
      const targetRect = target.getBoundingClientRect();
      const targetOffset = Math.min(
        Math.max(targetRect.left - trackRect.left, 0),
        metrics.maxTranslate
      );
      const targetScroll = metrics.rootTop + targetOffset;

      if (lenis) {
        lenis.scrollTo(targetScroll, { duration: 0.75 });
        wakeLenisLoop();
      } else {
        window.scrollTo({ top: targetScroll, behavior: "smooth" });
      }
    };

    const handleStoryNavigation = (event: Event) => {
      if (!enabledRef.current) return;

      const detail = (event as CustomEvent<StoryNavigationDetail>).detail;
      if (!detail?.id || !document.getElementById(detail.id)) return;

      event.preventDefault();
      const nextHash = `#${detail.id}`;
      if (window.location.hash !== nextHash) {
        window.history.pushState({}, "", nextHash);
      }
      navigateToTarget(detail.id);
    };

    const handleHistoryNavigation = () => {
      if (!enabledRef.current) return;

      const id = decodeURIComponent(window.location.hash.slice(1));
      if (id && document.getElementById(id)) {
        navigateToTarget(id);
        return;
      }

      if (lenis) {
        lenis.scrollTo(metrics.rootTop, { duration: 0.75 });
        wakeLenisLoop();
      } else {
        window.scrollTo({ top: metrics.rootTop, behavior: "smooth" });
      }
    };

    const disableStage = () => {
      enableToken += 1;
      enabledRef.current = false;

      stopAnimationLoop();
      if (nativeScrollFrame !== null) {
        window.cancelAnimationFrame(nativeScrollFrame);
        nativeScrollFrame = null;
      }
      if (measureFrame !== null) {
        window.cancelAnimationFrame(measureFrame);
        measureFrame = null;
      }
      if (initialHashTimeout !== null) {
        window.clearTimeout(initialHashTimeout);
        initialHashTimeout = null;
      }

      lenis?.destroy();
      lenis = null;

      if (stagePinned) {
        stagePinned.style.transform = "";
      }
      stagePinned = null;
      lastOffset = -1;
      lastPinnedX = -1;
      lastProjectIndex = -1;

      root.style.height = "";
      root.style.removeProperty("--story-vh");
      track.style.transform = "";
      root.dataset.stageEnabled = "false";
      root.dispatchEvent(
        new CustomEvent("portfolio:stage-change", { detail: { enabled: false } })
      );
      setStageEnabled(false);
    };

    const enableStage = () => {
      if (enabledRef.current) {
        scheduleMeasure();
        return;
      }

      const token = ++enableToken;
      enabledRef.current = true;
      root.dataset.stageEnabled = "true";
      root.dispatchEvent(
        new CustomEvent("portfolio:stage-change", { detail: { enabled: true } })
      );
      setStageEnabled(true);
      scheduleMeasure();

      // Lazy-load Lenis only on desktop when motion is enabled so mobile pays 0 bytes
      void import("lenis")
        .then(({ default: LenisCtor }) => {
          if (token !== enableToken || !enabledRef.current) return;

          const instance = new LenisCtor({
            autoRaf: false,
            anchors: true,
            allowNestedScroll: true,
            respectReducedMotion: true,
            lerp: 0.12,
            overscroll: false,
          }) as LenisWithInternalTime;

          instance.on("virtual-scroll", wakeLenisLoop);
          lenis = instance;
          scheduleMeasure();
        })
        .catch(() => {
          // Native smooth scrolling continues working seamlessly if Lenis fails to load
        });
    };

    const updateMode = () => {
      if (window.innerWidth >= DESKTOP_BREAKPOINT && !reducedMotionQuery.matches) {
        enableStage();
      } else {
        disableStage();
      }
    };

    if (typeof ResizeObserver === "undefined") return;

    // Observe viewport and track only (not root, whose height is mutated inside measure)
    const resizeObserver = new ResizeObserver(scheduleMeasure);
    resizeObserver.observe(viewport);
    resizeObserver.observe(track);

    document.addEventListener("portfolio:navigate", handleStoryNavigation);
    window.addEventListener("scroll", handleNativeScroll, { passive: true });
    window.addEventListener("popstate", handleHistoryNavigation);
    window.addEventListener("resize", updateMode, { passive: true });
    window.visualViewport?.addEventListener("resize", scheduleMeasure);

    if (reducedMotionQuery.addEventListener) {
      reducedMotionQuery.addEventListener("change", updateMode);
    } else {
      reducedMotionQuery.addListener(updateMode);
    }

    updateMode();

    return () => {
      resizeObserver.disconnect();
      document.removeEventListener("portfolio:navigate", handleStoryNavigation);
      window.removeEventListener("scroll", handleNativeScroll);
      window.removeEventListener("popstate", handleHistoryNavigation);
      window.removeEventListener("resize", updateMode);
      window.visualViewport?.removeEventListener("resize", scheduleMeasure);

      if (reducedMotionQuery.removeEventListener) {
        reducedMotionQuery.removeEventListener("change", updateMode);
      } else {
        reducedMotionQuery.removeListener(updateMode);
      }

      disableStage();
    };
  }, []);

  return (
    <div
      ref={rootRef}
      className="story-stage"
      data-stage-enabled={stageEnabled ? "true" : "false"}
    >
      <div ref={viewportRef} className="story-viewport">
        <div ref={trackRef} className="story-track">
          {children}
        </div>
      </div>
    </div>
  );
}
