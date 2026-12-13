import * as T from "three";
import { unzlibSync } from "fflate";
import { siteConfig } from "@/data/site";
import type { Project } from "@/lib/types";

const clamp = (n: number) => Math.min(1, Math.max(0, n));

const mat = (opts: T.MeshBasicMaterialParameters) =>
  new T.MeshBasicMaterial(opts);
function mesh<G extends T.BufferGeometry, M extends T.Material>(
  parent: T.Object3D,
  geometry: G,
  material: M,
  x = 0,
  y = 0,
  z = 0,
) {
  const item = new T.Mesh(geometry, material);
  item.position.set(x, y, z);
  parent.add(item);
  return item;
}

// The studio stores planar int16 positions, two baked RGB light sets and delta-coded triangle indices.
function model(bytes: ArrayBuffer) {
  const a = unzlibSync(new Uint8Array(bytes));
  const [n, k] = new Uint32Array(a.buffer, 0, 2),
    g = new T.BufferGeometry();
  function attr(
    type: typeof Int16Array | typeof Uint8Array,
    off: number,
    key: string,
    calc: (value: number) => number,
  ) {
    const ar = new type(a.buffer, off, 3 * n),
      arr = new Float32Array(n * 3);
    for (let j = 0; j < 3; j++)
      for (let i = 0; i < n; i++) arr[3 * i + j] = calc(ar[j * n + i]);
    g.setAttribute(key, new T.BufferAttribute(arr, 3));
  }
  attr(Int16Array, 8, "position", (q) => q / 3900);
  attr(Uint8Array, 8 + 6 * n, "color", (q) => Math.pow(q / 255, 2.2));
  attr(Uint8Array, 8 + 9 * n, "sun", (q) => Math.pow(q / 255, 2.2));
  const indices = new Uint32Array(k),
    delta = new Int16Array(a.buffer, 8 + n * 12, k);
  for (let j = 0, p = 0; j < k; j++) indices[j] = p += delta[j];
  g.setIndex(new T.BufferAttribute(indices, 1));
  return g;
}

function texture(image: HTMLImageElement | HTMLCanvasElement) {
  const map = new T.Texture(image);
  map.colorSpace = T.SRGBColorSpace;
  map.needsUpdate = true;
  return map;
}
async function loadImage(url: string, signal: AbortSignal) {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error("Could not load " + url);
  const image = new Image();
  image.src = URL.createObjectURL(await response.blob());
  try {
    await image.decode();
    return image;
  } finally {
    URL.revokeObjectURL(image.src);
  }
}

export async function loadStudio(signal: AbortSignal) {
  const [bytes, day, night, launcher] = await Promise.all([
    fetch("/room/studio.bin", { signal }).then((res) => {
      if (!res.ok) throw new Error("Studio missing");
      return res.arrayBuffer();
    }),
    ...["day", "night", "launcher"].map((id) =>
      loadImage("/room/" + id + ".webp", signal),
    ),
  ] as const);
  signal.throwIfAborted();
  return createStudio(
    bytes,
    { day: texture(day), night: texture(night), launcher: texture(launcher) },
    signal,
  );
}

function createStudio(
  bytes: ArrayBuffer,
  tex: Record<"day" | "night" | "launcher", T.Texture>,
  signal: AbortSignal,
) {
  const plane = (
    par: T.Object3D,
    id: keyof typeof tex,
    w: number,
    h: number,
    x: number,
    y: number,
    z: number,
    opts: T.MeshBasicMaterialParameters = {},
  ) =>
    mesh(
      par,
      new T.PlaneGeometry(w, h),
      mat({ map: tex[id], side: T.DoubleSide, ...opts }),
      x,
      y,
      z,
    );
  const solid = (
    par: T.Object3D,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    c: number,
  ) => mesh(par, new T.BoxGeometry(w, h, d), mat({ color: c }), x, y, z);
  function fade(o: T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial>, a: number) {
    o.visible = a > 0.001;
    o.material.opacity = clamp(a);
  }
  function group(par: T.Object3D) {
    let g = new T.Group();
    par.add(g);
    return g;
  }
  function stars(s: T.Scene, color: number, count = 600) {
    const pos = [];
    for (let j = 0; j < count; j++) {
      const a = Math.sin(j * 329.7) * 18,
        b = Math.cos(j * 907.2) * 10,
        c = Math.sin(j * 495.7) * 9 - 10;
      pos.push(a, b, c);
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    const f = new T.Points(
      g,
      new T.PointsMaterial({
        color,
        size: 0.032,
        transparent: true,
        opacity: 0.7,
      }),
    );
    s.add(f);
    return f;
  }

  const s = new T.Scene();
  const room = model(bytes),
    shell = mesh(s, room, mat({ vertexColors: true, side: T.DoubleSide }));
  shell.rotation.x = -Math.PI / 2;
  // Keep both sets of baked lighting on the GPU. Only the blend weight changes.
  const daylight = new T.Uniform(0);
  shell.material.onBeforeCompile = (shader) => {
    shader.uniforms.daylight = daylight;
    shader.vertexShader =
      "attribute vec3 sun; uniform float daylight;\n" +
      shader.vertexShader.replace(
        "#include <color_vertex>",
        "vColor = mix(color, sun, daylight);",
      );
  };
  shell.material.userData.daylight = daylight;
  const city = plane(s, "night", 3.49, 2.74, -3.422, 2.72, 0.5);
  city.rotation.y = Math.PI / 2;
  const daytime = plane(s, "day", 3.49, 2.74, -3.418, 2.72, 0.5, {
    transparent: true,
  });
  daytime.rotation.y = Math.PI / 2;
  const screen = plane(s, "launcher", 2.3, 1.3, -0.06, 2.38, -2.052);
  const starsObj = stars(s, 0xffdcaf, 1180),
    glows: [T.Sprite, number][] = [];
  function picture(w: number, h: number) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const map = new T.CanvasTexture(c);
    map.colorSpace = T.SRGBColorSpace;
    return [map, c.getContext("2d")!] as const;
  }
  const [halo, brush] = picture(96, 96);
  const grad = brush.createRadialGradient(48, 48, 0, 48, 48, 48);
  for (const [d, c] of [
    [0, "#ffffffff"],
    [0.3, "#ffffff80"],
    [1, "#ffffff00"],
  ] as const)
    grad.addColorStop(d, c);
  brush.fillStyle = grad;
  brush.fillRect(0, 0, 96, 96);
  function glow(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    c: number,
    power: number,
  ) {
    const o = new T.Sprite(
      new T.SpriteMaterial({
        map: halo,
        color: c,
        depthWrite: false,
        transparent: true,
        blending: T.AdditiveBlending,
      }),
    );
    o.scale.set(w, h, 1);
    o.position.set(x, y, z);
    s.add(o);
    glows.push([o, power]);
  }
  glow(-2.73, 2.46, -0.41, 2.1, 2.1, 0xff9145, 0.59);
  glow(0.14, 4.05, -2.5, 2.64, 1.08, 0xff447d, 0.38);
  for (let i = 0; i < 15; i++)
    glow(
      -3.4 + i * 0.495,
      4.54 - 0.31 * Math.abs(Math.sin((i * Math.PI) / 7)),
      -2.46,
      0.42,
      0.42,
      0xff9246,
      0.84,
    );
  for (let i = 0; i < 2; i++)
    glow(0.89, 0.31 + 0.474 * i, -1.42, 0.8, 0.8, 0x6ea5ff, 0.35);
  const [clock, clockCtx] = picture(360, 122);
  mesh(
    s,
    new T.PlaneGeometry(0.88, 0.288),
    mat({ map: clock }),
    1.324,
    3.725,
    -2.193,
  );
  const manilaTime = new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Manila",
  });
  let lastMinute = -1;
  function clockUpdate() {
    const minute = Math.floor(Date.now() / 60000);
    if (minute === lastMinute) return;
    lastMinute = minute;
    const label = manilaTime.format(new Date());
    clockCtx.fillStyle = "#140f22";
    clockCtx.fillRect(0, 0, 360, 122);
    clockCtx.font = "bold 100px monospace";
    clockCtx.fillStyle = "#ffaf71";
    clockCtx.fillText(label, 30, 97);
    clock.needsUpdate = true;
  }
  const rainGeo = new T.BufferGeometry(),
    drops = new Float32Array(6 * 175);
  rainGeo.setAttribute("position", new T.BufferAttribute(drops, 3));
  const rain = new T.LineSegments(
    rainGeo,
    new T.LineBasicMaterial({
      color: 0xccdeff,
      transparent: true,
      opacity: 0.55,
    }),
  );
  s.add(rain);
  rain.frustumCulled = false;
  function rainfall(t: number) {
    for (let i = 0; i < 175; i++) {
      let f = (i * 0.618033 + t * (0.66 + (i % 7) * 0.09)) % 1,
        z = -1.19 + ((i * 137) % 343) * 0.01 + f * 0.03;
      let k = i * 6;
      drops[k] = drops[k + 3] = -3.405;
      drops[k + 1] = 4.07 - f * 2.62;
      drops[k + 4] = drops[k + 1] - 0.05 - (i % 6) * 0.008;
      drops[k + 2] = z;
      drops[k + 5] = z + 0.023;
    }
    rainGeo.attributes.position.needsUpdate = true;
  }
  const record = group(s);
  record.position.set(2.79, 2.84, -2.11);
  function circle(
    parent: T.Object3D,
    r: number,
    x: number,
    y: number,
    z: number,
    c: number,
  ) {
    return mesh(
      parent,
      new T.CircleGeometry(r, 48),
      mat({ color: c }),
      x,
      y,
      z,
    );
  }
  for (let i = 0; i < 9; i++)
    circle(
      record,
      0.375 - i * 0.027,
      0,
      0,
      i * 0.001,
      i % 2 ? 0x2f2240 : 0x191328,
    );
  circle(record, 0.145, 0, 0, 0.01, 0xff8054);
  circle(record, 0.029, 0, 0, 0.012, 0x26132c);
  circle(record, 0.022, 0.05, 0.076, 0.015, 0xffebaf);
  for (let i = 0; i < 3; i++) {
    mesh(
      record,
      new T.RingGeometry(0.17, 0.368, 16, 1, i * 2.09, 0.28),
      mat({ color: 0x645576, opacity: 0.49, transparent: true }),
      0,
      0,
      0.009,
    );
  }
  const bars = Array.from({ length: 7 }, (_, i) =>
    solid(
      s,
      0.035,
      0.08,
      0.026,
      2.39 + i * 0.057,
      0.843,
      -1.956,
      i < 5 ? 0x94dcff : 0xff5594,
    ),
  );
  const light = new T.HemisphereLight(0xffdfc9, 0xbd7ce2, 1.67),
    key = new T.DirectionalLight(0xffd8c1, 2.34);
  key.position.set(4, 7, 5);
  s.add(light, key);
  const ivory = 0xffdfa2,
    ginger = 0xe48048,
    dark = 0x22122c;
  function ell(
    parent: T.Object3D,
    xyz: [number, number, number],
    size: [number, number, number],
    col: number,
  ) {
    const o = mesh(
      parent,
      new T.SphereGeometry(1, 20, 14),
      new T.MeshPhongMaterial({ color: col, shininess: 3, specular: 0x100e0d }),
      ...xyz,
    );
    o.scale.set(...size);
    return o;
  }
  const cat = group(s);
  cat.position.set(-1.96, 0.83, 1.02);
  cat.rotation.y = 0.62;
  const body = ell(cat, [0, 0.215, 0], [0.45, 0.267, 0.345], ivory);
  ell(cat, [-0.106, 0.308, -0.05], [0.275, 0.19, 0.26], ginger);
  const head = group(cat);
  head.position.set(0.13, 0.33, 0.278);
  ell(head, [0, 0, 0], [0.301, 0.254, 0.24], ivory);
  const eyes: T.Mesh[] = [];
  for (let j of [-1, 1]) {
    const ear = mesh(
      head,
      new T.ConeGeometry(0.122, 0.252, 16),
      new T.MeshPhongMaterial({ color: ginger }),
      j * 0.186,
      0.212,
      0,
    );
    ear.rotation.z = -j * 0.21;
    ell(head, [j * 0.19, 0.206, 0.068], [0.055, 0.081, 0.034], 0xffb6aa);
    ell(cat, [j * 0.122 + 0.11, 0.05, 0.43], [0.096, 0.063, 0.132], ivory);
    eyes.push(ell(head, [j * 0.118, 0.005, 0.218], [0.036, 0.03, 0.018], dark));
    ell(head, [j * 0.172, -0.052, 0.189], [0.048, 0.019, 0.021], 0xff9b83);
    for (let k = 0; k < 2; k++) {
      let w = solid(
        head,
        0.116,
        0.006,
        0.007,
        j * 0.248,
        -0.058 - 0.035 * k,
        0.154,
        dark,
      );
      w.rotation.z = j * (0.14 - k * 0.19);
    }
  }
  ell(head, [0, -0.048, 0.24], [0.032, 0.021, 0.015], 0x9f534e);
  for (let i = -1; i <= 1; i++)
    ell(head, [i * 0.065, 0.182, 0.153], [0.023, 0.052, 0.018], ginger);
  const tail = group(cat);
  tail.position.set(-0.346, 0.08, -0.062);
  for (let j = 0; j < 12; j++) {
    let a = j * 0.216;
    ell(
      tail,
      [
        -0.198 * Math.sin(a),
        0.017 + 0.025 * Math.sin(a),
        0.28 * (1 - Math.cos(a)),
      ],
      [0.088, 0.087, 0.103],
      j < 8 ? ginger : ivory,
    );
  }
  const [loveMap, loveCtx] = picture(128, 128);
  loveCtx.font = "110px sans-serif";
  loveCtx.fillStyle = "#ff6889";
  loveCtx.fillText("♥", 9, 106);
  const love = mesh(
    cat,
    new T.PlaneGeometry(0.34, 0.34),
    mat({ map: loveMap, transparent: true, side: T.DoubleSide }),
    0,
    1.04,
    0,
  );
  const mist = Array.from(
    { length: 4 },
    () =>
      new T.Sprite(
        new T.SpriteMaterial({
          map: halo,
          transparent: true,
          depthWrite: false,
          color: 0xffedda,
        }),
      ),
  );
  for (const m of mist) s.add(m);

  let wake = -50;
  const [mail, ctx] = picture(1280, 720);
  ctx.fillStyle = "rgb(35 26 66)";
  ctx.fillRect(0, 0, 1280, 720);
  ctx.fillStyle = "rgb(255 173 113)";
  ctx.font = "28px monospace";
  ctx.fillText("INBOX    /    NEW MESSAGE", 64, 88);
  ctx.fillStyle = "rgb(255 236 226)";
  ctx.font = "600 124px sans-serif";
  ctx.fillText("Say hello.", 64, 293);
  ctx.font = "56px sans-serif";
  ctx.fillText(siteConfig.email, 68, 418, 1140);
  ctx.fillStyle = "rgb(255 179 106)";
  ctx.beginPath();
  ctx.roundRect(64, 510, 263, 72, 36);
  ctx.fill();
  ctx.fillStyle = "rgb(19 13 25)";
  ctx.font = "32px sans-serif";
  ctx.fillText("Get in touch ↗", 92, 557);

  const previews = new Map<string, T.Texture>();
  let activeSource: string | undefined;
  function setScreen(view: string, project: Project) {
    const src =
      view === "work" ? (project.image ?? project.images?.[0]) : undefined;
    const base = view === "mail" ? mail : tex.launcher;
    if (!src) {
      activeSource = undefined;
      screen.material.map = base;
      return;
    }
    if (activeSource === src) return;
    activeSource = src;
    const cached = previews.get(src);
    screen.material.map = cached ?? base;
    if (cached) return;
    loadImage(src, signal)
      .then((image) => {
        if (signal.aborted) return;
        const canvas = document.createElement("canvas");
        canvas.width = 1100;
        canvas.height = 620;
        const context = canvas.getContext("2d")!;
        context.fillStyle = "rgb(22 21 26)";
        context.fillRect(0, 0, 1100, 620);
        const factor = Math.min(1100 / image.width, 620 / image.height);
        const w = image.width * factor,
          h = image.height * factor;
        context.drawImage(image, (1100 - w) / 2, (620 - h) / 2, w, h);
        const map = texture(canvas);
        previews.get(src)?.dispose();
        previews.set(src, map);
        if (activeSource === src) {
          screen.material.map = map;
          onTextureReady?.();
        }
      })
      .catch(() => {
        /* Details remain available when a preview image is missing. */
      });
  }
  let onTextureReady: (() => void) | undefined;
  function effects(
    now: number,
    {
      lightOn,
      wet,
      musicOn,
    }: { lightOn: boolean; wet: boolean; musicOn: boolean },
    reduced: boolean,
    delta: number,
  ) {
    const target = Number(lightOn);
    const blend = reduced
      ? target
      : T.MathUtils.damp(daylight.value, target, 8, delta);
    const day = (daylight.value =
      Math.abs(blend - target) < 0.005 ? target : blend);
    fade(daytime, day);
    rain.visible = wet && !day && !reduced;
    if (rain.visible) rainfall(now);
    for (let i = 0; i < glows.length; i++) {
      const [o, k] = glows[i];
      o.material.opacity =
        k * (1 - day * 0.92) * (0.95 + 0.05 * Math.sin(now * 2 + i));
    }
    starsObj.rotation.y = now * 0.005;
    starsObj.visible = day < 0.6;
    const age = performance.now() / 1000 - wake,
      awake = age < 3,
      amount = reduced
        ? Number(awake)
        : clamp(age * 4) * clamp((3 - age) * 2.3);
    head.position.y = 0.293 + 0.22 * amount + 0.009 * Math.sin(now * 2.7);
    head.rotation.z = -0.084 + amount * 0.29;
    head.rotation.y = 0.19 * amount;
    body.scale.y = 0.27 + Math.sin(now * 2.7) * 0.017;
    tail.rotation.x = -0.1 - 0.28 * amount * Math.sin(now * 8);
    eyes.forEach((o) => (o.scale.y = 0.008 + amount * 0.045));
    love.visible = awake;
    love.position.y = 0.91 + amount * 0.2;
    love.material.opacity = clamp((3 - age) * 2);
    if (musicOn) record.rotation.z = -now * 1.87;
    bars.forEach(
      (o, i) =>
        (o.scale.y = musicOn ? 1.2 + 0.85 * Math.sin(i * 9 + now * 9) : 0.48),
    );
    mist.forEach((o, i) => {
      let f = (now * 0.39 + i * 0.25) % 1;
      o.position.set(0.37 + Math.sin(9 * f) * 0.063, 0.94 + f * 0.49, 1.72);
      o.scale.set(0.071 + 0.115 * f, 0.21, 1);
      o.material.opacity = Math.sin(f * Math.PI) * 0.27;
    });
    clockUpdate();
  }

  return {
    scene: s,
    screen,
    cat,
    effects,
    setScreen,
    onLoad(cb: () => void) {
      onTextureReady = cb;
    },
    pet() {
      wake = performance.now() / 1000;
    },
    get awake() {
      return performance.now() / 1000 - wake < 3.1;
    },
    get daylight() {
      return daylight.value;
    },
    dispose() {
      const maps = new Set<T.Texture>([
        ...Object.values(tex),
        mail,
        ...previews.values(),
      ]);
      s.traverse((obj) => {
        if (
          obj instanceof T.Mesh ||
          obj instanceof T.Points ||
          obj instanceof T.Line ||
          obj instanceof T.Sprite
        ) {
          obj.geometry.dispose();
          if (obj.material.map) maps.add(obj.material.map);
          obj.material.dispose();
        }
      });
      maps.forEach((m) => m.dispose());
    },
  };
}
