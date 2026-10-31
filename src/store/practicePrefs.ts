// practicePrefs.ts — remembers how Florian likes to practise (wait mode, auto tempo, fingering)
// across sessions, so the Player opens the way it was left.

const STORAGE_KEY = 'soufflet.practicePrefs'

export type PracticePrefs = {
  /** The song waits on each note until it is played (best for learning a new piece). */
  waitMode: boolean
  /** Tempo adjusts itself after each pass depending on precision. */
  autoTempo: boolean
  /** Keyboard badges show the suggested finger instead of the note order. */
  showFingering: boolean
  /** A click on every beat while playing. */
  metronome: boolean
}

const DEFAULTS: PracticePrefs = { waitMode: true, autoTempo: true, showFingering: true, metronome: false }

export function loadPracticePrefs(): PracticePrefs {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as Partial<PracticePrefs>
    return {
      waitMode: typeof parsed.waitMode === 'boolean' ? parsed.waitMode : DEFAULTS.waitMode,
      autoTempo: typeof parsed.autoTempo === 'boolean' ? parsed.autoTempo : DEFAULTS.autoTempo,
      showFingering: typeof parsed.showFingering === 'boolean' ? parsed.showFingering : DEFAULTS.showFingering,
      metronome: typeof parsed.metronome === 'boolean' ? parsed.metronome : DEFAULTS.metronome,
    }
  } catch {
    return { ...DEFAULTS }
  }
}

export function savePracticePrefs(prefs: PracticePrefs): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs))
  } catch {
    // Storage full or blocked: preferences simply won't persist.
  }
}
