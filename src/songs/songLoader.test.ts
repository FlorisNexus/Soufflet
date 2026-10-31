import { describe, it, expect } from 'vitest'
import { SONGS, EXERCISES, getSongById } from './songLoader'

const ALL = [...SONGS, ...EXERCISES]
import { getLayout } from '../constants/layouts'

describe('songLoader', () => {
  it('loads at least 2 songs', () => {
    expect(SONGS.length).toBeGreaterThanOrEqual(2)
  })

  it('each song has required fields', () => {
    for (const song of ALL) {
      expect(song.id).toBeTruthy()
      expect(song.title).toBeTruthy()
      expect(song.bpm).toBeGreaterThan(0)
      // Left-hand-only exercises have no melody, only a chord chart.
      expect(song.notes.length + (song.chords?.length ?? 0)).toBeGreaterThan(0)
    }
  })

  it('each note has valid midiNote (21–108)', () => {
    for (const song of ALL) {
      for (const note of song.notes) {
        expect(note.midiNote).toBeGreaterThanOrEqual(21)
        expect(note.midiNote).toBeLessThanOrEqual(108)
        expect(note.startBeat).toBeGreaterThanOrEqual(0)
        expect(note.durationBeats).toBeGreaterThan(0)
      }
    }
  })

  // The right hand plays one note at a time and the judge assumes notes sorted by start.
  it('every song is monophonic: sorted, no overlapping notes', () => {
    for (const song of ALL) {
      for (let i = 1; i < song.notes.length; i++) {
        const prev = song.notes[i - 1]
        const note = song.notes[i]
        expect(note.startBeat, `${song.id} note ${i}`).toBeGreaterThanOrEqual(prev.startBeat + prev.durationBeats)
      }
    }
  })

  it('every note exists on the right-hand keyboard', () => {
    const layout = getLayout('C')
    for (const song of ALL) {
      for (const note of song.notes) {
        expect(layout.has(note.midiNote), `${song.id} midi ${note.midiNote}`).toBe(true)
      }
    }
  })

  it('getSongById returns correct song', () => {
    const song = getSongById('au-clair-de-la-lune')
    expect(song?.title).toBe('Au Clair de la Lune')
  })

  it('chord charts are contiguous, in order, with valid roots and shapes', () => {
    for (const song of ALL.filter(s => s.chords)) {
      song.chords!.forEach((c, i) => {
        expect(c.root, song.id).toBeGreaterThanOrEqual(0)
        expect(c.root, song.id).toBeLessThan(12)
        expect(['maj', 'min', '7', 'dim'], song.id).toContain(c.quality)
        if (i > 0) expect(c.startBeat, `${song.id} chord ${i}`).toBe(song.chords![i - 1].startBeat + song.chords![i - 1].durationBeats)
      })
    }
  })

  it('ids are unique across songs and exercises', () => {
    expect(new Set(ALL.map(s => s.id)).size).toBe(ALL.length)
  })

  it('every exercise has a coaching tip and finds itself by id', () => {
    expect(EXERCISES.length).toBeGreaterThanOrEqual(6)
    for (const ex of EXERCISES) {
      expect(ex.tip, ex.id).toBeTruthy()
      expect(getSongById(ex.id)).toBe(ex)
    }
  })

  it('getSongById returns undefined for unknown id', () => {
    expect(getSongById('does-not-exist')).toBeUndefined()
  })
})
