import { describe, it, expect, beforeEach } from 'vitest'
import { practiceLog, dayKey, minutesPerDay, streak, passesOf, keysPlayedOn, lastPlayedDay, type PassEntry } from './practiceLog'

const at = (y: number, m: number, d: number, h = 18) => new Date(y, m - 1, d, h)
const pass = (key: string, date: Date, precision = 0.8): PassEntry => ({
  at: date.toISOString(), key, songId: key, hands: 'droite', waitMode: false, tempo: 1, precision,
})

describe('practiceLog', () => {
  beforeEach(() => {
    localStorage.clear()
    practiceLog.reset()
  })

  it('uses the local calendar day', () => {
    expect(dayKey(at(2026, 10, 31, 23))).toBe('2026-10-31')
  })

  it('adds seconds per day and persists passes across reloads', () => {
    practiceLog.addSeconds(90, at(2026, 10, 30))
    practiceLog.addSeconds(30, at(2026, 10, 30))
    practiceLog.addPass(pass('ode-a-la-joie', at(2026, 10, 30)))
    practiceLog.reset()
    const log = practiceLog.get()
    expect(log.secondsByDay['2026-10-30']).toBe(120)
    expect(passesOf(log, 'ode-a-la-joie')).toHaveLength(1)
  })

  it('minutes per day over the last week, oldest first', () => {
    practiceLog.addSeconds(600, at(2026, 10, 29))
    const week = minutesPerDay(practiceLog.get(), at(2026, 10, 31), 7)
    expect(week).toHaveLength(7)
    expect(week[6].day).toBe('2026-10-31')
    expect(week.find(d => d.day === '2026-10-29')!.minutes).toBe(10)
  })

  it('streak counts consecutive days, today included or not started yet', () => {
    for (const d of [28, 29, 30]) practiceLog.addSeconds(60, at(2026, 10, d))
    expect(streak(practiceLog.get(), at(2026, 10, 31))).toBe(3) // today not played yet: still 3
    practiceLog.addSeconds(60, at(2026, 10, 31))
    expect(streak(practiceLog.get(), at(2026, 10, 31))).toBe(4)
    expect(streak(practiceLog.get(), at(2026, 11, 3))).toBe(0)
  })

  it('knows what was played today and when a song was last played', () => {
    practiceLog.addPass(pass('ex-gamme-do', at(2026, 10, 25)))
    practiceLog.addPass(pass('frere-jacques', at(2026, 10, 31)))
    expect(keysPlayedOn(practiceLog.get(), '2026-10-31')).toEqual(new Set(['frere-jacques']))
    expect(lastPlayedDay(practiceLog.get(), 'ex-gamme-do')).toBe('2026-10-25')
    expect(lastPlayedDay(practiceLog.get(), 'never')).toBeNull()
  })
})
