import * as T from "three";
import { projects } from "@/data/projects";
import { loadStudio } from "./studio";
import { software } from "./software";
import { markerIds, markers, type View, type Action } from "./navigation";

const clamp = T.MathUtils.clamp;
const ease = (t: number) => t * t * (3 - 2 * t);
type Position = [number, number, number];
const poses: Record<View, [Position, Position, number]> = {
  room: [[10.25, 9.47, 15.1], [0, 1.88, 0], 31.7],
  desk: [[0.55, 2.95, 2.56], [-0.06, 2.08, -2.05], 31.5],
  work: [[-0.065, 2.41, 1.96], [-0.06, 2.23, -2.05], 31.5],
  skills: [[3.84, 2.43, 2.46], [2.63, 1.83, -2.19], 34.2],
  about: [[1.32, 2.98, 4.5], [-1.28, 0.95, 1.25], 37],
  mail: [[-1.04, 2.91, 1.88], [-0.06, 2.14, -2.05], 31],
  cat: [[0.23, 2.05, 3.8], [-1.84, 1.04, 1.22], 31],
};
function pose(k: View) {
  const [e, a, f] = poses[k];
  return {
    e: new T.Vector3(...e),
    a: new T.Vector3(...a),
    f,
    r: k === "room" ? 0.98 : 1.15,
  };
}
type Pose = ReturnType<typeof pose>;
function blend(a: Pose, b: Pose, f: number) {
  return {
    e: a.e.clone().lerp(b.e, f),
    a: a.a.clone().lerp(b.a, f),
    f: T.MathUtils.lerp(a.f, b.f, f),
    r: T.MathUtils.lerp(a.r, b.r, f),
  };
}
export interface Options {
  selected: number;
  lightOn: boolean;
  wet: boolean;
  musicOn: boolean;
  hints: boolean;
  paused: boolean;
}
type Controls = {
  canvas: HTMLCanvasElement;
  points: HTMLDivElement;
  signal: AbortSignal;
  action: (action: Action) => void;
  onView: (view: View) => void;
};

export async function createRoom(
  { canvas, points, signal, action, onView }: Controls,
  initial: Options,
) {
  const studio = await loadStudio(signal);
  if (signal.aborted) {
    studio.dispose();
    return;
  }
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const config = {
    alpha: true,
    antialias: true,
    powerPreference: "default" as const,
  };
  const context = canvas.getContext("webgl2", config);
  const renderer = context
    ? new T.WebGLRenderer({ canvas, ...config })
    : software(canvas);
  const cam = new T.PerspectiveCamera(30, 1, 0.025, 100);
  const ray = new T.Raycaster();
  const pins = markerIds.map((id) => {
    const [, pos, size] = markers[id];
    const proxy = new T.Mesh(
      new T.BoxGeometry(...size),
      new T.MeshBasicMaterial({ side: T.DoubleSide }),
    );
    proxy.position.fromArray(pos);
    proxy.updateMatrixWorld();
    const button = points.querySelector<HTMLButtonElement>(
      '[data-pin="' + id + '"]',
    )!;
    return { id, proxy, button };
  });
  const proxies = pins.map((p) => p.proxy);
  let options = initial;
  let current = pose("room"),
    view: View = "room";
  let move: { from: Pose; to: Pose; start: number } | null = null;
  let dx = 0,
    dy = 0,
    zoom = 1,
    elapsed = 0,
    last = performance.now(),
    frame = 0,
    inSight = true;
  let cameraDirty = true;
  const projection = new T.Vector3();
  function project() {
    const { a, e, f } = current,
      vec = projection.subVectors(e, a),
      r = vec.length() / zoom;
    const el = clamp(Math.asin(vec.y / vec.length()) + dy, 0.001, 1.07),
      az = Math.atan2(vec.x, vec.z) + dx;
    cam.position
      .set(
        Math.sin(az) * Math.cos(el) * r,
        Math.sin(el) * r,
        Math.cos(az) * Math.cos(el) * r,
      )
      .add(a);
    cam.fov = T.MathUtils.radToDeg(
      2 *
        Math.atan(
          Math.tan(T.MathUtils.degToRad(f / 2)) *
            Math.max(1, current.r / cam.aspect),
        ),
    );
    cam.lookAt(a);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    points.hidden = view !== "room" || !options.hints || move !== null;
    if (!points.hidden) {
      for (const { button, proxy } of pins) {
        const p = projection.copy(proxy.position).project(cam);
        button.style.left = 50 + 50 * p.x + "%";
        button.style.top = 50 - 50 * p.y + "%";
        button.hidden = p.z > 1 || Math.abs(p.x) > 0.96 || Math.abs(p.y) > 0.85;
      }
    }
  }
  function hit(e: PointerEvent): Action | undefined {
    const r = canvas.getBoundingClientRect();
    ray.setFromCamera(
      new T.Vector2(
        (2 * (e.clientX - r.left)) / r.width - 1,
        1 - (2 * (e.clientY - r.top)) / r.height,
      ),
      cam,
    );
    if (view === "room" || view === "skills") {
      const first = ray.intersectObjects(proxies)[0];
      const id = pins.find((p) => p.proxy === first?.object)?.id;
      return view === "skills" && id !== "sound" ? "detail" : id;
    }
    if (view === "cat" || view === "about") {
      if (ray.intersectObject(studio.cat, true).length) return "pet";
      return view === "cat" ? "about" : "detail";
    }
    const screen = ray.intersectObject(studio.screen)[0];
    if (view === "desk") {
      if (!screen?.uv) return "room";
      return screen.uv.x < 0.37
        ? "work"
        : screen.uv.x > 0.63
          ? "mail"
          : "skills";
    }
    return screen ? "detail" : "desk";
  }
  // All input and load callbacks share one render per display frame.
  function schedule() {
    if (
      !frame &&
      !signal.aborted &&
      !options.paused &&
      !document.hidden &&
      inSight
    )
      frame = requestAnimationFrame(draw);
  }
  function draw(now: number) {
    frame = 0;
    if (signal.aborted || options.paused || document.hidden || !inSight) return;
    const delta = Math.max(0, (now - last) / 1000);
    const lighting = studio.daylight !== Number(options.lightOn);
    // Let interaction run at the display refresh rate. Limit background motion.
    if (!cameraDirty && !move && !lighting && delta < 0.032) {
      schedule();
      return;
    }
    last = now;
    if (!reduced.matches) elapsed += Math.min(delta, 0.1);
    if (move) {
      const u = reduced.matches ? 1 : clamp((now - move.start) / 1060, 0, 1);
      current = blend(move.from, move.to, ease(u));
      current.e.y += Math.sin(u * Math.PI) * 0.65;
      current.e.z += Math.sin(u * Math.PI) * 1.1;
      if (u >= 1) {
        move = null;
        cameraDirty = true;
      }
    }
    // Ambient effects do not change the camera or marker positions.
    if (cameraDirty || move) {
      project();
      cameraDirty = false;
    }
    studio.effects(elapsed, options, reduced.matches, delta);
    renderer.render(studio.scene, cam);
    if (
      move ||
      studio.daylight !== Number(options.lightOn) ||
      (!reduced.matches && (context || studio.awake))
    )
      schedule();
  }
  function go(key: View) {
    // Start from the actual orbit so a click after dragging never snaps back.
    const from = { ...current, e: cam.position.clone() };
    zoom = 1;
    dx = dy = 0;
    view = key;
    move = { from, to: pose(key), start: performance.now() };
    studio.setScreen(view, projects[options.selected]);
    onView(key);
    schedule();
  }
  let hover: Action | undefined;
  let pointer: {
    x: number;
    y: number;
    dx: number;
    dy: number;
    id: number;
    moved: boolean;
  } | null = null;
  canvas.addEventListener(
    "pointerdown",
    (e) => {
      if (pointer || e.button !== 0) return;
      canvas.setPointerCapture(e.pointerId);
      pointer = {
        id: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        dx,
        dy,
        moved: false,
      };
    },
    { signal },
  );
  canvas.addEventListener(
    "pointermove",
    (e) => {
      if (!pointer) {
        const target = hit(e);
        if (hover === target) return;
        hover = target;
        canvas.style.cursor = target ? "pointer" : "grab";
        pins.forEach((p) =>
          p.button.toggleAttribute("data-hover", p.id === target),
        );
        return;
      }
      if (pointer.id !== e.pointerId) return;
      const x = e.clientX - pointer.x,
        y = e.clientY - pointer.y;
      if (!pointer.moved && Math.hypot(x, y) < 5) return;
      move = null;
      pointer.moved = true;
      dx = clamp(pointer.dx - (x / canvas.clientWidth) * 2.4, -0.53, 0.68);
      dy = clamp(pointer.dy + (y / canvas.clientHeight) * 1.6, -0.41, 0.48);
      cameraDirty = true;
      schedule();
    },
    { signal },
  );
  canvas.addEventListener(
    "pointerleave",
    () => {
      hover = undefined;
      canvas.style.cursor = "";
      pins.forEach((p) => p.button.removeAttribute("data-hover"));
    },
    { signal },
  );
  canvas.addEventListener("lostpointercapture", () => (pointer = null), {
    signal,
  });
  canvas.addEventListener(
    "pointerup",
    (e) => {
      if (!pointer || pointer.id !== e.pointerId) return;
      const { moved } = pointer;
      pointer = null;
      if (moved) return;
      const id = hit(e);
      if (id) action(id);
    },
    { signal },
  );
  canvas.addEventListener(
    "keydown",
    (e) => {
      if (["+", "=", "-"].includes(e.key)) {
        zoom = clamp(zoom + (e.key === "-" ? -0.1 : 0.1), 0.88, 1.6);
        cameraDirty = true;
        schedule();
      }
    },
    { signal },
  );
  function resize() {
    const w = Math.max(1, canvas.clientWidth),
      h = Math.max(1, canvas.clientHeight),
      // Bound the total fill cost on both portrait and landscape displays.
      k = Math.min(1.5, Math.sqrt(1_200_000 / (w * h)), devicePixelRatio);
    cameraDirty = true;
    cam.aspect = w / h;
    const width = Math.round(w * k),
      height = Math.round(h * k);
    if (!context || canvas.width !== width || canvas.height !== height)
      renderer.setSize(width, height, false);
    schedule();
  }
  const size = new ResizeObserver(resize),
    visibility = new IntersectionObserver(([entry]) => {
      inSight = entry.isIntersecting;
      last = performance.now();
      if (inSight) schedule();
    });
  const resume = () => {
    last = performance.now();
    if (!document.hidden) schedule();
  };
  document.addEventListener("visibilitychange", resume, { signal });
  reduced.addEventListener("change", resume, { signal });
  const clockTimer = window.setInterval(() => {
    if (
      !document.hidden &&
      inSight &&
      !options.paused &&
      (reduced.matches || !context)
    )
      schedule();
  }, 30000);
  let petTimer: number;
  signal.addEventListener(
    "abort",
    () => {
      clearTimeout(petTimer);
      clearInterval(clockTimer);
      cancelAnimationFrame(frame);
      size.disconnect();
      visibility.disconnect();
      pins.forEach(({ proxy }) => {
        proxy.geometry.dispose();
        proxy.material.dispose();
      });
      studio.dispose();
      if (renderer instanceof T.WebGLRenderer) renderer.dispose();
    },
    { once: true },
  );
  studio.onLoad(schedule);
  studio.setScreen(view, projects[options.selected]);
  size.observe(canvas);
  visibility.observe(canvas);
  resize();
  return {
    go,
    pet() {
      studio.pet();
      schedule();
      clearTimeout(petTimer);
      petTimer = window.setTimeout(schedule, 3100);
    },
    configure(next: Options) {
      if (next.selected !== options.selected)
        studio.setScreen(view, projects[next.selected]);
      if (next.hints !== options.hints) cameraDirty = true;
      options = next;
      schedule();
    },
  };
}
export type RoomEngine = NonNullable<Awaited<ReturnType<typeof createRoom>>>;
