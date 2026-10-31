// hands.ts — which hand(s) a practice pass is about, and where its progress is stored.
// WHY separate progress per hand mode: four stars on the melody alone say nothing about
// playing it with the accompaniment; the learning path tracks each step's own mode.

import type { Song } from '../songs/schema'

export type Hands = 'droite' | 'gauche' | 'deux'

/** Hands a song can be practised with. */
export function availableHands(song: Song): Hands[] {
  const hasLeft = (song.chords?.length ?? 0) > 0
  const hasRight = song.notes.length > 0
  if (!hasLeft) return ['droite']
  if (!hasRight) return ['gauche']
  return ['droite', 'gauche', 'deux']
}

/** Progress-store key: the song id for its default hand, `id@hands` otherwise. */
export function progressKey(song: Song, hands: Hands): string {
  return hands === availableHands(song)[0] ? song.id : `${song.id}@${hands}`
}
