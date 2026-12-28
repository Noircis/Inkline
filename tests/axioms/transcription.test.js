// Proposed axioms V1 to V8, V16 of briefs/releve-youtube.md: the pure part of the transcription block.
// They get their final numbers in AXIOMS.md with the interface.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { forAll, Rng, json, anyJson, damage, id, text, note, byId, NASTY } from './gen.js';
import { matchNote } from '../../js/search.js';
import {
  RATE_MIN,
  RATE_MAX,
  REGION_MIN,
  TIME_MAX,
  LANDING_MAX,
  parseYoutube,
  sanitizeTranscription,
  cleanRate,
  addRegion,
  moveEdge,
  labelRegion,
  removeRegion,
  setLoop,
  setRate,
  unusedAudio,
  positionAt,
  loopStep,
} from '../../js/transcription.js';

const VID_CHARS = [...'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_'];
const vid = (r) => r.list(11, 11, () => r.pick(VID_CHARS)).join('');

/** A valid block, as the app makes it. */
function block(r) {
  const b = { id: id(r), type: 'transcription', regions: [] };
  if (r.chance(0.5)) b.src = { kind: 'youtube', vid: vid(r) };
  else if (r.chance(0.8)) b.src = { kind: 'audio', file: id(r), name: 'solo.mp3', size: r.int(1, 1e8) };
  if (r.chance(0.5)) b.title = 'Solo';
  r.list(0, 6, () => {
    const g = addRegion(b, r.int(0, 300000), r.int(0, 300000));
    g.id = `r${b.regions.length}${id(r)}`;
    labelRegion(b, g.id, { name: r.chance(0.5) ? text(r) : '', text: r.chance(0.5) ? text(r, 80) : '' });
  });
  if (b.regions.length && r.chance(0.5)) setLoop(b, r.pick(b.regions).id);
  setRate(b, r.int(5, 40) / 20);
  if (r.chance(0.2)) b.fold = 'closed';
  return b;
}

/** V1 and V2: what is true of every block. */
function check(b) {
  b.regions.forEach((g, i) => {
    assert.ok(Number.isInteger(g.a) && Number.isInteger(g.b));
    assert.ok(g.a >= 0 && !Object.is(g.a, -0) && g.b - g.a >= REGION_MIN && g.b <= TIME_MAX);
    const p = b.regions[i - 1];
    if (p) assert.ok(p.a < g.a || (p.a === g.a && p.b <= g.b), 'sorted');
  });
  assert.equal(new Set(b.regions.map((g) => g.id)).size, b.regions.length);
  if ('loopId' in b) assert.ok(b.regions.some((g) => g.id === b.loopId));
  if ('rate' in b) assert.ok(b.rate >= RATE_MIN && b.rate <= RATE_MAX && b.rate !== 1);
}

test('V1 V2 V3: any series of changes keeps a valid block, and touches one region at a time', () => {
  for (let seed = 0; seed < 300; seed++) {
    const r = new Rng(seed);
    const b = block(r);
    for (let k = 0; k < 30; k++) {
      const before = json(b);
      const target = b.regions.length ? r.pick(b.regions).id : 'none';
      const time = r.pick([r.int(-5000, 400000), r.next() * 300000, -1e12, 1e12]);
      const what = r.int(0, 5);
      let touched = target;
      if (what === 0) touched = addRegion(b, time, r.int(-10, 300000)).id;
      if (what === 1) {
        const edge = r.pick(['a', 'b']);
        const other = edge === 'a' ? 'b' : 'a';
        const was = b.regions.find((g) => g.id === target);
        const fixed = was && was[other];
        moveEdge(b, target, edge, time);
        if (was) assert.equal(was[other], fixed, 'the other end does not move');
      }
      if (what === 2) labelRegion(b, target, { name: text(r), text: text(r) });
      if (what === 3) {
        removeRegion(b, target);
        assert.equal(b.loopId, before.loopId === target ? undefined : before.loopId);
      }
      if (what === 4) setLoop(b, r.pick([target, null, 'unknown']));
      if (what === 5) setRate(b, r.next() * 3);
      check(b);
      const rest = (x) => x.regions.filter((g) => g.id !== touched);
      assert.deepEqual(rest(json(b)), rest(before), `seed ${seed}: another region changed`);
      assert.deepEqual(sanitizeTranscription(b), b, `seed ${seed}: made by the app, so already valid`);
    }
  }
});

test('V3: the speed goes by steps of 0.05, and 1 is absent', () => {
  for (let k = 5; k <= 40; k++) {
    assert.equal(cleanRate(k / 20), k / 20);
    const b = { regions: [] };
    setRate(b, k / 20);
    assert.equal(b.rate, k === 20 ? undefined : k / 20);
  }
  assert.equal(cleanRate(0), RATE_MIN);
  assert.equal(cleanRate(99), RATE_MAX);
});

test('V4: every form of a link gives the same video, anything else is refused', () => {
  forAll('V4 links', vid, (v) => {
    const forms = [
      `https://www.youtube.com/watch?v=${v}`,
      `http://youtube.com/watch?app=desktop&v=${v}&list=PL123&index=2`,
      `https://m.youtube.com/watch?v=${v}#x`,
      `https://music.youtube.com/watch?v=${v}&si=track`,
      `https://youtu.be/${v}?si=AbCdEf`,
      `youtu.be/${v}`,
      `www.youtube.com/shorts/${v}`,
      `https://www.youtube.com/live/${v}?feature=share`,
      `https://www.youtube.com/embed/${v}`,
      `https://www.youtube-nocookie.com/embed/${v}?rel=0`,
      `  Solo de Parker\nhttps://youtu.be/${v}  `,
    ];
    forms.forEach((f) => assert.deepEqual(parseYoutube(f), { vid: v, at: 0 }, f));
    [
      v,
      `https://evil.com/watch?v=${v}`,
      `https://youtube.com.evil.com/watch?v=${v}`,
      `https://youtube.com@evil.com/watch?v=${v}`,
      `https://notyoutube.com/watch?v=${v}`,
      `https://www.youtube.com:8080/watch?v=${v}`,
      `javascript:alert(1)//youtu.be/${v}`,
      `ftp://youtu.be/${v}`,
      `https://www.youtube.com/watch?v=${v}x`,
      `https://www.youtube.com/watch?v=${v.slice(1)}`,
      `https://www.youtube.com/@${v}`,
      `https://www.youtube.com/playlist?list=${v}`,
    ].forEach((f) => assert.equal(parseYoutube(f), null, f));
  });
  const at = (t) => parseYoutube(`https://youtu.be/M7lc1UVf-VE?t=${t}`).at;
  assert.deepEqual(
    ['90', '90s', '1m30s', '1h1m1s', 'x', '-5', ''].map(at),
    [90e3, 90e3, 90e3, 3661e3, 0, 0, 0],
  );
});

test('V4: any text is read without an error, in bounded time', () => {
  forAll(
    'V4 any',
    (r) => r.pick([text(r, 200), `https://youtu.be/${text(r)}`, anyJson(r)]),
    (x) => {
      const v = parseYoutube(x);
      if (v) assert.match(v.vid, /^[\w-]{11}$/);
    },
  );
  const start = performance.now();
  parseYoutube('https://youtu.be/'.repeat(200000));
  parseYoutube('a '.repeat(500000));
  parseYoutube(`https://youtu.be/M7lc1UVf-VE?t=${'1'.repeat(4000)}`);
  assert.ok(performance.now() - start < 1000);
});

const FIELDS = {
  block: 'id type src title rate regions loopId fold',
  src: 'kind vid file name size',
  region: 'id a b name text',
};
const only = (kind, o) =>
  Object.entries(o).forEach(([k, v]) => {
    assert.ok(FIELDS[kind].split(' ').includes(k), `${kind}.${k}`);
    assert.ok(v !== undefined && v !== null && v !== false && v !== '', `${kind}.${k} is empty`);
  });

test('V5 V6: any data gives a valid block, the same the second time', () => {
  const hostile = (r) => ({ ...json(damage(r, block(r), 0.1)), type: 'transcription' });
  forAll('V6 hostile', hostile, (raw) => {
    const b = sanitizeTranscription(raw);
    if (!b) return;
    check(b);
    assert.deepEqual(sanitizeTranscription(b), b);
    assert.deepEqual(json(b), b);
    only('block', b);
    b.regions.forEach((g) => only('region', g));
    if (!b.src) return;
    only('src', b.src);
    if (b.src.kind === 'youtube') assert.match(b.src.vid, /^[\w-]{11}$/);
    else assert.match(b.src.file, /^[a-z0-9]{1,32}$/);
  });
  forAll('V6 valid', block, (b) => assert.deepEqual(sanitizeTranscription(json(b)), b), {
    valid: () => false,
  });
  forAll('V6 anything', anyJson, (raw) => void sanitizeTranscription(raw));
});

test('V6: a wrong source never takes the regions away', () => {
  const regions = [{ id: 'a', a: 0, b: 2000, name: 'Bridge', text: 'x' }];
  for (const bad of [null, 'x', { kind: 'youtube', vid: '"><script>' }, { kind: 'audio', file: '../x' }])
    assert.deepEqual(sanitizeTranscription({ id: 'b', type: 'transcription', src: bad, regions }), {
      id: 'b',
      type: 'transcription',
      regions,
    });
});

test('V6: sizes are limited for the data of others only', () => {
  const regions = Array.from({ length: 900 }, (_, k) => ({
    id: 'r' + k,
    a: k,
    b: k + 900,
    text: 'x'.repeat(900),
  }));
  const raw = { id: 'b', type: 'transcription', regions };
  assert.deepEqual(sanitizeTranscription(raw), raw);
  const cutDown = sanitizeTranscription(raw, { regions: 500, text: 100 });
  assert.equal(cutDown.regions.length, 500);
  assert.equal(cutDown.regions[0].text.length, 100);
});

test('V6: the names and comments of the regions are found by the search', () => {
  const b = { id: 'b', type: 'transcription', title: 'Donna Lee', regions: [] };
  labelRegion(b, addRegion(b, 0, 4000).id, { name: 'Pont', text: 'Débute sur la tierce' });
  const n = { id: 'n', title: '', created: 1, updated: 1, blocks: [b] };
  for (const q of ['donna', 'pont', 'debute tierce']) assert.ok(matchNote(n, q), q);
  assert.ok(!matchNote(n, 'blues'));
});

test('V16: a stored audio file stays as long as a note uses it', () => {
  forAll(
    'V16',
    (r) => {
      const files = r.list(1, 6, () => id(r));
      const notes = byId(r.list(0, 5, () => note(r)));
      Object.values(notes).forEach((n) => {
        if (r.chance(0.7)) n.blocks.push({ ...block(r), src: { kind: 'audio', file: r.pick(files) } });
      });
      return { files, notes };
    },
    ({ files, notes }) => {
      const kept = files.filter((f) => JSON.stringify(notes).includes(`"file":"${f}"`));
      const gone = unusedAudio(files, notes);
      assert.deepEqual([...kept, ...gone].sort(), [...files].sort());
    },
    { valid: (x) => Array.isArray(x.files) && Object.values(x.notes).every((n) => Array.isArray(n.blocks)) },
  );
  assert.deepEqual(unusedAudio(NASTY, {}), NASTY);
});

/**
 * A false player on a false clock: reports its position now and then, takes time to jump, and a last
 * report from before the jump may come after it.
 */
function playLoop(r, region, rate, laps) {
  let now = 0;
  let pos = region.a;
  let landing = null; // when the current jump lands
  let jumpedAt = null;
  let sample = { pos, at: 0, rate, playing: true };
  let late = null; // old report still on its way
  let report = 0;
  let wake = Infinity;
  const jumps = [];
  const step = () => {
    const d = loopStep(region, sample, now, jumpedAt);
    jumpedAt = d.jumpedAt;
    // Timers of a browser are late, never early.
    wake = d.wait === null ? Infinity : now + d.wait + r.int(0, 20);
    if (d.jump === undefined) return;
    jumps.push({ to: d.jump, pos, now });
    late = { at: now + r.int(1, 40), sample: { pos, at: now, rate, playing: true } };
    landing = now + r.int(0, 600);
    pos = d.jump;
  };
  const end = 1e6;
  while (jumps.length < laps && now < end) {
    now++;
    if (landing !== null && now >= landing) {
      landing = null;
      sample = { pos, at: now, rate, playing: true };
      step();
    } else if (landing === null) pos += rate;
    if (late && now >= late.at) {
      if (landing !== null) {
        sample = late.sample;
        step();
      }
      late = null;
    }
    if (now >= report) {
      report = now + r.int(200, 300);
      sample = { pos, at: now, rate, playing: landing === null };
      step();
    }
    if (now >= wake) step();
  }
  return jumps;
}

test('V8: a loop always goes back to its start, once a lap, at most 50 ms after its end', () => {
  for (let seed = 0; seed < 300; seed++) {
    const r = new Rng(seed);
    const a = r.int(0, 200000);
    const region = { id: 'x', a, b: a + r.int(REGION_MIN, 8000) };
    const rate = r.int(5, 40) / 20;
    const jumps = playLoop(r, region, rate, 6);
    assert.equal(jumps.length, 6, `seed ${seed}: the loop stopped`);
    jumps.forEach((j) => {
      assert.equal(j.to, region.a);
      const lateBy = (j.pos - region.b) / rate;
      assert.ok(lateBy > -2 && lateBy <= 50, `seed ${seed}: ${lateBy} ms after the end`);
    });
  }
});

test('V8: paused, nothing jumps; a jump that never lands is asked again', () => {
  const region = { id: 'x', a: 1000, b: 3000 };
  const s = { pos: 3500, at: 0, rate: 1, playing: false };
  assert.equal(positionAt(s, 500), 3500);
  assert.equal(loopStep(region, s, 500, null).jump, undefined);
  const lost = { ...s, playing: true };
  const first = loopStep(region, lost, 0, null);
  assert.equal(first.jump, 1000);
  const wait = loopStep(region, lost, 10, first.jumpedAt);
  assert.deepEqual([wait.jump, wait.wait], [undefined, LANDING_MAX - 10]);
  assert.equal(loopStep(region, lost, LANDING_MAX, wait.jumpedAt).jump, 1000);
});
