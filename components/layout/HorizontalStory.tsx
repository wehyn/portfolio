"use client";

import type Lenis from "lenis";
import { useEffect, useRef, useState, type ReactNode } from "react";

const DESKTOP_BREAKPOINT = 1024;
const EPSILON = 0.05;
/** Headings move this much faster than the sideways scroll, so they read as a layer in front. */
const PARALLAX = 0.12;

interface HorizontalStoryProps {
  children: ReactNode;
}

interface StoryMetrics {
  viewportWidth: number;
  maxTranslate: number;
  rootTop: number;
}

interface ParallaxItem {
  el: HTMLElement;
  panelLeft: number;
  lastX: number;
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
    };

    let lenis: LenisWithInternalTime | null = null;
    let enableToken = 0;
    let animationFrame: number | null = null;
    let nativeScrollFrame: number | null = null;
    let measureFrame: number | null = null;
    let initialHashTimeout: number | null = null;
    let initialHashHandled = false;

    let lastOffset = -1;
    let parallaxItems: ParallaxItem[] = [];

    const collectParallax = () => {
      parallaxItems = Array.from(track.querySelectorAll<HTMLElement>("[data-parallax]")).map((el) => ({
        el,
        panelLeft: el.closest<HTMLElement>(".story-panel")?.offsetLeft ?? 0,
        lastX: Number.NaN,
      }));
    };

    const resetParallax = () => {
      for (const item of parallaxItems) item.el.style.transform = "";
      parallaxItems = [];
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

      // Offset is zero when a panel is centred and grows as it moves away, so nothing peeks in at rest.
      for (const item of parallaxItems) {
        const panelX = item.panelLeft - offset;
        if (Math.abs(panelX) > metrics.viewportWidth * 1.2) continue;
        const x = Math.round(panelX * PARALLAX * 10) / 10;
        if (!force && x === item.lastX) continue;
        item.lastX = x;
        item.el.style.transform = x === 0 ? "" : `translate3d(${x}px, 0, 0)`;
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

      metrics.viewportWidth = viewportWidth;
      metrics.maxTranslate = maxTranslate;
      metrics.rootTop = rootRect.top + window.scrollY;
      if (!reducedMotionQuery.matches) collectParallax();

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

      resetParallax();
      lastOffset = -1;

      root.style.height = "";
      root.style.removeProperty("--story-vh");
      track.style.transform = "";
      root.dataset.stageEnabled = "false";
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

    // The project overlay locks the page; pause Lenis so wheel input doesn't scroll the story behind it.
    const handleLock = (event: Event) => {
      const locked = (event as CustomEvent<{ locked: boolean }>).detail?.locked;
      if (locked) lenis?.stop();
      else lenis?.start();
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
    document.addEventListener("portfolio:lock", handleLock);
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
      document.removeEventListener("portfolio:lock", handleLock);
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
