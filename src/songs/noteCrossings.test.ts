import { describe, it, expect } from 'vitest'
import { notesCrossed, crossingFrom } from './noteCrossings'
import type { SongNote } from './schema'

const NOTES: SongNote[] = [
  { midiNote: 60, startBeat: 0, durationBeats: 1 },
  { midiNote: 62, startBeat: 1, durationBeats: 1 },
  { midiNote: 64, startBeat: 2, durationBeats: 1 },
]

describe('notesCrossed', () => {
  it('fires a note once when the position moves past its start', () => {
    expect(notesCrossed(NOTES, 0.98, 1.01).map(n => n.midiNote)).toEqual([62])
    expect(notesCrossed(NOTES, 1.01, 1.04)).toEqual([])
  })

  it('fires nothing while the position does not move (paused)', () => {
    expect(notesCrossed(NOTES, 1, 1)).toEqual([])
  })

  it('fires a note at the very start of playback', () => {
    expect(notesCrossed(NOTES, crossingFrom(null, 0), 0).map(n => n.midiNote)).toEqual([60])
  })
})

describe('crossingFrom', () => {
  it('keeps the previous position during normal playback', () => {
    expect(crossingFrom(0.5, 0.52)).toBe(0.5)
  })

  it('a slow frame still fires every note it skipped over (once each)', () => {
    expect(notesCrossed(NOTES, crossingFrom(0.1, 2.5), 2.5).map(n => n.midiNote)).toEqual([62, 64])
  })

  it('resyncs after a seek (signalled as null) instead of firing every skipped note', () => {
    expect(notesCrossed(NOTES, crossingFrom(null, 2.5), 2.5)).toEqual([])
  })

  it('resyncs after a stalled tab instead of firing a burst', () => {
    expect(crossingFrom(0.1, 9)).toBeCloseTo(8.999)
  })

  it('resyncs after a backwards seek', () => {
    expect(crossingFrom(2.5, 0.5)).toBeCloseTo(0.499)
  })
})
