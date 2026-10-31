import { describe, it, expect } from 'vitest'
import { beatGrid } from './useMetronome'
import { notesCrossed, crossingFrom } from '../songs/noteCrossings'

describe('metronome beat grid', () => {
  it('one click per beat, the first one at the start', () => {
    const grid = beatGrid(4)
    expect(grid.map(b => b.startBeat)).toEqual([0, 1, 2, 3])
    expect(notesCrossed(grid, crossingFrom(null, 0), 0)).toHaveLength(1)
  })

  it('a frame crossing two beats clicks twice, a frozen clock never clicks', () => {
    const grid = beatGrid(8)
    expect(notesCrossed(grid, 0.9, 2.1).map(b => b.startBeat)).toEqual([1, 2])
    expect(notesCrossed(grid, 3, 3)).toEqual([])
  })
})
