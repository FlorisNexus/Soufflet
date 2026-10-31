/**
 * @file usePlayerState.ts
 * @description Timing engine for song playback using requestAnimationFrame.
 * Besides play/stop/seek/tempo it supports the practice features: a wait-mode gate
 * that holds the clock on a note, and a loop end that hands control back to the caller.
 * End-of-song and end-of-loop are reported through callbacks fired from the frame loop
 * (not from effects), so callers can update their own state right away.
 */

import { useState, useRef, useCallback, useEffect, type RefObject } from 'react'
import type { Song } from '../songs/schema'
import { clampTempo } from '../practice/tempoRamp'

/**
 * State for the song player.
 */
type PlayerState = {
  /** Whether the song is currently playing */
  isPlaying: boolean
  /** The current position in the song (beats) */
  currentBeat: number
  /** Multiplier for the song's BPM (TEMPO_MIN to TEMPO_MAX) */
  tempoMultiplier: number
  /** Whether the song has reached the end */
  isFinished: boolean
}

type UsePlayerStateReturn = PlayerState & {
  play: () => void
  stop: () => void
  seek: (beat: number) => void
  setTempoMultiplier: (m: number) => void
  totalBeats: number
  /** Current position, updated by the clock every frame (no render needed to read it). */
  beatRef: RefObject<number>
  /** Incremented on every play / stop / seek: lets frame consumers tell a jump from playback. */
  seekEpochRef: RefObject<number>
  /**
   * Exact position right now, computed from the clock's anchor (not the last animation
   * frame), gate and song end included. The note judge measures attack timing with it,
   * so rhythm feedback stays exact even when the browser drops frames.
   */
  beatNow: () => number
}

type PlayerOptions = {
  /** Tempo multiplier to start with (e.g. the one remembered for this song). */
  initialTempo?: number
  /**
   * Wait-mode gate: when it holds a beat, the clock stops there until the gate moves
   * on (the note was played) or is cleared. Read every frame, so it can change freely.
   */
  gateRef?: RefObject<number | null>
  /** Beat at which `onLoopEnd` fires (A-B loop). Read every frame. */
  loopEndRef?: RefObject<number | null>
  /** Called once when playback crosses `loopEndRef`; expected to seek back. */
  onLoopEnd?: () => void
  /** Called once when the song reaches its end. */
  onFinish?: () => void
  /** Song end when it is not the last right-hand note (left-hand part, left-only exercise). */
  endBeat?: number
}

/**
 * Custom hook that manages the timing and playback state of a song.
 * Uses requestAnimationFrame for precise synchronization with the Canvas renderer.
 * @param song - The song to play.
 * @param options - Practice options (initial tempo, wait-mode gate, loop, callbacks).
 * @returns Player state and control functions.
 */
export function usePlayerState(song: Song, options: PlayerOptions = {}): UsePlayerStateReturn {
  const { gateRef, loopEndRef, onLoopEnd, onFinish } = options
  const [initialTempo] = useState(() => clampTempo(options.initialTempo ?? 1))
  const [state, setState] = useState<PlayerState>({
    isPlaying: false,
    currentBeat: 0,
    tempoMultiplier: initialTempo,
    isFinished: false,
  })

  const rafRef = useRef<number | null>(null)
  const startTimeRef = useRef<number | null>(null)
  const startBeatRef = useRef(0)
  const tempoRef = useRef(initialTempo)
  const isPlayingRef = useRef(false)
  const beatRef = useRef(0)
  const seekEpochRef = useRef(0)
  const callbacksRef = useRef({ onLoopEnd, onFinish })

  useEffect(() => { callbacksRef.current = { onLoopEnd, onFinish } }, [onLoopEnd, onFinish])

  const totalBeats = options.endBeat ?? (song.notes.length > 0
    ? song.notes.reduce((max, n) => Math.max(max, n.startBeat + n.durationBeats), 0)
    : 0)

  // `tickRef` breaks the self-reference cycle that would otherwise force `tick`
  // to capture itself in its own closure (a lint error: react-hooks/immutability).
  const tickRef = useRef<(timestamp: number) => void>(() => {})

  const scheduleFrame = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current)
    rafRef.current = requestAnimationFrame(tickRef.current)
  }, [])

  useEffect(() => {
    const loop = (timestamp: number) => {
      if (startTimeRef.current === null) startTimeRef.current = timestamp

      const elapsedSeconds = Math.max(0, timestamp - startTimeRef.current) / 1000
      const beatsPerSecond = (song.bpm / 60) * tempoRef.current
      let currentBeat = startBeatRef.current + elapsedSeconds * beatsPerSecond

      // Wait mode: hold at the gate, re-anchoring the clock there so playback resumes
      // smoothly from the gate (not with a jump) once it is released. A gate behind
      // the anchor (stale after a seek) is ignored rather than jumping backwards.
      const gate = gateRef?.current ?? null
      if (gate !== null && gate >= startBeatRef.current && currentBeat > gate) {
        currentBeat = gate
        startBeatRef.current = gate
        startTimeRef.current = timestamp
      }

      const loopEnd = loopEndRef?.current ?? null
      if (loopEnd !== null && loopEnd > startBeatRef.current && currentBeat >= loopEnd) {
        callbacksRef.current.onLoopEnd?.()
        // A seek inside the callback already scheduled the next frame from the loop start.
        if (startTimeRef.current === null) return
      }

      beatRef.current = Math.min(currentBeat, totalBeats)
      if (currentBeat >= totalBeats) {
        isPlayingRef.current = false
        rafRef.current = null
        setState(prev => ({ ...prev, isPlaying: false, currentBeat: totalBeats, isFinished: true }))
        callbacksRef.current.onFinish?.()
        return
      }

      setState(prev => (prev.currentBeat === currentBeat ? prev : { ...prev, currentBeat }))
      rafRef.current = requestAnimationFrame(tickRef.current)
    }
    tickRef.current = loop
  }, [song.bpm, totalBeats, gateRef, loopEndRef])

  const play = useCallback(() => {
    seekEpochRef.current += 1
    // Anchor the clock now, not at the next animation frame (which can be late when the
    // browser drops frames): beat 0 is the moment playback starts, for the judge too.
    startTimeRef.current = performance.now()
    isPlayingRef.current = true
    // Respect any position set by seek(); default 0 on first play or after stop().
    setState(prev => ({ ...prev, isPlaying: true, isFinished: false, currentBeat: startBeatRef.current }))
    scheduleFrame()
  }, [scheduleFrame])

  const stop = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current)
    rafRef.current = null
    isPlayingRef.current = false
    startTimeRef.current = null
    startBeatRef.current = 0
    beatRef.current = 0
    seekEpochRef.current += 1
    setState({ isPlaying: false, currentBeat: 0, tempoMultiplier: tempoRef.current, isFinished: false })
  }, [])

  const seek = useCallback((beat: number) => {
    const clamped = Math.max(0, Math.min(beat, totalBeats))
    startBeatRef.current = clamped
    beatRef.current = clamped
    seekEpochRef.current += 1
    startTimeRef.current = null
    // Restart the frame loop from the new position while keeping playback active.
    if (isPlayingRef.current) scheduleFrame()
    setState(prev => ({ ...prev, currentBeat: clamped, isFinished: false }))
  }, [totalBeats, scheduleFrame])

  const setTempoMultiplier = useCallback((requested: number) => {
    const m = clampTempo(requested)
    // Re-anchor the beat clock at the current position so tempo changes apply
    // immediately without causing a visual jump (startBeatRef absorbs the drift).
    if (startTimeRef.current !== null) {
      const elapsed = (performance.now() - startTimeRef.current) / 1000
      const anchored = startBeatRef.current + elapsed * (song.bpm / 60) * tempoRef.current
      // Never re-anchor past a wait-mode gate, or the held note would be skipped.
      const gate = gateRef?.current ?? null
      const gated = gate !== null && gate >= startBeatRef.current
      startBeatRef.current = gated ? Math.min(anchored, gate) : anchored
      startTimeRef.current = null
    }
    tempoRef.current = m
    setState(prev => ({ ...prev, tempoMultiplier: m }))
  }, [song.bpm, gateRef])

  useEffect(() => {
    return () => { if (rafRef.current) cancelAnimationFrame(rafRef.current) }
  }, [])

  const beatNow = useCallback(() => {
    if (!isPlayingRef.current || startTimeRef.current === null) return beatRef.current
    let beat = startBeatRef.current + ((performance.now() - startTimeRef.current) / 1000) * (song.bpm / 60) * tempoRef.current
    const gate = gateRef?.current ?? null
    if (gate !== null && gate >= startBeatRef.current) beat = Math.min(beat, gate)
    return Math.min(beat, totalBeats)
  }, [song.bpm, gateRef, totalBeats])

  return { ...state, play, stop, seek, setTempoMultiplier, totalBeats, beatRef, seekEpochRef, beatNow }
}
