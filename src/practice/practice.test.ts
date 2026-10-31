import { describe, it, expect } from 'vitest'
import { snapLoopStart, snapLoopEnd, loopRestartBeat } from './loop'
import { nextAutoTempo, clampTempo, TEMPO_MIN, TEMPO_MAX } from './tempoRamp'
import type { SongNote } from '../songs/schema'

const NOTES: SongNote[] = [
  { midiNote: 60, startBeat: 0, durationBeats: 1 },
  { midiNote: 62, startBeat: 1, durationBeats: 1 },
  { midiNote: 64, startBeat: 2, durationBeats: 2 },
  { midiNote: 65, startBeat: 4, durationBeats: 1 },
]

describe('loop snapping', () => {
  it('A snaps to the note being played', () => {
    expect(snapLoopStart(NOTES, 2.7)).toBe(2)
  })

  it('A pressed just before a note arrives snaps to that note', () => {
    expect(snapLoopStart(NOTES, 3.8)).toBe(4)
  })

  it('B snaps to the end of the note being played', () => {
    expect(snapLoopEnd(NOTES, 1, 2.3)).toBe(4)
  })

  it('B before A gives no loop', () => {
    expect(snapLoopEnd(NOTES, 2, 1.5)).toBeNull()
  })

  it('restart leaves a run-up before the loop, never before the song start', () => {
    expect(loopRestartBeat({ startBeat: 4, endBeat: 5 })).toBe(2)
    expect(loopRestartBeat({ startBeat: 1, endBeat: 2 })).toBe(0)
  })
})

describe('tempo ramp', () => {
  it('speeds up by 5 % after a clean pass', () => {
    expect(nextAutoTempo(0.6, 0.95)).toBe(0.65)
  })

  it('stops at the real tempo', () => {
    expect(nextAutoTempo(1.0, 1)).toBe(1.0)
    expect(nextAutoTempo(0.98, 1)).toBe(1.0)
  })

  it('never lowers a tempo set above 100 % by hand after a clean pass', () => {
    expect(nextAutoTempo(1.1, 1)).toBe(1.1)
  })

  it('slows down after a messy pass', () => {
    expect(nextAutoTempo(0.6, 0.4)).toBe(0.55)
  })

  it('keeps the tempo in between', () => {
    expect(nextAutoTempo(0.6, 0.75)).toBe(0.6)
  })

  it('stays within bounds', () => {
    expect(nextAutoTempo(TEMPO_MIN, 0)).toBe(TEMPO_MIN)
    expect(clampTempo(5)).toBe(TEMPO_MAX)
  })
})
