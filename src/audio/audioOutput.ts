// One AudioContext for the whole app, kept healthy on phones and Bluetooth.
//
// Why this exists (each line below fixed a real "no sound" case):
//  - Phones limit how many AudioContexts a page may open, and each one is tied
//    to the output that was active when it was created. Every page used to make
//    its own; now they all share this one.
//  - iOS puts the context into the "interrupted" state when the audio route
//    changes (Bluetooth connects, a call ends). The old resume() only handled
//    "suspended", so after connecting Bluetooth nothing played.
//  - Bluetooth headphones and speakers go to sleep after a moment of silence and
//    take ~0.2–1 s to wake, swallowing short, isolated sounds like clicks. While
//    anything is playing we feed the output a constant, inaudible signal so the
//    link stays awake, and the first hit is scheduled a little later.
//  - On iPhone, Web Audio is muted by the ring/silent switch unless the page
//    asks for "playback" audio (Audio Session API, or a looping silent <audio>).
//  - Bluetooth adds 150–300 ms of output delay. Players use `outputDelay` to
//    light up the notation when you HEAR the note, not when it was sent.
//  - The screen is kept awake while playing (Screen Wake Lock), because a
//    locked phone stops the practice audio.

type AudioSessionNavigator = Navigator & { audioSession?: { type: string } };
type WakeLockSentinelLike = { release(): Promise<void> };
type WakeLockNavigator = Navigator & { wakeLock?: { request(type: "screen"): Promise<WakeLockSentinelLike> } };

let ctx: AudioContext | null = null;
let holders = 0;
let keepAlive: AudioBufferSourceNode | null = null;
let silentEl: HTMLAudioElement | null = null;
let wakeLock: WakeLockSentinelLike | null = null;
let lastActiveAt = Number.NEGATIVE_INFINITY;

/** About -72 dBFS: far below hearing at any normal volume, but not digital silence. */
const KEEP_ALIVE_LEVEL = 0.00025;

export function getAudioContext(): AudioContext {
  if (!ctx) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    try {
      ctx = new Ctor({ latencyHint: "interactive" });
    } catch {
      ctx = new Ctor();
    }
    setPlaybackSession();
    const c = ctx;
    // Route changes (Bluetooth on/off), calls and app switches can stop the
    // context. Try to bring it back whenever something is supposed to play.
    c.addEventListener?.("statechange", () => {
      if (holders > 0 && c.state !== "running") void resumeAudio();
    });
    navigator.mediaDevices?.addEventListener?.("devicechange", () => {
      if (holders > 0) {
        void resumeAudio();
        restartKeepAlive();
      }
    });
    document.addEventListener?.("visibilitychange", () => {
      if (document.visibilityState === "visible" && holders > 0) {
        void resumeAudio();
        void requestWakeLock();
      }
    });
  }
  return ctx;
}

function setPlaybackSession(): void {
  const nav = navigator as AudioSessionNavigator;
  try {
    if (nav.audioSession) nav.audioSession.type = "playback";
  } catch {
    // Not supported — the silent <audio> fallback below covers older iPhones.
  }
}

// 0.1 s of 8 kHz silence as a WAV: playing it in a loop (started from a tap)
// moves older iOS versions to the "playback" category, so the silent switch
// no longer mutes the drums.
function silentWavUrl(): string {
  const samples = 800;
  const buf = new ArrayBuffer(44 + samples);
  const v = new DataView(buf);
  const w = (o: number, s: string) => [...s].forEach((ch, i) => v.setUint8(o + i, ch.charCodeAt(0)));
  w(0, "RIFF");
  v.setUint32(4, 36 + samples, true);
  w(8, "WAVE");
  w(12, "fmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, 8000, true);
  v.setUint32(28, 8000, true);
  v.setUint16(32, 1, true);
  v.setUint16(34, 8, true);
  w(36, "data");
  v.setUint32(40, samples, true);
  for (let i = 0; i < samples; i++) v.setUint8(44 + i, 128);
  return URL.createObjectURL(new Blob([buf], { type: "audio/wav" }));
}

function startSilentElement(): void {
  const nav = navigator as AudioSessionNavigator;
  if (nav.audioSession || typeof Audio === "undefined" || typeof URL.createObjectURL !== "function") return;
  if (!/iPad|iPhone|iPod|Macintosh/.test(navigator.userAgent) || !("ontouchend" in document)) return;
  try {
    if (!silentEl) {
      silentEl = new Audio(silentWavUrl());
      silentEl.loop = true;
      silentEl.setAttribute("playsinline", "");
    }
    void silentEl.play().catch(() => undefined);
  } catch {
    // ignore
  }
}

/**
 * Makes sure the context is actually running. Call it from a tap (Play/Start)
 * — phones only allow audio to start from a user gesture. Handles iOS's
 * "interrupted" state too, and never hangs if the browser refuses.
 */
export async function resumeAudio(): Promise<void> {
  const c = getAudioContext();
  setPlaybackSession();
  startSilentElement();
  if (c.state !== "running") {
    await Promise.race([c.resume().catch(() => undefined), new Promise((r) => setTimeout(r, 800))]);
  }
}

function startKeepAlive(): void {
  const c = getAudioContext();
  if (keepAlive || typeof c.createBuffer !== "function") return;
  try {
    const len = Math.floor(c.sampleRate);
    const buffer = c.createBuffer(1, len, c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * KEEP_ALIVE_LEVEL;
    const src = c.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    src.connect(c.destination);
    src.start();
    keepAlive = src;
  } catch {
    keepAlive = null;
  }
}

function stopKeepAlive(): void {
  try {
    keepAlive?.stop();
    keepAlive?.disconnect();
  } catch {
    // already stopped
  }
  keepAlive = null;
}

function restartKeepAlive(): void {
  stopKeepAlive();
  if (holders > 0) startKeepAlive();
}

async function requestWakeLock(): Promise<void> {
  const nav = navigator as WakeLockNavigator;
  if (wakeLock || !nav.wakeLock || document.visibilityState !== "visible") return;
  try {
    wakeLock = await nav.wakeLock.request("screen");
    // The browser drops the lock when the page is hidden; it's re-requested on return.
    (wakeLock as unknown as EventTarget).addEventListener?.("release", () => {
      wakeLock = null;
    });
  } catch {
    wakeLock = null;
  }
}

/**
 * Call when something starts playing. Returns extra lead time (seconds) to
 * add before the first note: a sleeping Bluetooth output needs a moment to
 * wake, otherwise the first hits are lost.
 */
export function holdOutput(): number {
  const wasIdle = holders === 0 && performance.now() - lastActiveAt > 2000;
  holders += 1;
  startKeepAlive();
  void requestWakeLock();
  return wasIdle ? 0.25 : 0;
}

/** Call when it stops. The output stays awake for a few seconds in case you press Play again. */
export function releaseOutput(): void {
  holders = Math.max(0, holders - 1);
  lastActiveAt = performance.now();
  if (holders > 0) return;
  window.setTimeout(() => {
    if (holders === 0) {
      stopKeepAlive();
      void wakeLock?.release().catch(() => undefined);
      wakeLock = null;
    }
  }, 3000);
}

/**
 * Seconds between scheduling a sound and hearing it (large on Bluetooth).
 * Used to line the visuals up with what you hear.
 */
export function outputDelay(): number {
  const c = ctx;
  if (!c) return 0;
  const out = (c as AudioContext & { outputLatency?: number }).outputLatency;
  const d = typeof out === "number" && out > 0 ? out : (c.baseLatency ?? 0);
  return Math.min(Math.max(d, 0), 0.5);
}

/** Test helper. */
export function _resetAudioOutputForTests(): void {
  ctx = null;
  holders = 0;
  keepAlive = null;
  wakeLock = null;
  lastActiveAt = Number.NEGATIVE_INFINITY;
}
