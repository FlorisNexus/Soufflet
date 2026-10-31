import { describe, it, expect } from 'vitest'
import { counterBassPc, getButtonLabel } from './stradella'

describe('stradella', () => {
  it('counter-bass is a major third above the fundamental (C → E)', () => {
    expect(counterBassPc(0)).toBe(4)
    expect(getButtonLabel(0, 0)).toBe('Mi')
  })

  it('wraps around the octave (A → C#, shown as Réb)', () => {
    expect(counterBassPc(9)).toBe(1)
    expect(getButtonLabel(0, 9)).toBe('Réb')
  })
})
