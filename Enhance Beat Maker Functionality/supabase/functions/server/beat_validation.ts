/** Mirrors client drum sequencer: 8 tracks × 16 steps. */

const TRACK_IDS = [
  "kick",
  "snare",
  "closedHH",
  "openHH",
  "clap",
  "tomHigh",
  "tomLow",
  "cowbell",
] as const;

const MAX_NAME_LEN = 200;
const MAX_LABEL_LEN = 80;
const MAX_COLOR_LEN = 32;
const NUM_STEPS = 16;

export type ValidatedBeatPayload = {
  name: string;
  tracks: unknown[];
  bpm: number;
  swing: number;
};

function isBool(x: unknown): x is boolean {
  return typeof x === "boolean";
}

function isTrackId(x: unknown): x is (typeof TRACK_IDS)[number] {
  return typeof x === "string" &&
    (TRACK_IDS as readonly string[]).includes(x);
}

export function validateBeatBody(body: Record<string, unknown>):
  | { ok: true; value: ValidatedBeatPayload }
  | { ok: false; message: string } {
  const nameRaw = body.name;
  if (typeof nameRaw !== "string" || !nameRaw.trim()) {
    return { ok: false, message: "Beat name is required" };
  }
  const name = nameRaw.trim();
  if (name.length > MAX_NAME_LEN) {
    return { ok: false, message: "Beat name is too long" };
  }

  const tracks = body.tracks;
  if (!Array.isArray(tracks)) {
    return { ok: false, message: "tracks must be an array" };
  }
  if (tracks.length !== TRACK_IDS.length) {
    return { ok: false, message: "Invalid tracks layout" };
  }

  for (let i = 0; i < tracks.length; i++) {
    const t = tracks[i];
    if (t === null || typeof t !== "object") {
      return { ok: false, message: "Invalid track entry" };
    }
    const o = t as Record<string, unknown>;
    if (!isTrackId(o.id)) return { ok: false, message: "Invalid track id" };
    if (o.id !== TRACK_IDS[i]) {
      return { ok: false, message: "Tracks must be in fixed order" };
    }
    if (typeof o.label === "string" && o.label.length > MAX_LABEL_LEN) {
      return { ok: false, message: "Track label too long" };
    }
    if (typeof o.color === "string" && o.color.length > MAX_COLOR_LEN) {
      return { ok: false, message: "Track color too long" };
    }
    if (typeof o.muted !== "boolean") {
      return { ok: false, message: "Track muted must be boolean" };
    }
    if (typeof o.volume !== "number" || o.volume < 0 || o.volume > 1) {
      return { ok: false, message: "Track volume must be between 0 and 1" };
    }
    const steps = o.steps;
    if (!Array.isArray(steps) || steps.length !== NUM_STEPS) {
      return { ok: false, message: "Each track needs 16 step booleans" };
    }
    if (!steps.every(isBool)) {
      return { ok: false, message: "Steps must be booleans" };
    }
  }

  let bpm = body.bpm;
  if (typeof bpm !== "number" || !Number.isFinite(bpm)) {
    bpm = 120;
  }
  bpm = Math.round(bpm);
  if (bpm < 40 || bpm > 300) {
    return { ok: false, message: "BPM must be between 40 and 300" };
  }

  let swing = body.swing;
  if (typeof swing !== "number" || !Number.isFinite(swing)) {
    swing = 0;
  }
  swing = Math.round(swing);
  if (swing < 0 || swing > 100) {
    return { ok: false, message: "Swing must be between 0 and 100" };
  }

  return {
    ok: true,
    value: { name, tracks, bpm, swing },
  };
}
