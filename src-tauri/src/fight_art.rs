//! **The Fight panel's picture** by Coupler's painter: the room the
//! fight is in, as its picture shows it, across the panel's width and a
//! shade darker, with the two fighters standing in it: the player on
//! the left, mirrored to face right, the foe on the right. Each is drawn
//! by `face.rs` as it is now (its mood, its hurt, what's on it) on a
//! clear canvas, so both stand in the one place and its light falls on
//! both (`figure.rs`). An animal foe's back runs off the right edge.
//! Pure and unit-tested. All ART is Coupler's painter's first
//! (CLAUDE.md rule 11).
//!
//! The panel's words (the names, the bars, the clock) are the
//! frontend's (`FightPanel.tsx`), in bands of their own: no text sits on
//! the picture.
//!
//! On the phone's Fight strip it's painted small (`Size::Small`): the
//! room eight rows tall across the strip, the two faces drawn at 16 by
//! 8 cells (`face.rs`'s small faces, never the big ones scaled) at its
//! two ends; the strip's words cover the middle.
//!
//! Its moments are frames painted in one go (`frames`): a big blow jolts
//! the one hit a cell away from the other and flashes it once, a new foe
//! slides in from the right a cell at a time. The frontend plays them
//! and keeps to its own limits (a flash at most once a blow, never more
//! than three a second, no jolt or slide with reduced motion).

use crate::ansi_art::Art;
use crate::face::{self, Moment, Sitter, Size};
use crate::figure::{self, lighter, CLEAR};
use crate::paint::{Colors, Scene, Style};
use crate::painter::*;
use serde::Deserialize;

/// The fewest columns: the two faces side by side, overlapping in the
/// middle where the panel is narrower than both (the foe in front).
pub const LEAST_COLUMNS: usize = 40;
/// The most: the stage's width.
const MOST_COLUMNS: usize = 160;

/// The fewest columns at a size: small, both faces whole.
fn least(size: Size) -> usize {
    match size {
        Size::Full => LEAST_COLUMNS,
        Size::Small => 2 * size.cells().0,
    }
}

/// Both fighters, as they are now.
pub struct Fighters<'a> {
    pub you: (&'a Sitter, &'a Moment),
    pub foe: (&'a Sitter, &'a Moment),
}

/// Where a fighter stands in a frame, in cells from its place (the
/// player's at the left edge, the foe's at the right; more is further
/// right), and whether it flashes.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct Pose {
    pub shift: i32,
    pub flash: bool,
}

/// One frame: the two fighters' poses.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Deserialize)]
#[serde(default)]
pub struct Frame {
    pub you: Pose,
    pub foe: Pose,
}

/// Who is fighting and where, as facts for the Painter engine to draw
/// (lib/painting.ts): the player, the foe, and the room they are in.
#[derive(serde::Serialize)]
pub struct Matchup {
    pub you: face::Sitter,
    pub foe: face::Sitter,
    pub scene: Option<Scene>,
}

/// The picture, `columns` wide and a face of `size` tall, both standing
/// still. Without a room (not yet known), a plain dark ground.
#[cfg(test)]
pub fn paint(scene: Option<&Scene>, style: Style, fighters: &Fighters, columns: usize, size: Size) -> Art {
    frames(scene, style, fighters, columns, &[Frame::default()], size, Colors::Sixteen).remove(0)
}

/// The picture once for each frame, the room and the faces painted once
/// for them all. No frames, one still.
pub fn frames(scene: Option<&Scene>, style: Style, fighters: &Fighters, columns: usize, frames: &[Frame], size: Size, colors: Colors) -> Vec<Art> {
    let columns = columns.clamp(least(size), MOST_COLUMNS);
    let (face_columns, rows) = size.cells();
    let (room, light) = match scene {
        Some(scene) => {
            let (c, light) = figure::room(scene, style, columns, rows);
            (c, Some(light))
        }
        None => {
            let mut c = Canvas::new(columns, rows);
            c.gradient(0, c.h, &[BLACK, BLACK, DARKGRAY]);
            (c, None)
        }
    };
    let you = face::standing(fighters.you.0, fighters.you.1, size).mirrored();
    let foe = face::standing(fighters.foe.0, fighters.foe.1, size);
    let (you_lit, foe_lit) = (flashed(&you), flashed(&foe));
    let still = [Frame::default()];
    let frames = if frames.is_empty() { &still[..] } else { frames };
    frames
        .iter()
        .map(|frame| {
            let mut canvas = room.clone();
            canvas.stamp(if frame.you.flash { &you_lit } else { &you }, frame.you.shift, CLEAR);
            canvas.stamp(if frame.foe.flash { &foe_lit } else { &foe }, (columns - face_columns) as i32 + frame.foe.shift, CLEAR);
            if let Some(light) = &light {
                figure::light(&mut canvas, light);
            }
            canvas.art_in(colors)
        })
        .collect()
}

/// A fighter in the flash of a blow: every pixel a shade lighter, and
/// giving its own light, so neither the rim nor the night touches it.
fn flashed(figure: &Canvas) -> Canvas {
    let mut lit = figure.clone();
    for y in 0..lit.h {
        for x in 0..lit.w {
            let c = lit.get(x, y);
            if c != CLEAR {
                let part = lit.part(x, y);
                lit.put(x, y, lighter(c), true, part);
            }
        }
    }
    lit
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::face::{Mood, SIZE, SMALL};

    fn person(name: &str, race: &str) -> Sitter {
        face::player(name, Some(race))
    }

    fn scene(terrain: &str) -> Scene {
        Scene { world: "test".into(), room: "1".into(), terrain: terrain.into(), ..Scene::default() }
    }

    #[test]
    fn two_faces_in_the_room_at_any_width() {
        let (you, foe) = (person("Ada", "Human"), face::sitter_named("a large wolf"));
        let (calm, angry) = (Moment::default(), Moment { mood: Mood::Angry, hurt: 2, ..Moment::default() });
        let font = crate::ansi_art::CP437;
        for columns in [10, 50, 64, 73, 200] {
            let art = paint(Some(&scene("woods")), Style::Fantasy, &Fighters { you: (&you, &calm), foe: (&foe, &angry) }, columns, Size::Full);
            assert_eq!(art.columns, columns.clamp(LEAST_COLUMNS, 160));
            assert_eq!((art.rows, art.lines.len()), (SIZE.1, SIZE.1));
            assert!(art.lines.iter().flatten().all(|s| s.text.chars().all(|c| font.contains(c))));
        }
    }

    #[test]
    fn the_player_faces_the_foe() {
        let you = person("Ada", "Human");
        let calm = Moment::default();
        let alone = face::standing(&you, &calm, Size::Full);
        let mirrored = alone.mirrored();
        // The same face, left for right.
        for y in 0..alone.h {
            for x in 0..alone.w {
                assert_eq!(alone.get(x, y), mirrored.get(alone.w - 1 - x, y));
            }
        }
        // Laid on the place, the foe's side is the foe's.
        let foe = face::sitter_named("a goblin");
        let art = paint(None, Style::Fantasy, &Fighters { you: (&you, &calm), foe: (&foe, &calm) }, 64, Size::Full);
        let only_you = paint(None, Style::Fantasy, &Fighters { you: (&you, &calm), foe: (&you, &calm) }, 64, Size::Full);
        assert_eq!(art.lines.len(), only_you.lines.len());
        assert_ne!(art, only_you);
    }

    #[test]
    fn hurt_and_mood_change_the_picture() {
        let (you, foe) = (person("Ada", "Elf"), face::sitter_named("an orc"));
        let calm = Moment::default();
        let at = |m: &Moment| paint(Some(&scene("plains")), Style::Fantasy, &Fighters { you: (&you, &calm), foe: (&foe, m) }, 60, Size::Full);
        let fresh = at(&calm);
        assert_ne!(fresh, at(&Moment { hurt: 4, ..Moment::default() }));
        assert_ne!(fresh, at(&Moment { mood: Mood::Dead, ..Moment::default() }));
        // The same moment, the same picture.
        assert_eq!(fresh, at(&calm));
    }

    #[test]
    fn frames_jolt_flash_and_slide() {
        let (you, foe) = (person("Ada", "Human"), face::sitter_named("a large wolf"));
        let calm = Moment::default();
        let fighters = Fighters { you: (&you, &calm), foe: (&foe, &calm) };
        let room = scene("woods");
        let still = paint(Some(&room), Style::Fantasy, &fighters, 64, Size::Full);
        // No frames is the one still.
        assert_eq!(frames(Some(&room), Style::Fantasy, &fighters, 64, &[], Size::Full, Colors::Sixteen), vec![still.clone()]);
        let hit = |you: Pose, foe: Pose| frames(Some(&room), Style::Fantasy, &fighters, 64, &[Frame { you, foe }], Size::Full, Colors::Sixteen).remove(0);
        let jolted = hit(Pose::default(), Pose { shift: 1, flash: false });
        let flashed = hit(Pose { shift: 0, flash: true }, Pose::default());
        assert_ne!(jolted, still);
        assert_ne!(flashed, still);
        // A flash only lightens: the same picture's size, in the font and the 16 colors.
        assert_eq!((flashed.rows, flashed.columns), (still.rows, still.columns));
        // Slid all the way out, the foe's gone: the same as no foe at all.
        let gone = hit(Pose::default(), Pose { shift: SIZE.0 as i32, flash: false });
        let alone = {
            let none = Sitter { name: "nothing".into(), ..Sitter::default() };
            let f = Fighters { you: (&you, &calm), foe: (&none, &calm) };
            frames(Some(&room), Style::Fantasy, &f, 64, &[Frame { foe: Pose { shift: SIZE.0 as i32, flash: false }, ..Frame::default() }], Size::Full, Colors::Sixteen).remove(0)
        };
        assert_eq!(gone, alone);
        // Each frame its own picture, in order.
        let slide: Vec<Frame> = (0..=4).rev().map(|shift| Frame { foe: Pose { shift, flash: false }, ..Frame::default() }).collect();
        let played = frames(Some(&room), Style::Fantasy, &fighters, 64, &slide, Size::Full, Colors::Sixteen);
        assert_eq!(played.len(), 5);
        assert_eq!(played[4], still);
        assert_ne!(played[0], played[4]);
    }

    #[test]
    fn the_room_behind_is_in_the_games_colors() {
        let (you, foe) = (person("Ada", "Human"), face::sitter_named("a goblin"));
        let calm = Moment::default();
        let fighters = Fighters { you: (&you, &calm), foe: (&foe, &calm) };
        let dusk = Scene { time: Some("dusk".into()), ..scene("plains") };
        let colors_in = |colors| -> std::collections::HashSet<(u8, u8, u8)> {
            frames(Some(&dusk), Style::Fantasy, &fighters, 64, &[], Size::Full, colors)[0]
                .lines
                .iter()
                .flatten()
                .flat_map(|s| [s.style.fg, s.style.bg])
                .filter_map(|c| match c {
                    Some(crate::ansi::Color::Rgb { r, g, b }) => Some((r, g, b)),
                    _ => None,
                })
                .collect()
        };
        assert!(colors_in(Colors::Sixteen).is_empty());
        // The sky's gradient, stepped back behind the two: many colors between the 16.
        let between = colors_in(Colors::True).len();
        assert!(between > 8, "{between}");
    }

    #[test]
    fn small_on_the_phones_strip() {
        let (you, foe) = (person("Ada", "Human"), face::sitter_named("a large wolf"));
        let calm = Moment::default();
        let fighters = Fighters { you: (&you, &calm), foe: (&foe, &calm) };
        let font = crate::ansi_art::CP437;
        for columns in [10, 48, 96] {
            let art = paint(Some(&scene("woods")), Style::Fantasy, &fighters, columns, Size::Small);
            assert_eq!(art.columns, columns.max(2 * SMALL.0));
            assert_eq!((art.rows, art.lines.len()), (SMALL.1, SMALL.1));
            assert!(art.lines.iter().flatten().all(|s| s.text.chars().all(|c| font.contains(c))));
        }
        // Not the big picture cut down: its own.
        let big = paint(Some(&scene("woods")), Style::Fantasy, &fighters, 48, Size::Full);
        let small = paint(Some(&scene("woods")), Style::Fantasy, &fighters, 48, Size::Small);
        assert_ne!(big.lines[..SMALL.1], small.lines[..]);
        // The moments show at this size too.
        let at = |m: &Moment| paint(Some(&scene("plains")), Style::Fantasy, &Fighters { you: (&you, &calm), foe: (&foe, m) }, 48, Size::Small);
        let fresh = at(&calm);
        assert_ne!(fresh, at(&Moment { hurt: 4, ..Moment::default() }));
        assert_ne!(fresh, at(&Moment { mood: Mood::Dead, ..Moment::default() }));
        let slide: Vec<Frame> = (0..SMALL.0 as i32).rev().map(|shift| Frame { foe: Pose { shift, flash: false }, ..Frame::default() }).collect();
        let played = frames(Some(&scene("plains")), Style::Fantasy, &fighters, 48, &slide, Size::Small, Colors::Sixteen);
        assert_eq!(played.last(), Some(&at(&calm)));
        assert_ne!(played[0], at(&calm));
    }

    #[test]
    fn a_name_alone_gives_its_race() {
        let wolf = face::sitter_named("a large wolf");
        assert_eq!(wolf.race.as_deref(), Some("Wolf"));
        assert_eq!(face::sitter_named("Grumble the merchant").race, None);
        assert_eq!(face::player("Ada", Some("Human")).category.as_deref(), Some("Humanoid"));
    }

    /// Writes a sheet of fights as a PPM to `OUT` to look at while
    /// tuning: a few fighters in a few rooms, fresh, then hurt, then the
    /// end. `OUT=/tmp/fight.ppm cargo test fight_art -- --ignored`.
    #[test]
    #[ignore]
    fn show() {
        let out = std::env::var("OUT").unwrap_or_else(|_| "fight.ppm".into());
        let colors = match std::env::var("COLORS").as_deref() {
            Ok("256") => Colors::More,
            Ok("true") => Colors::True,
            _ => Colors::Sixteen,
        };
        let fights = [
            ("Human", "a large wolf", "woods", Some("day")),
            ("Elf", "an orc", "hills", Some("dusk")),
            ("Dwarf", "a giant spider", "cave", None),
            ("Halfling", "a city guard", "city", Some("night")),
            ("Human", "a black bear", "mountains", Some("day")),
            ("Gnome", "a skeleton", "stone", None),
        ];
        let mut arts = Vec::new();
        for (race, foe, terrain, time) in fights {
            let you = face::player("Ada", Some(race));
            let foe = face::sitter_named(foe);
            let scene = Scene { time: time.map(str::to_string), ..scene(terrain) };
            for (mine, theirs) in [
                (Moment { mood: Mood::Angry, ..Moment::default() }, Moment { mood: Mood::Angry, ..Moment::default() }),
                (Moment { mood: Mood::Angry, hurt: 2, ..Moment::default() }, Moment { mood: Mood::Pain, hurt: 4, ..Moment::default() }),
                (Moment { hurt: 2, ..Moment::default() }, Moment { mood: Mood::Dead, hurt: 5, ..Moment::default() }),
            ] {
                arts.push(frames(Some(&scene), Style::Fantasy, &Fighters { you: (&you, &mine), foe: (&foe, &theirs) }, 72, &[], Size::Full, colors).remove(0));
            }
        }
        face::look::sheet(&arts, 3, &out);
    }

    /// The same fights as the phone's strip paints them, small.
    /// `OUT=/tmp/strip.ppm cargo test fight_art::tests::show_small -- --ignored`.
    #[test]
    #[ignore]
    fn show_small() {
        let out = std::env::var("OUT").unwrap_or_else(|_| "strip.ppm".into());
        let mut arts = Vec::new();
        for (race, foe, terrain) in [("Human", "a large wolf", "woods"), ("Elf", "an orc", "hills"), ("Dwarf", "a giant spider", "cave"), ("Halfling", "a city guard", "city"), ("Gnome", "a skeleton", "stone"), ("Human", "a fire elemental", "rocky")] {
            let you = face::player("Ada", Some(race));
            let foe = face::sitter_named(foe);
            for (mine, theirs) in [
                (Moment { mood: Mood::Angry, ..Moment::default() }, Moment { mood: Mood::Angry, ..Moment::default() }),
                (Moment { mood: Mood::Angry, hurt: 2, ..Moment::default() }, Moment { mood: Mood::Pain, hurt: 4, ..Moment::default() }),
                (Moment { hurt: 2, ..Moment::default() }, Moment { mood: Mood::Dead, hurt: 5, ..Moment::default() }),
            ] {
                arts.push(paint(Some(&scene(terrain)), Style::Fantasy, &Fighters { you: (&you, &mine), foe: (&foe, &theirs) }, 48, Size::Small));
            }
        }
        face::look::sheet(&arts, 3, &out);
    }
}

#[cfg(test)]
mod export {
    use super::*;
    use crate::ansi::Color;
    use crate::face::Mood;
    use serde_json::{json, Value};

    fn rows(art: &Art) -> Vec<Vec<String>> {
        let idx = |c: Option<Color>| match c {
            Some(Color::Index { index }) => i32::from(index),
            _ => -1,
        };
        art.lines.iter().map(|l| l.iter().flat_map(|s| s.text.chars().map(move |ch| format!("{ch},{},{}", idx(s.style.fg), idx(s.style.bg)))).collect()).collect()
    }

    /// Writes `fight.json` (B5, `docs/coupler-handoff.md`) into `OUT` (default
    /// `../painter-data`): `cargo test --lib fight_art::export -- --ignored`. The fighters
    /// are synthetic: a player of a made-up name and a foe known by its name alone.
    #[test]
    #[ignore]
    fn painter_data() {
        let out = std::path::PathBuf::from(std::env::var("OUT").unwrap_or_else(|_| "../painter-data".into()));
        std::fs::create_dir_all(&out).unwrap();
        let you = face::player("Ada", Some("Human"));
        let foe = face::sitter_named("a large wolf");
        let (calm, angry) = (Moment::default(), Moment { mood: Mood::Angry, hurt: 2, ..Moment::default() });
        let scene = Scene { world: "test".into(), room: "1".into(), terrain: "woods".into(), time: Some("day".into()), ..Scene::default() };
        let fighters = Fighters { you: (&you, &calm), foe: (&foe, &angry) };
        let one = |f: Frame, size: Size, columns: usize| rows(&frames(Some(&scene), Style::Fantasy, &fighters, columns, &[f], size, Colors::Sixteen).remove(0));
        let blow: Vec<Value> = [("still", Frame::default()), ("foe hit, flash", Frame { foe: Pose { shift: 1, flash: true }, ..Frame::default() }), ("foe hit, jolt alone", Frame { foe: Pose { shift: 1, flash: false }, ..Frame::default() }), ("you hit, flash", Frame { you: Pose { shift: -1, flash: true }, ..Frame::default() })]
            .into_iter()
            .map(|(n, f)| json!({ "frame": n, "you": f.you.shift, "youFlash": f.you.flash, "foe": f.foe.shift, "foeFlash": f.foe.flash, "picture": one(f, Size::Full, 64) }))
            .collect();
        let slide: Vec<Value> = [24, 12, 0].iter().map(|&s| json!({ "foeShift": s, "picture": one(Frame { foe: Pose { shift: s, flash: false }, ..Frame::default() }, Size::Full, 64) })).collect();
        let doc = json!({
            "source": "fight_art.rs and lib/fight.ts; CoffeeMUD 720aec6 (2026-10-03, 5.11.0.4)", "made": "2026-10-29",
            "layout": {
                "columns": { "least": { "full": LEAST_COLUMNS, "small": 2 * face::SMALL.0 }, "most": MOST_COLUMNS, "note": "the panel's width, clamped" },
                "faceCells": { "full": [face::SIZE.0, face::SIZE.1], "small": [face::SMALL.0, face::SMALL.1] },
                "room": "figure::room at columns by face rows, the room's own look (scene.look), a shade darker (recede); with no room: a gradient [black, black, darkgray] top to bottom",
                "you": "the player's standing face, mirrored left for right, stamped at x = you.shift (left edge); narrower than both faces the two overlap in the middle, the foe in front",
                "foe": "the foe's standing face, stamped at x = columns - faceColumns + foe.shift (right edge)",
                "light": "after both are stamped, figure::light on the whole picture (rim light by day, dimming at night)",
                "words": "names, bars, clock are the frontend's, in bands of their own; no text on the picture",
                "phone": "a strip of eight rows: the room 8 rows tall, the two small faces at its ends, the words between; four rows of words with pictures off",
                "mirror": "Canvas::mirrored: each row reversed; the part and the lit flag go with the pixel",
            },
            "flash": "flashed(): every non-clear pixel of that fighter becomes lighter(color) and gives its own light (lit), so neither the rim nor the night touches it; the same part",
            "frames": {
                "type": "each Frame is { you: Pose, foe: Pose }, Pose = { shift: cells, flash: bool }; the room and the faces are drawn once for all frames; no frames means one still",
                "bigBlow": "a fall of health of BIG_HIT (15) out of 100 at once jolts and flashes the one hit",
                "blow": "frame 1: the one hit shifted a cell back from the other (you -1, foe +1) and flashed (when the flash is allowed); frame 2 (not with reduced motion): the jolt alone, no flash; BLOW_MS = 100 each",
                "slide": "a new foe slides in from the right, one cell a frame: foe.shift = width - 1 down to 0, where width is 25 (small 16); SLIDE_MS = 24 each; the last frame is the foe in place; when slid fully out (shift = width) the foe is gone",
                "examples": { "blow": blow, "slide": slide },
            },
            "limits": {
                "flashAtMostOncePerBlow": true, "neverMoreThanThreePerSecond": "flashes no closer than FLASH_GAP_MS = 334 ms",
                "reducedMotion": "no jolt and no slide; a blow gives the flash alone (if allowed) or nothing: blowFrames(you, foe, flash, reduced) returns [] when reduced and not flash; slideFrames(reduced) returns []",
                "forPainter": "take `reduced: boolean` as a param of the recipe, so a reduced clip is a still or a flash alone, since Coupler cannot post-filter a clip",
            },
        });
        std::fs::write(out.join("fight.json"), serde_json::to_string_pretty(&doc).unwrap() + "\n").unwrap();
    }
}
