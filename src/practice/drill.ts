// drill.ts — builds a short targeted exercise from the notes that go wrong most often.
// Each weak note is isolated (played twice), then put back between its neighbours, so
// both the button and the hand movement around it get practised.

import type { Song, SongNote } from '../songs/schema'
import { getLayout, type AccordionSystem } from '../constants/layouts'
import { midiToFrenchNameWithOctave } from '../constants/notes'

/** Generated drills share one id: their progress is not tracked in the library. */
export const DRILL_ID = 'drill'

const DRILL_BPM = 60

/** Nearest playable neighbour a whole tone away, else a semitone, else the note itself. */
function neighbour(midi: number, direction: -1 | 1, playable: (m: number) => boolean): number {
  if (playable(midi + 2 * direction)) return midi + 2 * direction
  if (playable(midi + direction)) return midi + direction
  return midi
}

export function buildDrill(weakMidis: readonly number[], system: AccordionSystem): Song {
  const layout = getLayout(system)
  const playable = (m: number) => layout.has(m)
  const notes: SongNote[] = []
  let beat = 0
  for (const m of weakMidis.filter(playable)) {
    const below = neighbour(m, -1, playable)
    const above = neighbour(m, 1, playable)
    const pattern: [number, number][] = [[m, 1], [m, 1], [below, 1], [m, 1], [above, 1], [m, 2]]
    for (const [midiNote, durationBeats] of pattern) {
      notes.push({ midiNote, startBeat: beat, durationBeats })
      beat += durationBeats
    }
    beat += 1 // breathing space before the next note
  }
  const names = weakMidis.filter(playable).map(midiToFrenchNameWithOctave)
  return {
    id: DRILL_ID,
    title: `Exercice ciblé : ${names.join(', ')}`,
    bpm: DRILL_BPM,
    tip: 'Chaque note difficile seule, puis entre ses voisines. Lentement : le bon bouton, du bon doigt.',
    notes,
  }
}
