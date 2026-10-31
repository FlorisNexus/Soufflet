// noteCrossings.ts — which notes reached the play line between two frames.
// WHY: the old "is the note within ±0.05 beat of the line" check ran every frame, so
// one note fired 4–9 times while passing (and forever while paused on it). A crossing
// (previous position < start ≤ current position) fires exactly once at any frame rate.

import type { SongNote } from './schema'

/**
 * Largest forward step between two checks still treated as playback. Seeks are
 * signalled explicitly (prev = null); this cap only catches a stalled tab, so a slow
 * frame never drops notes but returning to a frozen tab doesn't fire a burst of them.
 */
export const MAX_CROSSING_STEP_BEATS = 4

/** Notes whose start lies in (prevBeat, beat]. */
export function notesCrossed(notes: readonly SongNote[], prevBeat: number, beat: number): SongNote[] {
  if (beat <= prevBeat) return []
  return notes.filter(n => n.startBeat > prevBeat && n.startBeat <= beat)
}

/**
 * Lower bound to use for the next crossing check. After a start or a seek (prev is
 * null), a backwards jump, or a stalled tab, only notes sitting right at the current
 * position fire — never the whole skipped stretch.
 */
export function crossingFrom(prevBeat: number | null, beat: number): number {
  const resync = beat - 1e-3
  if (prevBeat === null || beat < prevBeat || beat - prevBeat > MAX_CROSSING_STEP_BEATS) return resync
  return prevBeat
}
