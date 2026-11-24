/**
 * Who paints what: the Painter engine (lib/sprites.ts) draws the pictures
 * of creatures' faces, items, the race and class portraits and the Fight
 * panel in the webview, in as many colors as the player has the game send;
 * Rust only says what is known (the Bestiary's creature or item, the two
 * fighters and their room). Coupler's own painter (src-tauri/src/face.rs,
 * item_art.rs, portrait.rs, fight_art.rs) draws instead when gear →
 * Pictures… says so, or when the engine can't (rule 12: a picture never
 * breaks, and it never holds back a sound). Only the game's own words
 * about a creature or item reach the engine, never a player's ART.
 */
import type { FaceMoment } from "./fight";
import * as mud from "./mud";
import { loadPictures } from "./pictures";
import { engineAvailable, paintCreation, paintFace, paintFightClip, paintThing, placeOf, type FaceNow, type FaceSitter, type FightPlan } from "./sprites";

/** Whether the engine paints now: this build has it and gear → Pictures… hasn't gone back to Coupler's painter. */
const engineDraws = () => engineAvailable && loadPictures().engine === "sprites";

/** Facts from Rust with their gaps (null) left out, as the engine's params want them. */
const clean = <T,>(facts: Record<string, unknown>): T => Object.fromEntries(Object.entries(facts).filter(([, v]) => v !== null)) as T;

const CALM: FaceNow = { mood: "calm", hurt: 0, effects: [] };

/** A creature's face, 25 by 12, standing where it is most seen; null if it isn't in the Bestiary. */
export async function creatureFace(key: string): Promise<mud.AnsiArt | null> {
  if (engineDraws()) {
    try {
      const sitter = await mud.bestiarySitter(key);
      if (!sitter) return null;
      return (await paintFace(clean<FaceSitter>(sitter), CALM, "full")).art;
    } catch {
      // Coupler's painter draws it, below.
    }
  }
  return mud.bestiaryFace(key);
}

/** An item's picture, 25 by 12, and its slot in words ("Wielded"); null if it isn't in the Bestiary. */
export async function itemPicture(key: string): Promise<{ art: mud.AnsiArt; slot: string } | null> {
  if (engineDraws()) {
    try {
      const thing = await mud.bestiaryThing(key);
      if (!thing) return null;
      const { art, says } = await paintThing(clean(thing));
      // The engine's words end with the slot: "Longsword, rusty iron, wielded."
      const slot = says.replace(/\.$/, "").split(", ").pop() ?? "";
      return { art, slot: slot.charAt(0).toUpperCase() + slot.slice(1) };
    } catch {
      // Coupler's painter draws it, below.
    }
  }
  return mud.bestiaryItemArt(key);
}

/** A race's or class's portrait for character creation. */
export async function creationPortrait(kind: "race" | "class", name: string, columns: number, rows: number): Promise<mud.AnsiArt> {
  if (engineDraws()) {
    try {
      return (await paintCreation(kind, name, columns, rows)).art;
    } catch {
      // Coupler's painter draws it, below.
    }
  }
  return mud.portraitPaint(kind, name, columns, rows);
}

/** What the engine is asked to draw for the frames the Fight panel plays (lib/fight.ts `blowFrames`, `slideFrames`). */
function planOf(frames: mud.FightFrame[]): FightPlan {
  if (frames.length === 0) return { still: true };
  if (frames[0].you === undefined) return { slide: true };
  const jolted = (side: "you" | "foe") => frames.some((f) => f[side]?.shift || f[side]?.flash);
  // One frame is reduced motion: no jolt, just the flash.
  return { blow: { hit: jolted("you") ? "you" : "foe", flash: frames.some((f) => f.you?.flash || f.foe?.flash), reduced: frames.length === 1 } };
}

/**
 * The Fight panel's picture, once for each of `frames` (a blow's jolt and
 * flash, a foe sliding in; the last of a slide is the foe in its place),
 * else once standing still. `small` is the phone's strip.
 */
export async function fightPictures(foe: string, you: FaceMoment, theirs: FaceMoment, style: mud.PictureStyle, columns: number, frames: mud.FightFrame[], small: boolean): Promise<mud.AnsiArt[]> {
  if (engineDraws()) {
    try {
      const m = await mud.fightMatchup(foe);
      const now = (x: FaceMoment): FaceNow => ({ mood: x.mood, hurt: x.hurt, effects: x.effects ?? [] });
      const place = m.scene ? await placeOf(m.scene) : null;
      const drawn = await paintFightClip([clean<FaceSitter>(m.you), now(you)], [clean<FaceSitter>(m.foe), now(theirs)], small ? "phone" : "wide", columns, place, style, planOf(frames));
      return drawn.frames;
    } catch {
      // Coupler's painter draws it, below.
    }
  }
  return mud.fightPaint(foe, you, theirs, style, columns, frames, small);
}
