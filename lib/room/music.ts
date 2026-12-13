function note(
  engine: BaseAudioContext,
  out: GainNode,
  midi: number,
  t: number,
  hold: number,
  power: number,
) {
  const o = engine.createOscillator(),
    g = engine.createGain();
  o.frequency.value = 440 * 2 ** ((midi - 69) / 12);
  g.gain.setValueAtTime(0.00001, t);
  g.gain.exponentialRampToValueAtTime(power, t + 0.035);
  g.gain.exponentialRampToValueAtTime(0.00001, t + hold);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + hold + 0.015);
}
function bar(
  engine: BaseAudioContext,
  out: GainNode,
  start: number,
  tick: number,
) {
  const changes = [
    [45, 52, 59, 60, 64],
    [41, 48, 55, 57, 60],
    [48, 55, 59, 62, 64],
    [43, 50, 57, 59, 62],
  ];
  const part = tick % 8,
    notes = changes[(tick >> 3) % 4];
  if (part === 0 || part === 5)
    notes.forEach((m, j) =>
      note(
        engine,
        out,
        m,
        start + j * 0.035,
        part ? 1.4 : 2.9,
        0.058 * (part ? 0.57 : 1),
      ),
    );
  if ([2, 3, 6].includes(part))
    note(
      engine,
      out,
      notes[2 + ((tick * 7 + Math.floor(tick / 8)) % 3)] + 12,
      start,
      1.75,
      0.029,
    );
  if (part === 0 || part === 4)
    note(engine, out, notes[0] - 12, start, 1.9, 0.105);
}

// Render once so animation and image decoding can't delay the next beat.
// The second pass includes the first pass's ringing notes at the loop point.
async function renderLoop() {
  const step = 0.3947;
  const sampleRate = 24000;
  const frames = Math.round(32 * step * sampleRate);
  const offline = new OfflineAudioContext(1, frames * 2, sampleRate);
  const out = offline.createGain();
  out.connect(offline.destination);
  for (let tick = 0; tick < 64; tick++) {
    bar(offline, out, tick * step, tick);
  }
  return offline.startRendering();
}

export function createPlayer(onError: () => void) {
  const audio = new AudioContext();
  const volume = audio.createGain();
  const controller = new AbortController();
  const { signal } = controller;
  let enabled = true;
  volume.gain.value = 0;
  volume.connect(audio.destination);

  function resume() {
    if (enabled && audio.state !== "running") {
      // Some browsers keep this promise pending until a trusted gesture.
      void audio.resume().catch((error) => {
        if (!signal.aborted && error.name !== "NotAllowedError") onError();
      });
    }
  }

  for (const event of ["pointerdown", "pointerup", "keydown"]) {
    document.addEventListener(event, resume, { capture: true, signal });
  }
  resume();
  renderLoop()
    .then((buffer) => {
      if (signal.aborted) return;
      const track = audio.createBufferSource();
      track.buffer = buffer;
      track.loopStart = buffer.duration / 2;
      track.loopEnd = buffer.duration;
      track.loop = true;
      track.connect(volume);
      track.start();
      if (enabled) volume.gain.setTargetAtTime(0.56, audio.currentTime, 0.15);
    })
    .catch(() => {
      if (!signal.aborted) onError();
    });

  return {
    toggle() {
      enabled = !enabled;
      if (enabled) resume();
      volume.gain.setTargetAtTime(enabled ? 0.56 : 0, audio.currentTime, 0.06);
      return enabled;
    },
    dispose() {
      controller.abort();
      void audio.close();
    },
  };
}
