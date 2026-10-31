import { describe, it, expect, beforeEach } from 'vitest'
import { passOutcomes, addOutcomes, weakestNotes, MIN_SEEN } from './weakNotes'
import { buildDrill, DRILL_ID } from './drill'
import { armJudge, type JudgeState } from './noteJudge'
import { noteStatsStore } from '../store/noteStats'
import { getLayout } from '../constants/layouts'
import type { SongNote } from '../songs/schema'

const NOTES: SongNote[] = [60, 62, 64, 65].map((midiNote, i) => ({ midiNote, startBeat: i, durationBeats: 1 }))

function judged(verdicts: JudgeState['verdicts'], wrong = [0, 0, 0, 0]): JudgeState {
  return { ...armJudge(NOTES), verdicts, wrongAttempts: wrong }
}

describe('passOutcomes', () => {
  it('a missed note and a note played after a wrong one are errors', () => {
    const out = passOutcomes(NOTES, judged(['hit', 'miss', 'hit', 'hit'], [0, 0, 2, 0]))
    expect(out).toEqual([
      { midi: 60, error: false },
      { midi: 62, error: true },
      { midi: 64, error: true },
      { midi: 65, error: false },
    ])
  })

  it('ignores skipped and pending notes', () => {
    expect(passOutcomes(NOTES, judged(['skipped', 'hit', 'pending', 'skipped']))).toEqual([{ midi: 62, error: false }])
  })

  it('an empty pass (nothing played) records nothing', () => {
    expect(passOutcomes(NOTES, judged(['miss', 'miss', 'miss', 'miss']))).toEqual([])
  })
})

describe('weakestNotes', () => {
  it('ranks by error rate, needs enough occurrences, and can be limited to a song', () => {
    let stats = {}
    for (let i = 0; i < 4; i++) {
      stats = addOutcomes(stats, [
        { midi: 60, error: false },
        { midi: 62, error: i < 3 },  // 75 %
        { midi: 64, error: i < 1 },  // 25 %
      ])
    }
    stats = addOutcomes(stats, [{ midi: 70, error: true }]) // seen once only
    expect(weakestNotes(stats).map(n => n.midi)).toEqual([62, 64])
    expect(weakestNotes(stats, 3, new Set([64])).map(n => n.midi)).toEqual([64])
    expect(MIN_SEEN).toBeGreaterThan(1)
  })
})

describe('noteStatsStore', () => {
  beforeEach(() => {
    localStorage.clear()
    noteStatsStore.reset()
  })

  it('accumulates and persists across reloads', () => {
    noteStatsStore.record([{ midi: 62, error: true }])
    noteStatsStore.record([{ midi: 62, error: false }])
    noteStatsStore.reset()
    expect(noteStatsStore.getAll()[62]).toEqual({ seen: 2, errors: 1 })
  })
})

describe('buildDrill', () => {
  it('isolates each weak note then plays it between its neighbours', () => {
    const drill = buildDrill([63], 'C')
    expect(drill.id).toBe(DRILL_ID)
    expect(drill.notes.map(n => n.midiNote)).toEqual([63, 63, 61, 63, 65, 63])
    expect(drill.title).toContain('Ré# 4')
  })

  it('only uses notes the keyboard can play, one note at a time', () => {
    const layout = getLayout('C')
    const drill = buildDrill([45, 96, 64], 'C') // lowest, highest, middle
    for (const n of drill.notes) expect(layout.has(n.midiNote)).toBe(true)
    for (let i = 1; i < drill.notes.length; i++) {
      const p = drill.notes[i - 1]
      expect(drill.notes[i].startBeat).toBeGreaterThanOrEqual(p.startBeat + p.durationBeats)
    }
  })
})
