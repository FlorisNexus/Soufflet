// noteStats.ts — localStorage persistence of per-note practice outcomes (how often each
// MIDI note was played and how often it went wrong), across songs and sessions.

import { addOutcomes, type NoteOutcome, type NoteStats } from '../practice/weakNotes'

const STORAGE_KEY = 'soufflet.noteStats'

function load(): NoteStats {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}')
    return parsed && typeof parsed === 'object' ? (parsed as NoteStats) : {}
  } catch {
    return {}
  }
}

export const noteStatsStore = {
  /** Internal cache of the stats */
  _cache: load() as NoteStats,

  /** Re-reads localStorage (tests, or after another tab wrote). */
  reset(): void {
    this._cache = load()
  },

  getAll(): NoteStats {
    return this._cache
  },

  /** Adds one pass's outcomes and persists them. */
  record(outcomes: readonly NoteOutcome[]): void {
    if (outcomes.length === 0) return
    this._cache = addOutcomes(this._cache, outcomes)
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this._cache))
    } catch {
      // Storage full or blocked: stats simply won't persist.
    }
  },
}
