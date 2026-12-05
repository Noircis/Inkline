// Click on playback of a block (2.33). Run: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sanitizeClick, clickOf, setClick, toggleBeat, clickPlayOptions } from '../js/block-click.js';
import { sanitizeBlock } from '../js/sanitize.js';

const staff = (more = {}) => ({
  id: 's',
  type: 'staff',
  clef: 'rhythm',
  time: '4/4',
  tempo: 100,
  items: [],
  ...more,
});

test('defaults: off, every beat, accent, count-in; nothing stored', () => {
  const b = staff();
  assert.deepEqual(clickOf(b), { on: false, beats: [true, true, true, true], accent: true, countIn: true });
  assert.deepEqual(clickPlayOptions(b), {});
  setClick(b, { on: false });
  assert.equal('click' in b, false);
});

test('on: playback options; only what differs from the defaults is stored', () => {
  const b = staff();
  setClick(b, { on: true });
  assert.deepEqual(b.click, { on: true });
  assert.deepEqual(clickPlayOptions(b), { beats: [true, true, true, true], accent: true, countIn: true });
  toggleBeat(b, 0);
  toggleBeat(b, 2);
  setClick(b, { accent: false, countIn: false });
  assert.deepEqual(b.click, { on: true, beats: [false, true, false, true], accent: false, countIn: false });
  // Turned off, the settings stay for next time.
  setClick(b, { on: false });
  assert.deepEqual(b.click, { beats: [false, true, false, true], accent: false, countIn: false });
  assert.deepEqual(clickPlayOptions(b), {});
});

test('beats: the last one stays on; back to all, nothing stored', () => {
  const b = staff({ time: '2/4' });
  toggleBeat(b, 0);
  assert.deepEqual(clickOf(b).beats, [false, true]);
  toggleBeat(b, 1);
  assert.deepEqual(clickOf(b).beats, [false, true]);
  toggleBeat(b, 0);
  assert.equal('click' in b, false);
});

test('beats follow the grouping: 6/8 two beats, 7/8 2+2+3 three; another time signature drops them', () => {
  assert.equal(clickOf(staff({ time: '6/8' })).beats.length, 2);
  assert.equal(clickOf(staff({ time: '7/8', groups: [2, 2, 3] })).beats.length, 3);
  const b = staff();
  setClick(b, { on: true, beats: [false, true, false, true] });
  b.time = '3/4';
  assert.deepEqual(clickOf(b).beats, [true, true, true]);
});

test('validation: junk dropped, kept in staves and charts through sanitizeBlock', () => {
  assert.equal(sanitizeClick(null, staff()), null);
  assert.equal(sanitizeClick({ on: 'yes', beats: [1, 2] }, staff()), null);
  assert.deepEqual(sanitizeClick({ on: true, beats: [false, false, false, false] }, staff()), { on: true });
  const st = sanitizeBlock(staff({ click: { on: true, beats: [false, true, false, true], x: 1 } }));
  assert.deepEqual(st.click, { on: true, beats: [false, true, false, true] });
  const grid = sanitizeBlock({
    type: 'grid',
    time: '3/4',
    tempo: 120,
    measures: [],
    click: { on: true, countIn: false },
  });
  assert.deepEqual(grid.click, { on: true, countIn: false });
  assert.equal('click' in sanitizeBlock(staff({ click: {} })), false);
});
