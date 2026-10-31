import { describe, it, expect } from 'vitest'
import { armJudge, judgeTick, DEFAULT_JUDGE_CONFIG, type JudgeState } from './noteJudge'
import { rhythmReport, describeRhythm, attackOffsetMs, attackLabel, DETECTION_LATENCY_MS } from './rhythm'
import type { SongNote } from '../songs/schema'

// 60 BPM: 1 beat = 1 s, so beats and seconds read the same.
const BPS = 1
const NOTES: SongNote[] = [
  { midiNote: 60, startBeat: 0, durationBeats: 1 },
  { midiNote: 62, startBeat: 1, durationBeats: 1 },
  { midiNote: 64, startBeat: 2, durationBeats: 2 },
]
const TEMPO = { ...DEFAULT_JUDGE_CONFIG, waitMode: false }

/** Ticks every 10 ms of beat time; `heard(beat)` says which pitch sounds then. */
function play(heard: (beat: number) => number | null, until = 4.2): JudgeState {
  let state = armJudge(NOTES)
  for (let t = 0; t <= until * 1000; t += 10) {
    state = judgeTick(state, NOTES, { beat: t / 1000, midi: heard(t / 1000), beatsPerSecond: BPS, nowMs: t }, TEMPO).state
  }
  return state
}

const latencyBeats = DETECTION_LATENCY_MS / 1000

describe('attack timing in the judge', () => {
  it('records when each note was attacked (heard after the detection latency)', () => {
    // Each note heard from its start + latency (i.e. played exactly on time).
    const state = play(b => (b < latencyBeats ? null : b < 1 + latencyBeats ? 60 : b < 2 + latencyBeats ? 62 : 64))
    const report = rhythmReport(NOTES, state, BPS)
    expect(report.timed).toBe(3)
    expect(Math.abs(report.medianOffsetMs!)).toBeLessThanOrEqual(15)
    expect(report.onTime).toBe(3)
  })

  it('a player who is consistently 200 ms late is reported late', () => {
    const lag = 0.2 + latencyBeats
    const state = play(b => (b < lag ? null : b < 1 + lag ? 60 : b < 2 + lag ? 62 : 64))
    const report = rhythmReport(NOTES, state, BPS)
    expect(report.late).toBe(3)
    expect(report.medianOffsetMs!).toBeGreaterThan(150)
    expect(describeRhythm(report)[0]).toMatch(/^Plutôt en retard \(200 ms\)/)
  })

  it('a repeated note held through has no measurable attack (not counted as early)', () => {
    const notes: SongNote[] = [{ midiNote: 60, startBeat: 0, durationBeats: 1 }, { midiNote: 60, startBeat: 1, durationBeats: 1 }]
    let state = armJudge(notes)
    for (let t = 0; t <= 2200; t += 10) {
      state = judgeTick(state, notes, { beat: t / 1000, midi: 60, beatsPerSecond: BPS, nowMs: t }, TEMPO).state
    }
    expect(state.verdicts).toEqual(['hit', 'hit'])
    expect(state.hitBeats[1]).toBeNull()
  })
})

describe('attack timestamped at the source', () => {
  it('uses the audio callback time, not the judge tick that noticed it', () => {
    // Pitch heard at 1050 ms (source stamp) but the judge only ticks at 1090 ms.
    let state = armJudge(NOTES)
    state = judgeTick(state, NOTES, { beat: 0.5, midi: null, beatsPerSecond: BPS, nowMs: 500 }, TEMPO).state
    state = judgeTick(state, NOTES, { beat: 1.09, midi: 62, beatsPerSecond: BPS, nowMs: 1090, heardSinceMs: 1050 }, TEMPO).state
    expect(state.hitBeats[1]).toBeCloseTo(1.05)
  })
})

describe('held duration', () => {
  it('a long note let go after a third of its length is cut short', () => {
    // Mi (2 beats from beat 2) heard only until beat 2.6.
    const state = play(b => (b < 0.07 ? null : b < 1.07 ? 60 : b < 2.07 ? 62 : b < 2.6 ? 64 : null))
    const report = rhythmReport(NOTES, state, BPS)
    expect(report.longNotes).toBe(3)
    expect(report.cutShort).toBe(1)
    expect(describeRhythm(report).at(-1)).toMatch(/1 note longue lâchée trop tôt/)
  })

  it('notes held to the end are fine', () => {
    const state = play(b => (b < 0.07 ? null : b < 1.07 ? 60 : b < 2.07 ? 62 : 64))
    expect(rhythmReport(NOTES, state, BPS).cutShort).toBe(0)
  })
})

describe('labels', () => {
  it('converts beats to milliseconds at the current tempo and removes the latency', () => {
    expect(attackOffsetMs(1.5, 1, 2)).toBeCloseTo(250 - DETECTION_LATENCY_MS)
  })

  it('live label only when clearly off', () => {
    expect(attackLabel(1 + latencyBeats, 1, BPS)).toBeNull()
    expect(attackLabel(1.3, 1, BPS)).toBe('un peu tard')
    expect(attackLabel(0.8, 1, BPS)).toBe('un peu tôt')
    expect(attackLabel(null, 1, BPS)).toBeNull()
  })

  it('says nothing about trend with fewer than 3 timed attacks', () => {
    expect(describeRhythm({ timed: 2, early: 0, onTime: 2, late: 0, medianOffsetMs: 0, longNotes: 0, cutShort: 0 })).toEqual([])
  })
})
