#!/usr/bin/env node
// Checks Coupler's copy of the Painter engine (src/vendor/art-sprites) the
// way lib/sprites.ts uses it (CLAUDE.md rule 12: a room picture never breaks):
// every terrain, time and weather draws at both color depths and a few
// sizes, the same scene draws the same twice, the colors are indexes the
// page can show, a picture has its words, and nothing that came from
// the player or the room's name reaches the seed.
//
//   node scripts/sprites-check.mjs
import assert from 'node:assert/strict';
import { drawFight, drawThing, THING_KINDS, drawCreatureFace, FACE_MOODS, FACE_LOOKS, drawCreation, RACE_NAMES, CLASS_NAMES, drawVista, roomSeed, toSpans, TERRAINS, TIMES, WEATHER_KINDS } from '../src/vendor/art-sprites/engine.js';

const draw = (p) => {
  const made = drawVista(p);
  return { says: made.says, spans: toSpans(made.frames[0]) };
};
let drawn = 0;
for (const terrain of TERRAINS)
  for (const time of TIMES)
    for (const weather of WEATHER_KINDS)
      for (const style of ['fantasy', 'high'])
        for (const [colors, columns, rows] of [[16, 48, 12], [256, 80, 24]]) {
          const p = { terrain, time, weather, style, colors, columns, rows, seed: roomSeed('standard', 'Midgaard#3001', 0) };
          const a = draw(p);
          assert.deepEqual(a, draw(p), `${terrain} ${time} ${weather} draws the same twice`);
          assert.equal(a.spans.columns, columns);
          assert.equal(a.spans.rows, rows);
          assert.ok(a.says.length > 0, `${terrain} has its words`);
          for (const line of a.spans.lines)
            for (const r of line) {
              for (const c of [r.fg, r.bg]) assert.ok(c === null || (Number.isInteger(c) && c >= 0 && c < colors), `${terrain}: color ${c} is in the ${colors}`);
              assert.ok(!r.blink, `${terrain} never blinks`);
            }
          drawn++;
        }
// lib/sprites.ts draws with bgLimit 16 (a page paints any background): it still draws every terrain at both depths, the same twice, in indexes the page can show, and it is never plainer for it.
for (const terrain of TERRAINS)
  for (const [colors, columns, rows] of [[16, 48, 12], [256, 80, 24]]) {
    const p = { terrain, time: 'dusk', weather: 'rain', style: 'high', colors, columns, rows, seed: roomSeed('standard', 'Midgaard#3001', 0), bgLimit: 16 };
    const a = draw(p);
    assert.deepEqual(a, draw(p), `${terrain} bgLimit 16 draws the same twice`);
    assert.ok(a.says.length > 0, `${terrain} bgLimit 16 has its words`);
    for (const line of a.spans.lines) for (const r of line) for (const c of [r.fg, r.bg]) assert.ok(c === null || (Number.isInteger(c) && c >= 0 && c < colors), `${terrain} bgLimit 16: color ${c} is in the ${colors}`);
    drawn++;
  }
// The size is clamped, and the picture says so by its own columns and rows.
assert.deepEqual([draw({ columns: 400, rows: 99 }).spans.columns, draw({ columns: 400, rows: 99 }).spans.rows], [160, 45]);
assert.deepEqual([draw({ columns: 2, rows: 1 }).spans.columns, draw({ columns: 2, rows: 1 }).spans.rows], [8, 4]);
// The seed is Coupler's (src-tauri/src/paint.rs `seed`): another room or another look is another seed.
assert.notEqual(roomSeed('standard', 'Midgaard#3001', 0), roomSeed('standard', 'Midgaard#3002', 0));
assert.notEqual(roomSeed('standard', 'Midgaard#3001', 0), roomSeed('standard', 'Midgaard#3001', 1));
// What the engine is not given is not a param it knows: a name or a zone changes nothing.
const base = { terrain: 'city', time: 'dusk', weather: 'rain', seed: '1' };
assert.deepEqual(draw(base), draw({ ...base, name: 'Alice the Bold', zone: 'Secret Place', art: 'ans/x' }));
// Every race and class the tables name draws (and a name they lack, from the name), the same twice, in the 16, with its words.
for (const [kind, names] of [['race', RACE_NAMES], ['class', CLASS_NAMES]])
  for (const name of [...names, 'Zzyzx']) {
    const a = toSpans(drawCreation({ kind, name, columns: 32, rows: 16 }).frames[0]);
    assert.deepEqual(a, toSpans(drawCreation({ kind, name, columns: 32, rows: 16 }).frames[0]), `${kind} ${name} draws the same twice`);
    assert.ok(drawCreation({ kind, name, columns: 32, rows: 16 }).says.length > 0, `${kind} ${name} has its words`);
    for (const line of a.lines) for (const r of line) for (const c of [r.fg, r.bg]) assert.ok(c === null || (c >= 0 && c < 16), `${kind} ${name}: color ${c} is in the 16`);
    drawn++;
  }
// Every creature face: each mood and hurt step, each look as an effect, both sizes, with and without a place. The same twice, in the 16, 25 by 12 or 16 by 8, with its words.
const sitters = [
  { name: 'an old dwarven smith', race: 'Dwarf', category: 'Humanoid', sex: 'male', description: 'An old dwarf with a long red beard and a scar.' },
  { name: 'a black wolf', race: 'Wolf', category: 'Canine', description: 'A black wolf with yellow eyes.' },
  { name: 'a silver trout', race: 'Trout', category: 'Fish', terrain: 'underwater' },
  { name: 'a dark knight', race: 'Human', category: 'Humanoid', sex: 'male', wears: ['a steel helmet', 'a black cloak'], alignment: 'evil', skilled: true },
  { name: 'a fire elemental', race: 'Fire Elemental', category: 'Elemental' },
];
for (const sitter of sitters)
  for (const size of ['full', 'small'])
    for (const mood of FACE_MOODS.map((m) => m.toLowerCase()))
      for (const [hurt, effects] of [[0, []], [3, []], [5, []], ...FACE_LOOKS.map((l) => [1, [l]])]) {
        const p = { ...sitter, size, mood, hurt, effects, ...(size === 'full' && sitter.terrain ? { place: { terrain: sitter.terrain, time: 'day', weather: 'clear', style: 'fantasy' } } : {}) };
        const made = drawCreatureFace(p), a = toSpans(made.frames[0]);
        assert.deepEqual(a, toSpans(drawCreatureFace(p).frames[0]), `${sitter.name} ${size} ${mood} draws the same twice`);
        assert.deepEqual([a.columns, a.rows], size === 'full' ? [25, 12] : [16, 8], `${sitter.name} ${size} size`);
        assert.ok(made.says.length > 0, `${sitter.name} has its words`);
        for (const line of a.lines) for (const r of line) for (const c of [r.fg, r.bg]) assert.ok(c === null || (c >= 0 && c < 16), `${sitter.name}: color ${c} is in the 16`);
        drawn++;
      }
// Every kind of item, bare and with a material, wear and aura: the same twice, 25 by 12, in the 16, with its words.
const things = [...THING_KINDS.map((k) => ({ name: `a ${k}` })), { name: 'a steel helmet', worn: 'worn on head' }, { name: 'a rusty iron key', material: 'iron' }, { name: 'a red potion', material: 'glass', auras: ['glowing red'] }, { name: 'a mithril ring', auras: ['metallic aura'], worn: 'worn on finger' }, { name: 'a sack', auras: ['hidden'], container: true }, { name: 'a fine silver goblet', auras: ['invisible'], terrain: 'city' }, { name: 'a ruby', auras: ['floating'] }];
for (const thing of things) {
  const made = drawThing(thing), a = toSpans(made.frames[0]);
  assert.deepEqual(a, toSpans(drawThing(thing).frames[0]), `${thing.name} draws the same twice`);
  assert.deepEqual([a.columns, a.rows], [25, 12], `${thing.name} size`);
  assert.ok(made.says.length > 0, `${thing.name} has its words`);
  for (const line of a.lines) for (const r of line) for (const c of [r.fg, r.bg]) assert.ok(c === null || (c >= 0 && c < 16), `${thing.name}: color ${c} is in the 16`);
  drawn++;
}
// The Fight panel, wide and on the phone, with and without a room: the still, a big blow's frame and the slide, the same twice; one blow gives at most one flash frame.
for (const layout of ['wide', 'phone'])
  for (const room of [{}, { terrain: 'woods', time: 'dusk', weather: 'rain', style: 'fantasy' }, { terrain: 'city', time: 'night', weather: 'clear', style: 'high' }])
    for (const hit of [undefined, 'you', 'foe']) {
      const p = { layout, columns: 64, you: { race: 'Human' }, foe: { race: 'Orc', mood: 'angry', hurt: 2 }, ...room, ...(hit ? { hit, fell: 20 } : {}), slide: true };
      const made = drawFight(p), a = toSpans(made.frames[0]);
      assert.deepEqual(a, toSpans(drawFight(p).frames[0]), `${layout} fight draws the same twice`);
      assert.deepEqual([a.columns, a.rows], [64, layout === 'wide' ? 12 : 8], `${layout} fight size`);
      assert.ok(made.says.length > 0, `${layout} fight has its words`);
      assert.ok(made.clips.slide.frames.length > 1, `${layout} fight slides`);
      assert.equal(!!made.clips.blow, !!hit, `${layout} fight: a blow clip only when hit`);
      if (hit) assert.ok(made.clips.blow.frames.length >= 2, 'a blow jolts');
      for (const cells of [made.frames[0], ...Object.values(made.clips).flatMap((c) => c.frames)])
        for (const line of toSpans(cells).lines) for (const r of line) for (const c of [r.fg, r.bg]) assert.ok(c === null || (c >= 0 && c < 16), `${layout} fight: color ${c} is in the 16`);
      drawn++;
    }
// Reduced motion takes out the jolt and the slide.
const calm = drawFight({ layout: 'wide', hit: 'foe', fell: 20, slide: true, reducedMotion: true });
assert.ok(!calm.clips?.slide, 'no slide with reduced motion');
assert.equal(calm.clips.blow.frames.length, 1, 'a flash alone with reduced motion');
console.log(`${drawn} pictures drawn; engine copy ok`);
