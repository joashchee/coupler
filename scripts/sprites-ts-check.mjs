#!/usr/bin/env node
// Checks lib/sprites.ts itself (not only the engine, scripts/sprites-check.mjs):
// it is transpiled with the engine's glob pointed at the vendored copy and
// run for the faces, items, portraits and the Fight in the 16, the 256 and true
// color (CLAUDE.md rule 12: a picture never breaks). Writes to a temp folder.
//
//   node scripts/sprites-ts-check.mjs
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import ts from 'typescript';

const root = resolve(import.meta.dirname, '..');
const out = mkdtempSync(join(tmpdir(), 'sprites-ts-'));
const engineUrl = pathToFileURL(join(root, 'src/vendor/art-sprites/engine.js')).href;
const compile = (file, patch = (s) => s) => ts.transpileModule(patch(readFileSync(join(root, file), 'utf8')), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
mkdirSync(join(out, 'lib'), { recursive: true });
// palette.ts listens for Tauri events; the check sets the depth through a stand-in.
writeFileSync(join(out, 'lib/palette.js'), 'let now = "16"; export const palette = () => now; export const setPalette = (p) => { now = p; };\n');
writeFileSync(join(out, 'lib/sprites.js'), compile('src/lib/sprites.ts', (s) => s.replace('import.meta.glob("../vendor/art-sprites/engine.js")', `{ "engine": () => import(${JSON.stringify(engineUrl)}) }`)).replace('"./palette"', '"./palette.js"'));
const { paintFace, paintThing, paintCreation, paintFightClip, paintRoom, deepen } = await import(pathToFileURL(join(out, 'lib/sprites.js')).href);
const { setPalette } = await import(pathToFileURL(join(out, 'lib/palette.js')).href);

const sitter = { name: 'a black wolf', race: 'Wolf', category: 'Canine', description: 'A black wolf with yellow eyes.', terrain: 'woods' };
const hurt = { mood: 'angry', hurt: 3, effects: ['Poison'] };
const place = { terrain: 'woods', time: 'dusk', weather: 'rain' };
const colorOk = (c, depth) => c === undefined || (c.kind === 'index' ? c.index < (depth === '16' ? 16 : 256) : depth === 'true' && [c.r, c.g, c.b].every((v) => v >= 0 && v <= 255));
const sound = (art, columns, rows, depth, what) => {
  assert.equal(art.columns, columns, `${what} columns`);
  assert.equal(art.rows, rows, `${what} rows`);
  assert.equal(art.lines.length, rows, `${what} lines`);
  for (const line of art.lines) {
    assert.equal(line.reduce((n, r) => n + [...r.text].length, 0) <= columns, true, `${what} line fits`);
    for (const r of line) { assert.ok(colorOk(r.fg, depth) && colorOk(r.bg, depth), `${what}: colors in ${depth}`); assert.ok(!/[░▒▓]/.test(r.text) || depth === '16', `${what}: no shade glyphs left at ${depth}`); }
  }
};
let n = 0;
for (const depth of ['16', '256', 'true']) {
  setPalette(depth);
  const a = await paintFace(sitter, hurt, 'full');
  sound(a.art, 25, 12, depth, `face ${depth}`);
  assert.deepEqual(a, await paintFace(sitter, hurt, 'full'), 'a face draws the same twice');
  sound((await paintFace(sitter, hurt, 'small')).art, 16, 8, depth, `small face ${depth}`);
  const t = await paintThing({ name: 'a rusty iron longsword', terrain: 'woods', auras: ['glowing'] });
  sound(t.art, 25, 12, depth, `item ${depth}`);
  assert.match(t.says, /wielded\.$/i, 'an item says its slot last');
  for (const [kind, name] of [['race', 'Elf'], ['class', 'Mage'], ['race', 'Zzyzx']]) sound((await paintCreation(kind, name, 32, 16)).art, 32, 16, depth, `${kind} ${name} ${depth}`);
  for (const layout of ['wide', 'phone']) {
    const you = [{ ...sitter, name: 'you', race: 'Human', category: 'Humanoid' }, { mood: 'calm', hurt: 0, effects: [] }];
    const foe = [sitter, hurt];
    const still = await paintFightClip(you, foe, layout, 80, place, 'fantasy', { still: true });
    assert.equal(still.frames.length, 1);
    sound(still.frames[0], 80, layout === 'wide' ? 12 : 8, depth, `fight ${layout} ${depth}`);
    const slide = await paintFightClip(you, foe, layout, 80, place, 'fantasy', { slide: true });
    assert.ok(slide.frames.length > 2, 'a slide has steps');
    slide.frames.forEach((f) => sound(f, 80, layout === 'wide' ? 12 : 8, depth, 'slide'));
    assert.deepEqual(slide.frames.at(-1), still.frames[0], 'a slide ends with the foe in its place');
    const blow = await paintFightClip(you, foe, layout, 80, place, 'fantasy', { blow: { hit: 'foe', flash: true, reduced: false } });
    assert.equal(blow.frames.length, 2, 'a blow is a flash then a jolt');
    assert.notDeepEqual(blow.frames[0], still.frames[0], 'a blow shows');
    const reduced = await paintFightClip(you, foe, layout, 80, place, 'fantasy', { blow: { hit: 'you', flash: true, reduced: true } });
    assert.equal(reduced.frames.length, 1, 'reduced motion flashes once');
    assert.equal((await paintFightClip(you, foe, layout, 80, null, 'fantasy', { still: true })).frames.length, 1, 'no room draws a gradient');
    n++;
  }
  const room = await paintRoom({ world: 'standard', room: 'Midgaard#3001', name: '', zone: '', terrain: 'woods', weather: 'rain', time: 'dusk', arc: null, look: 0 }, 'fantasy', 80, 24);
  sound(room.art, 80, 24, depth === 'true' ? '256' : depth, `room ${depth}`);
}
// True color is exact where the 256 and the 16 can only be near: blends become RGB.
setPalette('true');
// The depth step on blends the engine's own pictures (bgLimit 16) no longer hold: ▒ of red over black is a solid 256 color and an exact RGB.
const { Cells } = await import(pathToFileURL(join(root, 'src/vendor/art-sprites/cells.js')).href);
const blend = new Cells(3, 1).set(0, 0, { ch: 0x2592, fg: 1, bg: 0 }).set(1, 0, { ch: 0x2580, fg: 15, bg: 4 });
const rgbs = (art) => art.lines[0].filter((r) => r.bg?.kind === 'rgb');
assert.match(JSON.stringify(await deepen(blend, '16')), /▒/, 'the 16 keeps a blend as it was drawn');
const two = await deepen(blend, '256');
assert.ok(!/[░▒▓]/.test(JSON.stringify(two)) && two.lines[0][0].bg.index > 15, 'the 256 turns a blend into a solid 256 color');
const tru = await deepen(blend, 'true');
assert.deepEqual(rgbs(tru).map((r) => [r.bg.r, r.bg.g, r.bg.b]), [[0x55, 0, 0]], 'true color is the blend exactly (a quarter-shade of red, half of aa0000)');
assert.equal(tru.lines[0].map((r) => r.text).join(''), ' ▀', 'true color keeps half blocks and drops trailing empty cells');
console.log(`lib/sprites.ts ok: ${n} fights, three depths`);
