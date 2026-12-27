// Axiom A24 as heard: the clicks scheduled by the audio engine fall on the beats of the measures
// written, pickup and loop included. The rule itself: tests/axioms/music.test.js.
import { test, expect } from '@playwright/test';
import { openApp } from './helpers.js';

const q = (more = {}) => ({ d: 'q', s: 4, ...more });
const bar = [q(), q(), q(), q()];

/**
 * Plays a 4/4 staff at 240 (a beat = 0.25 s) and gives its clicks: `[beat, accented]`, beats
 * counted from the first note.
 */
async function clicksOf(page, items, opt, wait) {
  return page.evaluate(
    async ({ items, opt, wait }) => {
      const clicks = [];
      const notes = [];
      const { start } = OscillatorNode.prototype;
      const { setValueAtTime } = AudioParam.prototype;
      AudioParam.prototype.setValueAtTime = function (v, t) {
        if (v === 2600 || v === 1900) {
          clicks.push([t, v === 2600]);
          this.isClick = true;
        }
        return setValueAtTime.call(this, v, t);
      };
      OscillatorNode.prototype.start = function (t) {
        if (!this.frequency.isClick) notes.push(t);
        return start.call(this, t);
      };
      const audio = await import('/js/audio.js');
      const b = { id: 'x', type: 'staff', clef: 'treble', time: '4/4', tempo: 240, items, noComp: true };
      audio.playStaff(
        b,
        { onStep() {}, onEnd() {} },
        { beats: [true, true, true, true], accent: true, ...opt },
      );
      await new Promise((r) => setTimeout(r, wait));
      audio.stop();
      const t0 = Math.min(...notes);
      return clicks.map(([t, a]) => [Math.round((t - t0) * 400) / 100, a]);
    },
    { items, opt, wait },
  );
}

/** Beats `from` to `to`, accented every four beats from `first`. */
const beats = (from, to, first) =>
  Array.from({ length: to - from }, (_, i) => [from + i, (from + i - first) % 4 === 0]);

test('A24: click with a pickup: the accent falls on the first beat of the measures', async ({ page }) => {
  await openApp(page);
  const items = [q({ bar: 'single' }), ...bar, ...bar];
  expect(await clicksOf(page, items, {}, 50)).toEqual(beats(0, 9, 1));
  // Count-in: "1 2 3", the pickup is the 4th beat.
  expect(await clicksOf(page, items, { countIn: true }, 50)).toEqual(beats(-3, 9, 1));
});

test('A24: in a loop, the pickup completes the last measure', async ({ page }) => {
  await openApp(page);
  // 1 + 4 + 3 beats: the second pass starts at beat 8.
  const items = [q({ bar: 'single' }), ...bar, q(), q(), q({ bar: 'final' })];
  expect(await clicksOf(page, items, { loop: true }, 2200)).toEqual(beats(0, 16, 1));
});
