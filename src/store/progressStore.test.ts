import { describe, it, expect, beforeEach } from 'vitest'
import { progressStore } from './progressStore'

describe('progressStore', () => {
  beforeEach(() => {
    localStorage.clear()
    progressStore.reset()
  })

  it('returns 0 plays for a new song', () => {
    expect(progressStore.getPlays('test-song')).toBe(0)
  })

  it('increments play count', () => {
    progressStore.recordPlay('test-song', 3)
    progressStore.recordPlay('test-song', 4)
    expect(progressStore.getPlays('test-song')).toBe(2)
  })

  it('tracks best star rating', () => {
    progressStore.recordPlay('test-song', 3)
    progressStore.recordPlay('test-song', 5)
    expect(progressStore.getBestStars('test-song')).toBe(5)
  })

  it('persists across store resets (reads from localStorage)', () => {
    progressStore.recordPlay('persist-test', 4)
    progressStore.reset()  // simulate a page reload
    expect(progressStore.getPlays('persist-test')).toBe(1)
  })
})

describe('progressStore — tempo', () => {
  beforeEach(() => {
    localStorage.clear()
    progressStore.reset()
  })

  it('has no tempo for a song never practised', () => {
    expect(progressStore.getTempo('new-song')).toBeNull()
  })

  it('remembers the tempo across reloads without touching plays or stars', () => {
    progressStore.recordPlay('song', 4)
    progressStore.setTempo('song', 0.65)
    progressStore.recordPlay('song', 2)
    progressStore.reset()
    expect(progressStore.getTempo('song')).toBe(0.65)
    expect(progressStore.getPlays('song')).toBe(2)
    expect(progressStore.getBestStars('song')).toBe(4)
  })
})
