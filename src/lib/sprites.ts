/**
 * The Painter engine (`art-sprites`, ansiapps' own, Apache-2.0 like
 * Coupler: src/vendor/art-sprites, copied by scripts/painter-sync.sh from
 * the `painter` repo) drawing a room's picture, offered in gear →
 * Pictures… beside Coupler's own painter (src-tauri/src/painter.rs, the
 * default) and compared with it in gear → Eyetest (dev builds). It ships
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
import type { AnsiArt, PictureStyle, Scene, Span } from "./mud";
import { palette, type Palette } from "./palette";

/** The part of the engine Coupler uses (src/vendor/art-sprites/engine.js). */
interface Engine {
  drawVista(params: { terrain: string; time: string; weather: string; arc?: number; seed: string; style: PictureStyle; colors: 16 | 256; columns: number; rows: number }): {
    frames: unknown[];
    says: string;
  };
  drawCreation(params: { kind: "race" | "class"; name: string; columns: number; rows: number }): { frames: unknown[]; says: string };
  drawCreatureFace(params: Record<string, unknown>): { frames: unknown[]; says: string };
  drawFight(params: Record<string, unknown>): { frames: unknown[]; says: string; clips?: Record<string, { frames: unknown[] }> };
  drawThing(params: Record<string, unknown>): { frames: unknown[]; says: string };
  FACE_MOODS: string[];
  FACE_LOOKS: string[];
  RACE_NAMES: string[];
  CLASS_NAMES: string[];
  roomSeed(world: string, room: string, again?: number): string;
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

/**
 * The engine's picture of a room, `columns` by `rows` cells (it clamps
 * them to 8 to 160 by 4 to 45), in the game's colors (or `colors`): the
 * 16, or the 256, which true color shares for now. And its words.
 */
export async function paintRoom(scene: Scene, style: PictureStyle, columns: number, rows: number, colors: Palette = palette()): Promise<{ art: AnsiArt; says: string }> {
  const e = await engine();
  const made = e.drawVista({ ...engineScene(scene, e), style, colors: colors === "16" ? 16 : 256, columns, rows });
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
 * 40), with its words. The engine draws it in the 16 only. The name is
 * the game's own race or class name, nothing of the player's.
 */
export async function paintCreation(kind: "race" | "class", name: string, columns: number, rows: number): Promise<{ art: AnsiArt; says: string }> {
  const e = await engine();
  const made = e.drawCreation({ kind, name, columns, rows });
  return { art: asArt(e.toSpans(made.frames[0])), says: made.says };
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
}

/**
 * The engine's creature face: `full` 25 by 12 cells, standing on the
 * terrain it is seen on (or `place`), or `small` 16 by 8 on its own
 * strokes (never the big one scaled), as `moment` has it, with its words.
 * The 16 only.
 */
export async function paintFace(sitter: FaceSitter, moment: FaceNow, size: "full" | "small", place?: FacePlace): Promise<{ art: AnsiArt; says: string }> {
  const e = await engine();
  const terrain = place?.terrain ?? sitter.terrain;
  const made = e.drawCreatureFace({
    ...faceParams(sitter, moment, size),
    // Like Coupler's, only the full face stands on its place.
    ...(size === "full" && terrain ? { place: { terrain, time: place?.time ?? "day", weather: "clear", style: "fantasy" } } : {}),
  });
  return { art: asArt(e.toSpans(made.frames[0])), says: made.says };
}

/** One moment of a fight: standing still, the one hit jolted and flashing, or the foe sliding in (`shift` cells from its place). */
export type FightMoment = { still: true } | { hit: "you" | "foe" } | { slide: number };

/**
 * The engine's Fight panel: the room (or, with no `place`, a gradient)
 * with the two faces, the player mirrored on the left, `columns` wide, in
 * the wide layout (25 by 12 faces) or the phone's (16 by 8); and `moment`
 * of its clips: a big blow's first frame, or the slide at `shift`. The
 * 16 only.
 */
export async function paintFight(you: [FaceSitter, FaceNow], foe: [FaceSitter, FaceNow], layout: "wide" | "phone", columns: number, place: FacePlace | null, style: PictureStyle, moment: FightMoment): Promise<{ art: AnsiArt; says: string }> {
  const e = await engine();
  const size = layout === "wide" ? "full" : "small";
  const width = layout === "wide" ? 25 : 16;
  const made = e.drawFight({
    you: faceParams(you[0], you[1], size),
    foe: faceParams(foe[0], foe[1], size),
    layout,
    columns,
    ...(place ? { terrain: place.terrain, time: place.time, weather: "clear", style } : {}),
    ...("hit" in moment ? { hit: moment.hit, fell: 20 } : {}),
    ...("slide" in moment ? { slide: true } : {}),
  });
  let cells = made.frames[0];
  if ("hit" in moment) cells = made.clips?.blow?.frames[0] ?? cells;
  if ("slide" in moment) cells = made.clips?.slide?.frames[width - 1 - moment.slide] ?? cells;
  return { art: asArt(e.toSpans(cells)), says: made.says };
}

/**
 * The engine's item picture, 25 by 12 cells, on a table with its slot in
 * words on the bottom row, with its words. The 16 only. Only the item's
 * own words reach it: its name, material, description, auras, where it is
 * worn and the terrain it is found on.
 */
export async function paintThing(thing: { name: string; material?: string; description?: string; container?: boolean; auras?: string[]; worn?: string; terrain?: string }): Promise<{ art: AnsiArt; says: string }> {
  const e = await engine();
  const made = e.drawThing({ ...thing, auras: thing.auras ?? [], container: !!thing.container });
  return { art: asArt(e.toSpans(made.frames[0])), says: made.says };
}
