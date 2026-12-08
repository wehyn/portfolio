"use client";

import { useCallback, useEffect, useRef, type PointerEvent } from "react";
import StoryAnchor from "@/components/ui/StoryAnchor";

const REST_SCALE = 28;
const HOVER_SCALE = 48;

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Liquid-glass "Let's talk" pill.
 * Pointer light and refraction swell on hover, a sheen on arrival and on hover, and a droplet squash on press.
 * The magnetic pull comes from InteractionEffects via `data-magnetic="strong"` on the wrapper.
 */
export default function LetsTalkButton() {
  const pillRef = useRef<HTMLAnchorElement>(null);
  const sheenRef = useRef<HTMLSpanElement>(null);
  const dispRef = useRef<SVGFEDisplacementMapElement>(null);
  const refraction = useRef({ current: REST_SCALE, target: REST_SCALE, frame: 0 });

  const runSheen = useCallback(() => {
    const sheen = sheenRef.current;
    if (!sheen || reducedMotion()) return;
    sheen.dataset.run = "false";
    void sheen.offsetWidth;
    sheen.dataset.run = "true";
  }, []);

  function swellRefraction(target: number) {
    const state = refraction.current;
    state.target = target;
    if (state.frame || reducedMotion()) return;
    const step = () => {
      state.current += (state.target - state.current) * 0.12;
      dispRef.current?.setAttribute("scale", state.current.toFixed(2));
      state.frame = Math.abs(state.target - state.current) > 0.1 ? requestAnimationFrame(step) : 0;
    };
    state.frame = requestAnimationFrame(step);
  }

  useEffect(() => {
    const state = refraction.current;
    const timer = window.setTimeout(runSheen, 800);
    return () => {
      window.clearTimeout(timer);
      if (state.frame) cancelAnimationFrame(state.frame);
    };
  }, [runSheen]);

  function handlePointerMove(event: PointerEvent<HTMLAnchorElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    event.currentTarget.style.setProperty("--mx", `${event.clientX - rect.left}px`);
    event.currentTarget.style.setProperty("--my", `${event.clientY - rect.top}px`);
  }

  function handlePointerDown() {
    if (reducedMotion()) return;
    pillRef.current?.animate(
      [
        { scale: "1 1" },
        { scale: "1.08 0.86", offset: 0.18 },
        { scale: "0.96 1.06", offset: 0.42 },
        { scale: "1.02 0.98", offset: 0.68 },
        { scale: "1 1" },
      ],
      { duration: 620, easing: "cubic-bezier(0.25, 0.46, 0.45, 0.94)" }
    );
  }

  return (
    <>
      <svg width="0" height="0" className="absolute" aria-hidden="true" focusable="false">
        <filter id="liquid-glass" x="-20%" y="-50%" width="140%" height="200%" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="0.012 0.04" numOctaves={2} seed={7} result="noise" />
          <feGaussianBlur in="noise" stdDeviation="2" result="soft" />
          <feDisplacementMap
            ref={dispRef}
            in="SourceGraphic"
            in2="soft"
            scale={REST_SCALE}
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>
      </svg>
      <div data-magnetic="strong" className="animate-glass-drop pointer-events-auto">
        <StoryAnchor
          ref={pillRef}
          href="#contact"
          className="glass-pill"
          onPointerMove={handlePointerMove}
          onPointerEnter={() => {
            swellRefraction(HOVER_SCALE);
            runSheen();
          }}
          onPointerLeave={() => swellRefraction(REST_SCALE)}
          onPointerDown={handlePointerDown}
        >
          <span className="glare" aria-hidden="true" />
          <span>Let&apos;s talk</span>
          <span ref={sheenRef} className="sheen" aria-hidden="true" />
        </StoryAnchor>
      </div>
    </>
  );
}
