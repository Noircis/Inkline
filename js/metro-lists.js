/**
 * @module metro-lists
 * @description
 * **Metronome lists** (2.23): presets played one after another, each for a
 * number of minutes, a number of bars, or until the player moves on (∞),
 * with a silent pause between two, stopping or starting again at the end.
 * Pure functions: data, validation, and the plan handed to the audio engine.
 *
 * ## Steps and presets
 *
 * A step points to a preset (`preset`) and keeps a copy of its settings
 * (`s`): changing the preset changes the list, and a deleted preset still
 * plays from its copy ({@link stepPart}).
 *
 * ## Playing
 *
 * The engine plays the whole list in its stream of bars
 * ({@link module:metro-engine.playList|playList}): each step ends on a
 * barline, the pause is silence, and nothing depends on JavaScript timers,
 * so the steps follow each other on time with the screen off.
 *
 * - A step in **minutes** ends on the first barline at or after its time.
 * - A step in **bars** plays that many bars.
 * - A step **∞** goes on until the player moves on (▶); a tempo ramp that
 *   ends with "stop" ends it too.
 * - A ramp ending with "stop" in a timed step goes on at its target instead:
 *   the step's duration decides.
 */

import { sanitizeMetro, presetPart, applyPreset, PRESET_NAME_MAX, cleanPresetName } from './metronome.js';

/** Most lists, and most steps in a list. */
export const LISTS_MAX = 30;
export const STEPS_MAX = 24;

/** Kinds of step duration: minutes, bars, until the next tap. */
export const DURATION_KINDS = Object.freeze(['min', 'bars', 'inf']);
/** Minutes offered for a step. */
export const STEP_MINUTES = Object.freeze([1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 25, 30, 45, 60]);
/** Bars offered for a step. */
export const STEP_BARS = Object.freeze([4, 8, 12, 16, 24, 32, 48, 64, 96, 128, 192, 256]);
/** Pauses offered between two steps (seconds). */
export const PAUSES = Object.freeze([0, 3, 5, 10, 15]);
/** What happens after the last step. */
export const LIST_ENDS = Object.freeze(['stop', 'loop']);

/**
 * How long a step lasts.
 * @typedef {Object} StepDuration
 * @property {'min'|'bars'|'inf'} kind
 * @property {number} n Minutes or bars (unused for `inf`).
 */

/**
 * One step of a list.
 * @typedef {Object} ListStep
 * @property {string} preset Id of the preset it plays.
 * @property {string} name Name of the preset when the step was made (shown if it is deleted).
 * @property {Object} s Copy of the preset's settings (preset part).
 * @property {StepDuration} dur
 */

/**
 * A list.
 * @typedef {Object} MetroList
 * @property {string} id
 * @property {string} name
 * @property {Array.<ListStep>} steps
 * @property {number} pause Seconds of silence between two steps (one of {@link PAUSES}).
 * @property {'stop'|'loop'} end
 */

/** Default duration of a new step. */
export const DEFAULT_DURATION = Object.freeze({ kind: 'min', n: 5 });

const ID_RE = /^[a-z0-9]{1,32}$/;

/**
 * Validates a step duration.
 * @param {*} r
 * @returns {StepDuration}
 */
function sanitizeDuration(r) {
  if (!r || typeof r !== 'object') return { ...DEFAULT_DURATION };
  if (r.kind === 'inf') return { kind: 'inf', n: 0 };
  if (r.kind === 'bars') return { kind: 'bars', n: STEP_BARS.includes(r.n) ? r.n : 16 };
  return { kind: 'min', n: STEP_MINUTES.includes(r.n) ? r.n : DEFAULT_DURATION.n };
}

/**
 * Validates one list.
 * @param {*} r
 * @returns {?MetroList}
 */
export function sanitizeList(r) {
  if (!r || typeof r !== 'object') return null;
  const id = typeof r.id === 'string' && ID_RE.test(r.id) ? r.id : null;
  const name = cleanPresetName(r.name);
  if (!id || !name) return null;
  const steps = (Array.isArray(r.steps) ? r.steps : [])
    .filter((x) => x && typeof x === 'object' && typeof x.preset === 'string' && ID_RE.test(x.preset))
    .slice(0, STEPS_MAX)
    .map((x) => ({
      preset: x.preset,
      name: cleanPresetName(x.name) || '?',
      s: presetPart(sanitizeMetro(x.s)),
      dur: sanitizeDuration(x.dur),
    }));
  return {
    id,
    name,
    steps,
    pause: PAUSES.includes(r.pause) ? r.pause : 0,
    end: LIST_ENDS.includes(r.end) ? r.end : 'stop',
  };
}

/**
 * Validates the stored lists.
 * @param {*} r
 * @returns {Array.<MetroList>|undefined}
 */
export function sanitizeLists(r) {
  if (!Array.isArray(r)) return undefined;
  const seen = new Set();
  const out = [];
  for (const x of r) {
    const l = sanitizeList(x);
    if (!l || seen.has(l.id)) continue;
    seen.add(l.id);
    out.push(l);
    if (out.length >= LISTS_MAX) break;
  }
  return out;
}

/**
 * A new step playing a preset.
 * @param {module:metronome~MetroPreset} p
 * @param {StepDuration} [dur]
 * @returns {ListStep}
 */
export function newStep(p, dur = DEFAULT_DURATION) {
  return { preset: p.id, name: p.name, s: presetPart(sanitizeMetro(p.s)), dur: { ...dur } };
}

/**
 * Settings of a step (preset part): those of its preset if it still exists,
 * its copy otherwise.
 * @param {ListStep} step
 * @param {Array.<module:metronome~MetroPreset>} presets
 * @returns {Object}
 */
export function stepPart(step, presets) {
  const p = presets.find((x) => x.id === step.preset);
  return p ? p.s : step.s;
}

/**
 * Name shown for a step: its preset's current name, or the one it had.
 * @param {ListStep} step
 * @param {Array.<module:metronome~MetroPreset>} presets
 * @returns {string}
 */
export function stepName(step, presets) {
  const p = presets.find((x) => x.id === step.preset);
  return p ? p.name : step.name;
}

/**
 * The list with every step's copy brought up to date with its preset (done
 * when the list is played, so a later deletion keeps the last version).
 * @param {MetroList} list
 * @param {Array.<module:metronome~MetroPreset>} presets
 * @returns {MetroList}
 */
export function refreshCopies(list, presets) {
  return {
    ...list,
    steps: list.steps.map((st) => {
      const p = presets.find((x) => x.id === st.preset);
      return p ? { ...st, name: p.name, s: presetPart(sanitizeMetro(p.s)) } : st;
    }),
  };
}

/**
 * Moves a step up (`-1`) or down (`+1`).
 * @param {MetroList} list
 * @param {number} i
 * @param {number} dir
 * @returns {MetroList}
 */
export function moveStep(list, i, dir) {
  const j = i + dir;
  if (!list.steps[i] || j < 0 || j >= list.steps.length) return list;
  const steps = list.steps.slice();
  [steps[i], steps[j]] = [steps[j], steps[i]];
  return { ...list, steps };
}

/**
 * One segment of the engine's plan: settings and how long they play.
 * @typedef {Object} ListSegment
 * @property {module:metronome~MetroSettings} s Full settings.
 * @property {?number} bars Bars to play, or `null`.
 * @property {?number} seconds Seconds to play at least (ends on the next barline), or `null`.
 *   Both `null`: until the player moves on.
 */

/**
 * What the engine plays for a list.
 * @typedef {Object} ListPlan
 * @property {Array.<ListSegment>} segs One per step.
 * @property {number} pause Seconds of silence between two steps.
 * @property {boolean} loop Start again after the last step.
 * @property {number} from Step to start with.
 */

/**
 * Builds the plan of a list: each step's settings are the current settings
 * with its preset applied (display options kept).
 * @param {MetroList} list
 * @param {Array.<module:metronome~MetroPreset>} presets
 * @param {module:metronome~MetroSettings} current
 * @param {number} [from=0]
 * @returns {ListPlan}
 */
export function listPlan(list, presets, current, from = 0) {
  return {
    segs: list.steps.map((st) => segmentOf(applyPreset(current, { s: stepPart(st, presets) }), st.dur)),
    pause: list.pause,
    loop: list.end === 'loop',
    from: Math.max(0, Math.min(list.steps.length - 1, from)),
  };
}

/**
 * A segment from settings and a duration (see the module header for the
 * ramp ending with "stop").
 * @param {module:metronome~MetroSettings} s
 * @param {StepDuration} dur
 * @returns {ListSegment}
 */
export function segmentOf(s, dur) {
  const timed = dur.kind !== 'inf';
  const settings =
    timed && s.ramp.on && s.ramp.end === 'stop' ? { ...s, ramp: { ...s.ramp, end: 'stay' } } : s;
  return {
    s: settings,
    bars: dur.kind === 'bars' ? dur.n : null,
    seconds: dur.kind === 'min' ? dur.n * 60 : null,
  };
}

/**
 * Does a segment end before bar `bar` (from 0), which would start `elapsed`
 * seconds after the segment's start?
 * @param {ListSegment} seg
 * @param {number} bar
 * @param {number} elapsed
 * @returns {boolean}
 */
export function segmentDone(seg, bar, elapsed) {
  if (seg.bars !== null) return bar >= seg.bars;
  if (seg.seconds !== null) return elapsed >= seg.seconds - 1e-6;
  return false;
}

/**
 * Total length of a list, as shown in its summary: minutes and bars added
 * separately, and whether a step is open-ended.
 * @param {MetroList} list
 * @returns {{minutes: number, bars: number, inf: boolean}}
 */
export function listLength(list) {
  return list.steps.reduce(
    (acc, st) => {
      if (st.dur.kind === 'min') acc.minutes += st.dur.n;
      else if (st.dur.kind === 'bars') acc.bars += st.dur.n;
      else acc.inf = true;
      return acc;
    },
    { minutes: 0, bars: 0, inf: false },
  );
}

/**
 * Cleans a typed list name (same rules as a preset name).
 * @param {string} name
 * @returns {string}
 */
export function cleanListName(name) {
  return cleanPresetName(name);
}

/** Longest list name. */
export const LIST_NAME_MAX = PRESET_NAME_MAX;
