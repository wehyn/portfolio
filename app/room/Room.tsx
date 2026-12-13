"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  FiArrowUpRight,
  FiBookOpen,
  FiChevronLeft,
  FiChevronRight,
  FiCloudRain,
  FiEye,
  FiFolder,
  FiHome,
  FiMail,
  FiMonitor,
  FiMoon,
  FiMusic,
  FiSun,
  FiUser,
} from "react-icons/fi";
import { projects } from "@/data/projects";
import { certifications } from "@/data/certifications";
import { siteConfig as me } from "@/data/site";
import {
  markers,
  markerIds,
  parentView,
  type Action,
  type View,
} from "@/lib/room/navigation";
import type { createPlayer } from "@/lib/room/music";
import type { RoomEngine } from "@/lib/room/engine";
import Details, { type Panel } from "./Details";
import styles from "./room.module.css";

const dock = [
  ["room", "Room", FiHome],
  ["desk", "Menu", FiMonitor],
  ["work", "Projects", FiFolder],
  ["skills", "Skills", FiBookOpen],
  ["about", "About", FiUser],
  ["mail", "Mail", FiMail],
] as const;
const initial = {
  selected: 0,
  lightOn: false,
  wet: true,
  musicOn: true,
  hints: true,
  paused: false,
};

export default function Room() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const points = useRef<HTMLDivElement>(null);
  const engine = useRef<RoomEngine>();
  const dockRef = useRef<HTMLElement>(null);
  const player = useRef<ReturnType<typeof createPlayer>>();
  const toastTimer = useRef<number>();
  const copyTimer = useRef<number>();
  const [ready, setReady] = useState<"loading" | "ready" | "error">("loading");
  const [view, setView] = useState<View>("room");
  const [panel, setPanel] = useState<Panel | null>(null);
  const [selected, setSelected] = useState(0);
  const [lightOn, setLight] = useState(false);
  const [wet, setWet] = useState(true);
  const [hints, setHints] = useState(true);
  const [musicOn, setMusic] = useState(true);
  const [message, setMessage] = useState("");
  const [copyLabel, setCopyLabel] = useState("Copy email");
  const project = projects[selected];
  const parent = parentView(view);
  const backLabel = parent === "desk" ? "Back to menu" : "Back to room";
  const go = (key: View) => engine.current?.go(key);
  const back = useCallback(() => {
    setPanel(null);
    engine.current?.go(parent);
    // Native dialogs release focus after React unmounts the details panel.
    requestAnimationFrame(() => {
      dockRef.current
        ?.querySelector<HTMLButtonElement>('[data-location="' + parent + '"]')
        ?.focus({ preventScroll: true });
    });
  }, [parent]);
  const step = useCallback(
    (dir: number) =>
      setSelected((i) => (i + dir + projects.length) % projects.length),
    [],
  );
  function toast(text: string) {
    clearTimeout(toastTimer.current);
    setMessage(text);
    toastTimer.current = window.setTimeout(() => setMessage(""), 2100);
  }
  async function copy() {
    clearTimeout(copyTimer.current);
    try {
      await navigator.clipboard.writeText(me.email);
      setCopyLabel("Copied");
    } catch {
      setPanel("mail");
      setCopyLabel("Select the address to copy");
    }
    copyTimer.current = window.setTimeout(
      () => setCopyLabel("Copy email"),
      2500,
    );
  }
  function toggleMusic() {
    const audio = player.current;
    if (!audio) {
      toast("Audio is unavailable in this browser");
      return;
    }
    const enabled = audio.toggle();
    setMusic(enabled);
    toast(enabled ? "Now playing · Window Seat" : "Music off");
  }
  function act(id: Action) {
    switch (id) {
      case "sound":
        toggleMusic();
        break;
      case "rain": {
        const raining = lightOn || !wet;
        setLight(false);
        setWet(raining);
        toast(raining ? "Rain on the window" : "Clear night");
        break;
      }
      case "light":
        setLight(!lightOn);
        toast(lightOn ? "After hours" : "Morning light");
        break;
      case "cat":
        go("cat");
        engine.current?.pet();
        break;
      case "pet":
        engine.current?.pet();
        break;
      case "detail":
        if (
          view === "work" ||
          view === "skills" ||
          view === "about" ||
          view === "mail"
        )
          setPanel(view);
        break;
      default:
        go(id);
    }
  }
  const handleAction = useRef(act);
  useEffect(() => {
    handleAction.current = act;
  });
  useEffect(() => {
    const controller = new AbortController();
    const signal = controller.signal;
    function audioUnavailable() {
      if (signal.aborted) return;
      player.current?.dispose();
      player.current = undefined;
      setMusic(false);
    }
    import("@/lib/room/music")
      .then(({ createPlayer }) => {
        if (!signal.aborted) player.current = createPlayer(audioUnavailable);
      })
      .catch(audioUnavailable);
    import("@/lib/room/engine")
      .then(async ({ createRoom }) => {
        if (signal.aborted) return;
        const room = await createRoom(
          {
            canvas: canvas.current!,
            points: points.current!,
            signal,
            action: (id) => handleAction.current(id),
            onView: setView,
          },
          initial,
        );
        if (!room || signal.aborted) return;
        engine.current = room;
        setReady("ready");
      })
      .catch((error) => {
        if (!signal.aborted) {
          console.error("Unable to load the studio", error);
          controller.abort();
          setReady("error");
        }
      });
    return () => {
      controller.abort();
      engine.current = undefined;
      player.current?.dispose();
      player.current = undefined;
      clearTimeout(toastTimer.current);
      clearTimeout(copyTimer.current);
    };
  }, []);
  useEffect(() => {
    engine.current?.configure({
      selected,
      lightOn,
      wet,
      musicOn,
      hints,
      paused: !!panel,
    });
  }, [ready, selected, lightOn, wet, musicOn, hints, panel]);
  useEffect(() => {
    const keydown = (event: KeyboardEvent) => {
      if (panel || event.defaultPrevented) return;
      if (event.key === "Escape" && !event.repeat) back();
      if (view === "work" && ["ArrowLeft", "ArrowRight"].includes(event.key)) {
        event.preventDefault();
        step(event.key === "ArrowLeft" ? -1 : 1);
      }
    };
    document.addEventListener("keydown", keydown);
    return () => document.removeEventListener("keydown", keydown);
  }, [panel, view, back, step]);
  const controls = {
    sound: [musicOn ? "Stop music" : "Play music", musicOn, FiMusic],
    rain: [
      wet && !lightOn ? "Clear the sky" : "Make it rain",
      wet && !lightOn,
      FiCloudRain,
    ],
    light: [
      lightOn ? "Switch to night" : "Switch to daylight",
      lightOn,
      lightOn ? FiMoon : FiSun,
    ],
    hints: [hints ? "Hide markers" : "Show markers", hints, FiEye],
  } as const;
  const disabled = ready !== "ready";
  return (
    <main className={styles.page}>
      <h1 className="sr-only">After Hours · {me.name}</h1>
      <section
        className={styles.box}
        data-day={lightOn}
        aria-label={"After Hours · " + me.name + "’s interactive studio"}
      >
        <canvas
          ref={canvas}
          tabIndex={0}
          aria-label="Drag to orbit the room. Use the navigation buttons to explore."
        />
        <div ref={points} className={styles.points} hidden={disabled}>
          {markerIds.map((id) => {
            const label =
              id === "rain" || id === "light" || id === "sound"
                ? controls[id][0]
                : markers[id][0];
            return (
              <button
                key={id}
                className={styles.pin}
                data-pin={id}
                onClick={() => act(id)}
                aria-label={label}
              >
                <i />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
        <header className={styles.header}>
          {view === "room" ? (
            <button
              className={styles.identity}
              disabled={disabled}
              onClick={() => go("about")}
            >
              {me.name}
              <small>{me.title}</small>
            </button>
          ) : (
            <button className={styles.back} onClick={back} hidden={!!panel}>
              <FiChevronLeft />
              {backLabel}
            </button>
          )}
          <div className={styles.toggles}>
            {(Object.keys(controls) as (keyof typeof controls)[]).map((id) => {
              if (view !== "room" && id !== "sound") return null;
              const [label, on, Icon] = controls[id];
              return (
                <button
                  key={id}
                  disabled={disabled && id !== "sound"}
                  title={label}
                  aria-label={label}
                  aria-pressed={on}
                  onClick={() => {
                    if (id === "hints") {
                      setHints(!hints);
                      toast(hints ? "Object markers off" : "Object markers on");
                    } else act(id);
                  }}
                >
                  <Icon />
                </button>
              );
            })}
          </div>
        </header>
        <div
          className={styles.toast}
          role="status"
          hidden={!disabled && !message}
        >
          {ready === "loading" ? (
            "Opening the studio…"
          ) : ready === "error" ? (
            <Link href="/">Room unavailable · Open portfolio</Link>
          ) : (
            message
          )}
        </div>
        {view !== "room" && (
          <div className={styles.actions}>
            {view === "desk" && (
              <>
                <button onClick={() => go("work")}>Projects</button>
                <button onClick={() => go("skills")}>Toolkit</button>
                <button onClick={() => go("mail")}>Mail</button>
              </>
            )}
            {view === "work" && (
              <>
                <button aria-label="Previous project" onClick={() => step(-1)}>
                  <FiChevronLeft />
                </button>
                <button className={styles.key} onClick={() => setPanel("work")}>
                  {project.title} · {selected + 1}/{projects.length}{" "}
                  <FiArrowUpRight />
                </button>
                <button aria-label="Next project" onClick={() => step(1)}>
                  <FiChevronRight />
                </button>
              </>
            )}
            {view === "skills" && (
              <>
                <button onClick={() => setPanel("skills")}>Toolkit</button>
                <button className={styles.key} onClick={() => setPanel("cert")}>
                  Credentials ({certifications.length})
                </button>
              </>
            )}
            {view === "about" && (
              <>
                <button
                  className={styles.key}
                  onClick={() => setPanel("about")}
                >
                  About {me.displayName}
                </button>
                <button onClick={() => act("pet")}>Pet the cat</button>
              </>
            )}
            {view === "cat" && (
              <>
                <button className={styles.key} onClick={() => act("pet")}>
                  Pet again
                </button>
                <button onClick={() => go("about")}>
                  About {me.displayName}
                </button>
              </>
            )}
            {view === "mail" && (
              <>
                <button className={styles.key} onClick={() => setPanel("mail")}>
                  Get in touch
                </button>
                <button onClick={copy}>{copyLabel}</button>
              </>
            )}
          </div>
        )}
        <nav
          ref={dockRef}
          className={styles.dock}
          aria-label="Studio locations"
        >
          {dock.map(([key, name, Icon]) => (
            <button
              key={key}
              data-location={key}
              disabled={disabled}
              aria-pressed={view === key}
              onClick={() => go(key)}
            >
              <Icon />
              {name}
            </button>
          ))}
        </nav>
        {panel && (
          <Details
            panel={panel}
            project={project}
            change={setPanel}
            back={back}
            backLabel={backLabel}
            copy={copy}
            copyLabel={copyLabel}
          />
        )}
      </section>
    </main>
  );
}
