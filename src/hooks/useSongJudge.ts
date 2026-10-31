// useSongJudge.ts — runs the pure note judge every JUDGE_TICK_MS while a song plays,
// and keeps the wait-mode gate on the note the player has to play next.
// WHY its own timer: in wait mode the beat stops moving, so ticking on beat changes
// would stop listening exactly when the app is waiting for a note. WHY a timer and
// not requestAnimationFrame: browsers throttle animation frames (down to a few per
// second in some windows), and a wrong note must be seen at least twice to count.

import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import type { SongNote } from '../songs/schema'
import {
  armJudge,
  judgeTick,
  finalizeJudge,
  firstPendingIndex,
  summarize,
  DEFAULT_JUDGE_CONFIG,
  type JudgeEvent,
  type JudgeState,
  type JudgeSummary,
} from '../practice/noteJudge'

type Options = {
  notes: readonly SongNote[]
  isPlaying: boolean
  waitMode: boolean
  beatsPerSecond: number
  /** Exact current song position (see usePlayerState.beatNow). */
  getBeat: () => number
  /** Pitch heard by the microphone (MIDI) or null. */
  midiRef: RefObject<number | null>
  /** When the heard pitch started, stamped at the source (optional, see JudgeInput). */
  midiSinceRef?: RefObject<number>
  /** Written by the judge: beat the clock must hold at (wait mode), else null. */
  gateRef: RefObject<number | null>
  onEvent: (event: JudgeEvent) => void
  /** False when both hands play (see JudgeConfig.countWrongNotes). */
  countWrongNotes?: boolean
}

/** Judge cadence: ~33 Hz, faster than the detector (~23 detections per second). */
const JUDGE_TICK_MS = 30

type UseSongJudgeReturn = {
  judge: JudgeState
  /** Re-arms the notes starting in [fromBeat, toBeat); everything else is skipped. */
  arm: (fromBeat?: number, toBeat?: number) => void
  /** Misses every pending note before `beat`; returns the pass summary and final state. */
  finalize: (beat: number) => { summary: JudgeSummary; state: JudgeState }
}

export function useSongJudge({
  notes, isPlaying, waitMode, beatsPerSecond, getBeat, midiRef, midiSinceRef, gateRef, onEvent, countWrongNotes = true,
}: Options): UseSongJudgeReturn {
  const [judge, setJudge] = useState<JudgeState>(() => armJudge(notes))
  const judgeRef = useRef(judge)
  const onEventRef = useRef(onEvent)
  const waitModeRef = useRef(waitMode)
  const bpsRef = useRef(beatsPerSecond)

  useEffect(() => { onEventRef.current = onEvent }, [onEvent])
  useEffect(() => { bpsRef.current = beatsPerSecond }, [beatsPerSecond])

  const syncGate = useCallback((state: JudgeState) => {
    const first = firstPendingIndex(state)
    gateRef.current = waitModeRef.current && first !== -1 ? notes[first].startBeat : null
  }, [notes, gateRef])

  const commit = useCallback((state: JudgeState) => {
    judgeRef.current = state
    setJudge(state)
    syncGate(state)
  }, [syncGate])

  useEffect(() => {
    waitModeRef.current = waitMode
    syncGate(judgeRef.current)
  }, [waitMode, syncGate])

  useEffect(() => {
    if (!isPlaying) return
    const tick = () => {
      const { state, events } = judgeTick(
        judgeRef.current,
        notes,
        { beat: getBeat(), midi: midiRef.current, beatsPerSecond: bpsRef.current, nowMs: performance.now(), heardSinceMs: midiSinceRef?.current },
        { ...DEFAULT_JUDGE_CONFIG, waitMode: waitModeRef.current, countWrongNotes },
      )
      if (events.length > 0) {
        commit(state)
        events.forEach(e => onEventRef.current(e))
      } else {
        // Held-pitch bookkeeping changed but no verdict did: no re-render needed.
        judgeRef.current = state
      }
    }
    const id = window.setInterval(tick, JUDGE_TICK_MS)
    return () => window.clearInterval(id)
  }, [isPlaying, notes, getBeat, midiRef, midiSinceRef, commit, countWrongNotes])

  const arm = useCallback((fromBeat = 0, toBeat = Infinity) => {
    commit(armJudge(notes, fromBeat, toBeat))
  }, [notes, commit])

  const finalize = useCallback((beat: number) => {
    const { state } = finalizeJudge(judgeRef.current, notes, beat)
    commit(state)
    return { summary: summarize(state), state }
  }, [notes, commit])

  return { judge, arm, finalize }
}
