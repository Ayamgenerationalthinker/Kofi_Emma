// Real recorded drum kit for every player in the app.
//
// Samples come from "Virtuosity Drums" (sfzinstruments/virtuosity_drums), a
// live-recorded acoustic kit released under CC0 1.0 (public domain). Each
// file in public/sounds/ is one hit mixed from the kit's close, overhead and
// room microphones, trimmed and encoded as a small mono MP3 (~190 KB for the
// whole kit). See scripts in the PR that added them for the exact selection.
//
// Snare layers keep the real recorded dynamics (ghost ≈ -23 dB, normal ≈ -11 dB
// relative to the accent), so ghost notes sound like ghost notes — not like a
// loud hit turned down.

export type DrumSample =
  | "kick"
  | "snare-accent"
  | "snare"
  | "snare-ghost"
  | "cross-stick"
  | "tom-high"
  | "tom-floor"
  | "hihat-closed"
  | "hihat-open"
  | "hihat-pedal"
  | "ride"
  | "ride-bell"
  | "crash";

export const DRUM_SAMPLES: DrumSample[] = [
  "kick",
  "snare-accent",
  "snare",
  "snare-ghost",
  "cross-stick",
  "tom-high",
  "tom-floor",
  "hihat-closed",
  "hihat-open",
  "hihat-pedal",
  "ride",
  "ride-bell",
  "crash",
];

export const drumSampleUrl = (name: DrumSample) => `/sounds/${name}.mp3`;

// Raw file bytes are fetched once per page load and shared by every AudioContext.
const rawCache = new Map<DrumSample, Promise<ArrayBuffer | null>>();

function fetchRaw(name: DrumSample): Promise<ArrayBuffer | null> {
  let p = rawCache.get(name);
  if (!p) {
    p =
      typeof fetch === "function"
        ? fetch(drumSampleUrl(name))
            .then((r) => (r.ok ? r.arrayBuffer() : null))
            .catch(() => null)
        : Promise.resolve(null);
    rawCache.set(name, p);
  }
  return p;
}

// Decoded buffers are shared by every engine using the same AudioContext.
const decodedCache = new WeakMap<BaseAudioContext, Promise<Map<DrumSample, AudioBuffer>>>();

/** Decodes the whole kit for one AudioContext (once per context). Missing or undecodable files are skipped. */
export function loadDrumKit(ctx: BaseAudioContext): Promise<Map<DrumSample, AudioBuffer>> {
  let p = decodedCache.get(ctx);
  if (!p) {
    p = decodeKit(ctx);
    decodedCache.set(ctx, p);
  }
  return p;
}

async function decodeKit(ctx: BaseAudioContext): Promise<Map<DrumSample, AudioBuffer>> {
  const kit = new Map<DrumSample, AudioBuffer>();
  await Promise.all(
    DRUM_SAMPLES.map(async (name) => {
      const raw = await fetchRaw(name);
      if (!raw || typeof ctx.decodeAudioData !== "function") return;
      try {
        // decodeAudioData detaches its input, so give it a copy of the shared bytes.
        kit.set(name, await ctx.decodeAudioData(raw.slice(0)));
      } catch {
        // Leave this voice on the synthesized fallback.
      }
    })
  );
  return kit;
}
