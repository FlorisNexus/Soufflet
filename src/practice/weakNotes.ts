// weakNotes.ts — turns each practice pass into per-note outcomes and finds the notes
// that go wrong most often across sessions. WHY: "which notes do I keep missing?" is
// what a teacher notices first, and the answer decides what to drill next.

import type { SongNote } from '../songs/schema'
import type { JudgeState } from './noteJudge'

/** Cumulative record for one MIDI note. */
export type NoteStat = { seen: number; errors: number }
export type NoteStats = Record<number, NoteStat>

export type NoteOutcome = { midi: number; error: boolean }

export type WeakNote = { midi: number; rate: number; seen: number; errors: number }

/** Below this many occurrences a note's error rate is not meaningful yet. */
export const MIN_SEEN = 3

/**
 * One outcome per judged note: an error is a missed note or one played after a wrong
 * note. An empty pass (nothing played at all, e.g. a loop left running) yields nothing,
 * so walking away from the instrument never counts against a note.
 */
export function passOutcomes(notes: readonly SongNote[], judge: JudgeState): NoteOutcome[] {
  if (!judge.verdicts.includes('hit')) return []
  const out: NoteOutcome[] = []
  judge.verdicts.forEach((v, i) => {
    if (v !== 'hit' && v !== 'miss') return
    out.push({ midi: notes[i].midiNote, error: v === 'miss' || judge.wrongAttempts[i] > 0 })
  })
  return out
}

/** Adds a pass's outcomes to the cumulative stats (returns a new object). */
export function addOutcomes(stats: NoteStats, outcomes: readonly NoteOutcome[]): NoteStats {
  const next: NoteStats = { ...stats }
  for (const { midi, error } of outcomes) {
    const cur = next[midi] ?? { seen: 0, errors: 0 }
    next[midi] = { seen: cur.seen + 1, errors: cur.errors + (error ? 1 : 0) }
  }
  return next
}

/**
 * The notes with the highest error rate (ties: more errors first, then lower note),
 * among notes seen at least MIN_SEEN times and missed at least once. `among` restricts
 * the search, e.g. to the notes of the song just played.
 */
export function weakestNotes(stats: NoteStats, count = 3, among?: ReadonlySet<number>): WeakNote[] {
  return Object.entries(stats)
    .map(([midi, s]) => ({ midi: Number(midi), seen: s.seen, errors: s.errors, rate: s.seen > 0 ? s.errors / s.seen : 0 }))
    .filter(n => n.seen >= MIN_SEEN && n.errors > 0 && (!among || among.has(n.midi)))
    .sort((a, b) => b.rate - a.rate || b.errors - a.errors || a.midi - b.midi)
    .slice(0, count)
}
