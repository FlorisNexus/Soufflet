// useNoteCrossings.ts — calls `onCross` exactly once for each note reaching the play
// line while a song plays (Listen mode plays it on the synth). Runs in its own frame
// loop so the callback may update state freely and never fires while paused.

import { useEffect, useRef, type RefObject } from 'react'
import type { SongNote } from '../songs/schema'
import { crossingFrom, notesCrossed } from '../songs/noteCrossings'

export function useNoteCrossings(
  notes: readonly SongNote[],
  isPlaying: boolean,
  beatRef: RefObject<number>,
  /** Clock's seek counter: a change means the position jumped, not played through. */
  seekEpochRef: RefObject<number>,
  onCross: (note: SongNote) => void,
): void {
  const onCrossRef = useRef(onCross)
  useEffect(() => { onCrossRef.current = onCross }, [onCross])

  useEffect(() => {
    if (!isPlaying) return
    let prev: number | null = null
    let epoch = seekEpochRef.current
    let raf = 0
    const frame = () => {
      const beat = beatRef.current
      if (seekEpochRef.current !== epoch) {
        epoch = seekEpochRef.current
        prev = null
      }
      const crossed = notesCrossed(notes, crossingFrom(prev, beat), beat)
      prev = beat
      crossed.forEach(n => onCrossRef.current(n))
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [isPlaying, notes, beatRef, seekEpochRef])
}
