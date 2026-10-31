// leftHandAnalysis.ts — pure analysis behind the left-hand detector: tells a bass from
// a chord and names the chord, from one FFT frame plus the bass pitch estimate.
// WHY not pitch detection alone: a chord is three reeds at once, which a monophonic
// detector cannot name. But on a Stradella bass side the two kinds of button are easy to
// tell apart by register — a bass button sounds low reeds (below ~130 Hz), a chord
// button only middle reeds (~165–420 Hz) — and the chord's notes show up as pitch
// classes in that middle band, which can be matched against the four chord shapes.

import { CHORD_INTERVALS, CHORD_QUALITIES, type ChordQuality } from '../constants/stradella'
import { chordCode } from '../songs/leftHand'

export type SpectrumBands = {
  /** Power below LOW_MAX_HZ (bass reeds). */
  lowPower: number
  /** Power in the chord band. */
  midPower: number
  /** Power per pitch class (0 = Do) inside the chord band. */
  chroma: number[]
}

const LOW_MIN_HZ = 30
const LOW_MAX_HZ = 140
const CHORD_MIN_HZ = 165
const CHORD_MAX_HZ = 420

export type LeftAnalysisConfig = {
  /** Below this total power nothing is playing. */
  silencePower: number
  /** Low-band share above which the sound is a bass. */
  bassShare: number
  /** Low-band share below which the sound can be a chord. */
  chordShare: number
  /** Pitch clarity needed to name a bass. */
  bassClarity: number
  /** Template match needed to name a chord (cosine, 0..1). */
  chordScore: number
}

export const LEFT_ANALYSIS: LeftAnalysisConfig = {
  silencePower: 1e-7,
  bassShare: 0.35,
  chordShare: 0.2,
  bassClarity: 0.6,
  chordScore: 0.8,
}

/** Splits a power spectrum (dBFS per bin, as AnalyserNode returns it) into bands + chroma. */
export function spectrumBands(db: ArrayLike<number>, sampleRate: number, fftSize: number): SpectrumBands {
  const chroma = new Array<number>(12).fill(0)
  let lowPower = 0
  let midPower = 0
  const binHz = sampleRate / fftSize
  for (let k = 1; k < db.length; k++) {
    const f = k * binHz
    if (f > CHORD_MAX_HZ) break
    const p = Math.pow(10, db[k] / 10)
    if (f >= LOW_MIN_HZ && f < LOW_MAX_HZ) lowPower += p
    else if (f >= CHORD_MIN_HZ) {
      midPower += p
      const pc = ((Math.round(69 + 12 * Math.log2(f / 440)) % 12) + 12) % 12
      chroma[pc] += p
    }
  }
  return { lowPower, midPower, chroma }
}

/** Best matching chord shape for a chroma vector (cosine similarity with 3-note templates). */
export function bestChord(chroma: readonly number[]): { root: number; quality: ChordQuality; score: number } {
  const norm = Math.sqrt(chroma.reduce((s, x) => s + x * x, 0)) || 1
  let best = { root: 0, quality: 'maj' as ChordQuality, score: -1 }
  for (let root = 0; root < 12; root++) {
    for (const quality of CHORD_QUALITIES) {
      const dot = CHORD_INTERVALS[quality].reduce((s, i) => s + chroma[(root + i) % 12], 0)
      const score = dot / (norm * Math.sqrt(3))
      if (score > best.score) best = { root, quality, score }
    }
  }
  return best
}

/**
 * Code of what the left hand plays (bass pitch class 0–11, or chord code), with a
 * confidence in 0..1 that feeds the note stabilizer; null code when unsure or silent.
 */
export function classifyLeft(
  bands: SpectrumBands,
  bass: { pc: number | null; clarity: number },
  config: LeftAnalysisConfig = LEFT_ANALYSIS,
): { code: number | null; confidence: number } {
  const total = bands.lowPower + bands.midPower
  if (total < config.silencePower) return { code: null, confidence: 0 }
  const lowShare = bands.lowPower / total
  if (lowShare >= config.bassShare) {
    if (bass.pc !== null && bass.clarity >= config.bassClarity) return { code: bass.pc, confidence: bass.clarity }
    return { code: null, confidence: 0 }
  }
  if (lowShare <= config.chordShare) {
    const chord = bestChord(bands.chroma)
    if (chord.score >= config.chordScore) return { code: chordCode(chord.root, chord.quality), confidence: chord.score }
  }
  return { code: null, confidence: 0 }
}
