import { describe, it, expect } from 'vitest'
import {
  armJudge,
  judgeTick,
  finalizeJudge,
  summarize,
  precisionOf,
  firstPendingIndex,
  upcomingIndices,
  DEFAULT_JUDGE_CONFIG,
  type JudgeState,
  type JudgeConfig,
  type JudgeEvent,
} from './noteJudge'
import type { SongNote } from '../songs/schema'

// 60 BPM → 1 beat per second, so seconds and beats are interchangeable in these tests.
const BPS = 1
const NOTES: SongNote[] = [
  { midiNote: 60, startBeat: 0, durationBeats: 1 },
  { midiNote: 62, startBeat: 1, durationBeats: 1 },
  { midiNote: 64, startBeat: 2, durationBeats: 2 },
]
const TEMPO: JudgeConfig = { ...DEFAULT_JUDGE_CONFIG, waitMode: false }
const WAIT: JudgeConfig = { ...DEFAULT_JUDGE_CONFIG, waitMode: true }

/** Feeds a sequence of [beat, midi, nowMs] ticks and collects every event. */
function run(state: JudgeState, ticks: [number, number | null, number][], config: JudgeConfig) {
  const events: JudgeEvent[] = []
  for (const [beat, midi, nowMs] of ticks) {
    const r = judgeTick(state, NOTES, { beat, midi, beatsPerSecond: BPS, nowMs }, config)
    state = r.state
    events.push(...r.events)
  }
  return { state, events }
}

describe('noteJudge — tempo mode', () => {
  it('counts each note exactly once, however many ticks it spends at the line', () => {
    const ticks: [number, number | null, number][] = []
    for (let i = 0; i <= 20; i++) ticks.push([i * 0.01, 60, i * 10])
    const { events } = run(armJudge(NOTES), ticks, TEMPO)
    expect(events.filter(e => e.type === 'hit')).toHaveLength(1)
  })

  it('accepts a note played slightly early', () => {
    const { state } = run(armJudge(NOTES), [[0.8, 62, 800]], TEMPO) // note 1 starts at 1.0, 0.2 s early
    expect(state.verdicts[1]).toBe('hit')
  })

  it('does not accept a note played far too early', () => {
    const { state } = run(armJudge(NOTES), [[0.5, 62, 500]], TEMPO)
    expect(state.verdicts[1]).toBe('pending')
  })

  it('accepts a late note while it is still sounding', () => {
    const { state } = run(armJudge(NOTES), [[2.0, null, 0], [3.5, 64, 1500]], TEMPO) // 2-beat note
    expect(state.verdicts[2]).toBe('hit')
  })

  it('marks a note missed once its window closes', () => {
    const { state, events } = run(armJudge(NOTES), [[1.5, null, 0]], TEMPO)
    expect(state.verdicts[0]).toBe('miss')
    expect(events).toContainEqual({ type: 'miss', index: 0 })
  })

  it('ignores skipped notes (outside the armed range)', () => {
    const { state } = run(armJudge(NOTES, 1, 2), [[3, null, 0]], TEMPO)
    expect(state.verdicts).toEqual(['skipped', 'miss', 'skipped'])
  })
})

describe('noteJudge — wrong notes', () => {
  it('counts a wrong note only after it has lasted wrongHoldMs', () => {
    const glitch = run(armJudge(NOTES), [[0, 61, 0], [0.05, 61, 50]], TEMPO)
    expect(glitch.events.some(e => e.type === 'wrong')).toBe(false)

    const held = run(armJudge(NOTES), [[0, 61, 0], [0.15, 61, 150]], TEMPO)
    expect(held.events).toContainEqual({ type: 'wrong', index: 0, playedMidi: 61 })
  })

  it('counts a held wrong note once, not on every tick', () => {
    const ticks: [number, number | null, number][] = [[0, 61, 0], [0.2, 61, 200], [0.4, 61, 400], [0.6, 61, 600]]
    const { state } = run(armJudge(NOTES), ticks, TEMPO)
    expect(state.wrongAttempts[0]).toBe(1)
  })

  it('holding the right note into the next note window is legato, not a wrong note', () => {
    // Do played at its start and held until Ré's start (window opens at 0.75).
    const { events, state } = run(armJudge(NOTES), [[0, 60, 0], [0.5, 60, 500], [0.8, 60, 800], [0.95, 60, 950], [1.0, 62, 1000]], TEMPO)
    expect(events.filter(e => e.type === 'wrong')).toHaveLength(0)
    expect(state.verdicts.slice(0, 2)).toEqual(['hit', 'hit'])
  })

  it('same in wait mode: the held note does not cost the next one its first try', () => {
    const { events } = run(armJudge(NOTES), [[0, 60, 0], [0.9, 60, 900], [1, 60, 1300], [1, 62, 1400]], WAIT)
    expect(events).toContainEqual(expect.objectContaining({ type: 'hit', index: 1, firstTry: true }))
  })

  it('with countWrongNotes off (both hands), other pitches are ignored but hits still count', () => {
    const cfg = { ...TEMPO, countWrongNotes: false }
    const { events, state } = run(armJudge(NOTES), [[0, 67, 0], [0.2, 67, 200], [0.3, 60, 300]], cfg)
    expect(events.some(e => e.type === 'wrong')).toBe(false)
    expect(state.verdicts[0]).toBe('hit')
  })

  it('reports a hit after a wrong note as not first-try', () => {
    const { events } = run(armJudge(NOTES), [[0, 61, 0], [0.2, 61, 200], [0.3, 60, 300]], TEMPO)
    expect(events).toContainEqual(expect.objectContaining({ type: 'hit', index: 0, firstTry: false }))
  })
})

describe('noteJudge — wait mode', () => {
  it('never expires a note: it stays pending until played', () => {
    const { state } = run(armJudge(NOTES), [[0, null, 0], [10, null, 10000]], WAIT)
    expect(state.verdicts[0]).toBe('pending')
  })

  it('only the first pending note can be played', () => {
    // Note 1 (62) window is open at beat 0.9 but note 0 is still pending.
    const { state } = run(armJudge(NOTES), [[0.9, 62, 0]], WAIT)
    expect(state.verdicts).toEqual(['pending', 'pending', 'pending'])
  })

  it('moves on to the next note once the expected one is played', () => {
    const { state } = run(armJudge(NOTES), [[0, 60, 0], [0.9, 62, 900]], WAIT)
    expect(state.verdicts).toEqual(['hit', 'hit', 'pending'])
    expect(firstPendingIndex(state)).toBe(2)
  })
})

describe('noteJudge — helpers', () => {
  it('finalizeJudge misses every pending note before the given beat', () => {
    const { state } = finalizeJudge(armJudge(NOTES), NOTES, 1.5)
    expect(state.verdicts).toEqual(['miss', 'miss', 'pending'])
  })

  it('upcomingIndices lists the next pending notes in order', () => {
    const { state } = run(armJudge(NOTES), [[0, 60, 0]], TEMPO)
    expect(upcomingIndices(state, 3)).toEqual([1, 2])
  })

  it('precision: hits over judged notes in tempo mode', () => {
    // Note 1's window closes at beat 2.0 (start 1 + 1-beat duration): at 2.1 it is missed.
    const { state } = run(armJudge(NOTES), [[0, 60, 0], [2.1, null, 100], [2.1, 64, 200]], TEMPO)
    const s = summarize(state)
    expect(s).toMatchObject({ armed: 3, hits: 2, misses: 1 })
    expect(precisionOf(s, false)).toBeCloseTo(2 / 3)
  })

  it('precision: first-try hits over hits in wait mode', () => {
    const { state } = run(armJudge(NOTES), [[0, 61, 0], [0, 61, 200], [0, 60, 300], [1, 62, 1300]], WAIT)
    expect(precisionOf(summarize(state), true)).toBeCloseTo(1 / 2)
  })

  it('precision is null before anything was judged', () => {
    expect(precisionOf(summarize(armJudge(NOTES)), false)).toBeNull()
  })
})
