// noteStabilizer.ts — turns raw per-buffer pitch estimates into a steady note.
// WHY: a held accordion note does not give a clean estimate every 43 ms. The detuned
// musette reeds beat, the room adds noise, and the estimator sometimes jumps an octave
// for one buffer; reporting each estimate as-is made the keyboard blink on a note held
// perfectly still. Three rules fix it:
//   - hysteresis: a high clarity is needed to START a note, a lower one keeps it going;
//   - confirmation: a different note must be heard twice in a row before switching;
//   - energy hold: while the sound stays loud the note is kept even if the pitch is
//     momentarily unclear — it is released when the level falls (button let go).

export type RawFrame = {
  /** Nearest MIDI value of the estimate, or null when no frequency was found. */
  midi: number | null
  clarity: number
  /** Root-mean-square level of the buffer (0..1). */
  rms: number
  nowMs: number
}

export type StabilizerConfig = {
  /** Clarity needed to start a note or switch to another one. */
  startClarity: number
  /** Clarity enough to keep the current note. */
  holdClarity: number
  /** Consecutive frames a different note must be heard before switching. */
  confirmFrames: number
  /** Below this level the input is silence. */
  silenceRms: number
  /** The note is released when the level falls below this fraction of its peak. */
  releaseRatio: number
  /** Grace after the last good frame once the sound is quiet. */
  holdoffMs: number
  /** Longest a loud but unclear sound keeps the current note. */
  maxHoldMs: number
  /** Accepted MIDI range (anything else is an estimation error). */
  minMidi: number
  maxMidi: number
}

/** Right-hand defaults (accordion treble reeds, room microphone). */
export const TREBLE_STABILIZER: StabilizerConfig = {
  startClarity: 0.85,
  holdClarity: 0.6,
  confirmFrames: 2,
  silenceRms: 0.005,
  releaseRatio: 0.15,
  holdoffMs: 80,
  maxHoldMs: 400,
  minMidi: 36,
  maxMidi: 100,
}

/** Left-hand bass reeds behind a low-pass filter: noisier, slower to speak. */
export const BASS_STABILIZER: StabilizerConfig = {
  startClarity: 0.72,
  holdClarity: 0.5,
  confirmFrames: 2,
  silenceRms: 0.003,
  releaseRatio: 0.15,
  holdoffMs: 150,
  maxHoldMs: 500,
  minMidi: 24,
  maxMidi: 55,
}

export type StabilizerState = {
  current: number | null
  lastGoodMs: number
  peakRms: number
  candidate: number | null
  candidateCount: number
}

export const INITIAL_STABILIZER: StabilizerState = {
  current: null, lastGoodMs: 0, peakRms: 0, candidate: null, candidateCount: 0,
}

/** Advances by one buffer; `note` is the steady note to display / judge (or null). */
export function stabilize(
  state: StabilizerState,
  frame: RawFrame,
  config: StabilizerConfig,
): { state: StabilizerState; note: number | null; fresh: boolean } {
  const { midi, clarity, rms, nowMs } = frame
  const inRange = midi !== null && midi >= config.minMidi && midi <= config.maxMidi
  const start = (m: number) => ({
    state: { current: m, lastGoodMs: nowMs, peakRms: rms, candidate: null, candidateCount: 0 },
    note: m,
    fresh: true,
  })

  // Same note, good enough to keep it going.
  if (state.current !== null && inRange && midi === state.current && clarity >= config.holdClarity) {
    return {
      state: { ...state, lastGoodMs: nowMs, peakRms: Math.max(state.peakRms, rms), candidate: null, candidateCount: 0 },
      note: state.current,
      fresh: true,
    }
  }

  let next = state
  if (inRange && clarity >= config.startClarity && rms >= config.silenceRms) {
    if (state.current === null) return start(midi!)
    // A different note: switch only once it has been heard confirmFrames times in a row.
    const count = state.candidate === midi ? state.candidateCount + 1 : 1
    if (count >= config.confirmFrames) return start(midi!)
    next = { ...state, candidate: midi, candidateCount: count }
  } else if (state.candidate !== null) {
    next = { ...state, candidate: null, candidateCount: 0 }
  }

  // Nothing usable this frame: hold the current note while it plausibly still sounds.
  if (next.current !== null) {
    const since = nowMs - next.lastGoodMs
    const loud = rms >= config.silenceRms && rms >= next.peakRms * config.releaseRatio
    if (since < config.holdoffMs || (loud && since < config.maxHoldMs)) {
      return { state: next, note: next.current, fresh: false }
    }
  }
  return { state: { ...next, current: null }, note: null, fresh: false }
}
