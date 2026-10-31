// practiceLog.ts — what was practised, when, and how it went: one entry per completed
// pass plus seconds played per day. WHY: learning alone, progress is invisible from one
// day to the next; the log feeds the progress view (minutes, streak, curves) and tells
// the daily session what is done today and what has not been revised for a while.

import type { Hands } from '../practice/hands'
import type { RhythmReport } from '../practice/rhythm'

const STORAGE_KEY = 'soufflet.practiceLog'
const MAX_PASSES = 2000

export type PassEntry = {
  /** ISO timestamp of the end of the pass. */
  at: string
  /** Progress key of the song in its hand mode (see practice/hands.ts). */
  key: string
  songId: string
  hands: Hands
  waitMode: boolean
  tempo: number
  /** 0..1 or null when nothing was judged. */
  precision: number | null
  rhythm?: Pick<RhythmReport, 'medianOffsetMs' | 'onTime' | 'timed' | 'cutShort'>
}

export type PracticeLog = {
  passes: PassEntry[]
  /** Seconds of playing per local day (YYYY-MM-DD). */
  secondsByDay: Record<string, number>
}

/** Local calendar day of a date, YYYY-MM-DD. */
export function dayKey(date: Date): string {
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${m}-${d}`
}

function load(): PracticeLog {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as Partial<PracticeLog>
    return {
      passes: Array.isArray(parsed.passes) ? parsed.passes : [],
      secondsByDay: parsed.secondsByDay && typeof parsed.secondsByDay === 'object' ? parsed.secondsByDay : {},
    }
  } catch {
    return { passes: [], secondsByDay: {} }
  }
}

export const practiceLog = {
  _cache: load() as PracticeLog,

  /** Re-reads localStorage (tests, page reload). */
  reset(): void {
    this._cache = load()
  },

  get(): PracticeLog {
    return this._cache
  },

  addPass(entry: PassEntry): void {
    this._cache = { ...this._cache, passes: [...this._cache.passes, entry].slice(-MAX_PASSES) }
    this.save()
  },

  addSeconds(seconds: number, at: Date = new Date()): void {
    if (!(seconds > 0)) return
    const day = dayKey(at)
    this._cache = {
      ...this._cache,
      secondsByDay: { ...this._cache.secondsByDay, [day]: (this._cache.secondsByDay[day] ?? 0) + seconds },
    }
    this.save()
  },

  save(): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this._cache))
    } catch {
      // Storage full or blocked: the log simply won't persist.
    }
  },
}

/** Minutes played on each of the last `days` days, oldest first. */
export function minutesPerDay(log: PracticeLog, today: Date, days: number): { day: string; minutes: number }[] {
  return Array.from({ length: days }, (_, k) => {
    const d = new Date(today)
    d.setDate(today.getDate() - (days - 1 - k))
    const day = dayKey(d)
    return { day, minutes: Math.round((log.secondsByDay[day] ?? 0) / 60) }
  })
}

/** Consecutive days with practice, ending today (or yesterday if today has none yet). */
export function streak(log: PracticeLog, today: Date): number {
  const played = (d: Date) => (log.secondsByDay[dayKey(d)] ?? 0) > 0
  const d = new Date(today)
  if (!played(d)) d.setDate(d.getDate() - 1)
  let count = 0
  while (played(d)) {
    count++
    d.setDate(d.getDate() - 1)
  }
  return count
}

/** Passes of one song/hand key, oldest first. */
export function passesOf(log: PracticeLog, key: string): PassEntry[] {
  return log.passes.filter(p => p.key === key)
}

/** Keys practised (at least one pass) on a given day. */
export function keysPlayedOn(log: PracticeLog, day: string): Set<string> {
  return new Set(log.passes.filter(p => dayKey(new Date(p.at)) === day).map(p => p.key))
}

/** Day of the last pass for a key, or null. */
export function lastPlayedDay(log: PracticeLog, key: string): string | null {
  const last = [...log.passes].reverse().find(p => p.key === key)
  return last ? dayKey(new Date(last.at)) : null
}
