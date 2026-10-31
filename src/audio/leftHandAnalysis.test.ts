import { describe, it, expect } from 'vitest'
import { spectrumBands, bestChord, classifyLeft } from './leftHandAnalysis'
import { chordCode } from '../songs/leftHand'

const SR = 48000
const FFT = 16384
const BINS = FFT / 2

/**
 * Synthetic AnalyserNode output (dBFS per bin): reeds with harmonics falling off as
 * 1/n, plus a −110 dB noise floor — enough to exercise the band split and chroma.
 */
function spectrum(fundamentalsHz: number[], harmonics = 6): Float32Array {
  const power = new Float64Array(BINS).fill(1e-11)
  for (const f0 of fundamentalsHz) {
    for (let n = 1; n <= harmonics; n++) {
      const bin = Math.round((f0 * n * FFT) / SR)
      if (bin < BINS) power[bin] += (0.1 / n) ** 2
    }
  }
  return Float32Array.from(power, p => 10 * Math.log10(p))
}

const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12)

describe('bestChord', () => {
  it('names the four Stradella chord shapes', () => {
    const chroma = (pcs: number[]) => Array.from({ length: 12 }, (_, i) => (pcs.includes(i) ? 1 : 0))
    expect(bestChord(chroma([0, 4, 7]))).toMatchObject({ root: 0, quality: 'maj' })
    expect(bestChord(chroma([7, 11, 5]))).toMatchObject({ root: 7, quality: '7' })   // Sol7 = Sol Si Fa
    expect(bestChord(chroma([9, 0, 4]))).toMatchObject({ root: 9, quality: 'min' })  // Lam
    expect(bestChord(chroma([11, 2, 8]))).toMatchObject({ root: 11, quality: 'dim' }) // Si° = Si Ré Sol#
  })
})

describe('classifyLeft on synthetic reeds', () => {
  it('a bass button (Do 2 + octave) is a bass, whatever its harmonics look like', () => {
    const bands = spectrumBands(spectrum([hz(36), hz(48)]), SR, FFT)
    expect(classifyLeft(bands, { pc: 0, clarity: 0.9 })).toMatchObject({ code: 0 })
  })

  it('the Do major chord button (Sol 3, Do 4, Mi 4) is the Do chord, not a bass', () => {
    const bands = spectrumBands(spectrum([hz(55), hz(60), hz(64)]), SR, FFT)
    expect(classifyLeft(bands, { pc: null, clarity: 0 }).code).toBe(chordCode(0, 'maj'))
  })

  it('tells Sol7 (Sol Si Fa) from Sol major', () => {
    const g7 = spectrumBands(spectrum([hz(55), hz(59), hz(65)]), SR, FFT)
    expect(classifyLeft(g7, { pc: null, clarity: 0 }).code).toBe(chordCode(7, '7'))
    const g = spectrumBands(spectrum([hz(55), hz(59), hz(62)]), SR, FFT)
    expect(classifyLeft(g, { pc: null, clarity: 0 }).code).toBe(chordCode(7, 'maj'))
  })

  it('reports nothing in silence', () => {
    const silence = Float32Array.from({ length: BINS }, () => -140)
    expect(classifyLeft(spectrumBands(silence, SR, FFT), { pc: null, clarity: 0 }).code).toBeNull()
  })

  it('a bass with an unclear pitch is not guessed', () => {
    const bands = spectrumBands(spectrum([hz(36), hz(48)]), SR, FFT)
    expect(classifyLeft(bands, { pc: 0, clarity: 0.3 }).code).toBeNull()
  })
})
