// useMetronome.ts — clicks on every beat while the song plays. Beats are fired with the
// same one-shot crossing logic as the notes, so the clicks follow the clock: they speed
// up and slow down with the tempo and stop while wait mode holds the clock on a note.

import { useEffect, useMemo, useState, type RefObject } from 'react'
import type { SongNote } from '../songs/schema'
import { Metronome } from '../audio/Metronome'
import { useNoteCrossings } from './useNoteCrossings'

/** One pseudo-note per beat, 0 … lastBeat. */
export function beatGrid(totalBeats: number): SongNote[] {
  return Array.from({ length: Math.max(0, Math.ceil(totalBeats)) }, (_, k) => ({ midiNote: k, startBeat: k, durationBeats: 1 }))
}

export function useMetronome(
  enabled: boolean,
  totalBeats: number,
  isPlaying: boolean,
  beatRef: RefObject<number>,
  seekEpochRef: RefObject<number>,
): void {
  const [metronome] = useState(() => new Metronome())
  const beats = useMemo(() => (enabled ? beatGrid(totalBeats) : []), [enabled, totalBeats])
  useNoteCrossings(beats, isPlaying, beatRef, seekEpochRef, () => metronome.click())
  useEffect(() => () => metronome.dispose(), [metronome])
}
