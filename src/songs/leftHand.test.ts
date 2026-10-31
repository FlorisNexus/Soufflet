import { describe, it, expect } from 'vitest'
import { leftHandEvents, chordCode, decodeLeft, songEndBeat, songLeftEvents } from './leftHand'
import { getSongById } from './songLoader'
import type { ChordSpan } from './schema'

const C4: ChordSpan = { startBeat: 0, durationBeats: 4, root: 0, quality: 'maj' }
const G7: ChordSpan = { startBeat: 4, durationBeats: 4, root: 7, quality: '7' }

describe('leftHandEvents', () => {
  it('polka: bass on 1 and 3 (finger 3), chord on 2 and 4 (finger 2)', () => {
    const ev = leftHandEvents([C4], 'polka')
    expect(ev.map(e => [e.startBeat, e.kind, e.column, e.finger])).toEqual([
      [0, 'bass', 0, 3], [1, 'maj', 0, 2], [2, 'bass', 0, 3], [3, 'maj', 0, 2],
    ])
  })

  it('a chord change follows the chart (Do then Sol7)', () => {
    const ev = leftHandEvents([C4, G7], 'polka')
    expect(ev.slice(4).map(e => [e.kind, e.column])).toEqual([['bass', 7], ['7', 7], ['bass', 7], ['7', 7]])
  })

  it('alternating bass: the second bass is the fifth, one button lower (Do → Sol)', () => {
    const ev = leftHandEvents([C4], 'polka-alternee').filter(e => e.kind === 'bass')
    expect(ev.map(e => e.column)).toEqual([0, 7])
  })

  it('valse: bass then two chords, every 3 beats', () => {
    const ev = leftHandEvents([{ startBeat: 0, durationBeats: 6, root: 0, quality: 'maj' }], 'valse')
    expect(ev.map(e => e.kind)).toEqual(['bass', 'maj', 'maj', 'bass', 'maj', 'maj'])
  })

  it('never overlaps: one left-hand button at a time', () => {
    const ev = leftHandEvents([C4, G7], 'polka')
    for (let i = 1; i < ev.length; i++) {
      expect(ev[i].startBeat).toBeGreaterThanOrEqual(ev[i - 1].startBeat + ev[i - 1].durationBeats)
    }
  })

  it('codes: bass = pitch class, chord = unique code that decodes back', () => {
    const [bass, chord] = leftHandEvents([G7], 'polka').slice(0, 2)
    expect(bass.code).toBe(7)
    expect(decodeLeft(chord.code)).toEqual({ kind: 'chord', root: 7, quality: '7' })
    expect(new Set([chordCode(0, 'maj'), chordCode(0, 'min'), chordCode(4, 'min'), chordCode(11, 'dim')]).size).toBe(4)
  })
})

describe('Ode à la joie', () => {
  const ode = getSongById('ode-a-la-joie')!

  it('bars 10–12 are the real melody: Ré Mi-Fa Mi Do | Ré Mi-Fa Mi Ré | Do Ré Sol', () => {
    const bar = (n: number) => ode.notes.filter(x => x.startBeat >= (n - 1) * 4 && x.startBeat < n * 4).map(x => [x.midiNote, x.durationBeats])
    expect(bar(10)).toEqual([[62, 1], [64, 0.5], [65, 0.5], [64, 1], [60, 1]])
    expect(bar(11)).toEqual([[62, 1], [64, 0.5], [65, 0.5], [64, 1], [62, 1]])
    expect(bar(12)).toEqual([[60, 1], [62, 1], [55, 2]])
  })

  it('is accompanied with only two chords, Do and Sol7, across all 16 bars', () => {
    const roots = new Set(ode.chords!.map(c => `${c.root}${c.quality}`))
    expect(roots).toEqual(new Set(['0maj', '77']))
    expect(songEndBeat(ode)).toBe(64)
    expect(songLeftEvents(ode).length).toBe(64) // one left-hand button per beat
  })
})
