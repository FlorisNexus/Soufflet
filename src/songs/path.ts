// path.ts — the learning path: exercises and easy songs in teaching order.
// WHY recommend instead of lock: Florian is an adult learning for pleasure; the path
// says "this is the next thing worth working on", it never forbids anything.

import type { Song } from './schema'
import { getSongById } from './songLoader'
import { availableHands, progressKey, type Hands } from '../practice/hands'

/** Best star rating at which a step counts as mastered (stars are earned in Tempo mode). */
export const VALIDATED_STARS = 4

/** Song / exercise ids in teaching order; a hand mode when the step is about it. */
const PATH_STEPS: readonly { id: string; hands?: Hands; label?: string }[] = [
  { id: 'ex-trois-voisins' },
  { id: 'ex-cinq-notes' },
  { id: 'au-clair-de-la-lune' },
  { id: 'ex-gamme-do' },
  { id: 'ex-arpege-do' },
  { id: 'frere-jacques' },
  { id: 'ex-une-rangee' },
  { id: 'ex-chromatique' },
  { id: 'ode-a-la-joie' },
  // Left hand: alone first, then under the melody.
  { id: 'ex-mg-do' },
  { id: 'ex-mg-do-sol7' },
  { id: 'ode-a-la-joie', hands: 'gauche', label: 'Ode à la Joie — main gauche' },
  { id: 'ode-a-la-joie', hands: 'deux', label: 'Ode à la Joie — deux mains' },
  { id: 'ex-arpege-sol' },
  { id: 'joyeux-anniversaire' },
  { id: 'ex-mg-do-fa-sol7' },
  { id: 'ex-mg-valse' },
  { id: 'ex-phrase-musette' },
  { id: 'ex-mg-basse-alternee' },
  { id: 'valse-musette' },
]

export type PathStep = {
  song: Song
  isExercise: boolean
  /** Hand mode the step is practised in. */
  hands: Hands
  /** Title shown for the step (the song title unless the step is about one hand). */
  label: string
  /** Where this step's stars are stored. */
  key: string
}

export const PATH: PathStep[] = PATH_STEPS.map(({ id, hands, label }) => {
  const song = getSongById(id)
  if (!song) throw new Error(`Learning path references an unknown song: ${id}`)
  const mode = hands ?? availableHands(song)[0]
  return { song, isExercise: id.startsWith('ex-'), hands: mode, label: label ?? song.title, key: progressKey(song, mode) }
})

export type StepStatus = 'done' | 'recommended' | 'todo'

/** Done = mastered; recommended = the first step not mastered yet; the rest stay open. */
export function pathStatuses(steps: readonly PathStep[], bestStars: (key: string) => number): StepStatus[] {
  let recommendedGiven = false
  return steps.map(step => {
    if (bestStars(step.key) >= VALIDATED_STARS) return 'done'
    if (recommendedGiven) return 'todo'
    recommendedGiven = true
    return 'recommended'
  })
}
