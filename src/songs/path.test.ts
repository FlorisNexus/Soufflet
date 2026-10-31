import { describe, it, expect } from 'vitest'
import { PATH, pathStatuses, VALIDATED_STARS } from './path'

describe('learning path', () => {
  it('starts with exercises and alternates them with songs', () => {
    expect(PATH[0].isExercise).toBe(true)
    expect(PATH.filter(s => s.isExercise).length).toBeGreaterThanOrEqual(6)
    expect(PATH.some(s => !s.isExercise)).toBe(true)
  })

  it('recommends the first step when nothing is mastered', () => {
    const statuses = pathStatuses(PATH, () => 0)
    expect(statuses[0]).toBe('recommended')
    expect(statuses.slice(1).every(s => s === 'todo')).toBe(true)
  })

  it('recommends the first step not mastered, even after a gap', () => {
    const stars: Record<string, number> = { [PATH[0].key]: 5, [PATH[2].key]: VALIDATED_STARS }
    const statuses = pathStatuses(PATH, id => stars[id] ?? 0)
    expect(statuses.slice(0, 4)).toEqual(['done', 'recommended', 'done', 'todo'])
  })

  it('3 stars is not mastered yet', () => {
    expect(pathStatuses(PATH.slice(0, 1), () => VALIDATED_STARS - 1)).toEqual(['recommended'])
  })
})
