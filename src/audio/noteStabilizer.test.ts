import { describe, it, expect } from 'vitest'
import { stabilize, INITIAL_STABILIZER, TREBLE_STABILIZER, type RawFrame } from './noteStabilizer'

const FRAME_MS = 43 // 2048 samples at 48 kHz

/** Runs frames [midi, clarity, rms] spaced FRAME_MS apart; returns the steady notes. */
function run(frames: [number | null, number, number][]): (number | null)[] {
  let state = INITIAL_STABILIZER
  return frames.map(([midi, clarity, rms], i) => {
    const frame: RawFrame = { midi, clarity, rms, nowMs: i * FRAME_MS }
    const r = stabilize(state, frame, TREBLE_STABILIZER)
    state = r.state
    return r.note
  })
}

const held = (n: number, midi = 60, clarity = 0.95, rms = 0.2): [number | null, number, number][] =>
  Array.from({ length: n }, () => [midi, clarity, rms])

describe('noteStabilizer', () => {
  it('starts a clear, loud note immediately', () => {
    expect(run([[60, 0.95, 0.2]])).toEqual([60])
  })

  it('ignores a clear pitch in silence (room noise)', () => {
    expect(run([[60, 0.95, 0.001]])).toEqual([null])
  })

  it('keeps a held note through clarity dips (musette beating) instead of blinking', () => {
    const frames = [...held(3), [60, 0.7, 0.18], [null, 0.3, 0.15], [60, 0.65, 0.2], [null, 0.2, 0.2], ...held(2)] as [number | null, number, number][]
    expect(run(frames).every(n => n === 60)).toBe(true)
  })

  it('ignores a one-buffer octave jump or out-of-range estimate', () => {
    const frames = [...held(3), [72, 0.9, 0.2], ...held(2), [19, 0.9, 0.2], ...held(2)] as [number | null, number, number][]
    expect(run(frames).every(n => n === 60)).toBe(true)
  })

  it('switches to a new note once it is heard twice in a row (legato)', () => {
    const out = run([...held(3), ...held(3, 62)])
    expect(out).toEqual([60, 60, 60, 60, 62, 62])
  })

  it('releases quickly when the button is let go (level falls)', () => {
    // 80 ms holdoff ≈ 2 frames of grace, then silence.
    const out = run([...held(3), [null, 0.1, 0.002], [null, 0.1, 0.002], [null, 0.1, 0.002], [null, 0.1, 0.002]])
    expect(out.slice(0, 3)).toEqual([60, 60, 60])
    expect(out[out.length - 1]).toBeNull()
  })

  it('does not hold an unclear sound forever', () => {
    const unclear = Array.from({ length: 15 }, () => [null, 0.2, 0.2] as [number | null, number, number]) // ~650 ms
    const out = run([...held(2), ...unclear])
    expect(out[3]).toBe(60)
    expect(out[out.length - 1]).toBeNull()
  })
})
