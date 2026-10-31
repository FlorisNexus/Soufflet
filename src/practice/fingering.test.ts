import { describe, it, expect } from 'vitest'
import { suggestFingering, buttonY } from './fingering'
import { getAllButtons } from '../constants/layouts'
import { SONGS } from '../songs/songLoader'
import type { SongNote } from '../songs/schema'

const seq = (midis: number[]): SongNote[] => midis.map((midiNote, i) => ({ midiNote, startBeat: i, durationBeats: 1 }))
const midiAt = (row: number, col: number) => getAllButtons('C').find(b => b.row === row && b.col === col)?.midi

describe('suggestFingering', () => {
  it('always suggests a button that really plays the note, with a finger 2–5', () => {
    for (const song of SONGS) {
      suggestFingering(song.notes, 'C').forEach((f, i) => {
        expect(f, `${song.id} #${i}`).not.toBeNull()
        expect(midiAt(f!.row, f!.col)).toBe(song.notes[i].midiNote)
        expect([2, 3, 4, 5]).toContain(f!.finger)
      })
    }
  })

  it('a single note uses the principal button', () => {
    const [f] = suggestFingering(seq([60]), 'C')
    expect(f).toMatchObject({ row: 1, col: 5 }) // Do4 = rangée 2, position 6
  })

  it('a repeated note keeps the same button and finger', () => {
    const f = suggestFingering(seq([60, 60, 60]), 'C')
    expect(new Set(f.map(x => `${x!.row}-${x!.col}-${x!.finger}`)).size).toBe(1)
  })

  it('Do Ré Mi fits under the hand: three different fingers, ascending', () => {
    const f = suggestFingering(seq([60, 62, 64]), 'C').map(x => x!.finger)
    expect(f[0]).toBeLessThan(f[1])
    expect(f[1]).toBeLessThan(f[2])
  })

  it('a stepwise scale never plays two different notes in a row with the same finger', () => {
    const scale = [60, 62, 64, 65, 67, 69, 71, 72, 71, 69, 67, 65, 64, 62, 60]
    const f = suggestFingering(seq(scale), 'C')
    for (let i = 1; i < f.length; i++) expect(f[i]!.finger, `note ${i}`).not.toBe(f[i - 1]!.finger)
  })

  it('a note out of the keyboard range gets no suggestion and does not break the rest', () => {
    const f = suggestFingering(seq([60, 20, 62]), 'C')
    expect(f[1]).toBeNull()
    expect(f[0]).not.toBeNull()
    expect(f[2]).not.toBeNull()
  })
})

describe('buttonY', () => {
  it('shifts the 18-button rows up by half a position, like the keyboard drawing', () => {
    expect(buttonY(1, 5)).toBe(4.5) // rangée 2 (18 buttons)
    expect(buttonY(2, 5)).toBe(5)   // rangée 3 (17 buttons)
  })
})
