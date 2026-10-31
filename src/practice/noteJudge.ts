// noteJudge.ts — pure scoring engine: decides, tick by tick, whether each song note
// was played. WHY pure: the old evaluation sampled the mic at one instant from inside
// the canvas renderer, so timing tolerance, wait mode and loops were impossible to
// reason about or test. Here everything (beat, heard pitch, clock) is an input.

import type { SongNote } from '../songs/schema'

/** Outcome of one song note. `skipped` notes are outside the practised range. */
export type Verdict = 'pending' | 'hit' | 'miss' | 'skipped'

export type JudgeState = {
  readonly verdicts: readonly Verdict[]
  /** Wrong notes heard while this note was the one to play (per note). */
  readonly wrongAttempts: readonly number[]
  /** Pitch currently heard, when it started, and whether it was already counted wrong. */
  readonly heldMidi: number | null
  readonly heldSinceMs: number
  readonly heldCounted: boolean
  /**
   * Beat at which each note was attacked, when the hit came from a fresh attack (null
   * when the pitch was already sounding, e.g. a repeated note held through).
   */
  readonly hitBeats: readonly (number | null)[]
  /** Last beat each played note was still heard (capped at the note's end). */
  readonly releaseBeats: readonly (number | null)[]
  /** Note currently being held after its hit, or -1. */
  readonly sustainIndex: number
}

export type JudgeConfig = {
  /** Wait mode: only the first pending note can be played, and it never expires. */
  waitMode: boolean
  /** How early (seconds) a note may be played and still count. */
  earlySec: number
  /** Minimum time (seconds) after a note's start during which it still counts. */
  lateSec: number
  /** A wrong pitch must last this long before it counts (filters attack glitches). */
  wrongHoldMs: number
  /**
   * Count wrong notes at all. Off when both hands play: the accompaniment's reeds would
   * be heard as wrong melody notes.
   */
  countWrongNotes: boolean
}

/** A hit counts as a fresh attack when the pitch appeared at most this long ago. */
const ATTACK_WINDOW_MS = 150

export const DEFAULT_JUDGE_CONFIG: JudgeConfig = {
  waitMode: false,
  earlySec: 0.25,
  lateSec: 0.3,
  wrongHoldMs: 120,
  countWrongNotes: true,
}

export type JudgeInput = {
  beat: number
  /** MIDI value heard by the microphone, or null for silence. */
  midi: number | null
  beatsPerSecond: number
  nowMs: number
  /**
   * When the current pitch started, timestamped by the audio callback that heard it.
   * Makes attack timing independent of how often the judge ticks; without it the tick
   * that first saw the pitch is used.
   */
  heardSinceMs?: number
}

export type JudgeEvent =
  | { type: 'hit'; index: number; firstTry: boolean; attackBeat: number | null }
  | { type: 'miss'; index: number }
  | { type: 'wrong'; index: number; playedMidi: number }

export type JudgeSummary = {
  armed: number
  hits: number
  misses: number
  firstTryHits: number
  wrongNotes: number
}

/** Arms the notes starting in [fromBeat, toBeat) as pending; the rest are skipped. */
export function armJudge(notes: readonly SongNote[], fromBeat = 0, toBeat = Infinity): JudgeState {
  return {
    verdicts: notes.map(n => (n.startBeat >= fromBeat - 1e-6 && n.startBeat < toBeat ? 'pending' : 'skipped')),
    wrongAttempts: notes.map(() => 0),
    heldMidi: null,
    heldSinceMs: 0,
    heldCounted: false,
    hitBeats: notes.map(() => null),
    releaseBeats: notes.map(() => null),
    sustainIndex: -1,
  }
}

/** Index of the earliest pending note, or -1. */
export function firstPendingIndex(state: JudgeState): number {
  return state.verdicts.indexOf('pending')
}

/** Indices of the next `count` pending notes, in song order. */
export function upcomingIndices(state: JudgeState, count: number): number[] {
  const out: number[] = []
  for (let i = 0; i < state.verdicts.length && out.length < count; i++) {
    if (state.verdicts[i] === 'pending') out.push(i)
  }
  return out
}

function windowOf(note: SongNote, bps: number, config: JudgeConfig): [number, number] {
  const open = note.startBeat - config.earlySec * bps
  const close = config.waitMode ? Infinity : note.startBeat + Math.max(config.lateSec * bps, note.durationBeats)
  return [open, close]
}

/** Notes that can be played right now (window open, still pending), in song order. */
function playableIndices(state: JudgeState, notes: readonly SongNote[], input: JudgeInput, config: JudgeConfig): number[] {
  const first = firstPendingIndex(state)
  if (first === -1) return []
  const out: number[] = []
  for (let i = first; i < notes.length; i++) {
    if (state.verdicts[i] !== 'pending') continue
    const [open, close] = windowOf(notes[i], input.beatsPerSecond, config)
    if (open > input.beat) break // notes are sorted by start: nothing later is open
    if (input.beat <= close) out.push(i)
    if (config.waitMode) break // only the first pending note is playable
  }
  return out
}

/** Advances the judge by one tick. Returns the new state and what happened. */
export function judgeTick(
  state: JudgeState,
  notes: readonly SongNote[],
  input: JudgeInput,
  config: JudgeConfig,
): { state: JudgeState; events: JudgeEvent[] } {
  const events: JudgeEvent[] = []
  const verdicts = [...state.verdicts]
  const wrongAttempts = [...state.wrongAttempts]
  const hitBeats = [...state.hitBeats]
  const releaseBeats = [...state.releaseBeats]

  let { heldSinceMs, heldCounted, sustainIndex } = state
  if (input.midi !== state.heldMidi) {
    heldSinceMs = input.nowMs
    heldCounted = false
  }

  // The note played last keeps sounding: extend it while its pitch is still heard.
  if (sustainIndex !== -1) {
    const n = notes[sustainIndex]
    if (input.midi === n.midiNote) releaseBeats[sustainIndex] = Math.min(input.beat, n.startBeat + n.durationBeats)
    else sustainIndex = -1
  }

  const playable = playableIndices(state, notes, input, config)
  const hitIndex = input.midi === null ? undefined : playable.find(i => notes[i].midiNote === input.midi)

  if (hitIndex !== undefined) {
    verdicts[hitIndex] = 'hit'
    // When did the attack happen? The pitch appeared at heldSinceMs, up to one tick ago.
    const sinceMs = input.nowMs - (input.heardSinceMs ?? heldSinceMs)
    const attackBeat = sinceMs <= ATTACK_WINDOW_MS ? input.beat - (sinceMs / 1000) * input.beatsPerSecond : null
    hitBeats[hitIndex] = attackBeat
    releaseBeats[hitIndex] = input.beat
    sustainIndex = hitIndex
    events.push({ type: 'hit', index: hitIndex, firstTry: wrongAttempts[hitIndex] === 0, attackBeat })
    // The pitch is consumed: still holding it into the next note's window is legato,
    // not a wrong note. Only a new pitch can count against the next note.
    heldCounted = true
  } else if (
    config.countWrongNotes &&
    input.midi !== null &&
    !heldCounted &&
    playable.length > 0 &&
    input.nowMs - heldSinceMs >= config.wrongHoldMs
  ) {
    const target = playable[0]
    wrongAttempts[target] += 1
    heldCounted = true
    events.push({ type: 'wrong', index: target, playedMidi: input.midi })
  }

  if (!config.waitMode) {
    for (let i = 0; i < notes.length; i++) {
      if (verdicts[i] !== 'pending') continue
      const [open, close] = windowOf(notes[i], input.beatsPerSecond, config)
      if (open > input.beat) break
      if (input.beat > close) {
        verdicts[i] = 'miss'
        events.push({ type: 'miss', index: i })
      }
    }
  }

  return {
    state: { verdicts, wrongAttempts, heldMidi: input.midi, heldSinceMs, heldCounted, hitBeats, releaseBeats, sustainIndex },
    events,
  }
}

/** Marks every pending note starting before `beat` as missed (end of song / loop lap). */
export function finalizeJudge(
  state: JudgeState,
  notes: readonly SongNote[],
  beat: number,
): { state: JudgeState; events: JudgeEvent[] } {
  const events: JudgeEvent[] = []
  const verdicts = state.verdicts.map((v, i) => {
    if (v === 'pending' && notes[i].startBeat < beat) {
      events.push({ type: 'miss', index: i })
      return 'miss' as const
    }
    return v
  })
  return { state: { ...state, verdicts }, events }
}

export function summarize(state: JudgeState): JudgeSummary {
  const summary: JudgeSummary = { armed: 0, hits: 0, misses: 0, firstTryHits: 0, wrongNotes: 0 }
  state.verdicts.forEach((v, i) => {
    if (v === 'skipped') return
    summary.armed += 1
    summary.wrongNotes += state.wrongAttempts[i]
    if (v === 'hit') {
      summary.hits += 1
      if (state.wrongAttempts[i] === 0) summary.firstTryHits += 1
    } else if (v === 'miss') {
      summary.misses += 1
    }
  })
  return summary
}

/**
 * Score in [0, 1], or null when nothing was judged yet.
 * Tempo mode: notes played / notes judged. Wait mode: every note ends up played,
 * so the meaningful measure is notes played without a wrong note first.
 */
export function precisionOf(summary: JudgeSummary, waitMode: boolean): number | null {
  if (waitMode) return summary.hits > 0 ? summary.firstTryHits / summary.hits : null
  const judged = summary.hits + summary.misses
  return judged > 0 ? summary.hits / judged : null
}
