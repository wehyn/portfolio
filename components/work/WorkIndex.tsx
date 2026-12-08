"use client";

import { useCallback, useEffect, useRef, useState, type FocusEvent, type PointerEvent } from "react";
import { createPortal } from "react-dom";
import type { Project } from "@/lib/types";
import { prefetchExtensionStats } from "@/components/ui/AnimatedCounter";
import { FrameHeader, FrameShot } from "@/components/ui/BrowserFrame";
import ProjectDetail, { type PreviewOrigin } from "@/components/work/ProjectDetail";
import { cn } from "@/lib/utils";

/** Preview frame is laid out at PREVIEW_WIDTH and scaled down, so it matches the detail frame when it flies in. */
const PREVIEW_WIDTH = 640;
const PREVIEW_SCALE = 0.56;
const pad = (n: number) => String(n).padStart(2, "0");

function canPreview() {
  return (
    window.matchMedia("(min-width: 1024px) and (hover: hover) and (pointer: fine)").matches &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

interface OpenProject {
  index: number;
  origin: PreviewOrigin | null;
}

export default function WorkIndex({ projects }: { projects: Project[] }) {
  const [hot, setHot] = useState(-1);
  const [previewMounted, setPreviewMounted] = useState(false);
  const [open, setOpen] = useState<OpenProject | null>(null);

  const rowRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const previewRef = useRef<HTMLDivElement>(null);
  const shotRefs = useRef<(HTMLDivElement | null)[]>([]);
  const labelRef = useRef<HTMLSpanElement>(null);
  const lastOpened = useRef(0);
  const motion = useRef({ x: 0, y: 0, tx: 0, ty: 0, rot: 0, height: 0, visible: false, frame: 0, layer: 1, hot: -1 });

  const years = projects.map((p) => p.year).filter((y): y is number => typeof y === "number");
  const span = years.length ? `${Math.min(...years)} — ${Math.max(...years)}` : "";

  /* ---------- Cursor-following preview ---------- */
  const place = useCallback(() => {
    const m = motion.current;
    const el = previewRef.current;
    if (!el) return;
    el.style.transform = `translate3d(${m.x - PREVIEW_WIDTH / 2}px, ${m.y - m.height / 2}px, 0) rotate(${m.rot}deg) scale(${PREVIEW_SCALE})`;
  }, []);

  /** Ease the preview toward its target, leaning into the movement; the loop stops once it settles. */
  const wake = useCallback(() => {
    const m = motion.current;
    if (m.frame) return;
    const step = () => {
      m.x += (m.tx - m.x) * 0.15;
      m.y += (m.ty - m.y) * 0.15;
      const lean = Math.max(-8, Math.min(8, (m.tx - m.x) * 0.06));
      m.rot += (lean - m.rot) * 0.18;
      place();
      const moving = Math.abs(m.tx - m.x) + Math.abs(m.ty - m.y) + Math.abs(m.rot) > 0.15;
      m.frame = m.visible || moving ? requestAnimationFrame(step) : 0;
    };
    m.frame = requestAnimationFrame(step);
  }, [place]);

  /**
   * Keep the hovered name readable: the preview sits just below the hovered row on the upper half of the screen
   * and just above it on the lower half, drifting a little with the pointer.
   */
  const aim = useCallback((clientX: number, clientY: number, row: DOMRect) => {
    const m = motion.current;
    m.height = previewRef.current?.offsetHeight || m.height;
    const half = (m.height * PREVIEW_SCALE) / 2;
    const rowCenter = row.top + row.height / 2;
    const drift = (clientY - rowCenter) * 0.3;
    return {
      x: Math.max(260, Math.min(clientX + 80, window.innerWidth - 200)),
      y: rowCenter < window.innerHeight / 2 ? row.bottom + 16 + half + drift : row.top - 16 - half + drift,
    };
  }, []);

  const activate = useCallback(
    (k: number, anchor?: { x: number; y: number }) => {
      const m = motion.current;
      // Retry while the preview isn't showing yet (it mounts on the first hover).
      if (k === m.hot && (k < 0 || m.visible)) return;
      m.hot = k;
      setHot(k);
      const preview = previewRef.current;
      if (!preview) return;

      if (k < 0) {
        m.visible = false;
        preview.dataset.on = "false";
        window.setTimeout(() => {
          if (motion.current.hot < 0) shotRefs.current.forEach((shot) => shot && (shot.dataset.on = "false"));
        }, 350);
        return;
      }

      if (!m.visible) {
        m.visible = true;
        if (anchor) {
          m.x = m.tx = anchor.x;
          m.y = m.ty = anchor.y;
          place();
        }
        preview.dataset.on = "true";
      }
      if (labelRef.current) labelRef.current.textContent = projects[k].previewLabel;
      const shot = shotRefs.current[k];
      if (shot) {
        shot.style.zIndex = String(++m.layer);
        shot.dataset.on = "false";
        void shot.offsetWidth;
        shot.dataset.on = "true";
      }
      const storeId = projects[k].chromeStoreId;
      if (storeId) prefetchExtensionStats(storeId);
      wake();
    },
    [place, projects, wake]
  );

  function handlePointerMove(event: PointerEvent<HTMLOListElement>) {
    if (open || !canPreview()) return;
    const row = (event.target as HTMLElement).closest<HTMLElement>("[data-row]");
    if (!row) {
      activate(-1);
      return;
    }
    const target = aim(event.clientX, event.clientY, row.getBoundingClientRect());
    motion.current.tx = target.x;
    motion.current.ty = target.y;
    activate(Number(row.dataset.row), target);
    wake();
  }

  function handleFocus(event: FocusEvent<HTMLButtonElement>, k: number) {
    if (!canPreview() || !event.currentTarget.matches(":focus-visible")) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const target = aim(rect.left + 240, rect.top + rect.height / 2, rect);
    motion.current.tx = target.x;
    motion.current.ty = target.y;
    activate(k, target);
  }

  function openProject(k: number) {
    const m = motion.current;
    const preview = previewRef.current;
    const origin: PreviewOrigin | null =
      m.visible && preview && canPreview()
        ? { x: m.x, y: m.y, rotation: m.rot, width: PREVIEW_WIDTH * PREVIEW_SCALE }
        : null;
    if (preview) preview.style.visibility = "hidden";
    activate(-1);
    lastOpened.current = k;
    setOpen({ index: k, origin });
  }

  const handleClosed = useCallback(() => {
    setOpen(null);
    if (previewRef.current) previewRef.current.style.visibility = "";
    rowRefs.current[lastOpened.current]?.focus({ preventScroll: true });
  }, []);

  const handleIndexChange = useCallback((k: number) => {
    lastOpened.current = k;
  }, []);

  // Scrolling the story moves rows out from under a still pointer, so drop the preview.
  useEffect(() => {
    const motionState = motion.current;
    const hide = () => {
      if (motionState.hot >= 0) activate(-1);
    };
    window.addEventListener("scroll", hide, { passive: true });
    return () => {
      window.removeEventListener("scroll", hide);
      if (motionState.frame) cancelAnimationFrame(motionState.frame);
    };
  }, [activate]);

  return (
    <section
      id="work"
      aria-labelledby="work-heading"
      className="story-panel px-5 py-16 sm:px-8 lg:px-16 lg:py-10"
      onPointerEnter={() => {
        if (!previewMounted && canPreview()) setPreviewMounted(true);
      }}
    >
      <div className="mx-auto grid min-h-[calc(100dvh-8rem)] max-w-[1440px] content-center items-start gap-10 lg:grid-cols-[0.42fr_0.58fr] lg:gap-20">
        <div data-parallax className="lg:self-center">
          <h2
            id="work-heading"
            className="max-w-[10ch] font-display text-[clamp(3rem,5.6vw,5.5rem)] font-semibold leading-[0.9] tracking-[-0.065em] text-text-primary"
          >
            Selected work.
          </h2>
          <p className="mt-6 font-mono text-[11px] uppercase tracking-[0.12em] text-text-muted">
            {pad(projects.length)} projects{span && ` · ${span}`}
          </p>
        </div>

        <ol
          className="border-t border-border-bright"
          onPointerMove={handlePointerMove}
          onPointerLeave={() => activate(-1)}
        >
          {projects.map((project, k) => (
            <li key={project.id}>
              <button
                ref={(el) => {
                  rowRefs.current[k] = el;
                }}
                type="button"
                data-row={k}
                aria-haspopup="dialog"
                onClick={() => openProject(k)}
                onFocus={(event) => handleFocus(event, k)}
                onBlur={() => activate(-1)}
                className={cn(
                  "grid w-full grid-cols-[1fr_92px] items-center gap-3.5 border-b border-border py-4 text-left transition-opacity duration-300 lg:grid-cols-[1fr_46px] lg:gap-4 lg:py-6",
                  hot >= 0 && hot !== k && "opacity-30"
                )}
              >
                <span className="flex flex-col gap-2 lg:gap-2.5">
                  <span className="text-[30px] font-semibold leading-none tracking-[-0.055em] text-text-primary lg:text-[38px]">
                    {project.title}
                  </span>
                  <span className="font-mono text-[11px] font-medium uppercase tracking-[0.1em] text-text-muted">
                    {project.kind}
                    {project.highlight && ` · ${project.highlight}`}
                    {project.year && <span className="lg:hidden"> · {project.year}</span>}
                  </span>
                </span>
                <span className="hidden text-right font-mono text-[11px] text-text-muted lg:block">{project.year}</span>
                <span className="surface-card block rounded-xl p-1 lg:hidden" aria-hidden="true">
                  <span className="relative block aspect-[16/10] overflow-hidden rounded-lg bg-surface-elevated">
                    <FrameShot
                      src={project.image}
                      images={project.images}
                      accent={project.accentColor}
                      alt=""
                      sizes="96px"
                      compact
                    />
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ol>
      </div>

      {previewMounted &&
        createPortal(
          <div
            ref={previewRef}
            aria-hidden="true"
            data-on="false"
            className="work-preview pointer-events-none fixed left-0 top-0 z-20 origin-center"
            style={{ width: PREVIEW_WIDTH }}
          >
            <div className="work-preview-inner surface-card overflow-hidden rounded-[1.5rem] p-3">
              <FrameHeader label="" labelRef={labelRef} />
              <div className="relative aspect-[16/10] overflow-hidden rounded-[1rem] bg-surface-elevated">
                {projects.map((project, k) => (
                  <div
                    key={project.id}
                    ref={(el) => {
                      shotRefs.current[k] = el;
                    }}
                    className="preview-shot absolute inset-0"
                  >
                    <FrameShot
                      src={project.image}
                      images={project.images}
                      accent={project.accentColor}
                      alt=""
                      sizes="360px"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>,
          document.body
        )}

      {open && (
        <ProjectDetail
          projects={projects}
          initialIndex={open.index}
          origin={open.origin}
          onIndexChange={handleIndexChange}
          onClosed={handleClosed}
        />
      )}
    </section>
  );
}
