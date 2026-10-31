import { describe, it, expect } from 'vitest'
import { availableHands, progressKey } from './hands'
import { getSongById } from '../songs/songLoader'

describe('hands', () => {
  const ode = getSongById('ode-a-la-joie')!
  const frere = getSongById('frere-jacques')!

  it('a song with a chord chart offers right, left and both', () => {
    expect(availableHands(ode)).toEqual(['droite', 'gauche', 'deux'])
    expect(availableHands(frere)).toEqual(['droite'])
  })

  it('progress is stored per hand mode, the default mode keeping the plain id', () => {
    expect(progressKey(ode, 'droite')).toBe('ode-a-la-joie')
    expect(progressKey(ode, 'deux')).toBe('ode-a-la-joie@deux')
  })
})
