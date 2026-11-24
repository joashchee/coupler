/**
 * The Painter engine (`art-sprites`, ansiapps' own, Apache-2.0 like
 * Coupler: src/vendor/art-sprites, copied by scripts/painter-sync.sh from
 * the `painter` repo) drawing a room's picture, offered in gear →
 * Pictures…, where it is the default (decided 2026-10-29), replacing
 * Coupler's own painter (src-tauri/src/painter.rs), which stays as the
 * fallback when the engine can't draw and as a choice; the two are
 * compared in gear → Eyetest (dev builds). It ships
 * in the app and the web build, loaded on the first picture it draws.
 *
 * It runs here in the webview (no Rust, no network). Only the game's own
 * words about the room reach it: the terrain, the time, the weather, the
 * sun's place and a seed from the world, the room's ID and its look.
 * Never the room's name, its zone or a player's ART (rule 6,
 * `engineScene`). It never holds back a sound: it loads on the first
 * picture, draws in a few milliseconds, and when it fails the picture is
 * left out and says so in words (rule 12).
 */
import type { AnsiArt, Color, PictureStyle, Scene, Span } from "./mud";
import { palette, type Palette } from "./palette";

/** The engine's cells: a character and two palette indexes (`NONE` for no color) a cell. */
interface Cells {
  w: number;
  h: number;
  ch: Uint32Array;
  fg: Uint16Array;
  bg: Uint16Array;
  flags: Uint8Array;
}

/** The part of the engine Coupler uses (src/vendor/art-sprites/engine.js). */
interface Engine {
  drawVista(params: { terrain: string; time: string; weather: string; arc?: number; seed: string; style: PictureStyle; colors: 16 | 256; columns: number; rows: number; bgLimit?: 8 | 16 }): {
    frames: unknown[];
    says: string;
  };
  drawCreation(params: { kind: "race" | "class"; name: string; columns: number; rows: number; bgLimit?: 8 | 16 }): { frames: unknown[]; says: string };
  drawCreatureFace(params: Record<string, unknown>): { frames: unknown[]; says: string };
  drawFight(params: Record<string, unknown>): { frames: unknown[]; says: string; clips?: Record<string, { frames: unknown[] }> };
  drawThing(params: Record<string, unknown>): { frames: unknown[]; says: string };
  FACE_MOODS: string[];
  FACE_LOOKS: string[];
  RACE_NAMES: string[];
  CLASS_NAMES: string[];
  roomSeed(world: string, room: string, again?: number): string;
  resolveTones(cells: unknown, opts: { depth: 16 | 256; bgLimit?: 8 | 16 }): unknown;
  tone(cell: { ch: number; fg: number; bg: number; flags: number }): string;
  NONE: number;
  toSpans(cells: unknown): { columns: number; rows: number; lines: { text: string; fg: number | null; bg: number | null; blink: boolean }[][] };
  VERSION: string;
  TERRAINS: string[];
  TIMES: string[];
  WEATHER_KINDS: string[];
}

// A glob, so a checkout without the copy still builds and just has no engine.
const found = import.meta.glob("../vendor/art-sprites/engine.js") as Record<string, () => Promise<Engine>>;

/** Whether this build has the engine's copy. */
export const engineAvailable = Object.keys(found).length > 0;

/** The engine's release, or null without the copy. */
export const engineVersion = async (): Promise<string | null> => {
  const load = Object.values(found)[0];
  return load ? (await load()).VERSION : null;
};

let loading: Promise<Engine> | null = null;
const engine = () => {
  const load = Object.values(found)[0];
  if (!load) return Promise.reject(new Error("the Painter engine isn't in this checkout"));
  return (loading ??= load().catch((e) => {
    loading = null; // try again on the next picture
    throw e;
  }));
};

/** What the engine is told about a scene, and nothing more. */
export interface EngineScene {
  terrain: string;
  time: string;
  weather: string;
  arc?: number;
  seed: string;
}

/** The engine's words for a scene: unknown terrain is plains, unknown weather clear, unknown time day, as Coupler's painter reads them. */
export function engineScene(scene: Scene, e: Pick<Engine, "roomSeed" | "TERRAINS" | "TIMES" | "WEATHER_KINDS">): EngineScene {
  return {
    terrain: e.TERRAINS.includes(scene.terrain) ? scene.terrain : "plains",
    time: scene.time && e.TIMES.includes(scene.time) ? scene.time : "day",
    weather: scene.weather && e.WEATHER_KINDS.includes(scene.weather) ? scene.weather : "clear",
    ...(scene.arc === null ? {} : { arc: scene.arc }),
    seed: e.roomSeed(scene.world, scene.room, scene.look),
  };
}

/** A room's terrain, time and weather in the engine's words (as `engineScene` has them), for a face or a Fight standing in it. */
export async function placeOf(scene: Scene): Promise<FacePlace> {
  const e = await engine();
  const { terrain, time, weather } = engineScene(scene, e);
  return { terrain, time, weather };
}

type Spans = ReturnType<Engine["toSpans"]>;

const asArt = (spans: Spans): AnsiArt => ({
  columns: spans.columns,
  rows: spans.rows,
  lines: spans.lines.map((runs) =>
    runs.map<Span>((r) => ({
      text: r.text,
      ...(r.fg === null ? {} : { fg: { kind: "index", index: r.fg } }),
      ...(r.bg === null ? {} : { bg: { kind: "index", index: r.bg } }),
    })),
  ),
});

const SHADES = [0x2591, 0x2592, 0x2593];

/**
 * The engine's cells in the colors the player has the game send. The 16:
 * as drawn. The 256: each `░ ▒ ▓` blend is the solid 256 color it stands
 * for (`resolveTones`), no dither. True color: the same, to the exact
 * RGB of the blend. The engine's faces, items, portraits and Fight are
 * drawn in solid 16 colors with few blends, so this is where they gain
 * from more; the room (`paintRoom`) draws its own gradients in the 256.
 */
function deepArt(e: Engine, cells: unknown, colors: Palette): AnsiArt {
  if (colors === "16") return asArt(e.toSpans(cells));
  if (colors === "256") return asArt(e.toSpans(e.resolveTones(cells, { depth: 256 })));
  const c = cells as Cells;
  const index = (n: number): Color | undefined => (n === e.NONE ? undefined : { kind: "index", index: n });
  const same = (a: Color | undefined, b: Color | undefined) => JSON.stringify(a) === JSON.stringify(b);
  const lines: Span[][] = [];
  for (let y = 0; y < c.h; y++) {
    const runs: Span[] = [];
    for (let x = 0; x < c.w; x++) {
      const i = y * c.w + x;
      const ch = c.ch[i] || 0x20;
      let text = String.fromCodePoint(ch);
      let fg = index(c.fg[i]);
      let bg = index(c.bg[i]);
      if (SHADES.includes(ch)) {
        const hex = e.tone({ ch, fg: c.fg[i], bg: c.bg[i], flags: c.flags[i] });
        text = " ";
        fg = undefined;
        bg = { kind: "rgb", r: parseInt(hex.slice(1, 3), 16), g: parseInt(hex.slice(3, 5), 16), b: parseInt(hex.slice(5, 7), 16) };
      } else if (c.flags[i] & 1 && fg?.kind === "index" && fg.index < 8) {
        fg = { kind: "index", index: fg.index + 8 };
      }
      const last = runs[runs.length - 1];
      if (last && same(last.fg, fg) && same(last.bg, bg)) last.text += text;
      else runs.push({ text, ...(fg ? { fg } : {}), ...(bg ? { bg } : {}) });
    }
    // Trailing empty cells are left out, as the engine's own spans do.
    while (runs.length > 0 && !runs[runs.length - 1].bg && /^ *$/.test(runs[runs.length - 1].text)) runs.pop();
    lines.push(runs);
  }
  return { columns: c.w, rows: c.h, lines };
}

/** Engine cells in the game's colors (`deepArt`), for scripts/sprites-ts-check.mjs. */
export async function deepen(cells: Cells, colors: Palette): Promise<AnsiArt> {
  return deepArt(await engine(), cells, colors);
}

/**
 * The engine's picture of a room, `columns` by `rows` cells (it clamps
 * them to 8 to 160 by 4 to 45), in the game's colors (or `colors`): the
 * 16, or the 256, which true color shares for now (the engine writes
 * palette indexes; its in-between tones are the nearest of the 256).
 * Backgrounds are never limited to the 8 of a DOS file (`bgLimit` 16): a
 * page paints any, and the limit only forces dithers and shade glyphs.
 * And its words.
 */
export async function paintRoom(scene: Scene, style: PictureStyle, columns: number, rows: number, colors: Palette = palette()): Promise<{ art: AnsiArt; says: string }> {
  const e = await engine();
  const made = e.drawVista({ ...engineScene(scene, e), style, colors: colors === "16" ? 16 : 256, columns, rows, bgLimit: 16 });
  return { art: asArt(e.toSpans(made.frames[0])), says: made.says };
}

/** The race and class names the engine's tables know (empty without the copy). */
export async function creationNames(): Promise<{ race: string[]; class: string[] }> {
  if (!engineAvailable) return { race: [], class: [] };
  const e = await engine();
  return { race: e.RACE_NAMES, class: e.CLASS_NAMES };
}

/**
 * The engine's character-creation picture (a race beside the measuring
 * stick, or a class in its clothes), `columns` by `rows` (8 to 80 by 4 to
 * 40), with its words, in the game's colors (`deepArt`). The name is
 * the game's own race or class name, nothing of the player's.
 */
export async function paintCreation(kind: "race" | "class", name: string, columns: number, rows: number, colors: Palette = palette()): Promise<{ art: AnsiArt; says: string }> {
  const e = await engine();
  const made = e.drawCreation({ kind, name, columns, rows, bgLimit: 16 });
  return { art: deepArt(e, made.frames[0], colors), says: made.says };
}

/** What a creature's face is drawn from, and nothing more: the game's own words about it (the Bestiary's `Sitter`). */
export interface FaceSitter {
  name: string;
  race: string;
  category: string;
  sex?: string;
  description?: string;
  wears?: [string, string][];
  terrain?: string;
  alignment?: string;
  skilled?: boolean;
}

/** How it is now: its mood (calm, angry, pain, afraid, asleep, dead), hurt 0 to 5 and the effects on it. */
export interface FaceNow {
  mood: string;
  hurt: number;
  effects: string[];
}

/** What `drawCreatureFace` is told of a creature: its own words and how it is now, nothing else. */
const faceParams = (sitter: FaceSitter, moment: FaceNow, size: "full" | "small") => ({
  name: sitter.name,
  race: sitter.race,
  category: sitter.category,
  ...(sitter.sex ? { sex: sitter.sex } : {}),
  ...(sitter.description ? { description: sitter.description } : {}),
  wears: (sitter.wears ?? []).map(([, what]) => what),
  ...(sitter.alignment ? { alignment: sitter.alignment } : {}),
  skilled: !!sitter.skilled,
  size,
  mood: moment.mood,
  hurt: moment.hurt,
  effects: moment.effects,
});

/** Where a face stands: a terrain and the time of day (clear weather). */
export interface FacePlace {
  terrain: string;
  time: string;
  /** The room's weather; clear when left out. */
  weather?: string;
}

/**
 * The engine's creature face: `full` 25 by 12 cells, standing on the
 * terrain it is seen on (or `place`), or `small` 16 by 8 on its own
 * strokes (never the big one scaled), as `moment` has it, with its words,
 * in the game's colors (`deepArt`).
 */
export async function paintFace(sitter: FaceSitter, moment: FaceNow, size: "full" | "small", place?: FacePlace, colors: Palette = palette()): Promise<{ art: AnsiArt; says: string }> {
  const e = await engine();
  const terrain = place?.terrain ?? sitter.terrain;
  const made = e.drawCreatureFace({
    ...faceParams(sitter, moment, size),
    // Like Coupler's, only the full face stands on its place.
    ...(size === "full" && terrain ? { place: { terrain, time: place?.time ?? "day", weather: place?.weather ?? "clear", style: "fantasy" } } : {}),
    bgLimit: 16,
  });
  return { art: deepArt(e, made.frames[0], colors), says: made.says };
}

/** What the Fight panel asks of a draw: the fighters standing still, a big blow (the `hit` one jolts, and flashes if `flash`), or a new foe sliding in. `reduced` is reduced motion: no jolt, no slide. */
export type FightPlan = { still: true } | { blow: { hit: "you" | "foe"; flash: boolean; reduced: boolean } } | { slide: true };

const fightParams = (you: [FaceSitter, FaceNow], foe: [FaceSitter, FaceNow], layout: "wide" | "phone", columns: number, place: FacePlace | null, style: PictureStyle) => ({
  you: faceParams(you[0], you[1], layout === "wide" ? "full" : "small"),
  foe: faceParams(foe[0], foe[1], layout === "wide" ? "full" : "small"),
  layout,
  columns,
  ...(place ? { terrain: place.terrain, time: place.time, weather: place.weather ?? "clear", style } : {}),
  bgLimit: 16 as const,
});

/**
 * The engine's Fight panel: the room (or, with no `place`, a gradient)
 * with the two faces, the player mirrored on the left, `columns` wide, in
 * the wide layout (25 by 12 faces) or the phone's (16 by 8), in the
 * game's colors (`deepArt`); once for each frame of `plan`. Still: one.
 * A blow: its clip's frames (jolted, flashing), not the rest after, which
 * the panel returns to; nothing when reduced motion has no flash to show.
 * A slide: the foe's steps in, ending in its place.
 */
export async function paintFightClip(you: [FaceSitter, FaceNow], foe: [FaceSitter, FaceNow], layout: "wide" | "phone", columns: number, place: FacePlace | null, style: PictureStyle, plan: FightPlan, colors: Palette = palette()): Promise<{ frames: AnsiArt[]; says: string }> {
  const e = await engine();
  const params = fightParams(you, foe, layout, columns, place, style);
  const made = "blow" in plan
    ? e.drawFight({ ...params, hit: plan.blow.hit, fell: 20, flash: plan.blow.flash, reducedMotion: plan.blow.reduced })
    : "slide" in plan
      ? e.drawFight({ ...params, slide: true })
      : e.drawFight(params);
  const draw = (cells: unknown) => deepArt(e, cells, colors);
  let frames: AnsiArt[];
  if ("blow" in plan) {
    const clip = made.clips?.blow?.frames ?? [];
    frames = (plan.blow.reduced ? clip : clip.slice(0, -1)).map(draw);
  } else if ("slide" in plan) {
    frames = [...(made.clips?.slide?.frames ?? []), made.frames[0]].map(draw);
  } else {
    frames = [draw(made.frames[0])];
  }
  return { frames, says: made.says };
}

/** One moment of a fight: standing still, the one hit jolted and flashing, or the foe sliding in (`shift` cells from its place). */
export type FightMoment = { still: true } | { hit: "you" | "foe" } | { slide: number };

/** The engine's Fight panel at one `moment` of its clips (gear → Eyetest): a big blow's first frame, or the slide at `shift`. */
export async function paintFight(you: [FaceSitter, FaceNow], foe: [FaceSitter, FaceNow], layout: "wide" | "phone", columns: number, place: FacePlace | null, style: PictureStyle, moment: FightMoment, colors: Palette = palette()): Promise<{ art: AnsiArt; says: string }> {
  const e = await engine();
  const width = layout === "wide" ? 25 : 16;
  const made = e.drawFight({
    ...fightParams(you, foe, layout, columns, place, style),
    ...("hit" in moment ? { hit: moment.hit, fell: 20 } : {}),
    ...("slide" in moment ? { slide: true } : {}),
  });
  let cells = made.frames[0];
  if ("hit" in moment) cells = made.clips?.blow?.frames[0] ?? cells;
  if ("slide" in moment) cells = made.clips?.slide?.frames[width - 1 - moment.slide] ?? cells;
  return { art: deepArt(e, cells, colors), says: made.says };
}

/**
 * The engine's item picture, 25 by 12 cells, on a table with its slot in
 * words on the bottom row, with its words, in the game's colors
 * (`deepArt`). Only the item's
 * own words reach it: its name, material, description, auras, where it is
 * worn and the terrain it is found on.
 */
export async function paintThing(thing: { name: string; material?: string; description?: string; container?: boolean; auras?: string[]; worn?: string; terrain?: string }, colors: Palette = palette()): Promise<{ art: AnsiArt; says: string }> {
  const e = await engine();
  const made = e.drawThing({ ...thing, auras: thing.auras ?? [], container: !!thing.container, bgLimit: 16 });
  return { art: deepArt(e, made.frames[0], colors), says: made.says };
}
