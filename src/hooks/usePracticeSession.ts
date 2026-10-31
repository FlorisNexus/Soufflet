// usePracticeSession.ts — orchestrates one Player session: microphone, clock, note
// judge, practice options (wait mode, automatic tempo, A-B loop) and pass results, for
// the right hand, the left hand (bass + chords, judged from the left-hand detector) or
// both (the melody is judged, the accompaniment is guided).
// WHY a hook: these pieces depend on each other (the judge gates the clock, the clock
// ends passes, passes move the tempo); keeping the wiring here leaves Player.tsx as layout.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Song, SongNote } from '../songs/schema'
import type { AccordionSystem } from '../constants/layouts'
import { midiToFrenchNameWithOctave } from '../constants/notes'
import { useAudio } from './useAudio'
import { usePlayerState } from './usePlayerState'
import { useSongJudge } from './useSongJudge'
import {
  DEFAULT_JUDGE_CONFIG, firstPendingIndex, precisionOf, summarize, upcomingIndices, type JudgeEvent,
} from '../practice/noteJudge'
import { loopRestartBeat, snapLoopEnd, snapLoopStart, type LoopRange } from '../practice/loop'
import { suggestFingering } from '../practice/fingering'
import { passOutcomes, weakestNotes } from '../practice/weakNotes'
import { DRILL_ID } from '../practice/drill'
import { noteStatsStore } from '../store/noteStats'
import { clampTempo, nextAutoTempo, TEMPO_STEP } from '../practice/tempoRamp'
import { progressStore } from '../store/progressStore'
import { loadPracticePrefs, savePracticePrefs, type PracticePrefs } from '../store/practicePrefs'
import type { PassResult } from '../display/PlayerOverlays'
import type { UpcomingNote } from '../display/ButtonLayout'
import type { LeftCue } from '../display/BassLayout'
import { decodeLeft, songEndBeat, songLeftEvents } from '../songs/leftHand'
import { buttonInstruction } from '../display/leftLane'
import { chordName, pcToName } from '../constants/stradella'
import { progressKey, type Hands } from '../practice/hands'
import { useLeftHand } from './useLeftHand'
import { useMetronome } from './useMetronome'
import { attackLabel, describeRhythm, rhythmReport } from '../practice/rhythm'
import { practiceLog } from '../store/practiceLog'

/** Name of what the left-hand detector heard. */
function leftCodeName(code: number): string {
  const d = decodeLeft(code)
  return d.kind === 'bass' ? `basse ${pcToName(d.pc)}` : `accord ${chordName(d.root, d.quality)}`
}

export type Feedback = { result: 'correct' | 'wrong'; expectedName?: string; playedName?: string; detail?: string }

const COUNTDOWN_FROM = 3
const UPCOMING_COUNT = 3

export function usePracticeSession(song: Song, system: AccordionSystem, hands: Hands = 'droite') {
  const audio = useAudio(system)
  const leftOnly = hands === 'gauche'
  const leftEvents = useMemo(() => songLeftEvents(song), [song])
  const left = useLeftHand(leftOnly)
  // What the judge scores: the melody, or — left hand alone — the bass/chord buttons.
  const judged = useMemo((): SongNote[] => (leftOnly
    ? leftEvents.map(e => ({ midiNote: e.code, startBeat: e.startBeat, durationBeats: e.durationBeats }))
    : song.notes), [leftOnly, leftEvents, song.notes])
  const gateRef = useRef<number | null>(null)
  const loopEndRef = useRef<number | null>(null)
  const timers = useRef<{ feedback?: number; toast?: number; countdown?: number }>({})
  // The clock's end-of-pass callbacks need the judge, which needs the clock: refs break the cycle.
  const onLoopEndRef = useRef<() => void>(() => {})
  const onFinishRef = useRef<() => void>(() => {})
  const onLoopEnd = useCallback(() => onLoopEndRef.current(), [])
  const onFinish = useCallback(() => onFinishRef.current(), [])

  const [prefs, setPrefs] = useState<PracticePrefs>(loadPracticePrefs)
  const [countdown, setCountdown] = useState<number | null>(null)
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const [loop, setLoop] = useState<LoopRange | null>(null)
  const [loopDraft, setLoopDraft] = useState<number | null>(null)
  const [laps, setLaps] = useState(0)
  const [lapToast, setLapToast] = useState<{ lap: number; result: PassResult } | null>(null)
  const [finalResult, setFinalResult] = useState<PassResult | null>(null)

  const clock = usePlayerState(song, {
    initialTempo: progressStore.getTempo(song.id) ?? 1,
    gateRef, loopEndRef, onLoopEnd, onFinish, endBeat: songEndBeat(song),
  })
  const { isPlaying, currentBeat, tempoMultiplier, totalBeats, play, stop, seek, setTempoMultiplier, beatRef, seekEpochRef, beatNow } = clock
  const beatsPerSecond = (song.bpm / 60) * tempoMultiplier

  // The lap ends a little after the last note, so a late last note can still count.
  useEffect(() => {
    loopEndRef.current = loop ? loop.endBeat + DEFAULT_JUDGE_CONFIG.lateSec * beatsPerSecond : null
  }, [loop, beatsPerSecond])

  const flash = useCallback((next: Feedback) => {
    setFeedback(next)
    window.clearTimeout(timers.current.feedback)
    timers.current.feedback = window.setTimeout(() => setFeedback(null), 700)
  }, [])

  const onJudgeEvent = useCallback((e: JudgeEvent) => {
    if (e.type === 'hit') {
      // Tempo mode: say when the attack was clearly early or late (wait mode has no timing).
      const detail = prefs.waitMode ? null : attackLabel(e.attackBeat, judged[e.index].startBeat, beatsPerSecond)
      flash(detail ? { result: 'correct', detail } : { result: 'correct' })
      return
    }
    const expectedName = leftOnly
      ? buttonInstruction(leftEvents[e.index].kind, leftEvents[e.index].column)
      : midiToFrenchNameWithOctave(song.notes[e.index].midiNote)
    const playedName = e.type === 'wrong' ? (leftOnly ? leftCodeName(e.playedMidi) : midiToFrenchNameWithOctave(e.playedMidi)) : undefined
    flash(playedName ? { result: 'wrong', expectedName, playedName } : { result: 'wrong', expectedName })
  }, [leftOnly, leftEvents, song.notes, flash, prefs.waitMode, judged, beatsPerSecond])

  const { judge, arm, finalize } = useSongJudge({
    notes: judged, isPlaying, waitMode: prefs.waitMode, beatsPerSecond,
    getBeat: beatNow, midiRef: leftOnly ? left.codeRef : audio.midiRef, gateRef, onEvent: onJudgeEvent,
    midiSinceRef: leftOnly ? undefined : audio.midiSinceRef,
    countWrongNotes: hands !== 'deux',
  })

  /** Arms the judge for what is being practised from `beat` on (whole song or the loop). */
  const armFrom = useCallback((beat: number, range: LoopRange | null) => {
    if (range) arm(Math.max(beat, range.startBeat), range.endBeat)
    else arm(beat)
  }, [arm])

  const changeTempo = useCallback((tempo: number) => {
    const t = clampTempo(tempo)
    setTempoMultiplier(t)
    progressStore.setTempo(song.id, t)
  }, [setTempoMultiplier, song.id])

  const updatePrefs = useCallback((patch: Partial<PracticePrefs>) => {
    const next = { ...prefs, ...patch }
    setPrefs(next)
    savePracticePrefs(next)
  }, [prefs])

  // Seconds of actual playing go to the practice log (pauses and menus don't count).
  const playStartRef = useRef<number | null>(null)
  const accountTime = useCallback((keepCounting: boolean) => {
    if (playStartRef.current !== null) practiceLog.addSeconds((performance.now() - playStartRef.current) / 1000)
    playStartRef.current = keepCounting ? performance.now() : null
  }, [])

  const completePass = useCallback((endBeat: number): PassResult => {
    const { summary, state } = finalize(endBeat)
    if (!leftOnly) noteStatsStore.record(passOutcomes(song.notes, state))
    const precision = precisionOf(summary, prefs.waitMode)
    const tempoAfter = prefs.autoTempo && precision !== null ? nextAutoTempo(tempoMultiplier, precision) : tempoMultiplier
    if (tempoAfter !== tempoMultiplier) changeTempo(tempoAfter)
    // Rhythm: attack timing only means something in Tempo mode; held length in both.
    const report = rhythmReport(judged, state, beatsPerSecond)
    const rhythm = prefs.waitMode ? { ...report, timed: 0, early: 0, onTime: 0, late: 0, medianOffsetMs: null } : report
    if (summary.hits > 0) {
      practiceLog.addPass({
        at: new Date().toISOString(),
        key: progressKey(song, hands),
        songId: song.id,
        hands,
        waitMode: prefs.waitMode,
        tempo: tempoMultiplier,
        precision,
        rhythm: { medianOffsetMs: rhythm.medianOffsetMs, onTime: rhythm.onTime, timed: rhythm.timed, cutShort: rhythm.cutShort },
      })
    }
    return {
      precision, waitMode: prefs.waitMode, wrongNotes: summary.wrongNotes, tempoBefore: tempoMultiplier, tempoAfter,
      rhythmLines: describeRhythm(rhythm),
    }
  }, [finalize, leftOnly, song, hands, judged, beatsPerSecond, prefs, tempoMultiplier, changeTempo])

  useEffect(() => {
    onFinishRef.current = () => {
      accountTime(false)
      const result = completePass(Infinity)
      const stars = !result.waitMode && result.precision !== null ? Math.round(result.precision * 5) : 0
      if (song.id !== DRILL_ID) progressStore.recordPlay(progressKey(song, hands), stars)
      const inSong = new Set(song.notes.map(n => n.midiNote))
      setFinalResult({ ...result, weakNotes: leftOnly ? [] : weakestNotes(noteStatsStore.getAll(), 3, inSong) })
    }
    onLoopEndRef.current = () => {
      if (!loop) return
      accountTime(true)
      const result = completePass(loop.endBeat)
      setLaps(laps + 1)
      setLapToast({ lap: laps + 1, result })
      window.clearTimeout(timers.current.toast)
      timers.current.toast = window.setTimeout(() => setLapToast(null), 2500)
      armFrom(loop.startBeat, loop)
      seek(loopRestartBeat(loop))
    }
  }, [completePass, accountTime, song, hands, leftOnly, loop, laps, armFrom, seek])

  const start = useCallback(() => {
    if (timers.current.countdown) return
    const from = loop ? loopRestartBeat(loop) : (currentBeat >= totalBeats ? 0 : currentBeat)
    stop()
    seek(from)
    armFrom(from, loop)
    setFinalResult(null)
    setLapToast(null)
    setLaps(0)
    if (!audio.isListening) audio.startListening().catch(() => {})
    let count = COUNTDOWN_FROM
    setCountdown(count)
    timers.current.countdown = window.setInterval(() => {
      count -= 1
      if (count > 0) { setCountdown(count); return }
      window.clearInterval(timers.current.countdown)
      timers.current.countdown = undefined
      setCountdown(null)
      play()
      playStartRef.current = performance.now()
    }, 1000)
  }, [loop, currentBeat, totalBeats, stop, seek, armFrom, audio, play])

  const halt = useCallback(() => {
    window.clearInterval(timers.current.countdown)
    timers.current.countdown = undefined
    setCountdown(null)
    accountTime(false)
    stop()
    armFrom(loop ? loop.startBeat : 0, loop)
    setFeedback(null)
  }, [stop, armFrom, loop, accountTime])

  const handleSeek = useCallback((beat: number) => {
    seek(beat)
    armFrom(beat, loop)
  }, [seek, armFrom, loop])

  const first = firstPendingIndex(judge)
  const waitingIndex = prefs.waitMode && isPlaying && first !== -1 && currentBeat >= judged[first].startBeat - 1e-6
    ? first : -1

  const handleLoopClick = useCallback(() => {
    // While the clock waits on a note, that note is not played yet: B ends just before it.
    const beat = waitingIndex !== -1 ? currentBeat - 1e-3 : currentBeat
    if (loop) {
      armFrom(loop.startBeat, loop) // loop already set: restart the passage
      seek(loopRestartBeat(loop))
      return
    }
    const end = loopDraft === null ? null : snapLoopEnd(judged, loopDraft, beat)
    if (loopDraft === null || end === null) {
      setLoopDraft(snapLoopStart(judged, beat))
      return
    }
    const range = { startBeat: loopDraft, endBeat: end }
    setLoop(range)
    setLoopDraft(null)
    setLaps(0)
    armFrom(range.startBeat, range)
    seek(loopRestartBeat(range))
  }, [waitingIndex, currentBeat, loop, loopDraft, judged, armFrom, seek])

  const handleLoopClear = useCallback(() => {
    setLoop(null)
    setLoopDraft(null)
    setLaps(0)
    armFrom(currentBeat, null)
  }, [armFrom, currentBeat])

  // Space bar starts / stops: both hands are on the instrument, a key is easier than a click.
  const spaceRef = useRef(() => {})
  useEffect(() => { spaceRef.current = isPlaying ? halt : start }, [isPlaying, halt, start])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.repeat) return
      e.preventDefault()
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
      spaceRef.current()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // Microphone on from the start so the keyboard lights up before a session begins.
  const { startListening, stopListening } = audio
  useEffect(() => {
    startListening().catch(() => {})
    const t = timers.current
    return () => {
      accountTime(false)
      stopListening()
      window.clearTimeout(t.feedback)
      window.clearTimeout(t.toast)
      window.clearInterval(t.countdown)
    }
  }, [startListening, stopListening, accountTime])

  useMetronome(prefs.metronome, totalBeats, isPlaying, beatRef, seekEpochRef)

  const summary = useMemo(() => summarize(judge), [judge])
  const fingering = useMemo(() => suggestFingering(song.notes, system), [song.notes, system])
  const fingers = useMemo(
    () => (prefs.showFingering ? fingering.map(f => f?.finger ?? null) : undefined),
    [fingering, prefs.showFingering],
  )
  const upcoming = useMemo((): UpcomingNote[] => (leftOnly ? [] : upcomingIndices(judge, UPCOMING_COUNT)).map(i => {
    const f = fingering[i]
    return {
      midi: song.notes[i].midiNote,
      ...(f ? { row: f.row, col: f.col } : {}),
      ...(f && prefs.showFingering ? { finger: f.finger } : {}),
    }
  }), [leftOnly, judge, song.notes, fingering, prefs.showFingering])

  // Next left-hand buttons: from the judge when the left hand is scored, from the clock otherwise.
  const leftCues = useMemo((): LeftCue[] => {
    const toCue = (i: number) => ({ kind: leftEvents[i].kind, column: leftEvents[i].column, finger: leftEvents[i].finger })
    if (leftOnly) return upcomingIndices(judge, UPCOMING_COUNT).map(toCue)
    const first = leftEvents.findIndex(e => e.startBeat >= currentBeat - 1e-3)
    return first === -1 ? [] : leftEvents.slice(first, first + UPCOMING_COUNT).map((_, k) => toCue(first + k))
  }, [leftOnly, judge, leftEvents, currentBeat])

  return {
    audio, clock, judge, summary, upcoming, fingers, waitingIndex,
    hands, leftOnly, leftEvents, leftCues, leftCode: left.code,
    precision: precisionOf(summary, prefs.waitMode),
    prefs, updatePrefs,
    tempoStep: (direction: -1 | 1) => changeTempo(tempoMultiplier + direction * TEMPO_STEP),
    countdown, feedback, finalResult, lapToast,
    loop, loopDraft, laps, loopState: (loop ? 'on' : loopDraft !== null ? 'draft' : 'off') as 'on' | 'draft' | 'off',
    start, halt, handleSeek, handleLoopClick, handleLoopClear,
  }
}
