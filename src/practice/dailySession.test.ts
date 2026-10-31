import { describe, it, expect } from 'vitest'
import { buildDailySession } from './dailySession'
import { PATH, pathStatuses, type StepStatus } from '../songs/path'
import type { PracticeLog, PassEntry } from '../store/practiceLog'

const TODAY = new Date(2026, 9, 31, 20)
const emptyLog: PracticeLog = { passes: [], secondsByDay: {} }
const statusesWith = (doneKeys: string[]): StepStatus[] =>
  pathStatuses(PATH, key => (doneKeys.includes(key) ? 5 : 0))
const pass = (key: string, date: Date): PassEntry => ({
  at: date.toISOString(), key, songId: key, hands: 'droite', waitMode: false, tempo: 1, precision: 1,
})

describe('buildDailySession', () => {
  it('a beginner starts straight with the first step (no harder exercise as a warm-up)', () => {
    const items = buildDailySession({ path: PATH, statuses: statusesWith([]), log: emptyLog, weakMidis: [], system: 'C', today: TODAY })
    expect(items.map(i => i.kind)).toEqual(['step'])
    expect(items[0].key).toBe(PATH[0].key)
  })

  it('warms up on a mastered exercise and adds the weak-note drill', () => {
    const done = PATH.slice(0, 4).map(s => s.key)
    const items = buildDailySession({ path: PATH, statuses: statusesWith(done), log: emptyLog, weakMidis: [63, 65], system: 'C', today: TODAY })
    const warmup = items.find(i => i.kind === 'warmup')!
    expect(PATH.find(s => s.key === warmup.key)!.isExercise).toBe(true)
    expect(done).toContain(warmup.key)
    expect(items.find(i => i.kind === 'step')!.key).toBe(PATH[4].key)
    expect(items.find(i => i.kind === 'weak')!.song.title).toContain('Ré# 4')
  })

  it('revises the mastered song that has rested longest, not one played yesterday', () => {
    const done = PATH.slice(0, 9).map(s => s.key) // includes Au Clair de la Lune, Frère Jacques, Ode
    const log: PracticeLog = {
      secondsByDay: {},
      passes: [
        pass('au-clair-de-la-lune', new Date(2026, 9, 30)),   // yesterday: too recent
        pass('frere-jacques', new Date(2026, 9, 20)),         // rested 11 days
        pass('ode-a-la-joie', new Date(2026, 9, 25)),         // rested 6 days
      ],
    }
    const items = buildDailySession({ path: PATH, statuses: statusesWith(done), log, weakMidis: [], system: 'C', today: TODAY })
    expect(items.find(i => i.kind === 'review')!.key).toBe('frere-jacques')
  })

  it('ticks what was already played today', () => {
    const log: PracticeLog = { secondsByDay: {}, passes: [pass(PATH[0].key, new Date(2026, 9, 31, 9))] }
    const items = buildDailySession({ path: PATH, statuses: statusesWith([]), log, weakMidis: [], system: 'C', today: TODAY })
    expect(items.find(i => i.key === PATH[0].key)!.done).toBe(true)
  })

  it('the warm-up changes from one day to the next', () => {
    const done = PATH.filter(s => s.isExercise).slice(0, 4).map(s => s.key)
    const pick = (d: number) => buildDailySession({
      path: PATH, statuses: statusesWith(done), log: emptyLog, weakMidis: [], system: 'C', today: new Date(2026, 9, d, 20),
    }).find(i => i.kind === 'warmup')!.key
    expect(new Set([pick(28), pick(29), pick(30), pick(31)]).size).toBeGreaterThan(1)
  })
})
