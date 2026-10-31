// leftHandSound.ts — which pitches a left-hand button sounds, for the synth that plays
// the accompaniment in Listen mode: a bass is a low note doubled an octave up, a chord
// its three reeds in the middle register (Sol 3 – Fa# 4), as on a Stradella bass side.

import { CHORD_INTERVALS, counterBassPc } from '../constants/stradella'
import type { LeftEvent } from '../songs/leftHand'

const BASS_LOW = 36   // Do 2
const CHORD_LOW = 55  // Sol 3

export function leftEventMidis(e: LeftEvent): number[] {
  if (e.kind === 'bass' || e.kind === 'counter') {
    const pc = e.kind === 'counter' ? counterBassPc(e.column) : e.column
    return [BASS_LOW + pc, BASS_LOW + 12 + pc]
  }
  return CHORD_INTERVALS[e.kind].map(i => {
    const pc = (e.column + i) % 12
    return CHORD_LOW + ((pc - (CHORD_LOW % 12) + 12) % 12)
  })
}
