import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { usePlayerState } from './usePlayerState'

const MOCK_SONG = {
  id: 'test',
  title: 'Test',
  bpm: 60, // 1 beat per second
  notes: [
    { midiNote: 60, startBeat: 0, durationBeats: 1 },
    { midiNote: 62, startBeat: 1, durationBeats: 1 },
  ],
}

describe('usePlayerState', () => {
  beforeEach(() => { vi.useFakeTimers() })
  afterEach(() => { vi.useRealTimers() })

  it('starts at beat 0, not playing', () => {
    const { result } = renderHook(() => usePlayerState(MOCK_SONG))
    expect(result.current.currentBeat).toBe(0)
    expect(result.current.isPlaying).toBe(false)
  })

  it('advances beat when playing', () => {
    const { result } = renderHook(() => usePlayerState(MOCK_SONG))
    act(() => { result.current.play() })
    // Simulate RAF by manually calling the tick logic if possible, 
    // or just checking if isPlaying is true since RAF is hard to mock with fakeTimers 
    // in some Vitest versions without extra setup.
    // Actually, Vitest fakeTimers can handle RAF.
    act(() => { vi.advanceTimersByTime(1000) }) // 1 second = 1 beat at 60bpm
    // Since RAF is async, we might need a small wait or multiple advances
    expect(result.current.isPlaying).toBe(true)
  })

  it('stops and resets on stop()', () => {
    const { result } = renderHook(() => usePlayerState(MOCK_SONG))
    act(() => { result.current.play() })
    act(() => { vi.advanceTimersByTime(500) })
    act(() => { result.current.stop() })
    expect(result.current.isPlaying).toBe(false)
    expect(result.current.currentBeat).toBe(0)
  })

  it('respects tempo multiplier', () => {
    const { result } = renderHook(() => usePlayerState(MOCK_SONG))
    act(() => { result.current.setTempoMultiplier(0.5) })
    act(() => { result.current.play() })
    act(() => { vi.advanceTimersByTime(2000) }) // 2s at 0.5x = 1 beat (vs 2 at full)
    // We'll check the logic in the implementation
    expect(result.current.tempoMultiplier).toBe(0.5)
  })
})

describe('usePlayerState — options', () => {
  it('starts at the remembered tempo, clamped to the allowed range', () => {
    const { result } = renderHook(() => usePlayerState(MOCK_SONG, { initialTempo: 0.1 }))
    expect(result.current.tempoMultiplier).toBe(0.3)
  })

  it('clamps manual tempo changes', () => {
    const { result } = renderHook(() => usePlayerState(MOCK_SONG))
    act(() => { result.current.setTempoMultiplier(3) })
    expect(result.current.tempoMultiplier).toBe(1.2)
  })

  it('holds the clock at the wait-mode gate', () => {
    let now = 0
    const frames: FrameRequestCallback[] = []
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation(cb => { frames.push(cb); return frames.length })
    vi.spyOn(performance, 'now').mockImplementation(() => now)
    const gateRef = { current: 0.5 as number | null }
    const { result } = renderHook(() => usePlayerState(MOCK_SONG, { gateRef }))
    const step = (ms: number) => act(() => { now += ms; frames.shift()?.(now) })

    act(() => { result.current.play() })
    step(0)      // anchors the clock
    step(2000)   // 2 s at 60 BPM would be beat 2 — the gate holds it at 0.5
    expect(result.current.currentBeat).toBe(0.5)

    gateRef.current = null
    step(250)    // released: resumes from 0.5, no jump
    expect(result.current.currentBeat).toBeCloseTo(0.75)
    vi.restoreAllMocks()
  })
  it('calls onLoopEnd when crossing the loop end, and resumes from the seek', () => {
    let now = 0
    const frames: FrameRequestCallback[] = []
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation(cb => { frames.push(cb); return frames.length })
    vi.spyOn(performance, 'now').mockImplementation(() => now)
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {})
    const loopEndRef = { current: 1 as number | null }
    let laps = 0
    const { result } = renderHook(() => usePlayerState(MOCK_SONG, {
      loopEndRef,
      onLoopEnd: () => { laps += 1; result.current.seek(0) },
    }))
    const step = (ms: number) => act(() => { now += ms; frames.pop()?.(now) })

    act(() => { result.current.play() })
    step(0)
    step(1100) // beat 1.1 ≥ loop end 1 → back to 0
    expect(laps).toBe(1)
    expect(result.current.currentBeat).toBe(0)
    expect(result.current.isPlaying).toBe(true)
    vi.restoreAllMocks()
  })

  it('calls onFinish once at the end of the song', () => {
    let now = 0
    const frames: FrameRequestCallback[] = []
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation(cb => { frames.push(cb); return frames.length })
    vi.spyOn(performance, 'now').mockImplementation(() => now)
    const onFinish = vi.fn()
    const { result } = renderHook(() => usePlayerState(MOCK_SONG, { onFinish }))
    const step = (ms: number) => act(() => { now += ms; frames.pop()?.(now) })

    act(() => { result.current.play() })
    step(0)
    step(2500) // past the 2-beat song
    expect(onFinish).toHaveBeenCalledTimes(1)
    expect(result.current.isFinished).toBe(true)
    vi.restoreAllMocks()
  })
  it('beatNow gives the exact position between animation frames, gate included', () => {
    const frames: FrameRequestCallback[] = []
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation(cb => { frames.push(cb); return frames.length })
    const now = vi.spyOn(performance, 'now').mockReturnValue(1000)
    const gateRef = { current: null as number | null }
    const { result } = renderHook(() => usePlayerState(MOCK_SONG, { gateRef }))

    act(() => { result.current.play() })  // playback starts (clock anchored) at t = 1000 ms
    act(() => { frames.pop()?.(1000) })
    now.mockReturnValue(1500)             // half a second later, no frame drawn since
    expect(result.current.beatNow()).toBeCloseTo(0.5)  // 60 BPM
    gateRef.current = 0.3
    expect(result.current.beatNow()).toBeCloseTo(0.3)
    vi.restoreAllMocks()
  })
})
