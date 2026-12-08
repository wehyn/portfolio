"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { prefetchExtensionStats } from "@/components/ui/AnimatedCounter";

interface ProjectsStageProps {
  ids: string[];
  chromeStoreIds: (string | undefined)[];
  items: ReactNode[];
}

export default function ProjectsStage({ ids, chromeStoreIds, items }: ProjectsStageProps) {
  const wrapRef = useRef<HTMLElement>(null);
  const [active, setActive] = useState(0);
  const [stageEnabled, setStageEnabled] = useState(false);

  useEffect(() => {
    const wrap = wrapRef.current;
    const stage = wrap?.closest<HTMLElement>(".story-stage");
    if (!wrap || !stage) return;

    const handleStageChange = (event: Event) => {
      const enabled = (event as CustomEvent<{ enabled: boolean }>).detail.enabled;
      setStageEnabled(enabled);
    };

    const handleProjectIndex = (event: Event) => {
      const next = (event as CustomEvent<{ index: number }>).detail.index;
      setActive((current) => (current === next ? current : next));
    };

    stage.addEventListener("portfolio:stage-change", handleStageChange);
    stage.addEventListener("portfolio:project-index", handleProjectIndex);
    setStageEnabled(stage.dataset.stageEnabled === "true");

    return () => {
      stage.removeEventListener("portfolio:stage-change", handleStageChange);
      stage.removeEventListener("portfolio:project-index", handleProjectIndex);
    };
  }, []);

  // Warm the next project's stats cache before the user scrolls to it
  useEffect(() => {
    const nextStoreId = chromeStoreIds[active + 1];
    if (nextStoreId) {
      prefetchExtensionStats(nextStoreId);
    }
  }, [active, chromeStoreIds]);

  return (
    <section
      ref={wrapRef}
      id="projects"
      aria-label="Projects"
      data-stage-count={items.length}
      className="stage-wrap"
      style={{ "--stage-count": items.length } as CSSProperties}
    >
      {stageEnabled ? (
        <div className="stage-pinned px-5 sm:px-8 lg:px-16">
          <div key={ids[active]} className="animate-project-enter w-full">
            {items[active]}
          </div>
        </div>
      ) : (
        <div className="stage-stacked">
          {items.map((item, index) => (
            <div key={ids[index]} className="story-panel px-5 py-16 sm:px-8 lg:px-16 lg:py-10">
              {item}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
