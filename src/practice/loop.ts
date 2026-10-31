// loop.ts — A-B loop boundaries snapped to note edges, so a loop always starts on a
// note and ends when its last note does, however late the user pressed the button.

import type { SongNote } from '../songs/schema'

export type LoopRange = { startBeat: number; endBeat: number }

/** Beats of run-up replayed before the loop start, so the first note can be seen coming. */
export const LOOP_LEAD_IN_BEATS = 2

/** Pressing A slightly before a note arrives still means "from that note". */
const START_TOLERANCE_BEATS = 0.5

/** Start of the latest note beginning at or just after `beat` (A button). */
export function snapLoopStart(notes: readonly SongNote[], beat: number): number {
  let start = notes.length > 0 ? notes[0].startBeat : 0
  for (const n of notes) {
    if (n.startBeat <= beat + START_TOLERANCE_BEATS) start = n.startBeat
    else break
  }
  return start
}

/**
 * End of the latest note that started at or before `beat` and not before the loop
 * start (B button). Null when no note qualifies (B pressed before A).
 */
export function snapLoopEnd(notes: readonly SongNote[], loopStart: number, beat: number): number | null {
  let end: number | null = null
  for (const n of notes) {
    if (n.startBeat > beat) break
    if (n.startBeat >= loopStart) end = n.startBeat + n.durationBeats
  }
  return end
}

/** Where playback restarts for each lap. */
export function loopRestartBeat(loop: LoopRange): number {
  return Math.max(0, loop.startBeat - LOOP_LEAD_IN_BEATS)
}
