"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { createPortal } from "react-dom";
import type { Project } from "@/lib/types";
import AnimatedCounter from "@/components/ui/AnimatedCounter";
import BrowserFrame from "@/components/ui/BrowserFrame";
import { ArrowUpRightIcon } from "@/components/ui/Icons";
import ProjectLinks from "@/components/work/ProjectLinks";

/** Where the hover preview was when the project was opened, in viewport pixels. */
export interface PreviewOrigin {
  x: number;
  y: number;
  rotation: number;
  width: number;
}

interface ProjectDetailProps {
  projects: Project[];
  initialIndex: number;
  origin: PreviewOrigin | null;
  onIndexChange: (index: number) => void;
  onClosed: () => void;
}

type SheetState = "enter" | "open" | "closing";

const EASE_IN_OUT = "cubic-bezier(0.77, 0, 0.18, 1)";
const pad = (n: number) => String(n).padStart(2, "0");
const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const isDesktop = () => window.matchMedia("(min-width: 1024px)").matches;
const reveal = (d: number) => ({ "--d": d }) as CSSProperties;

function setPageLocked(locked: boolean) {
  document.documentElement.style.overflow = locked ? "hidden" : "";
  const main = document.getElementById("main-content");
  if (locked) main?.setAttribute("inert", "");
  else main?.removeAttribute("inert");
  document.dispatchEvent(new CustomEvent("portfolio:lock", { detail: { locked } }));
}

/**
 * Full-screen project view opened from the Work index. Reuses the project panel layout.
 * On desktop the hover preview flies into place as the screenshot; on smaller screens it slides up as a sheet.
 */
export default function ProjectDetail({
  projects,
  initialIndex,
  origin,
  onIndexChange,
  onClosed,
}: ProjectDetailProps) {
  const [index, setIndex] = useState(initialIndex);
  const [sheet, setSheet] = useState<SheetState>("enter");
  const [ready, setReady] = useState(false);

  const frameRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const busy = useRef(true);
  const locked = useRef(false);
  const stepped = useRef(false);

  const project = projects[index];
  const next = projects[(index + 1) % projects.length];

  const releaseLock = useCallback(() => {
    if (!locked.current) return;
    locked.current = false;
    setPageLocked(false);
  }, []);

  useEffect(() => {
    locked.current = true;
    setPageLocked(true);
    return releaseLock;
  }, [releaseLock]);

  // Entrance: fly the preview into place (desktop) or slide the sheet up, then reveal the text.
  useLayoutEffect(() => {
    const frame = frameRef.current;
    const reduced = prefersReducedMotion();
    let cancelled = false;

    const finish = () => {
      if (cancelled) return;
      busy.current = false;
      setReady(true);
      closeRef.current?.focus({ preventScroll: true });
    };
    const enterFrame = requestAnimationFrame(() => setSheet("open"));

    if (frame && origin && isDesktop() && !reduced) {
      const rect = frame.getBoundingClientRect();
      const dx = origin.x - (rect.left + rect.width / 2);
      const dy = origin.y - (rect.top + rect.height / 2);
      const animation = frame.animate(
        [
          { transform: `translate(${dx}px, ${dy}px) rotate(${origin.rotation}deg) scale(${origin.width / rect.width})` },
          { transform: "none" },
        ],
        { duration: 850, easing: EASE_IN_OUT }
      );
      animation.finished.then(finish).catch(() => {});
      return () => {
        cancelled = true;
        cancelAnimationFrame(enterFrame);
        animation.cancel();
      };
    }

    const timer = window.setTimeout(finish, reduced ? 0 : 320);
    return () => {
      cancelled = true;
      cancelAnimationFrame(enterFrame);
      window.clearTimeout(timer);
    };
  }, [origin]);

  // Wipe the screenshot in when stepping to another project.
  useEffect(() => {
    if (!stepped.current || prefersReducedMotion()) return;
    frameRef.current?.animate([{ clipPath: "inset(100% 0 0 0)" }, { clipPath: "inset(0 0 0 0)" }], {
      duration: 800,
      easing: EASE_IN_OUT,
    });
  }, [index]);

  const close = useCallback(
    (immediate = false) => {
      if (immediate) {
        releaseLock();
        onClosed();
        return;
      }
      if (busy.current) return;
      busy.current = true;
      setReady(false);
      setSheet("closing");
      const duration = prefersReducedMotion() ? 0 : isDesktop() ? 380 : 600;
      window.setTimeout(() => {
        releaseLock();
        onClosed();
      }, duration);
    },
    [onClosed, releaseLock]
  );

  const step = useCallback(
    (direction: 1 | -1) => {
      if (busy.current) return;
      busy.current = true;
      setReady(false);
      window.setTimeout(
        () => {
          const nextIndex = (index + direction + projects.length) % projects.length;
          stepped.current = true;
          setIndex(nextIndex);
          onIndexChange(nextIndex);
          dialogRef.current?.scrollTo({ top: 0 });
          busy.current = false;
          setReady(true);
        },
        prefersReducedMotion() ? 0 : 300
      );
    },
    [index, onIndexChange, projects.length]
  );

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        close();
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        step(1);
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        step(-1);
      }
    };
    // "Let's talk" and other story links close the project first so the page can scroll.
    const handleNavigate = () => close(true);

    document.addEventListener("keydown", handleKey);
    document.addEventListener("portfolio:navigate", handleNavigate, true);
    return () => {
      document.removeEventListener("keydown", handleKey);
      document.removeEventListener("portfolio:navigate", handleNavigate, true);
    };
  }, [close, step]);

  return createPortal(
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="project-detail-title"
      data-state={sheet}
      data-flight={origin !== null && sheet !== "closing"}
      data-ready={ready}
      className="project-sheet fixed inset-0 z-50 overflow-y-auto lg:z-30 overscroll-contain bg-background"
    >
      <div className="mx-auto flex min-h-full max-w-[1440px] flex-col px-5 pb-8 sm:px-8 lg:h-full lg:px-16 lg:pb-7">
        <div
          data-r
          style={reveal(0)}
          className="sticky top-0 z-10 -mx-5 flex h-16 shrink-0 items-center justify-between bg-background/85 px-5 backdrop-blur-md sm:-mx-8 sm:px-8 lg:static lg:mx-0 lg:h-auto lg:bg-transparent lg:px-0 lg:pt-6 lg:backdrop-blur-none"
        >
          <button
            ref={closeRef}
            type="button"
            onClick={() => close()}
            data-magnetic
            className="inline-flex items-center gap-2 rounded-full border border-border-bright bg-surface px-4 py-2.5 text-xs font-semibold text-text-primary transition-colors hover:border-text-primary"
          >
            ← All work
          </button>
          <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-text-muted">
            {pad(index + 1)} / {pad(projects.length)}
            {project.year ? ` · ${project.year}` : ""}
          </span>
        </div>

        <div className="grid flex-1 items-center gap-9 py-6 lg:grid-cols-[minmax(320px,0.72fr)_minmax(0,1.08fr)] lg:gap-16 lg:py-4">
          <figure
            className="project-glow relative isolate lg:order-2"
            data-ready={ready}
            style={{ "--project-accent": project.accentColor ?? "#ff8c17" } as CSSProperties}
          >
            <div ref={frameRef} className="origin-center">
              <BrowserFrame
                key={project.id}
                src={project.image}
                images={project.images}
                accent={project.accentColor}
                alt={`${project.title} interface screenshot`}
                label={project.previewLabel}
                priority
              />
            </div>
            {project.chromeStoreId && (
              <div
                data-r
                style={reveal(4)}
                className="mt-3 rounded-xl border border-border bg-surface px-4 py-3 lg:absolute lg:inset-x-0 lg:top-full"
              >
                <AnimatedCounter storeId={project.chromeStoreId} />
              </div>
            )}
          </figure>

          <div className="max-w-xl">
            <h2
              id="project-detail-title"
              data-r
              style={reveal(1)}
              className="font-display text-[clamp(2.8rem,5.4vw,6.2rem)] font-semibold leading-[0.9] tracking-[-0.065em] text-text-primary"
            >
              {project.title}
            </h2>
            {project.award && (
              <p
                data-r
                style={reveal(2)}
                className="mt-5 inline-flex rounded-full bg-accent/10 px-3 py-1.5 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-accent"
              >
                {project.award}
              </p>
            )}
            <p data-r style={reveal(2)} className="mt-6 text-sm leading-6 text-text-secondary sm:text-base sm:leading-7">
              {project.description}
            </p>
            <div data-r style={reveal(3)} className="mt-6 flex flex-wrap gap-2">
              {project.tags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-full border border-border bg-surface px-3 py-1.5 font-mono text-[11px] font-medium uppercase tracking-[0.1em] text-text-secondary"
                >
                  {tag}
                </span>
              ))}
            </div>
            <div data-r style={reveal(4)} className="mt-7 border-t border-border pt-5">
              <ProjectLinks project={project} />
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => step(1)}
          data-r
          style={reveal(5)}
          className="group mt-auto flex shrink-0 items-center justify-between border-t border-border pt-5 text-left"
        >
          <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-text-muted">Next project</span>
          <span className="inline-flex items-center gap-3 text-[22px] font-semibold tracking-[-0.045em] text-text-primary transition-colors group-hover:text-accent-dim lg:text-[26px]">
            {next.title} <ArrowUpRightIcon />
          </span>
        </button>
      </div>
    </div>,
    document.body
  );
}
