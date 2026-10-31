import { describe, it, expect, beforeEach } from 'vitest'
import { loadPracticePrefs, savePracticePrefs } from './practicePrefs'

describe('practicePrefs', () => {
  beforeEach(() => localStorage.clear())

  it('defaults to wait mode and auto tempo (learning first)', () => {
    expect(loadPracticePrefs()).toEqual({ waitMode: true, autoTempo: true, showFingering: true, metronome: false })
  })

  it('round-trips through localStorage', () => {
    savePracticePrefs({ waitMode: false, autoTempo: true, showFingering: false, metronome: true })
    expect(loadPracticePrefs()).toEqual({ waitMode: false, autoTempo: true, showFingering: false, metronome: true })
  })

  it('falls back to defaults on corrupted data', () => {
    localStorage.setItem('soufflet.practicePrefs', '{not json')
    expect(loadPracticePrefs()).toEqual({ waitMode: true, autoTempo: true, showFingering: true, metronome: false })
  })
})
