// Axiom A35: what comes from the YouTube player is checked, what goes to it is only the video. See AXIOMS.md.
import test from 'node:test';
import assert from 'node:assert/strict';
import { forAll } from './gen.js';
import { landed, playerUrl, readReport, YT_HOST } from '../../js/youtube.js';
import { loopStep, positionAt, TIME_MAX } from '../../js/transcription.js';

const ODD = [null, NaN, Infinity, -1, 0, 1, 2, 99, 1e300, '1', '<b>', true, [], {}, 'x'.repeat(500)];
const info = (r) => {
  const out = {};
  for (const k of ['playerState', 'currentTime', 'duration', 'playbackRate', 'videoData'])
    if (r.chance(0.7)) out[k] = r.pick(ODD);
  if (r.chance(0.3)) out.videoData = { title: r.pick(ODD) };
  return out;
};

test('A35: any message is read without an error, and gives only bounded values', () => {
  forAll(
    'A35 messages',
    (r) => {
      const event = r.pick([
        'infoDelivery',
        'initialDelivery',
        'onStateChange',
        'onError',
        'onReady',
        5,
        null,
      ]);
      const text = JSON.stringify({ event, info: r.chance(0.7) ? info(r) : r.pick(ODD) });
      return r.pick([text, text, text, text.slice(0, 9), r.pick(ODD)]);
    },
    (data) => {
      const m = readReport(data);
      if (!m) return;
      const known = ['error', 'state', 'pos', 'dur', 'rate', 'title'];
      assert.ok(Object.keys(m).every((k) => known.includes(k)));
      if ('state' in m) assert.ok([-1, 0, 1, 2, 3, 5].includes(m.state));
      if ('pos' in m) assert.ok(m.pos >= 0 && m.pos <= TIME_MAX);
      if ('dur' in m) assert.ok(m.dur > 0 && m.dur <= TIME_MAX);
      if ('rate' in m) assert.ok(m.rate >= 0.1 && m.rate <= 4);
      if ('error' in m) assert.ok(Number.isFinite(m.error));
      if ('title' in m) assert.ok(typeof m.title === 'string' && m.title.length <= 200);
    },
  );
  assert.equal(readReport('x'.repeat(300000)), null);
});

test('A35: the address holds the video and the site, nothing else, always at the same place', () => {
  const url = new URL(playerUrl('dQw4w9WgXcQ', 'https://a.example', 'fr'));
  assert.equal(url.origin, YT_HOST);
  assert.equal(url.pathname, '/embed/dQw4w9WgXcQ');
  assert.deepEqual([...url.searchParams.keys()].sort(), [
    'enablejsapi',
    'fs',
    'hl',
    'origin',
    'playsinline',
    'rel',
  ]);
  assert.equal(new URL(playerUrl('../../x?y#', 'https://a.example', 'fr')).origin, YT_HOST);
});

test('A31: with late reports, a loop of a video jumps once a lap', () => {
  const g = { id: 'a', a: 10000, b: 11000 };
  // The player: a true position, told every 250 ms, 80 ms late; a jump takes 120 ms.
  let pos = 10000;
  let jumpAt = null;
  let aim = null;
  let jumpedAt = null;
  let known = { pos: 10000, at: 0, rate: 1, playing: true };
  const sent = [];
  let jumps = 0;
  let last = 0;
  for (let now = 0; now < 20000; now += 10) {
    if (jumpAt !== null && now >= jumpAt) {
      pos = g.a;
      jumpAt = null;
    } else pos += 10;
    if (now % 250 === 0) sent.push({ pos, on: now + 80 });
    if (sent[0]?.on <= now) {
      const r = sent.shift();
      if (landed(aim, r.pos, now, 1)) {
        aim = null;
        known = { pos: r.pos, at: now, rate: 1, playing: true };
      }
    }
    const next = loopStep(g, { ...known, playing: !aim }, now, jumpedAt);
    jumpedAt = next.jumpedAt;
    if (next.jump === undefined) continue;
    assert.ok(now - last > 900, `two jumps in ${now - last} ms`);
    last = now;
    jumps++;
    jumpAt = now + 120;
    aim = { pos: g.a, at: now };
    known = { ...known, pos: g.a, at: now };
  }
  assert.ok(jumps >= 14 && jumps <= 20, `${jumps} laps`);
  assert.ok(positionAt(known, 20000) >= 0);
});
