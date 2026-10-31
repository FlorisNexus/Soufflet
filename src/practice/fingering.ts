// fingering.ts — suggests, for every note of a melody, which button to press (principal
// row or mechanical duplicate) and which finger to use, keeping the hand as still as
// possible. WHY: on a chromatic button accordion every note sits on 1–2 buttons and any
// finger can reach any row; a beginner needs one clear answer, the one a teacher would
// give — "don't move the hand when you don't have to".
//
// Model: the hand is a block of fingers 2..5 laid along the keyboard, finger 2 towards
// the top (low notes), one button position per finger. Playing button b with finger f
// puts the hand at h = y(b) − (f − 2). Moving the hand costs; reusing the same finger on
// a different button (no legato) costs; a duplicate row and the weak fingers cost a
// little. The cheapest sequence is found with dynamic programming (Viterbi).

import type { SongNote } from '../songs/schema'
import { BUTTONS_PER_ROW_LAYOUT, getButtonsForMidi, type AccordionSystem, type KeyboardButton } from '../constants/layouts'

export type Finger = 2 | 3 | 4 | 5

/** A suggested way to play one note. */
export type FingeredNote = { row: number; col: number; finger: Finger }

const FINGERS: readonly Finger[] = [2, 3, 4, 5]

const COST = {
  /** Per button position the hand has to travel. */
  handMove: 1,
  /** Same finger on a different button: the note cannot be tied to the next. */
  sameFinger: 2,
  /** Per row of sideways reach between two notes. */
  rowReach: 0.15,
  /** Prefer the principal button: the falling-note lanes point at it. */
  duplicate: 0.8,
  /** Ring and little fingers are weaker. */
  effort: { 2: 0, 3: 0, 4: 0.1, 5: 0.25 } as Record<Finger, number>,
  /** Start a phrase from the middle of the hand. */
  start: { 2: 0.2, 3: 0, 4: 0.2, 5: 0.5 } as Record<Finger, number>,
  /** After a rest the hand repositions freely, so moves are cheap. */
  restDiscount: 0.25,
}

/** A rest of at least this many beats lets the hand reposition. */
const REST_BEATS = 1

/** Vertical position in button units, matching the on-screen vertical keyboard. */
export function buttonY(row: number, col: number): number {
  return col - (BUTTONS_PER_ROW_LAYOUT[row] === 18 ? 0.5 : 0)
}

type State = { button: KeyboardButton; finger: Finger; hand: number }

function stateCost(s: State): number {
  return COST.effort[s.finger] + (s.button.isDuplicate ? COST.duplicate : 0)
}

function transitionCost(a: State, b: State, afterRest: boolean): number {
  const sameButton = a.button.row === b.button.row && a.button.col === b.button.col
  let cost = Math.abs(b.hand - a.hand) * COST.handMove
  if (!sameButton && a.finger === b.finger) cost += COST.sameFinger
  cost += Math.abs(b.button.row - a.button.row) * COST.rowReach
  return afterRest ? cost * COST.restDiscount : cost
}

function statesFor(system: AccordionSystem, midi: number): State[] {
  return getButtonsForMidi(system, midi).flatMap(button =>
    FINGERS.map(finger => ({ button, finger, hand: buttonY(button.row, button.col) - (finger - 2) })),
  )
}

/**
 * Suggested button + finger for each note (same order as `notes`); null for a note no
 * button can play. Notes out of range split the melody into independent phrases.
 */
export function suggestFingering(notes: readonly SongNote[], system: AccordionSystem): (FingeredNote | null)[] {
  const result: (FingeredNote | null)[] = notes.map(() => null)
  let phrase: number[] = []
  const flush = () => {
    solvePhrase(notes, phrase, system).forEach((f, k) => { result[phrase[k]] = f })
    phrase = []
  }
  notes.forEach((note, i) => {
    if (getButtonsForMidi(system, note.midiNote).length === 0) flush()
    else phrase.push(i)
  })
  flush()
  return result
}

function solvePhrase(notes: readonly SongNote[], indices: number[], system: AccordionSystem): FingeredNote[] {
  if (indices.length === 0) return []
  const layers = indices.map(i => statesFor(system, notes[i].midiNote))
  const cost: number[][] = [layers[0].map(s => COST.start[s.finger] + stateCost(s))]
  const back: number[][] = [layers[0].map(() => -1)]

  for (let k = 1; k < layers.length; k++) {
    const prev = notes[indices[k - 1]]
    const afterRest = notes[indices[k]].startBeat - (prev.startBeat + prev.durationBeats) >= REST_BEATS
    cost.push([])
    back.push([])
    layers[k].forEach((s, j) => {
      let best = Infinity
      let arg = 0
      layers[k - 1].forEach((p, q) => {
        const c = cost[k - 1][q] + transitionCost(p, s, afterRest)
        if (c < best) { best = c; arg = q }
      })
      cost[k][j] = best + stateCost(s)
      back[k][j] = arg
    })
  }

  const last = cost.length - 1
  let j = cost[last].indexOf(Math.min(...cost[last]))
  const out: FingeredNote[] = []
  for (let k = last; k >= 0; k--) {
    const s = layers[k][j]
    out.push({ row: s.button.row, col: s.button.col, finger: s.finger })
    j = back[k][j]
  }
  return out.reverse()
}
