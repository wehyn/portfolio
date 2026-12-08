"use client";

import { useEffect, useRef } from "react";

interface Spring {
  x: number;
  y: number;
  tx: number;
  ty: number;
}

const MAGNET = {
  strong: { reach: 120, pull: 0.22, maxX: 10, maxY: 6 },
  soft: { reach: 80, pull: 0.16, maxX: 5, maxY: 4 },
};

const clamp = (value: number, limit: number) => Math.max(-limit, Math.min(limit, value));

/**
 * Site-wide pointer effects, run from one listener and one animation loop that stops when idle:
 * - a soft orange light that trails the pointer,
 * - `[data-magnetic]` elements drift toward a nearby pointer (`data-magnetic="strong"` pulls further),
 * - the `[data-tilt]` element leans toward the pointer,
 * - `.row-light` rows get a light that follows the pointer along the row.
 * These only run with a mouse or trackpad on wide screens, and never with reduced motion.
 * It also handles two effects for every pointer type: `[data-fill]` buttons fill from where the pointer
 * enters, and `[data-press]` buttons squash slightly when pressed.
 */
export default function InteractionEffects() {
  const lightRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const light = lightRef.current;
    if (!light) return;

    const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const enabled = () => finePointer.matches && !reducedMotion.matches && window.innerWidth >= 1024;

    const cursor = { x: 0, y: 0, tx: 0, ty: 0, on: false };
    const magnets = new Map<HTMLElement, Spring>();
    const tilt: Spring & { el: HTMLElement | null } = { el: null, x: 0, y: 0, tx: 0, ty: 0 };
    let frame = 0;

    const tick = () => {
      cursor.x += (cursor.tx - cursor.x) * 0.12;
      cursor.y += (cursor.ty - cursor.y) * 0.12;
      light.style.transform = `translate3d(${cursor.x - 260}px, ${cursor.y - 260}px, 0)`;
      let moving = Math.abs(cursor.tx - cursor.x) + Math.abs(cursor.ty - cursor.y) > 0.1;

      magnets.forEach((spring, el) => {
        if (!el.isConnected) {
          magnets.delete(el);
          return;
        }
        spring.x += (spring.tx - spring.x) * 0.16;
        spring.y += (spring.ty - spring.y) * 0.16;
        el.style.transform =
          Math.abs(spring.x) + Math.abs(spring.y) < 0.01 && spring.tx === 0 && spring.ty === 0
            ? ""
            : `translate3d(${spring.x.toFixed(2)}px, ${spring.y.toFixed(2)}px, 0)`;
        if (Math.abs(spring.tx - spring.x) + Math.abs(spring.ty - spring.y) > 0.05) moving = true;
      });

      if (tilt.el) {
        tilt.x += (tilt.tx - tilt.x) * 0.1;
        tilt.y += (tilt.ty - tilt.y) * 0.1;
        tilt.el.style.transform = `perspective(900px) rotateX(${tilt.y.toFixed(2)}deg) rotateY(${tilt.x.toFixed(2)}deg)`;
        if (Math.abs(tilt.tx - tilt.x) + Math.abs(tilt.ty - tilt.y) > 0.02) moving = true;
      }

      frame = moving ? requestAnimationFrame(tick) : 0;
    };
    const wake = () => {
      if (!frame) frame = requestAnimationFrame(tick);
    };

    const handleMove = (event: PointerEvent) => {
      if (!enabled()) return;
      cursor.tx = event.clientX;
      cursor.ty = event.clientY;
      if (!cursor.on) {
        cursor.on = true;
        cursor.x = event.clientX;
        cursor.y = event.clientY;
        light.dataset.on = "true";
      }

      document.querySelectorAll<HTMLElement>("[data-magnetic]").forEach((el) => {
        const rect = el.getBoundingClientRect();
        if (!rect.width) return;
        const config = el.dataset.magnetic === "strong" ? MAGNET.strong : MAGNET.soft;
        const dx = event.clientX - (rect.left + rect.width / 2);
        const dy = event.clientY - (rect.top + rect.height / 2);
        const distance = Math.hypot(dx, dy);
        let spring = magnets.get(el);
        if (!spring) {
          spring = { x: 0, y: 0, tx: 0, ty: 0 };
          magnets.set(el, spring);
        }
        if (distance < config.reach) {
          const pull = config.pull * (1 - (distance / config.reach) * 0.5);
          spring.tx = clamp(dx * pull, config.maxX);
          spring.ty = clamp(dy * pull, config.maxY);
        } else {
          spring.tx = 0;
          spring.ty = 0;
        }
      });

      tilt.el = document.querySelector<HTMLElement>("[data-tilt]");
      if (tilt.el) {
        const rect = tilt.el.getBoundingClientRect();
        const onScreen = rect.right > 0 && rect.left < window.innerWidth;
        tilt.tx = onScreen ? clamp((event.clientX - (rect.left + rect.width / 2)) / 60, 8) : 0;
        tilt.ty = onScreen ? clamp(-(event.clientY - (rect.top + rect.height / 2)) / 70, 6) : 0;
      }

      const row = (event.target as Element | null)?.closest?.<HTMLElement>(".row-light");
      if (row) {
        const rect = row.getBoundingClientRect();
        row.style.setProperty("--rx", `${event.clientX - rect.left}px`);
      }

      wake();
    };

    const handleLeave = () => {
      cursor.on = false;
      light.dataset.on = "false";
      magnets.forEach((spring) => {
        spring.tx = 0;
        spring.ty = 0;
      });
      tilt.tx = 0;
      tilt.ty = 0;
      wake();
    };

    // Fill buttons from the point where the pointer enters, and drain toward where it leaves.
    const setFillOrigin = (event: PointerEvent) => {
      const button = (event.target as Element | null)?.closest?.<HTMLElement>("[data-fill]");
      if (!button || button.contains(event.relatedTarget as Node | null)) return;
      const rect = button.getBoundingClientRect();
      button.style.setProperty("--fx", `${event.clientX - rect.left}px`);
      button.style.setProperty("--fy", `${event.clientY - rect.top}px`);
    };
    const centerFill = (event: FocusEvent) => {
      const button = (event.target as Element | null)?.closest?.<HTMLElement>("[data-fill]");
      if (!button) return;
      button.style.setProperty("--fx", "50%");
      button.style.setProperty("--fy", "50%");
    };

    const handlePress = (event: PointerEvent) => {
      const button = (event.target as Element | null)?.closest?.<HTMLElement>("[data-press]");
      if (!button || reducedMotion.matches) return;
      button.animate(
        [{ scale: "1 1" }, { scale: "1.05 0.9", offset: 0.2 }, { scale: "0.98 1.03", offset: 0.5 }, { scale: "1 1" }],
        { duration: 450, easing: "cubic-bezier(0.25, 0.46, 0.45, 0.94)" }
      );
    };

    window.addEventListener("pointermove", handleMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", handleLeave);
    window.addEventListener("blur", handleLeave);
    document.addEventListener("pointerover", setFillOrigin);
    document.addEventListener("pointerout", setFillOrigin);
    document.addEventListener("focusin", centerFill);
    document.addEventListener("pointerdown", handlePress);

    return () => {
      window.removeEventListener("pointermove", handleMove);
      document.documentElement.removeEventListener("pointerleave", handleLeave);
      window.removeEventListener("blur", handleLeave);
      document.removeEventListener("pointerover", setFillOrigin);
      document.removeEventListener("pointerout", setFillOrigin);
      document.removeEventListener("focusin", centerFill);
      document.removeEventListener("pointerdown", handlePress);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  return <div ref={lightRef} className="cursor-light" aria-hidden="true" />;
}
