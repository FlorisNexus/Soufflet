// rhythm.ts — turns the judge's attack and release times into the feedback a teacher
// gives about rhythm: "you are late", "you let the long notes go too early".
// WHY a median and a latency correction: each attack is measured once, through a
// detector that hears a note ~70 ms after it starts (measured 2026-10-31: 55 ms median
// from sound to detection on the real PitchDetector, plus the microphone's own input
// latency); the median of many attacks shows a habit without one stray note dominating,
// and the correction keeps a perfectly placed note at ~0 ms.

import type { SongNote } from '../songs/schema'
import type { JudgeState } from './noteJudge'

/** Estimated delay between playing a note and the app hearing it. To confirm on the instrument. */
export const DETECTION_LATENCY_MS = 70
/** Attacks within ± this are "on time". */
export const ON_TIME_MS = 80
/** Notes of at least this many beats are checked for being held. */
const LONG_NOTE_BEATS = 1
/** A long note held for less than this share of its length was let go too early. */
const CUT_SHORT_RATIO = 0.6

export type RhythmReport = {
  /** Attacks that could be timed (fresh attacks on hit notes). */
  timed: number
  early: number
  onTime: number
  late: number
  /** Median attack offset (ms, + = late), or null when nothing was timed. */
  medianOffsetMs: number | null
  /** Long notes played, and how many of them were let go too early. */
  longNotes: number
  cutShort: number
}

/** Offset of one attack in ms (+ = late), corrected for detection latency. */
export function attackOffsetMs(attackBeat: number, startBeat: number, beatsPerSecond: number): number {
  return ((attackBeat - startBeat) / beatsPerSecond) * 1000 - DETECTION_LATENCY_MS
}

function median(xs: number[]): number | null {
  if (xs.length === 0) return null
  const s = [...xs].sort((a, b) => a - b)
  const m = Math.floor(s.length / 2)
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}

export function rhythmReport(notes: readonly SongNote[], judge: JudgeState, beatsPerSecond: number): RhythmReport {
  const offsets: number[] = []
  let longNotes = 0
  let cutShort = 0
  judge.verdicts.forEach((v, i) => {
    if (v !== 'hit') return
    const attack = judge.hitBeats[i]
    if (attack !== null) offsets.push(attackOffsetMs(attack, notes[i].startBeat, beatsPerSecond))
    if (notes[i].durationBeats >= LONG_NOTE_BEATS) {
      longNotes++
      const release = judge.releaseBeats[i] ?? notes[i].startBeat
      if ((release - notes[i].startBeat) / notes[i].durationBeats < CUT_SHORT_RATIO) cutShort++
    }
  })
  return {
    timed: offsets.length,
    early: offsets.filter(o => o < -ON_TIME_MS).length,
    onTime: offsets.filter(o => Math.abs(o) <= ON_TIME_MS).length,
    late: offsets.filter(o => o > ON_TIME_MS).length,
    medianOffsetMs: median(offsets),
    longNotes,
    cutShort,
  }
}

/** One or two French sentences for the end of a pass. Empty when there is nothing to say. */
export function describeRhythm(r: RhythmReport): string[] {
  const lines: string[] = []
  if (r.timed >= 3 && r.medianOffsetMs !== null) {
    const ms = Math.round(Math.abs(r.medianOffsetMs) / 10) * 10
    const trend = Math.abs(r.medianOffsetMs) <= ON_TIME_MS / 2
      ? 'Bien en place'
      : r.medianOffsetMs > 0 ? `Plutôt en retard (${ms} ms)` : `Plutôt en avance (${ms} ms)`
    lines.push(`${trend} : ${r.onTime} à l'heure, ${r.early} en avance, ${r.late} en retard.`)
  }
  if (r.cutShort > 0) {
    lines.push(`${r.cutShort} note${r.cutShort > 1 ? 's' : ''} longue${r.cutShort > 1 ? 's' : ''} lâchée${r.cutShort > 1 ? 's' : ''} trop tôt : tiens-les jusqu'à la suivante.`)
  }
  return lines
}

/** Short live label for one hit ("un peu tôt"), or null when on time / not timed. */
export function attackLabel(attackBeat: number | null, startBeat: number, beatsPerSecond: number): string | null {
  if (attackBeat === null) return null
  const o = attackOffsetMs(attackBeat, startBeat, beatsPerSecond)
  if (o > ON_TIME_MS) return 'un peu tard'
  if (o < -ON_TIME_MS) return 'un peu tôt'
  return null
}
