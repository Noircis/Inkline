/**
 * @module metronome
 * @description
 * **Metronome** (2.11, free time signatures 2.12, silences and tempo ramp 2.14): settings, validation and
 * the sounds of one cycle. Pure functions, tested under Node. The audio
 * engine is {@link module:metro-engine|metro-engine}, the interface
 * {@link module:ui/metronome|ui/metronome}.
 *
 * ## Time signature, pulses and groups
 *
 * Any time signature `num/den`: 1 to 32 over 2, 4, 8 or 16. The bar has
 * `num` **pulses** (one per unit of the bottom number). In /8 and /16, the
 * pulses are gathered into **groups** (7/8 as 2+2+3, 15/16 as 4+4+4+3): the
 * first pulse of each group is accented by default. In /2 and /4, each pulse
 * is a beat and may be subdivided.
 *
 * ## Levels
 *
 * Every pulse, and every subdivision click, has a **level** from 0 (silent)
 * to 4 (full). A muted cell remembers its level: it is stored negative
 * (`-3` = muted, comes back at 3), so switching it back on restores it.
 *
 * ## Tempo
 *
 * The tempo counts pulses (♪ = 280 in 7/8), or groups when all groups have
 * the same length and that length is a note value (♩. = 80 in 6/8).
 *
 * ## One cycle, or a stream of bars
 *
 * Usually the engine plays one pre-rendered **cycle** in a loop: one bar, or
 * `on + off` bars when whole bars are silenced ({@link cycleEvents}). When
 * every bar may differ (tempo ramp, random or growing silences), it renders
 * the bars a little ahead, chunk after chunk, from {@link planBar}.
 *
 * ## Jazz modes
 *
 * They replace the pulse levels while they are on:
 * - **2 and 4**: only pulses 2 and 4 click (even number of beats, /2 or /4);
 * - **once per bar**: a single pulse clicks (the first by default). For
 *   "every other bar", combine it with the silences (1 bar with, 1 without).
 *
 * ## Silences and tempo ramp (2.14)
 *
 * - **Silences**, to work on the inner tempo: whole bars (2 with click, 2
 *   without…), pulses silenced at random (10 to 90 %), or random silences
 *   that grow over the session. Random silences cut whole pulses with their
 *   subdivision, or each click on its own (2.53). The lights go on during the silence.
 * - **Tempo ramp**: from the tempo of the main page to a target, by steps
 *   (+4 every 4 bars…); at the end, stay, start again or stop.
 *
 * ## Polyrhythm (2.15)
 *
 * A second voice plays `n` evenly spaced hits over `bars` bars, on top of
 * the pulses: 3 over one bar of 4/4 is 3:4, 5 over 2 bars is 5:8. Each hit
 * has its own level. A hit falling on a silenced pulse (or click) is silenced too.
 *
 * ## Grouping (2.45)
 *
 * A group of equal notes repeated over the barlines, with only some of them
 * sounding ({@link module:metronome/grouping|grouping}). It takes the place of
 * the subdivision and of the polyrhythm while it plays.
 *
 * ## Series of time signatures (2.54)
 *
 * 4 bars of 4/4 then 4 bars of 3/4, in a loop, at one tempo
 * ({@link module:metronome/series|series}). Each line has its time signature,
 * groups, levels and an equivalence (♩ = ♩.); everything else is shared.
 *
 * ## Notes (2.15)
 *
 * A note may keep its own metronome settings (`note.metro`, the preset part),
 * and a staff or chart block gives its tempo, time signature and swing
 * ({@link fromBlock}).
 *
 * ## Files
 *
 * This module gathers its parts and re-exports them, so callers import
 * from `metronome.js` only:
 * - {@link module:metronome/meter|meter}: time signature, groups, levels, labels;
 * - {@link module:metronome/plan|plan}: clicks of a bar, silences, ramp, polyrhythm, cycles;
 * - {@link module:metronome/grouping|grouping}: groups of notes over the barlines;
 * - {@link module:metronome/written|written}: the same, written as a rhythm;
 * - {@link module:metronome/series|series}, {@link module:metronome/series-edit|series-edit}: series of time signatures, and their changes;
 * - {@link module:metronome/settings|settings}: defaults, validation, presets, blocks;
 * - {@link module:metronome/dial|dial}, {@link module:metronome/spiral|spiral}: drawings.
 */

/**
 * Metronome settings.
 * @typedef {Object} MetroSettings
 * @property {number} tempo Beats per minute ({@link TEMPO_MIN} to {@link TEMPO_MAX}).
 * @property {'pulse'|'group'} unit What the tempo counts.
 * @property {number} num Top number (1 to {@link NUM_MAX}).
 * @property {number} den Bottom number (one of {@link DENS}).
 * @property {Array.<number>} groups Pulses per group (sum = `num`); all 1 in /2 and /4.
 * @property {Array.<number>} levels Level of each pulse, -4 to 4 (≤ 0: silent).
 * @property {string} subdiv One of {@link SUBDIVS} (`none` in /8 and /16).
 * @property {Array.<number>} subLevels Level of each subdivision click,
 *   pulse after pulse ({@link subCount} per pulse).
 * @property {number} swing Offbeat eighth position (%), {@link SWING_MIN} to {@link SWING_MAX}.
 * @property {string} sound One of {@link SOUNDS}.
 * @property {string} jazz One of {@link JAZZ}.
 * @property {number} onceBeat Pulse that clicks in "once per bar" mode (from 0).
 * @property {module:metronome/plan~GapSettings} gap Silences (2.14).
 * @property {module:metronome/plan~RampSettings} ramp Tempo ramp (2.14).
 * @property {module:metronome/plan~PolySettings} poly Polyrhythm (2.15).
 * @property {module:metronome/grouping~GroupingSettings} grouping Grouping (2.45).
 * @property {module:metronome/series~SeriesSettings} [seq] Series of time signatures (2.54).
 * @property {module:metronome/series~LinePace} [pace] Only in the settings of one line of a series, never stored.
 * @property {module:metronome/series~SeriesRound} [round] The same, with a grouping.
 * @property {boolean} written Show the grouping written as a rhythm, not as a spiral (2.46).
 * @property {boolean} vibrate Vibrate on each audible pulse.
 * @property {boolean} flash Full-screen flash on each audible pulse.
 * @property {boolean} wake Keep the screen on while playing.
 */

/**
 * A saved preset.
 * @typedef {Object} MetroPreset
 * @property {string} id
 * @property {string} name 1 to {@link PRESET_NAME_MAX} characters.
 * @property {Object} s Musical settings (vibration, flash and screen options excluded).
 */

export * from './metronome/meter.js';
export * from './metronome/plan.js';
export * from './metronome/grouping.js';
export * from './metronome/series.js';
export * from './metronome/series-edit.js';
export * from './metronome/settings.js';
export * from './metronome/dial.js';
export * from './metronome/spiral.js';
export * from './metronome/written.js';
